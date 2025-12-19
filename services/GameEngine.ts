
import { 
  GameState, 
  Resource, 
  ResourceType, 
  Bot, 
  GridCell, 
  LogEntry, 
  Item,
  BackgroundStar,
  Particle,
  BotAction,
  ModalType,
  Door,
  Manipulator,
  Toast
} from '../types';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  CELL_SIZE,
  RESOURCE_VALUES,
  RESOURCE_COLORS,
  RESOURCE_FUEL_VALUES,
  DEFAULT_BOT_CODE_RECRUIT,
  DEFAULT_BOT_CODE_EXP,
  DEFAULT_MANIPULATOR_CODE,
  BROKEN_MANIPULATOR_CODE,
  EXPERIENCED_MANIPULATOR_CODE,
  DEFAULT_GLOBAL_CODE,
  SHIP_NOSE_X,
  SHIP_CENTER_Y,
  BUFFER_START_X,
  BUFFER_START_Y,
  BUFFER_ROWS,
  BUFFER_COLS,
  ENGINE_START_X,
  ENGINE_START_Y,
  ENGINE_ROWS,
  ENGINE_COLS,
  HALLWAY_START_X,
  HALLWAY_START_Y,
  HALLWAY_LENGTH_TILES,
  HALLWAY_WIDTH_TILES,
  STORAGE_START_X,
  STORAGE_START_Y,
  STORAGE_ROWS,
  STORAGE_COLS,
  MANIPULATOR_UPGRADE_COSTS,
  BUFFER_UPGRADE_COSTS,
  BOT_UPGRADE_COSTS,
  BASE_BUFFER_STACK,
  BUFFER_STACK_INC,
  MAX_FUEL_CAPACITY,
  FUEL_CONSUMPTION_RATE,
  FUEL_PER_COAL,
  BASE_STACK_LIMIT,
  STACK_LIMIT_INC,
  BASE_BOT_CAPACITY,
  BOT_CAPACITY_INC,
  MAX_BOT_QUEUE,
  BUFFER_GRID_WIDTH,
  BUFFER_GRID_HEIGHT,
  ENGINE_GRID_WIDTH,
  ENGINE_GRID_HEIGHT,
  HALLWAY_GRID_WIDTH,
  HALLWAY_GRID_HEIGHT,
  STORAGE_GRID_WIDTH,
  STORAGE_GRID_HEIGHT,
  INITIAL_FUEL
} from '../constants';
import { CodeExecutor } from './CodeExecutor';

const SAVE_KEY = 'void_scripter_save_v14';

export class GameEngine {
  public state: GameState;
  private lastTime: number = 0;
  private logCallback: ((logs: LogEntry[]) => void) | null = null;
  private creditsCallback: ((credits: number) => void) | null = null;
  private pausedChangeCallback: ((paused: boolean) => void) | null = null;
  private modalCallback: ((type: ModalType) => void) | null = null;
  private toastCallback: ((toast: Toast) => void) | null = null;
  
  private lastFuelWarningTick: number = 0;

  // Calibration for Stack Traces
  private static STACK_OFFSET = 0;
  private static CALIBRATED = false;

  constructor() {
    this.calibrateStackOffset();
    this.state = this.getInitialState();
    this.loadGame();
    
    // Auto-save on close (Disabled for debug)
    window.addEventListener('beforeunload', () => {
       this.saveGame();
    });
  }

  private calibrateStackOffset() {
     if (GameEngine.CALIBRATED) return;

     try {
        const f = new Function(`"use strict";\nthrow new Error();`);
        f();
     } catch (e: any) {
        const stack = e.stack || '';
        const lines = stack.split('\n');
        for (const line of lines) {
             const match = line.match(/(?:<anonymous>|eval|Function):(\d+):\d+/);
             if (match && match[1]) {
                 const lineNo = parseInt(match[1], 10);
                 GameEngine.STACK_OFFSET = lineNo - 2;
                 GameEngine.CALIBRATED = true;
                 console.log(`[System] Stack Trace Calibrated. Offset: ${GameEngine.STACK_OFFSET}`);
                 return;
             }
        }
     }
     GameEngine.CALIBRATED = true;
     GameEngine.STACK_OFFSET = 0;
  }

  private getInitialState(): GameState {
    const stars: BackgroundStar[] = [];
    for(let i=0; i<300; i++) {
      stars.push({
        x: Math.random() * 4000 - 1000,
        y: Math.random() * 3000 - 1000,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 3 + 0.2,
        opacity: Math.random()
      });
    }

    const manipPos = { x: SHIP_NOSE_X, y: SHIP_CENTER_Y };
    
    // Create initial Rooms
    const engineGrid = this.createGrid(ENGINE_COLS, ENGINE_ROWS, ENGINE_START_X, ENGINE_START_Y, false);
    const bufferGrid = this.createGrid(BUFFER_COLS, BUFFER_ROWS, BUFFER_START_X, BUFFER_START_Y, true); 
    const hallwayGrid = this.createGrid(HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES, HALLWAY_START_X, HALLWAY_START_Y, false);
    
    // Unlock the entire right-most column of the Hallway (closest to Buffer)
    for (let y = 0; y < HALLWAY_WIDTH_TILES; y++) {
        const idx = (y + 1) * HALLWAY_LENGTH_TILES - 1;
        if (hallwayGrid[idx]) hallwayGrid[idx].unlocked = true;
    }

    const storageGrid = this.createGrid(STORAGE_COLS, STORAGE_ROWS, STORAGE_START_X, STORAGE_START_Y, false);

    // Create Doors
    const doors: Door[] = [
      // 1. Buffer <-> Hallway
      {
        id: 'door-buffer-hall',
        x: BUFFER_START_X,
        y: BUFFER_START_Y + (BUFFER_GRID_HEIGHT/2),
        width: 6, // Thickness
        height: BUFFER_GRID_HEIGHT,
        vertical: true,
        openFactor: 0
      },
      // 2. Hallway <-> Engine
      {
        id: 'door-hall-engine',
        x: ENGINE_START_X + ENGINE_GRID_WIDTH,
        y: ENGINE_START_Y + (ENGINE_GRID_HEIGHT/2),
        width: 6,
        height: ENGINE_GRID_HEIGHT,
        vertical: true,
        openFactor: 0
      }
    ];

    // Pre-spawn resources so the map isn't empty
    const initialResources: Resource[] = [];
    for(let i=0; i<50; i++) {
        const rand = Math.random();
        let type = ResourceType.TRASH;
        if (rand > 0.95) type = ResourceType.GOLD;
        else if (rand > 0.88) type = ResourceType.COPPER;
        else if (rand > 0.75) type = ResourceType.ICE;
        else if (rand > 0.35) type = ResourceType.CARBONITE; // Increased Carbonite spawn
        else if (rand > 0.15) type = ResourceType.IRON;
        
        // Random position around the ship (avoiding the immediate center heavily)
        const x = Math.random() * 2000 - 500;
        const y = Math.random() * 1600 - 400;
        
        // Simple exclusion zone around the main ship body to prevent spawning inside
        if (x > ENGINE_START_X - 100 && x < SHIP_NOSE_X + 100 && y > STORAGE_START_Y - 100 && y < ENGINE_START_Y + ENGINE_GRID_HEIGHT + 100) {
            continue;
        }

        initialResources.push({
          id: `init-res-${i}`,
          type,
          value: RESOURCE_VALUES[type],
          pos: { x, y },
          driftSpeed: 1 + Math.random() * 2,
          radius: 12, 
        });
    }

    return {
      credits: 0,
      fuel: INITIAL_FUEL, 
      maxFuel: MAX_FUEL_CAPACITY,
      resources: initialResources,
      backgroundStars: stars,
      particles: [],
      bufferGrid: bufferGrid, 
      engineGrid: engineGrid,
      hallwayGrid: hallwayGrid,
      storageGrid: storageGrid,
      doors: doors,
      manipulator: {
        id: 'arm-01',
        pos: manipPos,
        rangeLevel: 0,
        speedLevel: 0,
        cooldown: 0,
        maxCooldown: 60,
        holding: null,
        targetResourceId: null,
        armPos: { ...manipPos },
        targetPos: { ...manipPos },
        state: 'IDLE',
        crashed: false,
        isRunning: false,
        runId: 0
      },
      // Initially set to BROKEN (will be fixed if user selects "Experienced")
      manipulatorCode: BROKEN_MANIPULATOR_CODE,
      globalCode: DEFAULT_GLOBAL_CODE,
      bots: [], 
      logs: [],
      tick: 0,
      stackLevel: 0,
      bufferStackLevel: 0,
      
      resourcesMined: 0,
      flags: {
        firstBotFound: false,
        hallwayUnlocked: false,
        storageUnlocked: false,
        tutorialComplete: false,
        showTutorialBasics: false,
        experiencedMode: false,
      },
      
      fuelEvent: null,

      paused: false,
      pauseRequested: false,
      stepMode: 'NONE'
    };
  }

  private createGrid(w: number, h: number, offsetX: number, offsetY: number, isUnlocked: boolean): GridCell[] {
    const grid: GridCell[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        grid.push({
          x: offsetX + x * CELL_SIZE + (CELL_SIZE/2),
          y: offsetY + y * CELL_SIZE + (CELL_SIZE/2),
          items: [],
          unlocked: isUnlocked
        });
      }
    }
    return grid;
  }

  private log(source: string, message: string, type: 'info' | 'error' | 'system' | 'user' = 'info') {
    const entry: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      source,
      message,
      type,
      timestamp: Date.now(),
      count: 1
    };

    const last = this.state.logs[this.state.logs.length - 1];
    if (last && last.source === source && last.message === message && last.type === type) {
        last.count++;
        last.timestamp = Date.now();
    } else {
        this.state.logs.push(entry);
        if (this.state.logs.length > 100) this.state.logs.shift(); 
    }

    if (this.logCallback) this.logCallback(this.state.logs);
  }
  
  private showToast(title: string, message: string, type: 'mission' | 'error' | 'info') {
      if (this.toastCallback) {
          this.toastCallback({
              id: Math.random().toString(36),
              title,
              message,
              type,
              timestamp: Date.now()
          });
      }
  }

  private addToBuffer(item: Item): boolean {
    const maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC);

    // 1. Try merge
    for (const cell of this.state.bufferGrid) {
      if (cell.items.length > 0) {
        const topItem = cell.items[cell.items.length - 1];
        if (topItem.type === item.type) {
          topItem.count += item.count;
          return true;
        }
      }
    }

    // 2. Try Place new
    for (const cell of this.state.bufferGrid) {
        if (cell.items.length < maxStack) {
            cell.items.push(item);
            return true;
        }
    }

    return false;
  }

  // --- Persistence ---

  private saveGame() {
    // Saves disabled for debugging reasons as requested
    return;
  }

  private loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      
      let jsonStr = '';
      try {
          jsonStr = atob(raw);
      } catch (e) {
          console.warn("Could not decode save file, trying plain JSON");
          jsonStr = raw;
      }

      const data = JSON.parse(jsonStr);

      if (data.credits !== undefined) this.state.credits = data.credits;
      if (data.fuel !== undefined) this.state.fuel = data.fuel;
      if (data.stackLevel !== undefined) this.state.stackLevel = data.stackLevel;
      if (data.bufferStackLevel !== undefined) this.state.bufferStackLevel = data.bufferStackLevel;
      if (data.manipulatorCode) this.state.manipulatorCode = data.manipulatorCode;
      if (data.globalCode) this.state.globalCode = data.globalCode;
      if (data.fuelEvent) this.state.fuelEvent = data.fuelEvent;
      
      if (data.resourcesMined !== undefined) this.state.resourcesMined = data.resourcesMined;
      if (data.flags) {
         this.state.flags = {
             firstBotFound: data.flags.firstBotFound ?? false,
             hallwayUnlocked: data.flags.hallwayUnlocked ?? false,
             storageUnlocked: data.flags.storageUnlocked ?? false,
             tutorialComplete: data.flags.tutorialComplete ?? false,
             showTutorialBasics: data.flags.showTutorialBasics ?? false,
             experiencedMode: data.flags.experiencedMode ?? false,
         };
      }

      if (data.manipulatorLevels) {
        this.state.manipulator.rangeLevel = data.manipulatorLevels.range || 0;
        this.state.manipulator.speedLevel = data.manipulatorLevels.speed || 0;
        this.state.manipulator.maxCooldown = Math.max(10, 60 - (this.state.manipulator.speedLevel * 10));
      }

      // Load Grids
      const loadGrid = (target: GridCell[], source: any[]) => {
          if (!source) return;
          for (let i = 0; i < Math.min(target.length, source.length); i++) {
              target[i].items = source[i].items || [];
              target[i].unlocked = source[i].unlocked;
          }
      };

      if (data.grids) {
          loadGrid(this.state.bufferGrid, data.grids.buffer);
          loadGrid(this.state.engineGrid, data.grids.engine);
          loadGrid(this.state.hallwayGrid, data.grids.hallway);
          loadGrid(this.state.storageGrid, data.grids.storage);
      } else {
          // Legacy support (fall back to logic inference if grid state missing)
          if (this.state.flags.hallwayUnlocked) {
             this.state.hallwayGrid.forEach(c => c.unlocked = true);
             this.state.engineGrid.forEach(c => c.unlocked = true);
          }
          if (this.state.flags.storageUnlocked) {
             this.state.storageGrid.forEach(c => c.unlocked = true);
          }
      }

      // Load Resources
      if (data.resources && Array.isArray(data.resources)) {
          this.state.resources = data.resources;
      }

      if (data.bots && Array.isArray(data.bots)) {
        this.state.bots = data.bots.map((b: any) => ({
          id: b.id,
          name: b.name,
          color: b.color,
          // Load specific position or default to buffer
          pos: b.pos || { x: BUFFER_START_X + (CELL_SIZE * 0.5), y: BUFFER_START_Y + (CELL_SIZE * 0.5) }, 
          targetPos: null,
          actionQueue: [],
          currentAction: null,
          holding: b.holding && Array.isArray(b.holding) ? b.holding : [], 
          speed: 2,
          efficiency: 1,
          active: b.active,
          loop: b.loop || false, 
          triggerOnce: false,
          code: b.code,
          logs: [],
          lastExecutionTime: 0,
          crashed: false,
          carryLevel: b.carryLevel || 0,
          failureCount: 0,
          runId: 0,
          isRunning: false
        }));
      }

    } catch (e) {
      console.error('Load Failed', e);
    }
  }

  // --- External Control ---
  
  public resetSave() {
    if (confirm("Are you sure you want to delete your save file and restart?")) {
        localStorage.removeItem(SAVE_KEY);
        window.location.reload();
    }
  }

  public chooseTutorial(experienced: boolean) {
      if (experienced) {
          // EXPERIENCED: No hand-holding, code is empty
          this.state.manipulatorCode = EXPERIENCED_MANIPULATOR_CODE;
          this.state.manipulator.crashed = false;
          this.state.manipulator.errorMessage = undefined;
          this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1;
          this.state.manipulator.isRunning = false;
          // Ensure manipulator physical state is reset
          this.state.manipulator.state = 'IDLE';
          this.state.manipulator.cooldown = 0;
          
          this.log('System', 'Standard protocols loaded. Manipulator online.');
          this.state.flags.showTutorialBasics = false;
          this.state.flags.experiencedMode = true;
          
          this.showToast("Mission Update", "Write a control script for the Manipulator to harvest resources.", 'mission');
      } else {
          // RECRUIT: Broken code to fix
          this.state.manipulatorCode = BROKEN_MANIPULATOR_CODE;
          this.log('System', 'CRITICAL ERROR: Manipulator script corrupted.', 'error');
          this.state.flags.showTutorialBasics = true;
          this.state.flags.experiencedMode = false;
          
          this.showToast("Mission Update", "Fix the syntax errors in the Manipulator code to reboot the system.", 'mission');
      }
      this.state.flags.tutorialComplete = true;
      this.saveGame();
  }

  public setPaused(shouldPause: boolean) {
    if (shouldPause) {
       this.state.pauseRequested = true;
    } else {
       this.state.paused = false;
       this.state.pauseRequested = false;
       this.state.stepMode = 'NONE';
    }
  }

  public stepAction() {
    this.state.paused = false;
    this.state.pauseRequested = false; 
    this.state.stepMode = 'PRIMING';
  }

  public setLogCallback(cb: (logs: LogEntry[]) => void) {
    this.logCallback = cb;
  }
  
  public setCreditsCallback(cb: (credits: number) => void) {
    this.creditsCallback = cb;
  }

  public setPausedChangeCallback(cb: (paused: boolean) => void) {
    this.pausedChangeCallback = cb;
  }

  public setModalCallback(cb: (type: ModalType) => void) {
    this.modalCallback = cb;
  }
  
  public setToastCallback(cb: (toast: Toast) => void) {
      this.toastCallback = cb;
  }

  public updateBotCode(botId: string, code: string) {
    const bot = this.state.bots.find(b => b.id === botId);
    if (bot) {
      bot.code = code;
      bot.crashed = false; 
      bot.errorMessage = undefined;
      bot.failureCount = 0;
      bot.actionQueue = []; 
      bot.currentAction = null;
      bot.targetPos = null;
      bot.currentLine = undefined;
      bot.runId = (bot.runId || 0) + 1;
      bot.isRunning = false;
      this.saveGame();
    }
  }

  public renameBot(botId: string, newName: string) {
     const bot = this.state.bots.find(b => b.id === botId);
     if (bot) {
         bot.name = newName;
         this.saveGame();
     }
  }

  public setBotLoop(botId: string, loop: boolean) {
      const bot = this.state.bots.find(b => b.id === botId);
      if (bot) {
          bot.loop = loop;
          // Fix: If enabling loop while idle, force active off so it doesn't auto-start
          if (loop && !bot.isRunning) {
              bot.active = false;
          }
          this.saveGame();
      }
  }

  public triggerBotExecution(botId: string, overrideCode?: string) {
      const bot = this.state.bots.find(b => b.id === botId);
      if (bot) {
          if (overrideCode) {
              // Temporary run with selected code
              bot.code = overrideCode; 
          }
          bot.active = true;
          bot.triggerOnce = true;
          bot.crashed = false;
          bot.runId = (bot.runId || 0) + 1;
          bot.isRunning = false;
      }
  }

  public runBotWithOverrides(botId: string, code: string) {
     this.triggerBotExecution(botId, code);
  }

  public manualBotMove(botId: string, dir: string) {
      const bot = this.state.bots.find(b => b.id === botId);
      if (bot && !bot.crashed) {
          bot.actionQueue = [];
          bot.currentAction = null;
          bot.targetPos = null;
          
          const result = this.processBotMove(bot, dir);
          if (!result.success) {
             this.log(bot.name, `Movement Blocked: ${result.error}`, 'user');
          } else {
             // Instant Move if success, so it feels responsive even if paused
             if (bot.targetPos) {
                 bot.pos.x = bot.targetPos.x;
                 bot.pos.y = bot.targetPos.y;
                 bot.targetPos = null;

                 // Check for Hallway Entry (Fog of War Unlock) during manual move
                 const cellInfo = this.getCellAt(bot.pos.x, bot.pos.y);
                 if (cellInfo && cellInfo.type === 'hallway' && !this.state.flags.hallwayUnlocked) {
                    this.triggerHallwayReached();
                 }
             }
          }
          this.saveGame();
      }
  }

  public manualBotAction(botId: string, actionType: 'TAKE' | 'DROP' | 'TAKE_ONE' | 'DROP_ONE') {
      const bot = this.state.bots.find(b => b.id === botId);
      if (bot && !bot.crashed) {
          // Clear queue for manual override
          bot.actionQueue = [];
          bot.currentAction = null;
          bot.targetPos = null;

          let result: { success: boolean, error?: string } = { success: false };
          
          if (actionType === 'TAKE') result = this.botTake(bot);
          else if (actionType === 'DROP') result = this.botDrop(bot, true);
          else if (actionType === 'TAKE_ONE') {
               const loc = this.getCellAt(bot.pos.x, bot.pos.y);
               if (loc && loc.cell.items.length > 0) {
                   // Take the top item (last in array)
                   result = this.botTakeOne(bot, loc.cell.items.length - 1);
               } else {
                   result = { success: false, error: "No items" };
               }
          }
          else if (actionType === 'DROP_ONE') result = this.botDropOne(bot, true);

          if (!result.success && result.error) {
               this.log(bot.name, `Manual Action Failed: ${result.error}`, 'user');
          } else {
               this.saveGame();
          }
      }
  }

  public updateManipulatorCode(code: string) {
    this.state.manipulatorCode = code;
    this.state.manipulator.crashed = false;
    this.state.manipulator.errorMessage = undefined;
    this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1;
    this.state.manipulator.isRunning = false;
    this.saveGame();
  }

  public updateGlobalCode(code: string) {
    this.state.globalCode = code;
    // Invalidate bot executions as global code changed
    this.state.bots.forEach(b => {
      b.runId++;
      b.isRunning = false;
    });
    // Invalidate manipulator execution
    this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1;
    this.state.manipulator.isRunning = false;
    this.saveGame();
  }

  public toggleBotActive(botId: string) {
      const bot = this.state.bots.find(b => b.id === botId);
      if (bot) {
          bot.active = !bot.active;
          if (bot.active) {
              bot.crashed = false;
              bot.runId = (bot.runId || 0) + 1;
              bot.isRunning = false;
              bot.actionQueue = [];
              bot.currentAction = null;
              bot.targetPos = null;
          }
          this.saveGame();
      }
  }

  public resumeEntity(id: string) {
    if (id === 'manipulator') {
      this.state.manipulator.crashed = false;
      this.state.manipulator.errorMessage = undefined;
      this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1;
      this.state.manipulator.isRunning = false;
    } else {
      const bot = this.state.bots.find(b => b.id === id);
      if (bot) {
        bot.crashed = false;
        bot.errorMessage = undefined;
        bot.failureCount = 0;
        bot.actionQueue = [];
        bot.currentAction = null;
        bot.targetPos = null;
        bot.currentLine = undefined;
        bot.active = true;
        bot.runId = (bot.runId || 0) + 1;
        bot.isRunning = false;
      }
    }
  }

  // --- Economy ---

  public buyBot() {
    this.log('System', 'Bot manufacturing is currently offline. You must find or build bots.', 'error');
  }

  public upgradeManipulator(type: 'RANGE' | 'SPEED') {
    const man = this.state.manipulator;
    if (type === 'RANGE') {
      const nextLevel = man.rangeLevel + 1;
      const cost = MANIPULATOR_UPGRADE_COSTS.RANGE[nextLevel];
      if (cost && this.state.credits >= cost) {
        this.state.credits -= cost;
        man.rangeLevel = nextLevel;
        this.log('System', `Manipulator Sensor Range upgraded to Level ${nextLevel + 1}`);
        this.creditsCallback?.(this.state.credits);
        this.saveGame();
      }
    } else if (type === 'SPEED') {
      const nextLevel = man.speedLevel + 1;
      const cost = MANIPULATOR_UPGRADE_COSTS.SPEED[nextLevel];
      if (cost && this.state.credits >= cost) {
        this.state.credits -= cost;
        man.speedLevel = nextLevel;
        man.maxCooldown = Math.max(10, 60 - (nextLevel * 10));
        this.log('System', `Manipulator Speed upgraded to Level ${nextLevel + 1}`);
        this.creditsCallback?.(this.state.credits);
        this.saveGame();
      }
    }
  }

  public upgradeBuffer(type: 'STACK') {
    if (type === 'STACK') {
      const nextLevel = this.state.bufferStackLevel + 1;
      const cost = BUFFER_UPGRADE_COSTS.STACK[nextLevel];
      if (cost && this.state.credits >= cost) {
        this.state.credits -= cost;
        this.state.bufferStackLevel = nextLevel;
        this.log('System', `Buffer Stack Limit increased to ${BASE_BUFFER_STACK + nextLevel * BUFFER_STACK_INC}`);
        this.creditsCallback?.(this.state.credits);
        this.saveGame();
      }
    }
  }

  public upgradeBot(botId: string) {
    const bot = this.state.bots.find(b => b.id === botId);
    if (!bot) return;

    const nextLevel = bot.carryLevel + 1;
    const cost = BOT_UPGRADE_COSTS.CARRY[nextLevel];
    if (cost && this.state.credits >= cost) {
       this.state.credits -= cost;
       bot.carryLevel = nextLevel;
       this.log('System', `${bot.name} Carry Capacity upgraded to ${BASE_BOT_CAPACITY + nextLevel * BOT_CAPACITY_INC}`);
       this.creditsCallback?.(this.state.credits);
       this.saveGame();
    }
  }

  public sellResourcesInCell(gridType: 'buffer'|'engine'|'hallway'|'storage', cellIndex: number) {
    let grid: GridCell[] | undefined;
    if (gridType === 'buffer') grid = this.state.bufferGrid;
    if (gridType === 'engine') grid = this.state.engineGrid;
    if (gridType === 'hallway') grid = this.state.hallwayGrid;
    if (gridType === 'storage') grid = this.state.storageGrid;

    if (!grid) return;

    const cell = grid[cellIndex];
    if (cell && cell.items.length > 0) {
      cell.items = []; 
      this.log('System', `Resources incinerated.`);
      this.saveGame();
    }
  }

  // --- Main Loop ---

  private areAllEntitiesIdle(): boolean {
      if (this.state.manipulator.state !== 'IDLE') return false;
      const anyBotBusy = this.state.bots.some(b => b.active && !b.crashed && (b.currentAction !== null || b.actionQueue.length > 0));
      if (anyBotBusy) return false;
      return true;
  }

  private triggerBotDiscovery() {
      if (this.state.flags.firstBotFound) return;
      
      this.state.flags.firstBotFound = true;
      this.state.paused = true; 
      
      const spawnX = BUFFER_START_X + (0 * CELL_SIZE) + (CELL_SIZE/2);
      const spawnY = BUFFER_START_Y + (0 * CELL_SIZE) + (CELL_SIZE/2);

      const newBot: Bot = {
        id: `bot-alpha`,
        name: `Unit-Alpha`,
        color: '#a855f7', 
        pos: { x: spawnX, y: spawnY },
        targetPos: null,
        actionQueue: [],
        currentAction: null,
        holding: [],
        speed: 2,
        efficiency: 1,
        active: false, 
        loop: false,   
        triggerOnce: false,
        code: this.state.flags.experiencedMode ? DEFAULT_BOT_CODE_EXP : DEFAULT_BOT_CODE_RECRUIT,
        logs: [],
        lastExecutionTime: 0,
        crashed: false,
        carryLevel: 0,
        failureCount: 0,
        runId: 0,
        isRunning: false
      };
      
      this.state.bots.push(newBot);
      this.saveGame();

      // Emit event for UI to focus on this bot
      window.dispatchEvent(new CustomEvent('bot-discovered', { detail: { id: newBot.id } }));
      
      this.showToast("Mission Update", "Program the new Unit to refuel the engine automatically.", 'mission');

      if (this.modalCallback) {
          this.modalCallback('DISCOVERY');
      }
  }

  private triggerHallwayReached() {
      if (this.state.flags.hallwayUnlocked) return;
      
      this.state.flags.hallwayUnlocked = true;
      
      // Unlock Hallway & Engine
      const unlockGrid = (grid: GridCell[]) => grid.forEach(c => c.unlocked = true);
      unlockGrid(this.state.hallwayGrid);
      unlockGrid(this.state.engineGrid);
      
      this.saveGame();
      
      if (this.modalCallback) {
          this.modalCallback('CORRIDOR_REACHED');
      }
  }

  private triggerStorageUnlock() {
      if (this.state.flags.storageUnlocked) return;
      this.state.flags.storageUnlocked = true;
      
      const unlockGrid = (grid: GridCell[]) => grid.forEach(c => c.unlocked = true);
      unlockGrid(this.state.storageGrid);
      
      this.log('System', 'Energy restored. Storage Bay door opened.', 'system');
      this.saveGame();
      
      if (this.modalCallback) {
          this.modalCallback('STORAGE_UNLOCKED');
      }
  }

  public update(manipulatorCode: string) {
    const now = performance.now();
    this.lastTime = now;
    this.state.tick++;
    
    if (this.state.fuel > 0) {
        this.state.fuel = Math.max(0, this.state.fuel - FUEL_CONSUMPTION_RATE);
    }
    
    if (this.state.fuel < this.state.maxFuel) {
        outer: for (const cell of this.state.engineGrid) {
            if (cell.items.length > 0) {
                const item = cell.items.pop();
                if (item) {
                    // WRONG FUEL WARNING TOAST
                    if (item.type !== ResourceType.CARBONITE && item.type !== ResourceType.TRASH) {
                        // Trash is kinda ok, others bad.
                        if (now - this.lastFuelWarningTick > 10000) { // Throttle 10s
                            this.showToast("Efficiency Alert", `Engine struggling with ${item.type}. Feed only Carbonite!`, 'error');
                            this.lastFuelWarningTick = now;
                        }
                    }

                    // ICE WARNING LOG
                    if (item.type === ResourceType.ICE) {
                        if (this.state.tick % 120 === 0) { // Throttle warning
                            this.log('Engine', 'WARNING: Ice detected in intake! Thermal shock reducing efficiency. Filter Carbonite only!', 'error');
                        }
                    }

                    const fuelVal = RESOURCE_FUEL_VALUES[item.type] || 0;
                    this.state.fuel = Math.min(this.state.maxFuel, this.state.fuel + fuelVal);
                    // Burn only one item per tick per grid pass (simulate consumption rate)
                    break outer; 
                }
            }
        }
    }

    const shipHasFuel = this.state.fuel > 0;
    
    // Check Storage Unlock Condition: Fuel >= 50%
    if (shipHasFuel && this.state.fuel >= this.state.maxFuel * 0.5 && !this.state.flags.storageUnlocked) {
        this.triggerStorageUnlock();
    }
    
    this.updateDoors();

    this.updateBackground(shipHasFuel);
    this.spawnResources(shipHasFuel);
    this.updatePhysics(shipHasFuel);
    this.updateParticles();
    this.runManipulator(manipulatorCode);
    this.runBots();
    
    if (this.state.tick % 300 === 0) { // Auto-save every 5 seconds (300 ticks)
      this.saveGame();
    }

    if (this.state.tick % 10 === 0 && this.logCallback) {
       this.logCallback(this.state.logs);
    }

    if (this.state.stepMode === 'PRIMING') {
       this.state.stepMode = 'STEPPING';
       this.state.pauseRequested = true;
    }

    if (this.state.pauseRequested) {
        if (this.areAllEntitiesIdle()) {
            this.state.paused = true;
            this.state.pauseRequested = false;
            if (this.state.stepMode === 'STEPPING') {
               this.state.stepMode = 'NONE';
            }
            this.pausedChangeCallback?.(true);
        }
    }
  }
  
  private updateDoors() {
      this.state.doors.forEach(door => {
          // Check proximity of any bot
          const triggerDist = 40;
          let shouldOpen = false;
          
          for (const bot of this.state.bots) {
              const dx = Math.abs(bot.pos.x - door.x);
              const dy = Math.abs(bot.pos.y - door.y);
              if (dx < triggerDist && dy < triggerDist) {
                  shouldOpen = true;
                  break;
              }
          }
          
          if (shouldOpen) {
              door.openFactor = Math.min(1.0, door.openFactor + 0.1);
          } else {
              door.openFactor = Math.max(0.0, door.openFactor - 0.1);
          }
      });
  }

  private updateBackground(hasFuel: boolean) {
    const speedMod = hasFuel ? 1 : 0.1;
    this.state.backgroundStars.forEach(star => {
      star.x -= star.speed * speedMod;
      if (star.x < -1000) {
        star.x = 3000;
        star.y = Math.random() * 3000 - 1000;
      }
    });
  }

  private spawnParticles(x: number, y: number, color: string) {
    for(let i=0; i<8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1;
      this.state.particles.push({
        x, 
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0, 
        color,
        size: Math.random() * 3 + 1
      });
    }
  }

  private updateParticles() {
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      if (p.life <= 0) {
        this.state.particles.splice(i, 1);
      }
    }
  }

  private spawnResources(hasFuel: boolean) {
    const spawnRate = hasFuel ? 20 : 150; 
    if (this.state.tick % spawnRate === 0) {
      if (Math.random() > 0.1) {
        const rand = Math.random();
        let type = ResourceType.TRASH;
        if (rand > 0.95) type = ResourceType.GOLD;
        else if (rand > 0.88) type = ResourceType.COPPER;
        else if (rand > 0.75) type = ResourceType.ICE;
        else if (rand > 0.35) type = ResourceType.CARBONITE; // Increased Carbonite spawn
        else if (rand > 0.15) type = ResourceType.IRON;
        
        const yOffset = (Math.random() - 0.5 + Math.random() - 0.5) * 300; 

        this.state.resources.push({
          id: `res-${this.state.tick}`,
          type,
          value: RESOURCE_VALUES[type],
          pos: { x: 2000, y: SHIP_CENTER_Y + yOffset },
          driftSpeed: 1 + Math.random() * 2,
          radius: 12, 
        });
      }
    }
  }

  private updatePhysics(hasFuel: boolean) {
    const driftMod = hasFuel ? 1 : 0.1;
    const bufferBox = { x: BUFFER_START_X, y: BUFFER_START_Y, w: BUFFER_GRID_WIDTH, h: BUFFER_GRID_HEIGHT };
    const engineBox = { x: ENGINE_START_X, y: ENGINE_START_Y, w: ENGINE_GRID_WIDTH, h: ENGINE_GRID_HEIGHT };
    const storageBox = { x: STORAGE_START_X, y: STORAGE_START_Y, w: STORAGE_GRID_WIDTH, h: STORAGE_GRID_HEIGHT };
    const hallwayBox = { x: HALLWAY_START_X, y: HALLWAY_START_Y, w: HALLWAY_GRID_WIDTH, h: HALLWAY_GRID_HEIGHT };
    
    const noseBox = {
      x: BUFFER_START_X + BUFFER_GRID_WIDTH,
      y: BUFFER_START_Y + 20,
      w: SHIP_NOSE_X - (BUFFER_START_X + BUFFER_GRID_WIDTH),
      h: BUFFER_GRID_HEIGHT - 40
    };

    for (let i = this.state.resources.length - 1; i >= 0; i--) {
      const res = this.state.resources[i];
      if (res.id === this.state.manipulator.targetResourceId) continue;

      res.pos.x -= res.driftSpeed * driftMod;

      let hit = false;
      const r = res.radius;
      const x = res.pos.x;
      const y = res.pos.y;

      const checkRect = (rx: number, ry: number, rw: number, rh: number) => {
         const closestX = Math.max(rx, Math.min(x, rx + rw));
         const closestY = Math.max(ry, Math.min(y, ry + rh));
         const dx = x - closestX;
         const dy = y - closestY;
         return (dx*dx + dy*dy) < (r*r);
      };

      if (checkRect(engineBox.x, engineBox.y, engineBox.w, engineBox.h)) hit = true;
      else if (checkRect(bufferBox.x, bufferBox.y, bufferBox.w, bufferBox.h)) hit = true;
      else if (checkRect(hallwayBox.x, hallwayBox.y, hallwayBox.w, hallwayBox.h)) hit = true;
      else if (checkRect(noseBox.x, noseBox.y, noseBox.w, noseBox.h)) hit = true;
      else if (checkRect(storageBox.x, storageBox.y, storageBox.w, storageBox.h)) hit = true;

      if (hit) {
        this.spawnParticles(res.pos.x, res.pos.y, RESOURCE_COLORS[res.type]);
        this.state.resources.splice(i, 1);
        continue;
      }
      if (res.pos.x < -1000) {
        this.state.resources.splice(i, 1);
      }
    }
  }

  private runManipulator(code: string) {
    const man = this.state.manipulator;
    if (man.crashed) return;

    if (man.state === 'IDLE') {
       man.currentLine = undefined;
    }
    
    // Physical Logic (Per Tick)
    this.updateManipulatorPhysical();

    // Async Execution Logic (Start loop)
    if (!man.isRunning && !this.state.pauseRequested && this.state.flags.tutorialComplete) {
        man.isRunning = true;
        const api = this.createManipulatorAPI(man);
        
        CodeExecutor.executeManipulatorAsync(
          code, this.state.globalCode, api,
          (msg) => { man.crashed = true; man.errorMessage = msg; this.log('Manipulator', `Crashed: ${msg}`, 'error'); man.isRunning = false; },
          (msg) => this.log('Manipulator', msg, 'user')
        ).then(() => {
           man.isRunning = false;
        });
    }
  }

  private updateManipulatorPhysical() {
    const man = this.state.manipulator;
    const isBufferFull = () => {
        const maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC);
        return !this.state.bufferGrid.some(c => c.items.length < maxStack);
    };

    if (man.holding && isBufferFull()) return;

    if (man.cooldown > 0) {
      man.cooldown--;
      const progress = 1 - (man.cooldown / man.maxCooldown);
      if (progress < 0.5) {
        man.state = 'EXTENDING';
        const t = progress * 2; 
        man.armPos.x = man.pos.x + (man.targetPos.x - man.pos.x) * t;
        man.armPos.y = man.pos.y + (man.targetPos.y - man.pos.y) * t;
      } else {
        if (man.state === 'EXTENDING' && man.targetResourceId) {
           const resIndex = this.state.resources.findIndex(r => r.id === man.targetResourceId);
           if (resIndex !== -1) {
              const res = this.state.resources[resIndex];
              man.holding = { type: res.type, value: res.value, count: 1 };
              this.state.resources.splice(resIndex, 1);
              man.targetResourceId = null;
           } else {
             man.targetResourceId = null;
           }
        }
        man.state = 'RETRACTING';
        const t = (progress - 0.5) * 2; 
        man.armPos.x = man.targetPos.x + (man.pos.x - man.targetPos.x) * t;
        man.armPos.y = man.targetPos.y + (man.pos.y - man.targetPos.y) * t;
      }

      if (man.cooldown === 0) {
        if (man.holding) {
          if (this.addToBuffer(man.holding)) {
            man.holding = null;
            this.state.resourcesMined++;
            
            if (this.state.resourcesMined === 1 && !this.state.flags.firstBotFound) {
               this.triggerBotDiscovery();
            }
          }
        }
        man.state = 'IDLE';
        man.armPos.x = man.pos.x;
        man.armPos.y = man.pos.y;
      }
    }
  }

  private createManipulatorAPI(man: Manipulator) {
    const runId = man.runId;
    const globalLines = this.state.globalCode ? this.state.globalCode.split('\n').length : 0;

    const checkAlive = () => {
        if (man.runId !== runId) throw "EXIT_THREAD";
        return true;
    };

    const getCallerLine = (): number => {
        try { throw new Error(); } catch (e: any) {
            const stack = e.stack || '';
            const lines = stack.split('\n');
            for (const line of lines) {
                const match = line.match(/(?:<anonymous>|eval|Function|AsyncFunction):(\d+):\d+/);
                if (match && match[1]) {
                    const rawLine = parseInt(match[1], 10);
                    return rawLine - GameEngine.STACK_OFFSET - 2 - globalLines; 
                }
            }
        }
        return 0;
    };

    return {
      sensor: () => {
        checkAlive();
        const gridSize = 4 + (man.rangeLevel * 2);
        const pixelRange = gridSize * CELL_SIZE;
        const detectionX = man.pos.x + 10; 
        const detectionY = man.pos.y - (pixelRange / 2);

        return this.state.resources
          .filter(r => {
             return r.pos.x >= detectionX && 
                    r.pos.x <= detectionX + pixelRange && 
                    r.pos.y >= detectionY &&
                    r.pos.y <= detectionY + pixelRange;
          })
          .map(r => ({ x: r.pos.x, y: r.pos.y, type: r.type, id: r.id }));
      },
      grab: (arg1: any, arg2?: number) => {
         checkAlive();
         if (man.state !== 'IDLE' || man.holding) return Promise.resolve(false);
         
         let targetX = 0;
         let targetY = 0;

         if (typeof arg1 === 'object' && arg1 !== null && 'x' in arg1 && 'y' in arg1) {
             targetX = arg1.x;
             targetY = arg1.y;
         } else if (typeof arg1 === 'number' && typeof arg2 === 'number') {
             targetX = arg1;
             targetY = arg2;
         } else {
             return Promise.resolve(false);
         }

         const target = this.state.resources.find(r => 
           Math.abs(r.pos.x - targetX) < 20 && Math.abs(r.pos.y - targetY) < 20
         );

         if (target) {
            man.targetResourceId = target.id;
            man.targetPos = { x: target.pos.x, y: target.pos.y };
            man.cooldown = man.maxCooldown;
            man.currentLine = getCallerLine();
            
            // Wait until IDLE again
            return new Promise<boolean>((resolve) => {
                const check = () => {
                    if (man.runId !== runId) { resolve(false); return; }
                    if (man.state === 'IDLE' && man.cooldown === 0) {
                        resolve(true);
                    } else {
                        setTimeout(check, 100);
                    }
                };
                check();
            });
         }
         return Promise.resolve(false);
      }
    };
  }

  // --- Bot Logic ---
  
  private getCellAt(x: number, y: number): { type: 'buffer'|'engine'|'hallway'|'storage', cell: GridCell } | null {
     const grids: { type: 'buffer'|'engine'|'hallway'|'storage', data: GridCell[] }[] = [
       { type: 'buffer', data: this.state.bufferGrid },
       { type: 'engine', data: this.state.engineGrid },
       { type: 'hallway', data: this.state.hallwayGrid },
       { type: 'storage', data: this.state.storageGrid }
     ];

     for (const g of grids) {
       const found = g.data.find(c => 
         Math.abs(c.x - x) <= 12 && Math.abs(c.y - y) <= 12
       );
       if (found) return { type: g.type, cell: found };
     }
     return null;
  }

  private createRoomsAPI() {
     const isHallwayUnlocked = this.state.flags.hallwayUnlocked;
     return {
        buffer: {
           width: BUFFER_COLS,
           height: BUFFER_ROWS,
           maxStack: BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC),
           get totalItems() { return this._engine.state.bufferGrid.reduce((acc: number, c: GridCell) => acc + c.items.length, 0) },
           _engine: this,
        },
        engine: isHallwayUnlocked ? {
           width: ENGINE_COLS,
           height: ENGINE_ROWS,
           maxStack: BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC),
           get totalItems() { return this._engine.state.engineGrid.reduce((acc: number, c: GridCell) => acc + c.items.length, 0) },
           get fuel() { return Math.floor(this._engine.state.fuel) },
           maxFuel: this.state.maxFuel,
           _engine: this,
        } : null,
     };
  }

  private processBotMove(bot: Bot, dir: string): { success: boolean, error?: string } {
    let tx = bot.pos.x;
    let ty = bot.pos.y;
    
    const currentLoc = this.getCellAt(bot.pos.x, bot.pos.y);
    if (currentLoc) {
        tx = currentLoc.cell.x;
        ty = currentLoc.cell.y;
    }

    if (dir === 'up') ty -= CELL_SIZE;
    if (dir === 'down') ty += CELL_SIZE;
    if (dir === 'left') tx -= CELL_SIZE;
    if (dir === 'right') tx += CELL_SIZE;
    
    const targetCell = this.getCellAt(tx, ty);
    
    if (targetCell) {
       if (targetCell.type === 'storage' && !this.state.flags.storageUnlocked) {
           return { success: false, error: 'Door is locked. Needs power.' };
       }
       bot.targetPos = { x: targetCell.cell.x, y: targetCell.cell.y };
       bot.failureCount = 0; 
       return { success: true };
    } else {
       return { success: false, error: `Hit wall or void moving '${dir}'. (Hint: Use 'bot.canMove(dir)' or 'bot.inspect()' to check surroundings)` };
    }
  }

  private executeBotAction(bot: Bot, action: BotAction) {
     if (action.lineNumber !== undefined) {
        bot.currentLine = action.lineNumber;
        
        // Dispatch event for high-performance highlighting
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('bot-line-change', {
                detail: { botId: bot.id, line: bot.currentLine }
            }));
        }
     }

     if (action.type === 'MOVE') {
         const result = this.processBotMove(bot, action.payload);
         if (!result.success) {
             bot.crashed = true;
             bot.errorMessage = `Runtime Error (Line ${action.lineNumber !== undefined ? action.lineNumber + 1 : '?'}): ${result.error}`;
             bot.actionQueue = [];
             bot.currentAction = null;
             action.reject?.(new Error(result.error));
         }
         return; 
     }

     let result: { success: boolean, error?: string } = { success: false, error: 'Unknown Action' };
     if (action.type === 'TAKE') result = this.botTake(bot);
     if (action.type === 'DROP') result = this.botDrop(bot);
     if (action.type === 'TAKE_ONE') result = this.botTakeOne(bot, action.payload);
     if (action.type === 'DROP_ONE') result = this.botDropOne(bot);

     if (!result.success) {
         bot.crashed = true;
         bot.errorMessage = `Runtime Error (Line ${action.lineNumber !== undefined ? action.lineNumber + 1 : '?'}): ${result.error}`;
         bot.actionQueue = [];
         action.reject?.(new Error(result.error));
     } else {
         action.resolve?.();
     }

     bot.currentAction = null;
  }

  private runBots() {
    const roomsAPI = this.createRoomsAPI();
    const globalLines = this.state.globalCode ? this.state.globalCode.split('\n').length : 0;

    this.state.bots.forEach(bot => {
      if (bot.crashed) return; 

      // --- ASYNC EXECUTION START ---
      const shouldStartCode = bot.active && 
                              !bot.isRunning &&
                              (bot.loop || bot.triggerOnce);

      if (shouldStartCode && !this.state.pauseRequested) {
          bot.isRunning = true;
          // Clean up old queue just in case
          bot.actionQueue = [];
          
          const api = this.createBotAPI(bot, globalLines);
          
          CodeExecutor.executeBotAsync(
            bot, this.state.globalCode, api, roomsAPI,
            (msg) => { bot.crashed = true; bot.errorMessage = msg; this.log(bot.name, `Crashed: ${msg}`, 'error'); bot.isRunning = false; },
            (msg) => this.log(bot.name, msg, 'user')
          ).then(result => {
             bot.isRunning = false; // Script finished
             if (result.success) {
                // Disable dynamic efficiency calculation for now as per request
                bot.efficiency = 1; 
                bot.lastExecutionTime = result.time;
             }
             if (bot.triggerOnce) bot.triggerOnce = false;
          });
      }
      // --- END ASYNC START ---

      if (!bot.active && !bot.isRunning && bot.actionQueue.length === 0 && !bot.currentAction) {
          // Idle state
      }

      if (bot.active && bot.actionQueue.length > 0 && !bot.currentAction && !this.state.pauseRequested) {
          bot.currentAction = bot.actionQueue.shift() || null;
          if (bot.currentAction) {
             this.executeBotAction(bot, bot.currentAction);
          }
      }

      if (bot.targetPos) {
        const dx = bot.targetPos.x - bot.pos.x;
        const dy = bot.targetPos.y - bot.pos.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        const currentSpeed = bot.speed * bot.efficiency;

        if (dist <= currentSpeed) {
          bot.pos.x = bot.targetPos.x;
          bot.pos.y = bot.targetPos.y;
          bot.targetPos = null;
          
          // MOVEMENT FINISHED: Resolve Promise
          if (bot.currentAction && bot.currentAction.type === 'MOVE') {
              bot.currentAction.resolve?.();
          }
          
          bot.currentAction = null; 

          const cellInfo = this.getCellAt(bot.pos.x, bot.pos.y);
          if (cellInfo && cellInfo.type === 'hallway' && !this.state.flags.hallwayUnlocked) {
             this.triggerHallwayReached();
          }

        } else {
          bot.pos.x += (dx / dist) * currentSpeed;
          bot.pos.y += (dy / dist) * currentSpeed;
          return; 
        }
      }
    });
  }

  private createBotAPI(bot: Bot, globalLines: number) {
    const runId = bot.runId;

    const checkAlive = () => {
        if (bot.runId !== runId) throw "EXIT_THREAD";
        return true;
    };

    const getCallerLine = (): number => {
        try { throw new Error(); } catch (e: any) {
            const stack = e.stack || '';
            const lines = stack.split('\n');
            for (const line of lines) {
                const match = line.match(/(?:<anonymous>|eval|Function|AsyncFunction):(\d+):\d+/);
                if (match && match[1]) {
                    const rawLine = parseInt(match[1], 10);
                    return rawLine - GameEngine.STACK_OFFSET - 2 - globalLines; 
                }
            }
        }
        return 0;
    };

    const pushAction = (type: any, payload?: any) => {
       checkAlive();
       return new Promise<void>((resolve, reject) => {
          if (bot.actionQueue.length >= MAX_BOT_QUEUE) {
              reject(new Error("Command Queue Full"));
              return;
          }

          const line = getCallerLine();

          bot.actionQueue.push({
              type,
              payload,
              lineNumber: line,
              resolve,
              reject
          });
       });
    };
    
    const checkSafety = (methodName: string) => {
       checkAlive();
       // If queue is not empty, user likely forgot await
       if (bot.actionQueue.length > 0 || bot.currentAction) {
           throw new Error(`Cannot call '${methodName}' while actions are pending. Did you forget 'await' on previous commands?`);
       }
    };

    return {
      // Dynamic Getters
      get x() { return bot.pos.x; },
      get y() { return bot.pos.y; },
      get tile() { 
          const loc = this._getLoc();
          return loc ? { x: loc.cell.x, y: loc.cell.y } : { x: 0, y: 0 };
      },
      get room() {
          const loc = this._getLoc();
          return loc ? loc.type : 'void';
      },
      get carry() { return bot.holding.reduce((sum, item) => sum + item.count, 0); },
      get capacity() { return BASE_BOT_CAPACITY + (bot.carryLevel || 0) * BOT_CAPACITY_INC; },

      // Helper to fetch fresh location
      _getLoc: () => this.getCellAt(bot.pos.x, bot.pos.y),

      hasItem: () => bot.holding.reduce((sum, item) => sum + item.count, 0) > 0,
      
      move: (dir: string) => pushAction('MOVE', dir),
      take: () => pushAction('TAKE'),
      drop: () => pushAction('DROP'),
      takeOne: (arg: any) => pushAction('TAKE_ONE', arg),
      dropOne: () => pushAction('DROP_ONE'),

      peekTile: () => {
         checkSafety('peekTile');
         const loc = this.getCellAt(bot.pos.x, bot.pos.y);
         if (!loc) return [];
         return loc.cell.items.map(i => ({...i}));
      },
      inspect: () => {
         checkSafety('inspect');
         const getInfo = (dx: number, dy: number) => {
             const cx = bot.pos.x + dx;
             const cy = bot.pos.y + dy;
             const cell = this.getCellAt(cx, cy);
             if (cell) {
                 return { type: cell.type, items: cell.cell.items };
             }
             return { type: 'wall', items: [] };
         };
         return {
             up: getInfo(0, -CELL_SIZE),
             down: getInfo(0, CELL_SIZE),
             left: getInfo(-CELL_SIZE, 0),
             right: getInfo(CELL_SIZE, 0)
         };
      },
      check: () => {
        checkSafety('check');
        const loc = this.getCellAt(bot.pos.x, bot.pos.y);
        if (loc) return { type: loc.type, items: loc.cell.items.map(i => i.type) };
        return null;
      },
      canMove: (dir: string) => {
        checkSafety('canMove');
        let tx = bot.pos.x; let ty = bot.pos.y;
        if (dir === 'up') ty -= CELL_SIZE;
        if (dir === 'down') ty += CELL_SIZE;
        if (dir === 'left') tx -= CELL_SIZE;
        if (dir === 'right') tx += CELL_SIZE;
        return !!this.getCellAt(tx, ty);
      },
      scanBuffer: () => {
        checkSafety('scanBuffer');
        const cell = this.state.bufferGrid.find(c => c.items.length > 0);
        if (cell) return { x: cell.x, y: cell.y, count: cell.items.length };
        return null;
      },
      getGridPos: () => {
         checkSafety('getGridPos');
         const currentLoc = this.getCellAt(bot.pos.x, bot.pos.y);
         if (!currentLoc) return null;
         let startX = 0, startY = 0;
         if (currentLoc.type === 'buffer') { startX = BUFFER_START_X; startY = BUFFER_START_Y; }
         if (currentLoc.type === 'engine') { startX = ENGINE_START_X; startY = ENGINE_START_Y; }
         if (currentLoc.type === 'hallway') { startX = HALLWAY_START_X; startY = HALLWAY_START_Y; }
         if (currentLoc.type === 'storage') { startX = STORAGE_START_X; startY = STORAGE_START_Y; }
         return {
           room: currentLoc.type,
           col: Math.floor((currentLoc.cell.x - (CELL_SIZE/2) - startX) / CELL_SIZE),
           row: Math.floor((currentLoc.cell.y - (CELL_SIZE/2) - startY) / CELL_SIZE)
         };
      }
    };
  }

  private botTake(bot: Bot): { success: boolean, error?: string } {
    const loc = this.getCellAt(bot.pos.x, bot.pos.y);
    if (!loc) return { success: false, error: 'Not on a valid tile' };
    const cell = loc.cell;
    if (cell.items.length === 0) return { success: false, error: 'Tile is empty. (Hint: Use bot.peekTile() or bot.check() to see what is on the floor)' };

    const capacity = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC);
    let currentCount = bot.holding.reduce((s, i) => s + i.count, 0);
    
    if (currentCount >= capacity) return { success: false, error: 'Inventory full. (Hint: Check if bot.carry < bot.capacity)' };

    let itemsTaken = 0;

    for (let i = cell.items.length - 1; i >= 0; i--) {
        if (currentCount >= capacity) break;
        
        const item = cell.items[i];
        const space = capacity - currentCount;
        const toTake = Math.min(space, item.count);
        
        bot.holding.push({
            type: item.type,
            value: item.value,
            count: toTake
        });
        
        item.count -= toTake;
        currentCount += toTake;
        itemsTaken += toTake;
        
        if (item.count <= 0) {
            cell.items.splice(i, 1);
        }
    }

    if (itemsTaken > 0) return { success: true };
    return { success: false, error: 'Could not take items' };
  }

  private botDrop(bot: Bot, isManual = false): { success: boolean, error?: string } {
    if (bot.holding.length === 0) return { success: false, error: 'Nothing to drop. (Hint: Check bot.carry or bot.hasItem())' };
    const loc = this.getCellAt(bot.pos.x, bot.pos.y);
    if (!loc) return { success: false, error: 'Not on valid tile' };
    
    let maxStack = BASE_STACK_LIMIT;
    if (loc.type === 'buffer') maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC);
    else if (loc.type === 'engine') maxStack = BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC);
    else if (loc.type === 'storage') maxStack = BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC);

    const cell = loc.cell;
    
    // Check fuel event if first time in engine
    if (loc.type === 'engine' && !this.state.fuelEvent) {
        // Analyze Drop
        const hasNonCarbonite = bot.holding.some(i => i.type !== ResourceType.CARBONITE);
        const carboniteCount = bot.holding.reduce((acc, i) => i.type === ResourceType.CARBONITE ? acc + i.count : acc, 0);
        
        let quality: 'MIXED' | 'COAL_ONLY' | 'PERFECT_COAL' = 'MIXED';
        if (!hasNonCarbonite) {
            if (carboniteCount >= BASE_BOT_CAPACITY) quality = 'PERFECT_COAL';
            else quality = 'COAL_ONLY';
        }

        this.state.fuelEvent = {
            method: isManual ? 'MANUAL' : 'SCRIPT',
            quality
        };
    }

    for (let i = bot.holding.length - 1; i >= 0; i--) {
        const itemToDrop = bot.holding[i];
        
        const topItem = cell.items.length > 0 ? cell.items[cell.items.length - 1] : null;
        
        if (topItem && topItem.type === itemToDrop.type) {
            topItem.count += itemToDrop.count;
        } else {
             if (cell.items.length < maxStack) {
                 cell.items.push(itemToDrop);
             } else {
                 return { success: false, error: 'Tile stack full (Partial drop). (Hint: Move to another tile)' };
             }
        }
        
        bot.holding.splice(i, 1);
    }
    
    return { success: true };
  }

  private botTakeOne(bot: Bot, arg: any): { success: boolean, error?: string } {
    const loc = this.getCellAt(bot.pos.x, bot.pos.y);
    if (!loc) return { success: false, error: 'Not on valid tile' };
    const cell = loc.cell;
    
    let index = -1;

    // Handle Argument Types
    if (typeof arg === 'number') {
        index = arg;
    } else if (typeof arg === 'object' && arg !== null && 'type' in arg) {
        // Find first item matching type
        // Search from top of stack (end of array) as that's what's accessible
        for (let i = cell.items.length - 1; i >= 0; i--) {
            if (cell.items[i].type === arg.type) {
                index = i;
                break;
            }
        }
        if (index === -1) {
             return { success: false, error: `Item type ${arg.type} not found on tile.` };
        }
    } else {
        return { success: false, error: "Invalid argument for takeOne. Expected index (number) or item object." };
    }
    
    if (index < 0 || index >= cell.items.length) {
        return { success: false, error: `Invalid item index ${index}.` };
    }
    const item = cell.items[index];
    
    const capacity = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC);
    const currentCount = bot.holding.reduce((s, i) => s + i.count, 0);
    
    if (currentCount >= capacity) return { success: false, error: 'Inventory full.' };

    item.count--;
    
    // Add to inventory (merged)
    const existing = bot.holding.find(h => h.type === item.type);
    if (existing) {
        existing.count++;
    } else {
        bot.holding.push({
            type: item.type,
            value: item.value,
            count: 1
        });
    }

    if (item.count <= 0) {
        cell.items.splice(index, 1);
    }
    return { success: true };
  }

  private botDropOne(bot: Bot, isManual = false): { success: boolean, error?: string } {
    if (bot.holding.length === 0) return { success: false, error: 'Nothing to drop. (Hint: Check bot.carry)' };
    const loc = this.getCellAt(bot.pos.x, bot.pos.y);
    if (!loc) return { success: false, error: 'Not on valid tile' };
    const cell = loc.cell;

    let maxStack = BASE_STACK_LIMIT;
    if (loc.type === 'buffer') maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC);
    else if (loc.type === 'engine') maxStack = BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC);
    else if (loc.type === 'storage') maxStack = BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC);

    // Fuel Event Detection for DropOne
    const itemToDrop = bot.holding[bot.holding.length - 1]; // Peek
    if (loc.type === 'engine' && !this.state.fuelEvent) {
         let quality: 'MIXED' | 'COAL_ONLY' | 'PERFECT_COAL' = 'MIXED';
         if (itemToDrop.type === ResourceType.CARBONITE) quality = 'COAL_ONLY';
         
         this.state.fuelEvent = {
             method: isManual ? 'MANUAL' : 'SCRIPT',
             quality
         };
    }

    // Logic for popping from holding:
    // If it's a stack, decrement count. If count 0, remove.
    // However, `botDrop` logic was "pop last item in array".
    // We should be consistent.
    
    const lastStackIndex = bot.holding.length - 1;
    const itemStack = bot.holding[lastStackIndex];
    
    // Create a single item to drop
    const itemPopped = { ...itemStack, count: 1 };
    
    const topItem = cell.items.length > 0 ? cell.items[cell.items.length - 1] : null;
    
    if (topItem && topItem.type === itemPopped.type) {
        topItem.count += itemPopped.count;
    } else {
        if (cell.items.length < maxStack) {
            cell.items.push(itemPopped);
        } else {
            return { success: false, error: 'Tile stack full' };
        }
    }
    
    // Successfully dropped, now update inventory
    itemStack.count--;
    if (itemStack.count <= 0) {
        bot.holding.pop();
    }

    return { success: true };
  }
}
