
import { 
  GameState, Resource, ResourceType, Bot, GridCell, LogEntry, Item, BackgroundStar, Particle, BotAction, ModalType, Door, Manipulator, Toast
} from '../types';
import { 
  CANVAS_WIDTH, CANVAS_HEIGHT, CELL_SIZE, RESOURCE_VALUES, RESOURCE_COLORS, RESOURCE_FUEL_VALUES,
  DEFAULT_BOT_CODE_RECRUIT, DEFAULT_BOT_CODE_EXP, DEFAULT_MANIPULATOR_CODE, BROKEN_MANIPULATOR_CODE,
  EXPERIENCED_MANIPULATOR_CODE, DEFAULT_GLOBAL_CODE, SHIP_NOSE_X, SHIP_CENTER_Y, BUFFER_START_X,
  BUFFER_START_Y, BUFFER_ROWS, BUFFER_COLS, ENGINE_START_X, ENGINE_START_Y, ENGINE_ROWS, ENGINE_COLS,
  HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES, STORAGE_START_X,
  STORAGE_START_Y, STORAGE_ROWS, STORAGE_COLS, MANIPULATOR_UPGRADE_COSTS, BUFFER_UPGRADE_COSTS,
  BOT_UPGRADE_COSTS, BASE_BUFFER_STACK, BUFFER_STACK_INC, MAX_FUEL_CAPACITY, FUEL_CONSUMPTION_RATE,
  BASE_STACK_LIMIT, STACK_LIMIT_INC, BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BUFFER_GRID_WIDTH,
  BUFFER_GRID_HEIGHT, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT,
  STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT, INITIAL_FUEL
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

  // Stack Trace Calibration
  private static stackOffset: number = 0;
  private static isCalibrated: boolean = false;

  constructor() {
    this.calibrateStack();
    this.state = this.getInitialState();
    this.loadGame();
    window.addEventListener('beforeunload', () => { this.saveGame(); });
  }

  /**
   * Dynamically determines the line number offset for the current environment (Electron/Chrome/V8).
   * We run a dummy function and check where the error is reported.
   */
  private calibrateStack() {
      if (GameEngine.isCalibrated) return;

      try {
          // This body mirrors CodeExecutor structure exactly: "use strict" + newlines
          const testBody = `"use strict";\n\n\nthrow new Error("calibrate");`;
          const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
          const func = new AsyncFunction(testBody);
          func().catch((e: Error) => {
              const stack = e.stack || '';
              const lines = stack.split('\n');
              // Find line with <anonymous> or eval
              for (const line of lines) {
                  const match = line.match(/(?:<anonymous>|eval|Function):(\d+):/);
                  if (match && match[1]) {
                      const reportedLine = parseInt(match[1], 10);
                      GameEngine.stackOffset = reportedLine - 4; 
                      GameEngine.isCalibrated = true;
                      return;
                  }
              }
          });
      } catch (e) {
          console.warn("Calibration failed", e);
      }
  }

  private getCallerLine(): number {
      try {
          throw new Error();
      } catch (e: any) {
          const stack = e.stack || '';
          const lines = stack.split('\n');
          for (const line of lines) {
              const match = line.match(/(?:<anonymous>|eval|Function):(\d+):/);
              if (match && match[1]) {
                  return parseInt(match[1], 10);
              }
          }
      }
      return -1;
  }

  private emitLineChange(id: string) {
      if (!GameEngine.isCalibrated) this.calibrateStack();

      const rawLine = this.getCallerLine();
      if (rawLine === -1) return;

      const globalLines = this.state.globalCode ? this.state.globalCode.split('\n').length : 0;
      const adjustedRaw = rawLine - GameEngine.stackOffset;
      const headerLines = 2 + globalLines; 
      const relativeLine = adjustedRaw - headerLines; 
      
      if (relativeLine >= 0) {
          window.dispatchEvent(new CustomEvent('bot-line-change', { 
              detail: { botId: id, line: relativeLine } 
          }));
      }
  }

  private getInitialState(): GameState {
    const stars: BackgroundStar[] = [];
    for(let i=0; i<300; i++) { stars.push({ x: Math.random() * 4000 - 1000, y: Math.random() * 3000 - 1000, size: Math.random() * 2 + 0.5, speed: Math.random() * 3 + 0.2, opacity: Math.random() }); }
    const manipPos = { x: SHIP_NOSE_X, y: SHIP_CENTER_Y };
    const engineGrid = this.createGrid(ENGINE_COLS, ENGINE_ROWS, ENGINE_START_X, ENGINE_START_Y, false);
    const bufferGrid = this.createGrid(BUFFER_COLS, BUFFER_ROWS, BUFFER_START_X, BUFFER_START_Y, true); 
    const hallwayGrid = this.createGrid(HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES, HALLWAY_START_X, HALLWAY_START_Y, false);
    for (let y = 0; y < HALLWAY_WIDTH_TILES; y++) { const idx = (y + 1) * HALLWAY_LENGTH_TILES - 1; if (hallwayGrid[idx]) hallwayGrid[idx].unlocked = true; }
    const storageGrid = this.createGrid(STORAGE_COLS, STORAGE_ROWS, STORAGE_START_X, STORAGE_START_Y, false);
    const doors: Door[] = [ { id: 'door-buffer-hall', x: BUFFER_START_X, y: BUFFER_START_Y + (BUFFER_GRID_HEIGHT/2), width: 6, height: BUFFER_GRID_HEIGHT, vertical: true, openFactor: 0 }, { id: 'door-hall-engine', x: ENGINE_START_X + ENGINE_GRID_WIDTH, y: ENGINE_START_Y + (ENGINE_GRID_HEIGHT/2), width: 6, height: ENGINE_GRID_HEIGHT, vertical: true, openFactor: 0 } ];
    const initialResources: Resource[] = [];
    for(let i=0; i<50; i++) {
        const rand = Math.random();
        let type = ResourceType.TRASH;
        if (rand > 0.95) type = ResourceType.GOLD; else if (rand > 0.88) type = ResourceType.COPPER; else if (rand > 0.75) type = ResourceType.ICE; else if (rand > 0.35) type = ResourceType.CARBONITE; else if (rand > 0.15) type = ResourceType.IRON;
        const x = Math.random() * 2000 - 500; const y = Math.random() * 1600 - 400;
        if (x > ENGINE_START_X - 100 && x < SHIP_NOSE_X + 100 && y > STORAGE_START_Y - 100 && y < ENGINE_START_Y + ENGINE_GRID_HEIGHT + 100) continue;
        initialResources.push({ id: `init-res-${i}`, type, value: RESOURCE_VALUES[type], pos: { x, y }, driftSpeed: 1 + Math.random() * 2, radius: 12 });
    }
    return { credits: 0, fuel: INITIAL_FUEL, maxFuel: MAX_FUEL_CAPACITY, resources: initialResources, backgroundStars: stars, particles: [], bufferGrid: bufferGrid, engineGrid: engineGrid, hallwayGrid: hallwayGrid, storageGrid: storageGrid, doors: doors, manipulator: { id: 'arm-01', pos: manipPos, rangeLevel: 0, speedLevel: 0, cooldown: 0, maxCooldown: 60, holding: null, targetResourceId: null, armPos: { ...manipPos }, targetPos: { ...manipPos }, state: 'IDLE', crashed: false, isRunning: false, runId: 0 }, manipulatorCode: BROKEN_MANIPULATOR_CODE, globalCode: DEFAULT_GLOBAL_CODE, bots: [], logs: [], tick: 0, stackLevel: 0, bufferStackLevel: 0, resourcesMined: 0, flags: { firstBotFound: false, hallwayUnlocked: false, storageUnlocked: false, tutorialComplete: false, showTutorialBasics: false, experiencedMode: false }, fuelEvent: null, paused: false, pauseRequested: false, stepMode: 'NONE' };
  }

  private createGrid(w: number, h: number, offsetX: number, offsetY: number, isUnlocked: boolean): GridCell[] {
    const grid: GridCell[] = [];
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { grid.push({ x: offsetX + x * CELL_SIZE + (CELL_SIZE/2), y: offsetY + y * CELL_SIZE + (CELL_SIZE/2), items: [], unlocked: isUnlocked }); } }
    return grid;
  }

  private log(source: string, message: string, type: 'info' | 'error' | 'system' | 'user' = 'info') {
    const entry: LogEntry = { id: Math.random().toString(36).substr(2, 9), source, message, type, timestamp: Date.now(), count: 1 };
    const last = this.state.logs[this.state.logs.length - 1];
    if (last && last.source === source && last.message === message && last.type === type) { last.count++; last.timestamp = Date.now(); } else { this.state.logs.push(entry); if (this.state.logs.length > 100) this.state.logs.shift(); }
    if (this.logCallback) this.logCallback(this.state.logs);
  }
  
  public clearLogs() {
      this.state.logs = [];
      if (this.logCallback) this.logCallback(this.state.logs);
  }
  
  public showToast(title: string, message: string, type: 'mission' | 'error' | 'info') {
      if (this.toastCallback) { this.toastCallback({ id: Math.random().toString(36), title, message, type, timestamp: Date.now() }); }
  }

  private addToBuffer(item: Item): boolean {
    const maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC);
    // Find first cell with space
    for (const cell of this.state.bufferGrid) { 
        if (cell.items.length < maxStack) { 
            cell.items.push(item); 
            return true; 
        } 
    }
    return false;
  }

  public saveGame() {
    try {
        const s = this.state;
        const data = { credits: s.credits, fuel: s.fuel, stackLevel: s.stackLevel, bufferStackLevel: s.bufferStackLevel, manipulatorCode: s.manipulatorCode, globalCode: s.globalCode, fuelEvent: s.fuelEvent, resourcesMined: s.resourcesMined, flags: s.flags, manipulatorLevels: { range: s.manipulator.rangeLevel, speed: s.manipulator.speedLevel }, grids: { buffer: s.bufferGrid.map(c => ({ items: c.items, unlocked: c.unlocked })), engine: s.engineGrid.map(c => ({ items: c.items, unlocked: c.unlocked })), hallway: s.hallwayGrid.map(c => ({ items: c.items, unlocked: c.unlocked })), storage: s.storageGrid.map(c => ({ items: c.items, unlocked: c.unlocked })) }, resources: s.resources, bots: s.bots.map(b => ({ id: b.id, name: b.name, color: b.color, pos: b.pos, holding: b.holding, active: b.active, loop: b.loop, code: b.code, carryLevel: b.carryLevel })) };
        localStorage.setItem(SAVE_KEY, btoa(JSON.stringify(data)));
        console.log("Game Saved.");
    } catch (e) { console.error("Save failed", e); }
  }

  public hasSave(): boolean { return !!localStorage.getItem(SAVE_KEY); }

  private loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return;
      let jsonStr = ''; try { jsonStr = atob(raw); } catch (e) { jsonStr = raw; }
      const data = JSON.parse(jsonStr);
      if (data.credits !== undefined) this.state.credits = data.credits;
      if (data.fuel !== undefined) this.state.fuel = data.fuel;
      if (data.stackLevel !== undefined) this.state.stackLevel = data.stackLevel;
      if (data.bufferStackLevel !== undefined) this.state.bufferStackLevel = data.bufferStackLevel;
      if (data.manipulatorCode) this.state.manipulatorCode = data.manipulatorCode;
      if (data.globalCode) this.state.globalCode = data.globalCode;
      if (data.fuelEvent) this.state.fuelEvent = data.fuelEvent;
      if (data.resourcesMined !== undefined) this.state.resourcesMined = data.resourcesMined;
      if (data.flags) { this.state.flags = { firstBotFound: data.flags.firstBotFound ?? false, hallwayUnlocked: data.flags.hallwayUnlocked ?? false, storageUnlocked: data.flags.storageUnlocked ?? false, tutorialComplete: data.flags.tutorialComplete ?? false, showTutorialBasics: data.flags.showTutorialBasics ?? false, experiencedMode: data.flags.experiencedMode ?? false, }; }
      if (data.manipulatorLevels) { this.state.manipulator.rangeLevel = data.manipulatorLevels.range || 0; this.state.manipulator.speedLevel = data.manipulatorLevels.speed || 0; this.state.manipulator.maxCooldown = Math.max(10, 60 - (this.state.manipulator.speedLevel * 10)); }
      const loadGrid = (target: GridCell[], source: any[]) => { if (!source) return; for (let i = 0; i < Math.min(target.length, source.length); i++) { target[i].items = source[i].items || []; target[i].unlocked = source[i].unlocked; } };
      if (data.grids) { loadGrid(this.state.bufferGrid, data.grids.buffer); loadGrid(this.state.engineGrid, data.grids.engine); loadGrid(this.state.hallwayGrid, data.grids.hallway); loadGrid(this.state.storageGrid, data.grids.storage); } else { if (this.state.flags.hallwayUnlocked) { this.state.hallwayGrid.forEach(c => c.unlocked = true); this.state.engineGrid.forEach(c => c.unlocked = true); } if (this.state.flags.storageUnlocked) { this.state.storageGrid.forEach(c => c.unlocked = true); } }
      if (data.resources && Array.isArray(data.resources)) { this.state.resources = data.resources; }
      if (data.bots && Array.isArray(data.bots)) { this.state.bots = data.bots.map((b: any) => ({ id: b.id, name: b.name, color: b.color, pos: b.pos || { x: BUFFER_START_X + (CELL_SIZE * 0.5), y: BUFFER_START_Y + (CELL_SIZE * 0.5) }, targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, holding: b.holding && Array.isArray(b.holding) ? b.holding : [], speed: 1.5, efficiency: 1, active: b.active, loop: b.loop || false, triggerOnce: false, code: b.code, logs: [], lastExecutionTime: 0, crashed: false, carryLevel: b.carryLevel || 0, failureCount: 0, runId: 0, isRunning: false })); }
    } catch (e) { console.error('Load Failed', e); }
  }
  
  public resetState() { localStorage.removeItem(SAVE_KEY); this.state = this.getInitialState(); this.state.paused = true; this.lastTime = 0; if (this.creditsCallback) this.creditsCallback(this.state.credits); if (this.logCallback) this.logCallback(this.state.logs); if (this.pausedChangeCallback) this.pausedChangeCallback(true); }
  public chooseTutorial(experienced: boolean) { if (experienced) { this.state.manipulatorCode = EXPERIENCED_MANIPULATOR_CODE; this.state.manipulator.crashed = false; this.state.manipulator.errorMessage = undefined; this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1; this.state.manipulator.isRunning = false; this.state.manipulator.state = 'IDLE'; this.state.manipulator.cooldown = 0; this.log('System', 'Standard protocols loaded. Manipulator online.'); this.state.flags.showTutorialBasics = false; this.state.flags.experiencedMode = true; this.showToast("Mission Update", "Write a control script for the Manipulator to harvest resources.", 'mission'); } else { this.state.manipulatorCode = BROKEN_MANIPULATOR_CODE; this.log('System', 'CRITICAL ERROR: Manipulator script corrupted.', 'error'); this.state.flags.showTutorialBasics = true; this.state.flags.experiencedMode = false; this.showToast("Mission Update", "Fix the syntax errors in the Manipulator code to reboot the system.", 'mission'); } this.state.flags.tutorialComplete = true; this.saveGame(); }
  public setPaused(shouldPause: boolean) { 
      if (shouldPause) { 
          this.state.pauseRequested = true; 
      } else { 
          this.state.paused = false; 
          this.state.pauseRequested = false; 
          this.state.stepMode = 'NONE'; 
          if (this.pausedChangeCallback) this.pausedChangeCallback(false);
      } 
  }
  public stepAction() { this.state.paused = false; this.state.pauseRequested = false; this.state.stepMode = 'PRIMING'; }
  public setLogCallback(cb: (logs: LogEntry[]) => void) { this.logCallback = cb; }
  public setCreditsCallback(cb: (credits: number) => void) { this.creditsCallback = cb; }
  public setPausedChangeCallback(cb: (paused: boolean) => void) { this.pausedChangeCallback = cb; }
  public setModalCallback(cb: (type: ModalType) => void) { this.modalCallback = cb; }
  public setToastCallback(cb: (toast: Toast) => void) { this.toastCallback = cb; }
  public updateBotCode(botId: string, code: string) { const bot = this.state.bots.find(b => b.id === botId); if (bot) { bot.code = code; bot.crashed = false; bot.errorMessage = undefined; bot.failureCount = 0; bot.actionQueue = []; bot.currentAction = null; bot.targetPos = null; bot.currentLine = undefined; bot.runId = (bot.runId || 0) + 1; bot.isRunning = false; this.saveGame(); } }
  public renameBot(botId: string, newName: string) { const bot = this.state.bots.find(b => b.id === botId); if (bot) { bot.name = newName; this.saveGame(); } }
  public setBotLoop(botId: string, loop: boolean) { 
      const bot = this.state.bots.find(b => b.id === botId); 
      if (bot) { 
          bot.loop = loop;
          if (loop && bot.active && !bot.isRunning && bot.actionQueue.length === 0 && !bot.currentAction) {
              bot.active = false;
          }
          this.saveGame(); 
      } 
  }
  public triggerBotExecution(botId: string, overrideCode?: string) { const bot = this.state.bots.find(b => b.id === botId); if (bot) { if (overrideCode) { bot.code = overrideCode; } bot.active = true; bot.triggerOnce = true; bot.crashed = false; bot.runId = (bot.runId || 0) + 1; bot.isRunning = false; } }
  public runBotWithOverrides(botId: string, code: string) { this.triggerBotExecution(botId, code); }
  public manualBotMove(botId: string, dir: string) { const bot = this.state.bots.find(b => b.id === botId); if (bot && !bot.crashed) { bot.actionQueue = []; bot.currentAction = null; bot.targetPos = null; const result = this.processBotMove(bot, dir); if (!result.success) { this.log(bot.name, `Movement Blocked: ${result.error}`, 'user'); } else { if (bot.targetPos) { bot.pos.x = bot.targetPos.x; bot.pos.y = bot.targetPos.y; bot.targetPos = null; const cellInfo = this.getCellAt(bot.pos.x, bot.pos.y); if (cellInfo && cellInfo.type === 'hallway' && !this.state.flags.hallwayUnlocked) { this.triggerHallwayReached(); } } } this.saveGame(); } }
  public manualBotAction(botId: string, actionType: 'TAKE' | 'DROP' | 'TAKE_ONE' | 'DROP_ONE') { const bot = this.state.bots.find(b => b.id === botId); if (bot && !bot.crashed) { bot.actionQueue = []; bot.currentAction = null; bot.targetPos = null; let result: { success: boolean, error?: string } = { success: false }; if (actionType === 'TAKE') result = this.botTake(bot); else if (actionType === 'DROP') result = this.botDrop(bot, true); else if (actionType === 'TAKE_ONE') { const loc = this.getCellAt(bot.pos.x, bot.pos.y); if (loc && loc.cell.items.length > 0) { result = this.botTakeOne(bot, 0); } else { result = { success: false, error: "No items" }; } } else if (actionType === 'DROP_ONE') result = this.botDropOne(bot, true); if (!result.success && result.error) { this.log(bot.name, `Manual Action Failed: ${result.error}`, 'user'); } else { this.saveGame(); } } }
  public updateManipulatorCode(code: string) { this.state.manipulatorCode = code; this.state.manipulator.crashed = false; this.state.manipulator.errorMessage = undefined; this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1; this.state.manipulator.isRunning = false; this.saveGame(); }
  public updateGlobalCode(code: string) { this.state.globalCode = code; this.state.bots.forEach(b => { b.runId++; b.isRunning = false; }); this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1; this.state.manipulator.isRunning = false; this.saveGame(); }
  public toggleBotActive(botId: string) { const bot = this.state.bots.find(b => b.id === botId); if (bot) { bot.active = !bot.active; if (bot.active) { bot.crashed = false; bot.runId = (bot.runId || 0) + 1; bot.isRunning = false; bot.actionQueue = []; bot.currentAction = null; bot.targetPos = null; } this.saveGame(); } }
  public resumeEntity(id: string) { if (id === 'manipulator') { this.state.manipulator.crashed = false; this.state.manipulator.errorMessage = undefined; this.state.manipulator.runId = (this.state.manipulator.runId || 0) + 1; this.state.manipulator.isRunning = false; } else { const bot = this.state.bots.find(b => b.id === id); if (bot) { bot.crashed = false; bot.errorMessage = undefined; bot.failureCount = 0; bot.actionQueue = []; bot.currentAction = null; bot.targetPos = null; bot.currentLine = undefined; bot.active = true; bot.runId = (bot.runId || 0) + 1; bot.isRunning = false; } } }
  public buyBot() { this.log('System', 'Bot manufacturing is currently offline. You must find or build bots.', 'error'); }
  public upgradeManipulator(type: 'RANGE' | 'SPEED') { const man = this.state.manipulator; if (type === 'RANGE') { const nextLevel = man.rangeLevel + 1; const cost = MANIPULATOR_UPGRADE_COSTS.RANGE[nextLevel]; if (cost && this.state.credits >= cost) { this.state.credits -= cost; man.rangeLevel = nextLevel; this.log('System', `Manipulator Sensor Range upgraded to Level ${nextLevel + 1}`); this.creditsCallback?.(this.state.credits); this.saveGame(); } } else if (type === 'SPEED') { const nextLevel = man.speedLevel + 1; const cost = MANIPULATOR_UPGRADE_COSTS.SPEED[nextLevel]; if (cost && this.state.credits >= cost) { this.state.credits -= cost; man.speedLevel = nextLevel; man.maxCooldown = Math.max(10, 60 - (nextLevel * 10)); this.log('System', `Manipulator Speed upgraded to Level ${nextLevel + 1}`); this.creditsCallback?.(this.state.credits); this.saveGame(); } } }
  public upgradeBuffer(type: 'STACK') { if (type === 'STACK') { const nextLevel = this.state.bufferStackLevel + 1; const cost = BUFFER_UPGRADE_COSTS.STACK[nextLevel]; if (cost && this.state.credits >= cost) { this.state.credits -= cost; this.state.bufferStackLevel = nextLevel; this.log('System', `Buffer Stack Limit increased to ${BASE_BUFFER_STACK + nextLevel * BUFFER_STACK_INC}`); this.creditsCallback?.(this.state.credits); this.saveGame(); } } }
  public upgradeBot(botId: string) { const bot = this.state.bots.find(b => b.id === botId); if (!bot) return; const nextLevel = bot.carryLevel + 1; const cost = BOT_UPGRADE_COSTS.CARRY[nextLevel]; if (cost && this.state.credits >= cost) { this.state.credits -= cost; bot.carryLevel = nextLevel; this.log('System', `${bot.name} Carry Capacity upgraded to ${BASE_BOT_CAPACITY + nextLevel * BOT_CAPACITY_INC}`); this.creditsCallback?.(this.state.credits); this.saveGame(); } }
  public sellResourcesInCell(gridType: 'buffer'|'engine'|'hallway'|'storage', cellIndex: number) { let grid: GridCell[] | undefined; if (gridType === 'buffer') grid = this.state.bufferGrid; if (gridType === 'engine') grid = this.state.engineGrid; if (gridType === 'hallway') grid = this.state.hallwayGrid; if (gridType === 'storage') grid = this.state.storageGrid; if (!grid) return; const cell = grid[cellIndex]; if (cell && cell.items.length > 0) { cell.items = []; this.log('System', `Resources incinerated.`); this.saveGame(); } }
  private areAllEntitiesIdle(): boolean { if (this.state.manipulator.state !== 'IDLE') return false; const anyBotBusy = this.state.bots.some(b => b.active && !b.crashed && (b.currentAction !== null || b.actionQueue.length > 0)); if (anyBotBusy) return false; return true; }
  private triggerBotDiscovery() { if (this.state.flags.firstBotFound) return; this.state.flags.firstBotFound = true; this.state.paused = true; const spawnX = BUFFER_START_X + (0 * CELL_SIZE) + (CELL_SIZE/2); const spawnY = BUFFER_START_Y + (0 * CELL_SIZE) + (CELL_SIZE/2); const newBot: Bot = { id: `bot-alpha`, name: `Unit-Alpha`, color: '#a855f7', pos: { x: spawnX, y: spawnY }, targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, holding: [], speed: 1.5, efficiency: 1, active: false, loop: false, triggerOnce: false, code: this.state.flags.experiencedMode ? DEFAULT_BOT_CODE_EXP : DEFAULT_BOT_CODE_RECRUIT, logs: [], lastExecutionTime: 0, crashed: false, carryLevel: 0, failureCount: 0, runId: 0, isRunning: false }; this.state.bots.push(newBot); this.saveGame(); window.dispatchEvent(new CustomEvent('bot-discovered', { detail: { id: newBot.id } })); this.showToast("Mission Update", "Program the new Unit to refuel the engine automatically.", 'mission'); if (this.modalCallback) { this.modalCallback('DISCOVERY'); } }
  private triggerHallwayReached() { if (this.state.flags.hallwayUnlocked) return; this.state.flags.hallwayUnlocked = true; const unlockGrid = (grid: GridCell[]) => grid.forEach(c => c.unlocked = true); unlockGrid(this.state.hallwayGrid); unlockGrid(this.state.engineGrid); this.saveGame(); if (this.modalCallback) { this.modalCallback('CORRIDOR_REACHED'); } }
  private triggerStorageUnlock() { if (this.state.flags.storageUnlocked) return; this.state.flags.storageUnlocked = true; const unlockGrid = (grid: GridCell[]) => grid.forEach(c => c.unlocked = true); unlockGrid(this.state.storageGrid); this.log('System', 'Energy restored. Storage Bay door opened.', 'system'); this.saveGame(); if (this.modalCallback) { this.modalCallback('STORAGE_UNLOCKED'); } }
  
  public update(manipulatorCode: string) { 
      const now = performance.now(); 
      this.lastTime = now; 
      this.state.tick++; 
      
      if (this.state.fuel > 0) { this.state.fuel = Math.max(0, this.state.fuel - FUEL_CONSUMPTION_RATE); } 
      
      if (this.state.fuel < this.state.maxFuel) { 
          outer: for (const cell of this.state.engineGrid) { 
              if (cell.items.length > 0) { 
                  // Process one item at a time from stack
                  const item = cell.items.pop(); 
                  if (item) { 
                      if (item.type !== ResourceType.CARBONITE && item.type !== ResourceType.TRASH) { 
                          if (now - this.lastFuelWarningTick > 10000) { 
                              this.showToast("Efficiency Alert", `Engine struggling with ${item.type}. Feed only Carbonite!`, 'error'); 
                              this.lastFuelWarningTick = now; 
                          } 
                      } 
                      if (item.type === ResourceType.ICE) { 
                          if (this.state.tick % 120 === 0) { 
                              this.log('Engine', 'WARNING: Ice detected in intake! Thermal shock reducing efficiency. Filter Carbonite only!', 'error'); 
                          } 
                      } 
                      const fuelVal = RESOURCE_FUEL_VALUES[item.type] || 0; 
                      this.state.fuel = Math.min(this.state.maxFuel, this.state.fuel + fuelVal); 
                      if (this.state.tick % 32 === 0) { 
                          window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'engine-burn', x: ENGINE_START_X, y: ENGINE_START_Y } })); 
                      } 
                      break outer; 
                  } 
              } 
          } 
      } 
      
      const shipHasFuel = this.state.fuel > 0; 
      if (shipHasFuel && this.state.fuel >= this.state.maxFuel * 0.5 && !this.state.flags.storageUnlocked) { this.triggerStorageUnlock(); } 
      
      this.updateDoors(); 
      this.updateBackground(shipHasFuel); 
      this.spawnResources(shipHasFuel); 
      this.updatePhysics(shipHasFuel); 
      this.updateParticles(); 
      this.runManipulator(manipulatorCode); 
      this.runBots(); 
      
      if (this.state.tick % 300 === 0) { this.saveGame(); } 
      if (this.state.tick % 10 === 0 && this.logCallback) { this.logCallback(this.state.logs); } 
      
      if (this.state.stepMode === 'PRIMING') { this.state.stepMode = 'STEPPING'; this.state.pauseRequested = true; } 
      
      if (this.state.pauseRequested) { 
          if (this.areAllEntitiesIdle()) { 
              this.state.paused = true; 
              this.state.pauseRequested = false; 
              if (this.state.stepMode === 'STEPPING') { this.state.stepMode = 'NONE'; } 
              this.pausedChangeCallback?.(true); 
          } 
      } 
  }

  private updateDoors() { this.state.doors.forEach(door => { const triggerDist = 40; let shouldOpen = false; for (const bot of this.state.bots) { const dx = Math.abs(bot.pos.x - door.x); const dy = Math.abs(bot.pos.y - door.y); if (dx < triggerDist && dy < triggerDist) { shouldOpen = true; break; } } if (shouldOpen) { door.openFactor = Math.min(1.0, door.openFactor + 0.1); } else { door.openFactor = Math.max(0.0, door.openFactor - 0.1); } }); }
  private updateBackground(hasFuel: boolean) { const speedMod = hasFuel ? 1 : 0.1; this.state.backgroundStars.forEach(star => { star.x -= star.speed * speedMod; if (star.x < -1000) { star.x = 3000; star.y = Math.random() * 3000 - 1000; } }); }
  private spawnParticles(x: number, y: number, color: string) { for(let i=0; i<8; i++) { const angle = Math.random() * Math.PI * 2; const speed = Math.random() * 3 + 1; this.state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0, color, size: Math.random() * 3 + 1 }); } }
  private updateParticles() { for (let i = this.state.particles.length - 1; i >= 0; i--) { const p = this.state.particles[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.02; if (p.life <= 0) { this.state.particles.splice(i, 1); } } }
  private spawnResources(hasFuel: boolean) { const spawnRate = hasFuel ? 20 : 150; if (this.state.tick % spawnRate === 0) { if (Math.random() > 0.1) { const rand = Math.random(); let type = ResourceType.TRASH; if (rand > 0.95) type = ResourceType.GOLD; else if (rand > 0.88) type = ResourceType.COPPER; else if (rand > 0.75) type = ResourceType.ICE; else if (rand > 0.35) type = ResourceType.CARBONITE; else if (rand > 0.15) type = ResourceType.IRON; const yOffset = (Math.random() - 0.5 + Math.random() - 0.5) * 300; this.state.resources.push({ id: `res-${this.state.tick}`, type, value: RESOURCE_VALUES[type], pos: { x: 2000, y: SHIP_CENTER_Y + yOffset }, driftSpeed: 1 + Math.random() * 2, radius: 12 }); } } }
  private updatePhysics(hasFuel: boolean) { const driftMod = hasFuel ? 1 : 0.1; const bufferBox = { x: BUFFER_START_X, y: BUFFER_START_Y, w: BUFFER_GRID_WIDTH, h: BUFFER_GRID_HEIGHT }; const engineBox = { x: ENGINE_START_X, y: ENGINE_START_Y, w: ENGINE_GRID_WIDTH, h: ENGINE_GRID_HEIGHT }; const storageBox = { x: STORAGE_START_X, y: STORAGE_START_Y, w: STORAGE_GRID_WIDTH, h: STORAGE_GRID_HEIGHT }; const hallwayBox = { x: HALLWAY_START_X, y: HALLWAY_START_Y, w: HALLWAY_GRID_WIDTH, h: HALLWAY_GRID_HEIGHT }; const noseBox = { x: BUFFER_START_X + BUFFER_GRID_WIDTH, y: BUFFER_START_Y + 20, w: SHIP_NOSE_X - (BUFFER_START_X + BUFFER_GRID_WIDTH), h: BUFFER_GRID_HEIGHT - 40 }; for (let i = this.state.resources.length - 1; i >= 0; i--) { const res = this.state.resources[i]; res.pos.x -= res.driftSpeed * driftMod; let hit = false; const r = res.radius; const x = res.pos.x; const y = res.pos.y; const checkRect = (rx: number, ry: number, rw: number, rh: number) => { const closestX = Math.max(rx, Math.min(x, rx + rw)); const closestY = Math.max(ry, Math.min(y, ry + rh)); const dx = x - closestX; const dy = y - closestY; return (dx*dx + dy*dy) < (r*r); }; if (checkRect(engineBox.x, engineBox.y, engineBox.w, engineBox.h)) hit = true; else if (checkRect(bufferBox.x, bufferBox.y, bufferBox.w, bufferBox.h)) hit = true; else if (checkRect(hallwayBox.x, hallwayBox.y, hallwayBox.w, hallwayBox.h)) hit = true; else if (checkRect(noseBox.x, noseBox.y, noseBox.w, noseBox.h)) hit = true; else if (checkRect(storageBox.x, storageBox.y, storageBox.w, storageBox.h)) hit = true; if (hit) { this.spawnParticles(res.pos.x, res.pos.y, RESOURCE_COLORS[res.type]); window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'resource-destroy', x: res.pos.x, y: res.pos.y } })); this.state.resources.splice(i, 1); continue; } if (res.pos.x < -1000) { this.state.resources.splice(i, 1); } } }
  
  private runManipulator(code: string) { 
      const man = this.state.manipulator; 
      if (man.crashed) return; 
      if (man.state === 'IDLE') { man.currentLine = undefined; } 
      this.updateManipulatorPhysical(); 
      if (!man.isRunning && !this.state.pauseRequested && this.state.flags.tutorialComplete) { 
          man.isRunning = true; 
          const api = this.createManipulatorAPI(man); 
          CodeExecutor.executeManipulatorAsync(code, this.state.globalCode, api, (msg) => { man.crashed = true; man.errorMessage = msg; this.log('Manipulator', `Crashed: ${msg}`, 'error'); man.isRunning = false; }, (msg) => this.log('Manipulator', msg, 'user')).then(() => { man.isRunning = false; }); 
      } 
  }
  
  private updateManipulatorPhysical() { 
      const man = this.state.manipulator; 
      // Simplified: Just check if ANY buffer cell has space
      const maxStack = BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC); 
      const isBufferFull = () => { return !this.state.bufferGrid.some(c => c.items.length < maxStack); }; 
      
      if (man.holding && isBufferFull()) return; 
      
      if (man.targetResourceId && man.state === 'EXTENDING') { const targetRes = this.state.resources.find(r => r.id === man.targetResourceId); if (targetRes) { man.targetPos.x = targetRes.pos.x; man.targetPos.y = targetRes.pos.y; } } 
      if (man.cooldown > 0) { 
          const speedMod = this.state.fuel > 0 ? 1.5 : 0.5; 
          man.cooldown -= speedMod; 
          if (man.cooldown <= 0) man.cooldown = 0; 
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
                      man.holding = { type: res.type, value: res.value }; 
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
                      window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'manipulator-grab', x: man.pos.x, y: man.pos.y } })); 
                      if (this.state.resourcesMined === 1 && !this.state.flags.firstBotFound) { this.triggerBotDiscovery(); } 
                  } 
              } 
              man.state = 'IDLE'; 
              man.armPos.x = man.pos.x; 
              man.armPos.y = man.pos.y; 
          } 
      } 
  }

  private getCellAt(x: number, y: number): { type: 'buffer'|'engine'|'hallway'|'storage', cell: GridCell } | null { const check = (grid: GridCell[], type: 'buffer'|'engine'|'hallway'|'storage') => { const cell = grid.find(c => Math.abs(c.x - x) < CELL_SIZE/2 && Math.abs(c.y - y) < CELL_SIZE/2); if (cell) return { type, cell }; return null; }; let res = check(this.state.bufferGrid, 'buffer'); if (res) return res; res = check(this.state.engineGrid, 'engine'); if (res) return res; res = check(this.state.hallwayGrid, 'hallway'); if (res) return res; res = check(this.state.storageGrid, 'storage'); if (res) return res; return null; }
  private getMaxStack(type: 'buffer'|'engine'|'hallway'|'storage'): number { if (type === 'buffer') return BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC); return BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC); }
  
  private processBotMove(bot: Bot, dir: string): { success: boolean, error?: string } { let dx = 0; let dy = 0; if (dir === 'up') dy = -CELL_SIZE; else if (dir === 'down') dy = CELL_SIZE; else if (dir === 'left') dx = -CELL_SIZE; else if (dir === 'right') dx = CELL_SIZE; else return { success: false, error: "Invalid Direction" }; const targetX = bot.pos.x + dx; const targetY = bot.pos.y + dy; const targetCell = this.getCellAt(targetX, targetY); if (!targetCell) { return { success: false, error: "Void" }; } if (!targetCell.cell.unlocked) { return { success: false, error: "Blocked/Locked" }; } bot.targetPos = { x: targetX, y: targetY }; window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-move', x: bot.pos.x, y: bot.pos.y } })); return { success: true }; }
  
  private botTake(bot: Bot): { success: boolean, error?: string } { 
      const loc = this.getCellAt(bot.pos.x, bot.pos.y); 
      if (!loc) return { success: false, error: "Void" }; 
      if (loc.cell.items.length === 0) return { success: false, error: "Empty" }; 
      
      const cap = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC); 
      let takenSomething = false; 
      
      while (loc.cell.items.length > 0) { 
          if (bot.holding.length >= cap) break;
          const item = loc.cell.items.pop();
          if (item) {
              bot.holding.push(item);
              takenSomething = true;
          }
      } 
      
      if (!takenSomething) return { success: false, error: "Full" }; 
      window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-pickup', x: bot.pos.x, y: bot.pos.y } })); 
      return { success: true }; 
  }
  
  private botDrop(bot: Bot, force: boolean = false): { success: boolean, error?: string } { 
      const loc = this.getCellAt(bot.pos.x, bot.pos.y); 
      if (!loc) return { success: false, error: "Void" }; 
      if (bot.holding.length === 0) return { success: false, error: "Empty Inventory" }; 
      
      const maxStack = this.getMaxStack(loc.type); 
      let droppedSomething = false;
      
      while (bot.holding.length > 0) { 
          if (loc.cell.items.length >= maxStack) {
              if (droppedSomething) return { success: true }; 
              return { success: false, error: "Floor Full" };
          }
          const item = bot.holding.pop();
          if (item) {
              loc.cell.items.push(item);
              droppedSomething = true;
          }
      } 
      window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-drop', x: bot.pos.x, y: bot.pos.y } })); 
      return { success: true }; 
  }
  
  private botTakeOne(bot: Bot, arg: any): { success: boolean, error?: string } { 
      const loc = this.getCellAt(bot.pos.x, bot.pos.y); 
      if (!loc) return { success: false, error: "Void" }; 
      if (loc.cell.items.length === 0) return { success: false, error: "Empty" }; 
      
      const cap = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC); 
      if (bot.holding.length >= cap) return { success: false, error: "Full" }; 
      
      // Simply pop one
      const item = loc.cell.items.pop();
      if (item) {
          bot.holding.push(item);
      }
      
      window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-pickup', x: bot.pos.x, y: bot.pos.y } })); 
      return { success: true }; 
  }
  
  private botDropOne(bot: Bot, force: boolean = false): { success: boolean, error?: string } { 
      const loc = this.getCellAt(bot.pos.x, bot.pos.y); 
      if (!loc) return { success: false, error: "Void" }; 
      if (bot.holding.length === 0) return { success: false, error: "Empty Inventory" }; 
      
      const maxStack = this.getMaxStack(loc.type); 
      if (loc.cell.items.length >= maxStack) return { success: false, error: "Floor Full" };
      
      const item = bot.holding.pop();
      if (item) {
          loc.cell.items.push(item);
      }
      
      window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-drop', x: bot.pos.x, y: bot.pos.y } })); 
      return { success: true }; 
  }

  private runBots() {
    this.state.bots.forEach(bot => {
      if (bot.crashed) return;
      
      if (bot.targetPos) {
          const speed = bot.speed * 1.2; 
          const dx = bot.targetPos.x - bot.pos.x;
          const dy = bot.targetPos.y - bot.pos.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist <= speed) {
              bot.pos.x = bot.targetPos.x;
              bot.pos.y = bot.targetPos.y;
              bot.targetPos = null;
              bot.currentVelocity = { x: 0, y: 0 };
              const cellInfo = this.getCellAt(bot.pos.x, bot.pos.y);
              if (cellInfo && cellInfo.type === 'hallway' && !this.state.flags.hallwayUnlocked) {
                 this.triggerHallwayReached();
              }
          } else {
              const vx = (dx/dist) * speed;
              const vy = (dy/dist) * speed;
              bot.pos.x += vx;
              bot.pos.y += vy;
              bot.currentVelocity = { x: vx, y: vy };
          }
          return; 
      } else {
          bot.currentVelocity = { x: 0, y: 0 };
      }
      
      if (bot.active && !bot.isRunning && !bot.targetPos && !this.state.paused && !this.state.pauseRequested) {
          if (!bot.currentAction && bot.actionQueue.length === 0) {
              if (bot.loop || bot.triggerOnce) {
                   bot.isRunning = true;
                   if (bot.triggerOnce) bot.triggerOnce = false;
                   const api = this.createBotAPI(bot);
                   const roomsCtx = { buffer: { width: BUFFER_COLS, height: BUFFER_ROWS, maxStack: BASE_BUFFER_STACK + (this.state.bufferStackLevel * BUFFER_STACK_INC), totalItems: this.state.bufferGrid.reduce((a,c)=>a+c.items.length,0) }, engine: { width: ENGINE_COLS, height: ENGINE_ROWS, maxStack: BASE_STACK_LIMIT + (this.state.stackLevel * STACK_LIMIT_INC), totalItems: this.state.engineGrid.reduce((a,c)=>a+c.items.length,0), fuel: this.state.fuel, maxFuel: this.state.maxFuel }, hallway: { width: HALLWAY_LENGTH_TILES, height: HALLWAY_WIDTH_TILES } };
                   CodeExecutor.executeBotAsync(
                       bot, this.state.globalCode, api, roomsCtx,
                       (err) => { 
                           bot.crashed = true; 
                           let hint = "";
                           let friendlyError = err;
                           const e = typeof err === 'string' ? err.toLowerCase() : String(err).toLowerCase();
                           
                           if (e.includes("void")) { friendlyError = "Vacuum Exposure (Void)"; hint = "The bot tried to move into empty space. Use `bot.canMove(dir)` or `bot.inspect()` to detect void tiles."; }
                           else if (e.includes("blocked") || e.includes("locked")) { friendlyError = "Path Blocked"; hint = "The bot hit a wall or locked door. Use `bot.inspect()` to scan surroundings before moving."; }
                           else if (e.includes("empty") && !e.includes("inventory")) { friendlyError = "Target Empty"; hint = "Tried to take items from an empty tile. Use `bot.peekTile().length > 0` to check for items first."; }
                           else if (e.includes("empty inventory")) { friendlyError = "Inventory Empty"; hint = "Tried to drop items but inventory is empty. Check `bot.carry > 0` or `bot.hasItem()` before dropping."; }
                           else if (e.includes("full") && !e.includes("floor")) { friendlyError = "Cargo Full"; hint = "Inventory capacity reached. Drop items first."; }
                           else if (e.includes("floor full")) { friendlyError = "Storage Full"; hint = "Tile capacity reached. Cannot drop item here."; }
                           else if (e.includes("is not defined")) { friendlyError = "Reference Error"; hint = "Check for typos in variable names."; }
                           
                           bot.errorMessage = `${friendlyError}\n${hint}`; 
                           this.log(bot.name, `Crashed: ${friendlyError}`, 'error'); 
                           if (hint) this.log(bot.name, `Hint: ${hint}`, 'info');
                           this.showToast("SYSTEM ALERT", `${bot.name}: Execution Halted. ${friendlyError}`, 'error');
                           bot.isRunning = false; 
                           bot.active = false;
                       },
                       (msg) => this.log(bot.name, msg, 'user')
                   ).then(() => {
                       bot.isRunning = false;
                   });
              }
          }
      }
      if (bot.currentAction) {
          const action = bot.currentAction;
          if (action.type === 'MOVE') {
              if (!bot.targetPos) {
                  action.resolve?.();
                  bot.currentAction = null;
              }
          }
      }
    });
  }

  private createBotAPI(bot: Bot) {
      // Helper to strip value property from items
      const cleanItems = (items: Item[]) => items.map(i => ({ type: i.type }));

      return {
          x: bot.pos.x,
          y: bot.pos.y,
          get tile() { return { x: Math.floor((bot.pos.x - BUFFER_START_X) / CELL_SIZE), y: Math.floor((bot.pos.y - BUFFER_START_Y) / CELL_SIZE) }; }, 
          carry: bot.holding.length, // NOW A SIMPLE LENGTH CHECK
          capacity: BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC),
          id: bot.id,
          
          move: (dir: string) => {
              this.emitLineChange(bot.id);
              return new Promise<void>((resolve, reject) => {
                  const res = this.processBotMove(bot, dir);
                  if (res.success) { bot.currentAction = { type: 'MOVE', resolve, reject }; } else { reject(new Error(res.error)); }
              });
          },
          take: () => {
              this.emitLineChange(bot.id);
              return new Promise<void>((resolve, reject) => {
                  const res = this.botTake(bot);
                  if (res.success) resolve(); else reject(new Error(res.error));
              });
          },
          drop: () => {
               this.emitLineChange(bot.id);
               return new Promise<void>((resolve, reject) => {
                  const res = this.botDrop(bot);
                  if (res.success) resolve(); else reject(new Error(res.error));
               });
          },
          takeOne: (arg: any) => {
              this.emitLineChange(bot.id);
              return new Promise<void>((resolve, reject) => {
                  const res = this.botTakeOne(bot, arg);
                  if (res.success) resolve(); else reject(new Error(res.error));
              });
          },
          dropOne: () => {
              this.emitLineChange(bot.id);
              return new Promise<void>((resolve, reject) => {
                  const res = this.botDropOne(bot);
                  if (res.success) resolve(); else reject(new Error(res.error));
              });
          },
          peekTile: () => { const loc = this.getCellAt(bot.pos.x, bot.pos.y); return loc ? cleanItems(loc.cell.items) : []; },
          inspect: () => {
              const getInfo = (dx: number, dy: number) => { 
                  const loc = this.getCellAt(bot.pos.x + dx, bot.pos.y + dy); 
                  if (!loc) return { type: 'void', items: [] }; 
                  if (!loc.cell.unlocked) return { type: 'wall', items: [] }; 
                  return { type: loc.type, items: cleanItems(loc.cell.items) }; 
              };
              return { up: getInfo(0, -CELL_SIZE), down: getInfo(0, CELL_SIZE), left: getInfo(-CELL_SIZE, 0), right: getInfo(CELL_SIZE, 0), };
          },
          check: () => { const loc = this.getCellAt(bot.pos.x, bot.pos.y); if (!loc) return null; return { type: loc.type, items: loc.cell.items.map(i => i.type) }; },
          canMove: (dir: string) => { let dx = 0; let dy = 0; if (dir === 'up') dy = -CELL_SIZE; else if (dir === 'down') dy = CELL_SIZE; else if (dir === 'left') dx = -CELL_SIZE; else if (dir === 'right') dx = CELL_SIZE; const loc = this.getCellAt(bot.pos.x + dx, bot.pos.y + dy); return loc && loc.cell.unlocked; },
          scanBuffer: () => { for (const cell of this.state.bufferGrid) { if (cell.items.length > 0) return { x: cell.x, y: cell.y, count: cell.items.length }; } return null; },
          getGridPos: () => { const loc = this.getCellAt(bot.pos.x, bot.pos.y); if (!loc) return null; let startX = 0, startY = 0, w = 0; if (loc.type === 'buffer') { startX = BUFFER_START_X; startY = BUFFER_START_Y; w = BUFFER_COLS; } else if (loc.type === 'engine') { startX = ENGINE_START_X; startY = ENGINE_START_Y; w = ENGINE_COLS; } else if (loc.type === 'hallway') { startX = HALLWAY_START_X; startY = HALLWAY_START_Y; w = HALLWAY_LENGTH_TILES; } else if (loc.type === 'storage') { startX = STORAGE_START_X; startY = STORAGE_START_Y; w = STORAGE_COLS; } const col = Math.floor((bot.pos.x - startX) / CELL_SIZE); const row = Math.floor((bot.pos.y - startY) / CELL_SIZE); return { room: loc.type, col, row }; },
          hasItem: () => bot.holding.length > 0,
      };
  }

  private createManipulatorAPI(man: Manipulator) {
      return {
          sensor: () => {
              const range = (2.5 + man.rangeLevel * 2) * 24;
              const limit = 70 * (Math.PI / 180);
              return this.state.resources.filter(r => { 
                  const dx = r.pos.x - man.pos.x; 
                  const dy = r.pos.y - man.pos.y; 
                  const angle = Math.atan2(dy, dx);
                  return (dx*dx + dy*dy) <= (range*range) && Math.abs(angle) <= limit; 
              }).map(r => ({ x: r.pos.x, y: r.pos.y, type: r.type, id: r.id }));
          },
          grab: (arg: any) => {
              this.emitLineChange('manipulator');
              return new Promise<boolean>((resolve) => {
                   if (man.state !== 'IDLE' || man.cooldown > 0) { resolve(false); return; }
                   const res = this.state.resources.find(r => r.id === arg.id);
                   if (res) {
                       man.targetResourceId = res.id; man.targetPos = { x: res.pos.x, y: res.pos.y }; man.cooldown = man.maxCooldown; 
                       const check = () => { if (man.state === 'IDLE' && man.cooldown === 0) { resolve(true); } else { if (man.crashed) { resolve(false); return; } setTimeout(check, 100); } };
                       check();
                   } else { resolve(false); }
              });
          }
      };
  }
}
