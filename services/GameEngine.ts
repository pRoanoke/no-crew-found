
import { GameState, LogEntry, ModalType, Toast, ResourceType, Bot, GridCell } from '../types';
import { 
    MANIPULATOR_UPGRADE_COSTS, BUFFER_UPGRADE_COSTS, BOT_UPGRADE_COSTS, 
    BASE_BUFFER_STACK, BUFFER_STACK_INC, BASE_BOT_CAPACITY, BOT_CAPACITY_INC,
    AUTOMATION_READY_CODE_RECRUIT, AUTOMATION_READY_CODE_EXP,
    DEFAULT_BOT_CODE_RECRUIT, DEFAULT_BOT_CODE_EXP,
    DEFAULT_MANIPULATOR_CODE, BUILDING_COSTS,
    STORAGE_COLS, STORAGE_ROWS, QUARTERS_COLS, QUARTERS_ROWS,
    LAB_COLS, LAB_ROWS, MINING_COLS, MINING_ROWS, HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES,
    DEFAULT_GLOBAL_CODE_RECRUIT, DEFAULT_GLOBAL_CODE_EXP
} from '../constants';

import { GameStateManager } from './engine/GameStateManager';
import { PhysicsSystem } from './engine/PhysicsSystem';
import { BotSystem, IEngineCallbacks } from './engine/BotSystem';
import { ManipulatorSystem } from './engine/ManipulatorSystem';
import { RoomSystem } from './engine/RoomSystem';

export class GameEngine {
  public state: GameState;
  
  // Callbacks
  private logCallback: ((logs: LogEntry[]) => void) | null = null;
  private creditsCallback: ((credits: number) => void) | null = null;
  private pausedChangeCallback: ((paused: boolean) => void) | null = null;
  private modalCallback: ((type: ModalType) => void) | null = null;
  private toastCallback: ((toast: Toast) => void) | null = null;

  // Logging performance
  private lastLogEmission: number = 0;
  private logsDirty: boolean = false;

  // Stack Trace Calibration
  private static stackOffset: number = 0;
  private static isCalibrated: boolean = false;

  constructor() {
    this.calibrateStack();
    this.state = GameStateManager.getInitialState();
    GameStateManager.loadGame(this.state);
    
    // Safety check: ensure array exists after load (double redundancy)
    if (!Array.isArray(this.state.flags.seenTutorials)) {
        this.state.flags.seenTutorials = [];
    }

    window.addEventListener('beforeunload', () => { this.saveGame(); });
    
    // expose modal trigger for subsystems (legacy fallback, prefer callback)
    (window as any).triggerModal = (type: ModalType) => {
        if(this.modalCallback) this.modalCallback(type);
    };
  }

  // --- ORCHESTRATION ---

  public update(manipulatorCode: string) {
      if (this.state.paused) return;
      
      this.state.tick++;
      
      // Pass this as IEngineCallbacks
      const cb: IEngineCallbacks = {
          log: (s, m, t) => this.log(s, m, t),
          showToast: (t, m, type) => this.showToast(t, m, type),
          save: () => this.saveGame(),
          emitLineChange: (id, l) => this.emitLineChange(id, l),
          getCallerLine: () => this.getCallerLine(),
          getRelativeLine: (raw) => this.getRelativeLine(raw),
          triggerModal: (type) => { if(this.modalCallback) this.modalCallback(type); }
      };

      // Run Systems
      RoomSystem.update(this.state, cb);
      PhysicsSystem.update(this.state, (id, x, y) => {
          window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id, x, y } }));
      });
      ManipulatorSystem.update(this.state, cb);
      BotSystem.update(this.state, cb);

      // AUTOMATIC PROGRESSION TRIGGER
      // If fuel delivered manually (Phase 3 complete) but Automation not started (Phase 4 pending)
      // Now requires 2 manual deliveries to trigger automation to ensure user understands the loop
      if (this.state.manualFuelDeposited >= 2 && !this.state.flags.automationStarted && this.state.bots.length > 0) {
          this.triggerAutomation(this.state.bots[0].id);
      }

      // Persist occasionally
      if (this.state.tick % 1800 === 0) { this.saveGame(); }
      
      // Flush logs periodically (throttle to ~4-5 times a second instead of 60)
      if (this.logsDirty && Date.now() - this.lastLogEmission > 200) {
          this.flushLogs();
      }
      
      this.handlePauseLogic();
  }

  private handlePauseLogic() {
      if (this.state.stepMode === 'PRIMING') { 
          this.state.stepMode = 'STEPPING'; 
          this.state.pauseRequested = true; 
      }
      if (this.state.pauseRequested) {
          const manIdle = this.state.manipulator.state === 'IDLE';
          const botsIdle = !this.state.bots.some(b => b.active && !b.crashed && (b.currentAction || b.actionQueue.length > 0));
          
          if (manIdle && botsIdle) {
              this.state.paused = true; 
              this.state.pauseRequested = false; 
              if (this.state.stepMode === 'STEPPING') { this.state.stepMode = 'NONE'; } 
              // Flush any pending logs before pausing
              this.flushLogs();
              if (this.pausedChangeCallback) this.pausedChangeCallback(true); 
          }
      }
  }

  // --- STATE MUTATORS (Public API) ---

  public saveGame() { GameStateManager.saveGame(this.state); }
  public saveSettings() { GameStateManager.saveSettings(this.state.settings); }
  public hasSave() { return GameStateManager.hasSave(); }
  public resetState() { 
      localStorage.removeItem('void_scripter_save_v15'); 
      this.state = GameStateManager.getInitialState(); 
      this.state.paused = true;
      if(this.creditsCallback) this.creditsCallback(this.state.credits);
      if(this.pausedChangeCallback) this.pausedChangeCallback(true);
  }

  public setPaused(p: boolean) {
      if(p) this.state.pauseRequested = true;
      else {
          this.state.paused = false;
          this.state.pauseRequested = false;
          this.state.stepMode = 'NONE';
          if(this.pausedChangeCallback) this.pausedChangeCallback(false);
      }
  }

  // --- INTERACTION ---

  public markTutorialSeen(tutorialId: string) {
      if (!this.state.flags.seenTutorials) {
          this.state.flags.seenTutorials = [];
      }
      
      if (!this.state.flags.seenTutorials.includes(tutorialId)) {
          this.state.flags.seenTutorials = [...this.state.flags.seenTutorials, tutorialId];
          this.saveGame();
      }
  }

  public markTutorialUnseen(tutorialId: string) {
      if (!this.state.flags.seenTutorials) return;
      
      const idx = this.state.flags.seenTutorials.indexOf(tutorialId);
      if (idx !== -1) {
          this.state.flags.seenTutorials.splice(idx, 1);
          // Need to clone to trigger React update in hooks
          this.state.flags.seenTutorials = [...this.state.flags.seenTutorials];
          this.saveGame();
      }
  }

  public inspectGenerator() {
      if (!this.state.flags.generatorInspected) {
          this.state.flags.generatorInspected = true;
          this.state.flags.editorUnlocked = true;
          this.saveGame();
          if (this.creditsCallback) this.creditsCallback(this.state.credits);
      }
  }

  public manualBotMove(id: string, dir: string) {
      const bot = this.state.bots.find(b => b.id === id);
      // Removed !bot.crashed check to allow emergency manual override
      if (bot && !bot.currentAction && bot.actionQueue.length === 0) {
          this.log(bot.name, `Manual: move('${dir}')`, 'user');
          bot.logs.push(`> Manual: move('${dir}')`);
          if(bot.logs.length > 50) bot.logs.shift();
          bot.actionQueue.push({ type: 'MOVE', payload: dir });
          this.saveGame();
      }
  }

  public manualBotAction(id: string, type: 'TAKE'|'DROP') {
      const bot = this.state.bots.find(b => b.id === id);
      // Removed !bot.crashed check to allow emergency manual override
      if (bot && !bot.currentAction && bot.actionQueue.length === 0) {
          this.log(bot.name, `Manual: ${type}`, 'user');
          bot.logs.push(`> Manual: ${type}`);
          if(bot.logs.length > 50) bot.logs.shift();
          
          // GENERATOR INTERACTION LOGIC
          // Check if bot is near the Generator tile (Index 1 of Engine Grid) and trying to Interact (TAKE)
          if (type === 'TAKE' && !this.state.flags.generatorInspected) {
             const generatorTile = this.state.engineGrid[1];
             if (generatorTile) {
                 const dx = bot.pos.x - generatorTile.x;
                 const dy = bot.pos.y - generatorTile.y;
                 const dist = Math.sqrt(dx*dx + dy*dy);
                 
                 // 30px interaction radius
                 if (dist < 30) { 
                     if(this.modalCallback) this.modalCallback('GENERATOR_DIAGNOSTIC'); 
                     return; 
                 }
             }
          }

          bot.actionQueue.push({ type });
          this.saveGame();
      }
  }

  // --- UPGRADES & UTILS ---

  public upgradeManipulator(type: 'RANGE'|'SPEED') {
      const man = this.state.manipulator;
      const level = type === 'RANGE' ? man.rangeLevel : man.speedLevel;
      const costs = type === 'RANGE' ? MANIPULATOR_UPGRADE_COSTS.RANGE : MANIPULATOR_UPGRADE_COSTS.SPEED;
      const cost = costs[level + 1];
      
      if (cost && this.state.credits >= cost) {
          this.state.credits -= cost;
          if (type === 'RANGE') man.rangeLevel++;
          else {
              man.speedLevel++;
              man.maxCooldown = Math.max(10, 60 - (man.speedLevel * 10));
          }
          this.log('System', `Manipulator ${type} Upgraded`);
          if(this.creditsCallback) this.creditsCallback(this.state.credits);
          this.saveGame();
      }
  }

  public upgradeBuffer(type: 'STACK') {
      const cost = BUFFER_UPGRADE_COSTS.STACK[this.state.bufferStackLevel + 1];
      if (cost && this.state.credits >= cost) {
          this.state.credits -= cost;
          this.state.bufferStackLevel++;
          this.log('System', `Buffer Stack Limit: ${BASE_BUFFER_STACK + this.state.bufferStackLevel * BUFFER_STACK_INC}`);
          if(this.creditsCallback) this.creditsCallback(this.state.credits);
          this.saveGame();
      }
  }

  public upgradeBot(id: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) {
          const cost = BOT_UPGRADE_COSTS.CARRY[bot.carryLevel + 1];
          if (cost && this.state.credits >= cost) {
              this.state.credits -= cost;
              bot.carryLevel++;
              this.log('System', `${bot.name} Carry Upgraded`);
              if(this.creditsCallback) this.creditsCallback(this.state.credits);
              this.saveGame();
          }
      }
  }

  public sellResourcesInCell(type: any, index: number) {
      let grid = this.state.bufferGrid;
      if (type === 'engine') grid = this.state.engineGrid;
      const cell = grid[index];
      if (cell && cell.items.length > 0) {
          cell.items = [];
          this.log('System', 'Incinerated.');
          this.saveGame();
      }
  }

  // AUTO ROTATE LOGIC for Conveyors
  private autoRotateConveyorNeighbors(grid: GridCell[], index: number, w: number, h: number) {
      const cell = grid[index];
      // Only runs if the newly built thing is a conveyor
      if (!cell.building || cell.building.type !== 'CONVEYOR') return;

      const getIdx = (c: number, r: number) => {
          if (c < 0 || c >= w || r < 0 || r >= h) return -1;
          return r * w + c;
      };

      const cx = index % w;
      const cy = Math.floor(index / w);

      // Directions neighbors need to point to connect to us
      const neighbors = [
          { dir: 'down', idx: getIdx(cx, cy - 1) },  // Top neighbor (y-1) needs to point DOWN to hit us (y)
          { dir: 'up', idx: getIdx(cx, cy + 1) },    // Bottom neighbor (y+1) needs to point UP to hit us (y)
          { dir: 'right', idx: getIdx(cx - 1, cy) }, // Left neighbor (x-1) needs to point RIGHT to hit us (x)
          { dir: 'left', idx: getIdx(cx + 1, cy) }   // Right neighbor (x+1) needs to point LEFT to hit us (x)
      ];

      neighbors.forEach(n => {
          if (n.idx === -1) return;
          const nbCell = grid[n.idx];
          
          if (nbCell.building && nbCell.building.type === 'CONVEYOR') {
              const currDir = nbCell.building.direction || 'right';
              if (currDir === n.dir) return;

              const nx = n.idx % w;
              const ny = Math.floor(n.idx / w);
              
              let targetIdx = -1;
              if (currDir === 'up') targetIdx = getIdx(nx, ny - 1);
              else if (currDir === 'down') targetIdx = getIdx(nx, ny + 1);
              else if (currDir === 'left') targetIdx = getIdx(nx - 1, ny);
              else if (currDir === 'right') targetIdx = getIdx(nx + 1, ny);

              let hasTail = false;
              if (targetIdx !== -1) {
                  const targetCell = grid[targetIdx];
                  if (targetCell && targetCell.building) {
                      hasTail = true;
                  }
              }

              if (!hasTail) {
                  nbCell.building.direction = n.dir as any;
              }
          }
      });
  }

  public constructBuilding(gridType: string, index: number, buildingType: 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB', direction?: 'up' | 'down' | 'left' | 'right') {
      let grid = this.state.storageGrid;
      let w = STORAGE_COLS;
      let h = STORAGE_ROWS;

      if (gridType === 'quarters') { grid = this.state.quartersGrid; w = QUARTERS_COLS; h = QUARTERS_ROWS; }
      if (gridType === 'lab') { grid = this.state.labGrid; w = LAB_COLS; h = LAB_ROWS; }
      if (gridType === 'mining') { grid = this.state.miningGrid; w = MINING_COLS; h = MINING_ROWS; }
      if (gridType === 'hallway') { grid = this.state.hallwayGrid; w = HALLWAY_LENGTH_TILES; h = HALLWAY_WIDTH_TILES; }

      const cell = grid[index];
      if (!cell || cell.building) return;

      const items = [...cell.items];
      
      const checkCost = (costs: Record<string, number>) => {
          for (const [type, amt] of Object.entries(costs)) {
              const count = items.filter(i => i.type === type).length;
              if (count < amt) return false;
          }
          return true;
      };

      const consumeCost = (costs: Record<string, number>) => {
          let newItems = [...cell.items];
          for (const [type, amt] of Object.entries(costs)) {
              let needed = amt;
              newItems = newItems.filter(i => {
                  if (i.type === type && needed > 0) { needed--; return false; }
                  return true;
              });
          }
          cell.items = newItems;
      };

      if (buildingType === 'CONVEYOR') {
          if (checkCost(BUILDING_COSTS.CONVEYOR)) {
              consumeCost(BUILDING_COSTS.CONVEYOR);
              cell.building = { 
                  type: 'CONVEYOR', 
                  status: 'IDLE', 
                  inventory: [], 
                  output: [], 
                  progress: 0,
                  direction: direction || 'right',
                  holding: null
              };
              this.autoRotateConveyorNeighbors(grid, index, w, h);
              this.log('Construction', 'Conveyor Belt Deployed', 'system');
              this.saveGame();
          }
      } else if (buildingType === 'SMELTERY') {
          if (checkCost(BUILDING_COSTS.SMELTERY)) {
              consumeCost(BUILDING_COSTS.SMELTERY);
              cell.building = { type: 'SMELTERY', status: 'IDLE', inventory: [], output: [], progress: 0 };
              this.log('Construction', 'Smeltery Built', 'system');
              this.saveGame();
          }
      } else if (buildingType === 'ASSEMBLER') {
          if (checkCost(BUILDING_COSTS.ASSEMBLER)) {
              consumeCost(BUILDING_COSTS.ASSEMBLER);
              cell.building = { type: 'ASSEMBLER', status: 'IDLE', inventory: [], output: [], progress: 0, recipe: undefined };
              this.log('Construction', 'Assembler Built', 'system');
              this.saveGame();
          }
      } else if (buildingType === 'CHEST') {
          if (checkCost(BUILDING_COSTS.CHEST)) {
              consumeCost(BUILDING_COSTS.CHEST);
              cell.building = { type: 'CHEST', status: 'IDLE', inventory: [], output: [], progress: 0 };
              this.log('Construction', 'Storage Chest Built', 'system');
              this.saveGame();
          }
      } else if (buildingType === 'LAB') {
          if (checkCost(BUILDING_COSTS.LAB)) {
              consumeCost(BUILDING_COSTS.LAB);
              cell.building = { type: 'LAB', status: 'IDLE', inventory: [], output: [], progress: 0 };
              this.log('Construction', 'Research Lab Built', 'system');
              this.saveGame();
          }
      }
  }

  public demolishBuilding(gridType: string, index: number) {
      let grid = this.state.storageGrid;
      if (gridType === 'quarters') grid = this.state.quartersGrid;
      if (gridType === 'lab') grid = this.state.labGrid;
      if (gridType === 'mining') grid = this.state.miningGrid;
      if (gridType === 'hallway') grid = this.state.hallwayGrid;
      if (gridType === 'buffer') grid = this.state.bufferGrid;

      const cell = grid[index];
      if (cell && cell.building) {
          // Refund contents to floor
          if (cell.building.inventory) cell.items.push(...cell.building.inventory);
          if (cell.building.output) cell.items.push(...cell.building.output);
          if (cell.building.holding) cell.items.push(cell.building.holding);
          
          cell.building = undefined;
          this.log('Construction', 'Building Demolished', 'system');
          this.saveGame();
      }
  }

  public rotateConveyor(gridType: string, index: number, dir: 'up' | 'down' | 'left' | 'right') {
      let grid = this.state.storageGrid;
      if (gridType === 'quarters') grid = this.state.quartersGrid;
      if (gridType === 'lab') grid = this.state.labGrid;
      if (gridType === 'mining') grid = this.state.miningGrid;
      if (gridType === 'hallway') grid = this.state.hallwayGrid;
      if (gridType === 'buffer') grid = this.state.bufferGrid;

      const cell = grid[index];
      if (cell && cell.building && cell.building.type === 'CONVEYOR') {
          cell.building.direction = dir;
          this.saveGame();
      }
  }
  
  public setBuildingRecipe(gridType: string, index: number, recipeId: string) {
      let grid = this.state.storageGrid;
      if (gridType === 'quarters') grid = this.state.quartersGrid;
      if (gridType === 'lab') grid = this.state.labGrid;
      if (gridType === 'mining') grid = this.state.miningGrid;
      if (gridType === 'hallway') grid = this.state.hallwayGrid;
      
      const cell = grid[index];
      if (cell && cell.building && cell.building.type === 'ASSEMBLER') {
          cell.building.recipe = recipeId;
          this.log('System', `Assembler recipe set to ${recipeId}`, 'info');
          this.saveGame();
      }
  }

  public triggerBotExecution(id: string, code?: string, lineOffset?: number) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) {
          if(code && lineOffset !== undefined) {
              // Run Selection Mode: Use override code, DO NOT persist to storage
              bot.overrideCode = code;
          } else if(code) { 
              // Full Update Mode: Persist
              bot.code = code; 
              bot.draftCode = code; 
              bot.overrideCode = undefined;
          } else {
              // Normal Run Mode
              bot.overrideCode = undefined;
          }
          
          bot.active = true;
          bot.triggerOnce = true;
          bot.crashed = false;
          bot.runId++;
          bot.isRunning = false;
          bot.executionLineOffset = lineOffset || 0; // Store the offset
      }
  }

  public hardStopBot(id: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) {
          // SMART HALT LOGIC
          bot.active = false; // Stop new triggers
          bot.loop = false;   // Stop loop
          bot.rollbackActive = false;
          bot.runId++; // Invalidates ANY waiting promises in APIFactory
          bot.overrideCode = undefined; // Clear any temp code
          
          // Clear the pending queue so no NEW actions start
          // We reject them so they don't hang
          if (bot.actionQueue.length > 0) {
              bot.actionQueue.forEach(a => a.reject?.("Execution Halted"));
              bot.actionQueue = [];
          }

          // CRITICAL: We do NOT clear `currentAction` or set `isRunning = false` immediately if busy.
          // This allows the current visual action (e.g. MOVE) to finish reaching its target tile.
          // Once it resolves, the script will try to run the NEXT line.
          // The next API call will fail the `runId` check (in APIFactory), throwing 'EXIT_THREAD'.
          // This ensures clean exit without getting stuck between tiles.
          
          // Only force reset if IDLE to update UI immediately
          if (!bot.currentAction) {
              bot.isRunning = false;
          }

          this.log(bot.name, 'Execution Halted (Finishing current action...)', 'system');
          this.saveGame();
      }
  }

  public updateBotCode(id: string, code: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { 
          bot.code = code; 
          bot.draftCode = code; 
          bot.crashed = false; 
          bot.failureCount = 0; 
          bot.actionQueue = []; 
          bot.currentAction = null; 
          bot.runId++; 
          bot.executionLineOffset = 0; // Reset offset on full update
          bot.overrideCode = undefined;
          this.saveGame(); 
      }
  }

  public updateManipulatorCode(code: string) {
      this.state.manipulatorCode = code; 
      this.state.manipulatorDraftCode = code;
      this.state.manipulator.crashed = false; 
      this.state.manipulator.runId++; 
      this.saveGame();
  }

  public updateGlobalCode(code: string) {
      this.state.globalCode = code; 
      this.state.globalDraftCode = code;
      this.state.bots.forEach(b => b.runId++); 
      this.state.manipulator.runId++; 
      this.saveGame();
  }

  // --- DRAFT UPDATES (Auto-save without deploy) ---
  public updateBotDraft(id: string, code: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { bot.draftCode = code; }
  }

  public updateManipulatorDraft(code: string) {
      this.state.manipulatorDraftCode = code;
  }

  public updateGlobalDraft(code: string) {
      this.state.globalDraftCode = code;
  }

  public toggleBotActive(id: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { 
          bot.active = !bot.active; 
          bot.actionQueue = []; 
          if(bot.active) { 
              bot.crashed = false; 
              bot.runId++; 
              bot.currentAction = null; 
              bot.executionLineOffset = 0; 
              bot.overrideCode = undefined; // Reset override on manual toggle
          }
          this.saveGame();
      }
  }

  public setBotLoop(id: string, loop: boolean) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { 
          bot.loop = loop;
          // IMPORTANT: If turning loop OFF, and bot is NOT currently processing code/actions,
          // instantly turn off 'active' state to unlock the UI. 
          // Otherwise, it stays 'active' (waiting) indefinitely until manually toggled.
          if (!loop && !bot.isRunning && bot.actionQueue.length ===0 && !bot.currentAction) {
              bot.active = false;
          }
          this.saveGame(); 
      }
  }

  public setBotRollback(id: string, enabled: boolean) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { bot.rollback = enabled; this.saveGame(); }
  }

  public renameBot(id: string, name: string) {
      const bot = this.state.bots.find(b => b.id === id);
      if(bot) { bot.name = name; this.saveGame(); }
  }

  public triggerAutomation(id: string) {
      if (this.state.flags.automationStarted) return;
      const bot = this.state.bots.find(b => b.id === id);
      if (bot) {
          this.state.flags.automationStarted = true;
          this.state.flags.firstBotFound = true;
          
          // Switch to template code based on experience
          const template = this.state.flags.experiencedMode ? AUTOMATION_READY_CODE_EXP : AUTOMATION_READY_CODE_RECRUIT;
          bot.code = template;
          bot.draftCode = template;

          bot.active = false; 
          bot.loop = false; 
          bot.runId++;
          
          this.saveGame();
          window.dispatchEvent(new CustomEvent('bot-discovered', { detail: { id: bot.id } }));
      }
  }

  public buyBot() { this.log('System', 'Offline.', 'error'); }
  public resumeEntity(id: string) { /* Simplified reset logic if needed */ }
  
  public chooseTutorial(exp: boolean) {
      const template = exp ? DEFAULT_BOT_CODE_EXP : DEFAULT_BOT_CODE_RECRUIT;
      if(this.state.bots[0]) {
          this.state.bots[0].code = template;
          this.state.bots[0].draftCode = template;
      }
      this.state.flags.experiencedMode = exp;
      this.state.flags.showTutorialBasics = !exp;
      
      // Update Global Lib based on difficulty
      const globalTemplate = exp ? DEFAULT_GLOBAL_CODE_EXP : DEFAULT_GLOBAL_CODE_RECRUIT;
      this.state.globalCode = globalTemplate;
      this.state.globalDraftCode = globalTemplate;

      if (exp) {
          // --- EXPERIENCED START SETUP ---
          // Full Fuel
          this.state.fuel = this.state.maxFuel;
          
          // Unlock Progression
          this.state.flags.editorUnlocked = true;
          this.state.flags.generatorInspected = true;
          this.state.flags.carboniteHarvested = true;
          this.state.flags.carboniteDelivered = true;
          this.state.flags.firstBotFound = true;
          this.state.flags.automationStarted = true;
          this.state.flags.storageUnlocked = true;
          this.state.flags.introSequenceComplete = true; // Skip Terminal Sequence
          
          // Working Manipulator
          this.state.manipulatorCode = DEFAULT_MANIPULATOR_CODE;
          this.state.manipulatorDraftCode = DEFAULT_MANIPULATOR_CODE;
          this.state.manipulator.runId++; 

          // Open Storage Bays
          const unlock = (g: any[]) => g.forEach(c => c.unlocked = true);
          unlock(this.state.storageGrid);
          unlock(this.state.quartersGrid);
          unlock(this.state.labGrid);
          unlock(this.state.miningGrid);

          // 1. Spawn Unit-Beta (Same as RoomSystem unlock logic)
          const miningSpawn = this.state.miningGrid[5];
          if (miningSpawn && !this.state.bots.some(b => b.id === 'bot-beta')) {
                const UNIT_BETA_CODE = `
await findAndGrab(bot, [{ type: ItemType.CARBONITE, count: 2 }])
await bot.drop();

await findAndGrab(bot, [{ type: ItemType.IRON, count: 5 }])
await bot.drop();
await bot.build(BuildingType.SMELTERY)
await findAndGrab(bot, [{ type: ItemType.COPPER, count: 5 }])
await bot.drop();
                `.trim();

                const newBot: Bot = { 
                    id: `bot-beta`, name: `Unit-Beta`, color: '#3b82f6', 
                    pos: { x: miningSpawn.x, y: miningSpawn.y }, 
                    targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, 
                    holding: [], speed: 2.0, efficiency: 1, active: false, loop: false, triggerOnce: false, 
                    code: UNIT_BETA_CODE, draftCode: UNIT_BETA_CODE, logs: [], lastExecutionTime: 0, crashed: false, 
                    carryLevel: 0, failureCount: 0, runId: 0, isRunning: false,
                    rollback: false, rollbackActive: false, moveHistory: []
                };
                this.state.bots.push(newBot);
          }

          // 2. Spawn Manuscript Chest (Quarters [0] => Index 0)
          const targetCell = this.state.quartersGrid[0];
          if (targetCell && !targetCell.items.some(i => i.type === ResourceType.CHEST) && !this.state.flags.manuscriptFound) {
                targetCell.items.push({ type: ResourceType.CHEST, value: 0, id: 'manuscript-chest' });
          }
      }

      this.saveGame();
  }
  public completeTutorial() { this.state.flags.tutorialComplete = true; this.saveGame(); }
  public stepAction() { this.state.paused = false; this.state.pauseRequested = false; this.state.stepMode = 'PRIMING'; }

  // --- HELPERS (Callbacks) ---

  public setLogCallback(cb: any) { this.logCallback = cb; }
  public setCreditsCallback(cb: any) { this.creditsCallback = cb; }
  public setPausedChangeCallback(cb: any) { this.pausedChangeCallback = cb; }
  public setModalCallback(cb: any) { this.modalCallback = cb; }
  public setToastCallback(cb: any) { this.toastCallback = cb; }
  public clearLogs() { this.state.logs = []; if(this.logCallback) this.logCallback([]); }

  private log(source: string, message: string, type: 'info'|'error'|'user'|'system' = 'info') {
      const entry: LogEntry = { id: Math.random().toString(36).substr(2, 9), source, message, type, timestamp: Date.now(), count: 1 };
      const last = this.state.logs[this.state.logs.length - 1];
      if (last && last.source === source && last.message === message && last.type === type) { last.count++; last.timestamp = Date.now(); } else { this.state.logs.push(entry); if (this.state.logs.length > 100) this.state.logs.shift(); }
      
      this.logsDirty = true;
      if (this.state.paused) {
          this.flushLogs();
      }
  }

  private flushLogs() {
      if (this.logsDirty && this.logCallback) {
          this.logCallback(this.state.logs);
          this.logsDirty = false;
          this.lastLogEmission = Date.now();
      }
  }

  public showToast(title: string, message: string, type: 'mission'|'error'|'info') {
      if (this.toastCallback) this.toastCallback({ id: Math.random().toString(), title, message, type, timestamp: Date.now() });
  }

  public runBotWithOverrides(id: string, code: string, lineOffset?: number) { this.triggerBotExecution(id, code, lineOffset); }

  // --- CALIBRATION ---
  private calibrateStack() {
      if (GameEngine.isCalibrated) return;
      try {
          const testBody = `"use strict";\n\n\nthrow new Error("calibrate");`;
          const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
          const func = new AsyncFunction(testBody);
          func().catch((e: Error) => {
              const stack = e.stack || '';
              const lines = stack.split('\n');
              for (const line of lines) {
                  const match = line.match(/(?:<anonymous>|eval|Function):(\d+):/);
                  if (match && match[1]) {
                      GameEngine.stackOffset = parseInt(match[1], 10) - 4; 
                      GameEngine.isCalibrated = true;
                      return;
                  }
              }
          });
      } catch (e) { console.warn("Calibration failed", e); }
  }

  private getCallerLine(): number {
      try { throw new Error(); } catch (e: any) {
          const lines = (e.stack || '').split('\n');
          // Global lines count used to offset and find user code
          const globalLines = this.state.globalCode ? this.state.globalCode.split('\n').length : 0;
          
          for (const line of lines) {
              const match = line.match(/(?:<anonymous>|eval|Function):(\d+):/);
              if (match && match[1]) {
                  const raw = parseInt(match[1], 10);
                  
                  // Check if this line belongs to the User Bot Code (not Global Lib)
                  // Equation: RelativeBotLine = Raw - Offset - Preamble(2) - GlobalLines
                  const rel = (raw - GameEngine.stackOffset) - (2 + globalLines);
                  
                  // If rel >= 0, we found the bot script frame. Return raw line so emitLineChange can process it.
                  if (rel >= 0) return raw;
              }
          }
      }
      return -1;
  }

  private getRelativeLine(raw: number): number {
      if (!GameEngine.isCalibrated) this.calibrateStack();
      const globalLines = this.state.globalCode ? this.state.globalCode.split('\n').length : 0;
      return (raw - GameEngine.stackOffset) - (2 + globalLines);
  }

  private emitLineChange(id: string, line: number) {
      if (line >= 0) {
          const bot = this.state.bots.find(b => b.id === id);
          // Apply execution offset if present (e.g. from running selection)
          const finalLine = line + (bot?.executionLineOffset || 0);
          window.dispatchEvent(new CustomEvent('bot-line-change', { detail: { botId: id, line: finalLine } }));
      }
  }
}
