
export enum ResourceType {
  IRON = 'IRON',
  GOLD = 'GOLD',
  ICE = 'ICE',
  TRASH = 'TRASH',
  COPPER = 'COPPER',
  CARBONITE = 'CARBONITE',
  CHEST = 'CHEST',
  IRON_INGOT = 'IRON_INGOT',
  COPPER_INGOT = 'COPPER_INGOT',
  WIRE = 'WIRE',
  GEAR = 'GEAR',
  MICRO_SCHEME = 'MICRO_SCHEME'
}

export enum BuildingType {
    SMELTERY = 'SMELTERY',
    ASSEMBLER = 'ASSEMBLER',
    CONVEYOR = 'CONVEYOR',
    CHEST = 'CHEST',
    LAB = 'LAB'
}

export enum RoomType {
    BUFFER = 'buffer',
    ENGINE = 'engine',
    HALLWAY = 'hallway',
    STORAGE = 'storage',
    QUARTERS = 'quarters',
    LAB = 'lab',
    MINING = 'mining',
    VOID = 'void',
    WALL = 'wall',
    
    // Aliases for user code
    SECTOR_0 = 'hallway',
    SECTOR_1 = 'storage',
    SECTOR_2 = 'quarters',
    SECTOR_3 = 'mining',
    SECTOR_4 = 'lab'
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface GameEntity {
  id: string;
  pos: Vector2;
}

export interface Resource extends GameEntity {
  type: ResourceType;
  value: number;
  driftSpeed: number;
  radius: number;
}

export interface Item {
  id: string;
  type: ResourceType;
  value: number;
}

export interface Building {
    type: 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB';
    status: 'IDLE' | 'PROCESSING' | 'DONE';
    inventory: Item[];
    output: Item[];
    progress: number;
    // Conveyor specific
    direction?: 'up' | 'down' | 'left' | 'right';
    holding?: Item | null; 
    // Assembler specific
    recipe?: string;
    // Power control
    disabled?: boolean;
}

export interface GridCell {
  x: number;
  y: number;
  items: Item[]; // Stack of items
  building?: Building;
  unlocked: boolean;
}

export interface Manipulator extends GameEntity {
  rangeLevel: number; // 0 = 4x4, 1 = 6x6, etc
  speedLevel: number;
  cooldown: number;
  maxCooldown: number;
  holding: Item | null;
  targetResourceId: string | null; // ID of resource being reached for
  // Visual state
  armPos: Vector2; // The tip of the arm
  targetPos: Vector2; // Where it is reaching
  state: 'IDLE' | 'EXTENDING' | 'RETRACTING';
  // Execution State
  crashed?: boolean;
  errorMessage?: string;
  currentLine?: number; // Line number of the active command
  isRunning?: boolean;
  runId?: number;
  lastErrorTick?: number; // For debouncing errors
}

export type ActionType = 'MOVE' | 'TAKE' | 'DROP' | 'TAKE_ONE' | 'DROP_ONE' | 'WAIT' | 'BUILD';

export interface BotAction {
  type: ActionType;
  payload?: any; // e.g. direction for move, index for takeOne, duration for wait
  lineNumber?: number; // Track which line of code generated this action
  resolve?: (value?: any) => void;
  reject?: (reason?: any) => void;
  remainingTime?: number; // Frame-based delay counter
}

export interface Bot extends GameEntity {
  name: string;
  color: string;
  
  // INVENTORY UPGRADE: Array based
  holding: Item[]; 
  
  targetPos: Vector2 | null;
  currentVelocity?: Vector2; // For visual engine trails
  
  // QUEUE SYSTEM
  actionQueue: BotAction[];
  currentAction: BotAction | null;
  currentLine?: number; // The line currently executing/animating

  speed: number;
  efficiency: number;
  carryLevel: number; // 0 = Base capacity, +1 per level
  code: string;
  draftCode?: string; // Unsaved code
  overrideCode?: string; // Temporary code for "Run Selection"
  logs: string[];
  
  active: boolean; // "Power On" - allows executing queued actions
  loop: boolean; // If true, auto-generates code when queue is empty.
  triggerOnce: boolean; // If true, runs code generation ONCE then resets to false.
  
  // ROLLBACK SYSTEM
  rollback: boolean; // Settings: If true, reverses moves on crash
  rollbackActive: boolean; // State: Is currently performing rollback
  moveHistory: string[]; // Legacy - kept for compatibility but unused in new logic
  startPos?: Vector2; // Snapback position for rollback

  // Async Execution Tracking
  runId: number; // Increments on code change/restart to invalidate old Promises
  isRunning: boolean; // True if the Async function is currently active
  executionLineOffset?: number; // Offset for Run Selection code mapping
  
  lastExecutionTime: number;
  
  // Execution State
  crashed?: boolean;
  errorMessage?: string;
  failureCount: number; // Tracks consecutive failures (stuck detection)
}

export interface Door {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vertical: boolean; 
  openFactor: number; // 0.0 (Closed) to 1.0 (Open)
}

export interface LogEntry {
  id: string;
  source: string;
  message: string;
  type: 'info' | 'error' | 'system' | 'user';
  timestamp: number;
  count: number; // For debouncing repeats
}

export interface Toast {
  id: string;
  title: string;
  message: string;
  type: 'mission' | 'error' | 'info';
  timestamp: number;
}

export interface BackgroundStar {
  x: number;
  y: number;
  size: number;
  speed: number;
  opacity: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export interface FuelEvent {
    method: 'MANUAL' | 'SCRIPT';
    quality: 'MIXED' | 'COAL_ONLY' | 'PERFECT_COAL';
}

export interface GameState {
  credits: number;
  fuel: number;
  maxFuel: number;
  resources: Resource[];
  backgroundStars: BackgroundStar[];
  particles: Particle[];
  bufferGrid: GridCell[]; // 4x4
  engineGrid: GridCell[]; // 2x2
  hallwayGrid: GridCell[]; // Connector
  storageGrid: GridCell[]; // 8x8
  // Removed intakeGrid
  
  // NEW STATION ROOMS
  quartersGrid: GridCell[];
  labGrid: GridCell[];
  miningGrid: GridCell[];

  doors: Door[]; // Animated doors
  manipulator: Manipulator;
  manipulatorCode: string; // Persisted code
  manipulatorDraftCode?: string; // Unsaved code
  globalCode: string; // Shared Library
  globalDraftCode?: string; // Unsaved code
  bots: Bot[];
  logs: LogEntry[];
  tick: number;
  stackLevel: number; // Controls max stack size for storage/engine
  bufferStackLevel: number; // Controls max stack size for buffer
  
  settings?: {
      musicVolume: number;
      sfxVolume: number;
      interfaceSize: number;
  };

  // Progression
  resourcesMined: number;
  manualFuelDeposited: number; // Track manual deposits for automation trigger
  resourcesRefined: number; // New: Track items processed in smeltery/assembler
  
  flags: {
    // Logic Flags (Keep explicit as they trigger mechanics)
    firstBotFound: boolean;
    storageUnlocked: boolean; // Quest Step 2 (Requires Fuel)
    manuscriptFound: boolean; // Quest Step 3 (Requires interaction with chest)
    tutorialComplete: boolean; 
    showTutorialBasics: boolean; // "New Recruit" mode
    experiencedMode: boolean; // Affects default bot code
    editorUnlocked: boolean; // Controls editor visibility
    generatorInspected: boolean; // Quest Step: Inspect flashing light
    carboniteHarvested: boolean; // Quest Step: Manipulator grabbed carbonite
    carboniteDelivered: boolean; // Quest Step: First fuel delivered
    automationStarted: boolean; // Quest Step: Player clicked corrupt manual control
    introSequenceComplete: boolean; // Tracks if the bot intro animation has played
    searchAlgorithmUnlocked: boolean; // Quest Step: 52% Fuel Reward
    
    // Generic UI Flags (Decoupled from specific steps)
    seenTutorials: string[]; 
  };
  
  fuelEvent: FuelEvent | null;

  // Pause / Step Logic
  paused: boolean;         // True = Game Loop Frozen
  pauseRequested: boolean; // True = Finishing current actions then will freeze
  stepMode: 'NONE' | 'PRIMING' | 'STEPPING'; // Debug stepping
}

export type ModalType = 'NONE' | 'SETTINGS' | 'PAUSE_MENU' | 'WELCOME' | 'MANIPULATOR_UPGRADE' | 'ENGINE_MANAGE' | 'BUFFER_MANAGE' | 'STORAGE_MANAGE' | 'BOT_INSPECT' | 'DISCOVERY' | 'CORRIDOR_REACHED' | 'STORAGE_UNLOCKED' | 'DIFFICULTY_SELECT' | 'SYSTEM_BOOT' | 'GENERATOR_DIAGNOSTIC' | 'MANUSCRIPT_DISCOVERY';
