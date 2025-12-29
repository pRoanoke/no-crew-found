
import { ResourceType } from './types';

export const CELL_SIZE = 24; 
export const CANVAS_WIDTH = 1000;
export const CANVAS_HEIGHT = 800;

// Align center to a grid line to ensure even spacing
export const SHIP_CENTER_Y = Math.floor((CANVAS_HEIGHT / 2) / CELL_SIZE) * CELL_SIZE;

// Layout Anchors (Right-facing ship)
export const SHIP_NOSE_X = 800; 

// Buffer Room (2x2) - Now the entry point
export const BUFFER_ROWS = 2;
export const BUFFER_COLS = 2;
export const BUFFER_GRID_WIDTH = BUFFER_COLS * CELL_SIZE;
export const BUFFER_GRID_HEIGHT = BUFFER_ROWS * CELL_SIZE;
export const BUFFER_START_X = SHIP_NOSE_X - BUFFER_GRID_WIDTH - 20; 
export const BUFFER_START_Y = SHIP_CENTER_Y - (BUFFER_GRID_HEIGHT / 2);

// Hallway (Connector) - EXTENDED for Station Hub
export const HALLWAY_LENGTH_TILES = 8;
export const HALLWAY_WIDTH_TILES = 2; 
export const HALLWAY_GRID_WIDTH = HALLWAY_LENGTH_TILES * CELL_SIZE;
export const HALLWAY_GRID_HEIGHT = HALLWAY_WIDTH_TILES * CELL_SIZE;
export const HALLWAY_START_X = BUFFER_START_X - HALLWAY_GRID_WIDTH;
export const HALLWAY_START_Y = SHIP_CENTER_Y - (HALLWAY_GRID_HEIGHT / 2);

// Engine Room (2x2)
export const ENGINE_ROWS = 2;
export const ENGINE_COLS = 2;
export const ENGINE_GRID_WIDTH = ENGINE_COLS * CELL_SIZE;
export const ENGINE_GRID_HEIGHT = ENGINE_ROWS * CELL_SIZE;
export const ENGINE_START_X = HALLWAY_START_X - ENGINE_GRID_WIDTH; 
export const ENGINE_START_Y = SHIP_CENTER_Y - (ENGINE_GRID_HEIGHT / 2);

// --- STATION EXPANSION ---

// Storage Room (4x4) - Top Right of Hallway
export const STORAGE_ROWS = 4;
export const STORAGE_COLS = 4;
export const STORAGE_GRID_WIDTH = STORAGE_COLS * CELL_SIZE;
export const STORAGE_GRID_HEIGHT = STORAGE_ROWS * CELL_SIZE;
export const STORAGE_START_X = HALLWAY_START_X + (4 * CELL_SIZE); // Right half of hallway
export const STORAGE_START_Y = HALLWAY_START_Y - STORAGE_GRID_HEIGHT; 

// Quarters (4x4) - Top Left of Hallway
export const QUARTERS_ROWS = 4;
export const QUARTERS_COLS = 4;
export const QUARTERS_GRID_WIDTH = QUARTERS_COLS * CELL_SIZE;
export const QUARTERS_GRID_HEIGHT = QUARTERS_ROWS * CELL_SIZE;
export const QUARTERS_START_X = HALLWAY_START_X; // Left half of hallway
export const QUARTERS_START_Y = HALLWAY_START_Y - QUARTERS_GRID_HEIGHT;

// Lab (4x4) - Bottom Right of Hallway
export const LAB_ROWS = 4;
export const LAB_COLS = 4;
export const LAB_GRID_WIDTH = LAB_COLS * CELL_SIZE;
export const LAB_GRID_HEIGHT = LAB_ROWS * CELL_SIZE;
export const LAB_START_X = HALLWAY_START_X + (4 * CELL_SIZE); // Right half
export const LAB_START_Y = HALLWAY_START_Y + HALLWAY_GRID_HEIGHT;

// Mining Bay (4x4) - Bottom Left of Hallway
export const MINING_ROWS = 4;
export const MINING_COLS = 4;
export const MINING_GRID_WIDTH = MINING_COLS * CELL_SIZE;
export const MINING_GRID_HEIGHT = MINING_ROWS * CELL_SIZE;
export const MINING_START_X = HALLWAY_START_X; // Left half
export const MINING_START_Y = HALLWAY_START_Y + HALLWAY_GRID_HEIGHT;


// Fuel
export const INITIAL_FUEL = 0;
export const MAX_FUEL_CAPACITY = 2000;
export const FUEL_CONSUMPTION_RATE = 0.5; // per tick
export const FUEL_PER_COAL = 100; // Adjusted for Carbonite

export const RESOURCE_COLORS: Record<ResourceType, string> = {
  [ResourceType.IRON]: '#94a3b8', // Slate 400
  [ResourceType.GOLD]: '#facc15', // Yellow 400
  [ResourceType.ICE]: '#38bdf8', // Sky 400
  [ResourceType.TRASH]: '#475569', // Slate 600
  [ResourceType.COPPER]: '#d97706', // Amber 600
  [ResourceType.CARBONITE]: '#262626', // Neutral 800 (Dark Carbon)
  [ResourceType.CHEST]: '#a16207', // Yellow 700 (Wood/Goldish)
  [ResourceType.IRON_INGOT]: '#cbd5e1', // Slate 300 (Refined)
  [ResourceType.GEAR]: '#60a5fa', // Blue 400 (Tech)
};

export const RESOURCE_VALUES: Record<ResourceType, number> = {
  [ResourceType.IRON]: 10,
  [ResourceType.GOLD]: 50,
  [ResourceType.ICE]: 20,
  [ResourceType.TRASH]: 1,
  [ResourceType.COPPER]: 15,
  [ResourceType.CARBONITE]: 3, // Cheap fuel
  [ResourceType.CHEST]: 0, // No monetary value, story item
  [ResourceType.IRON_INGOT]: 25, // Value add
  [ResourceType.GEAR]: 75, // High Value
};

export const RESOURCE_FUEL_VALUES: Record<ResourceType, number> = {
  [ResourceType.TRASH]: 30, // Low but useful
  [ResourceType.CARBONITE]: 100, // Reduced from 250
  [ResourceType.IRON]: 15,  // Bad
  [ResourceType.ICE]: 0,    // Consumed but no fuel (melts)
  [ResourceType.GOLD]: 0,   // Waste
  [ResourceType.COPPER]: 5,
  [ResourceType.CHEST]: 0,
  [ResourceType.IRON_INGOT]: 0,
  [ResourceType.GEAR]: 0,
};

// Upgrades
export const MANIPULATOR_UPGRADE_COSTS = {
  RANGE: [0, 500, 1500, 5000],
  SPEED: [0, 300, 1000, 3000],
};

export const BUFFER_UPGRADE_COSTS = {
  STACK: [0, 150, 400, 1000, 2500]
};

export const STORAGE_UPGRADE_COSTS = {
  SIZE: [0, 200, 500, 1200, 3000], // Unlocks more columns
  STACK: [0, 400, 1000, 2500], // Increases max stack
};

export const BOT_UPGRADE_COSTS = {
  CARRY: [0, 200, 500, 1200, 3000]
};

export const BASE_BOT_CAPACITY = 5;
export const BOT_CAPACITY_INC = 5;

export const BASE_STACK_LIMIT = 10;
export const STACK_LIMIT_INC = 10;
export const BASE_BUFFER_STACK = 10;
export const BUFFER_STACK_INC = 5;

export const MAX_BOT_QUEUE = 10;

export const BROKEN_MANIPULATOR_CODE = `
// SYSTEM ALERT: LOW POWER
// BUFFER PROTOCOL: ACTIVE
// TARGET: CARBONITE
// ENABLE SENSOR TO FIND AND GRAB RESOURCES BELOW
`.trim();

export const EXPERIENCED_MANIPULATOR_CODE = `
// MANIPULATOR CONTROL SYSTEM
// OBJECTIVE: Refuel the ship.
// PRIORITY: Carbonite.

const detected = manipulator.sensor();

// TODO: Find a resource with type 'CARBONITE'.
// Hint: Use detected.find() or filter()

// const fuel = detected.find( ... )

// if (fuel) {
//    await manipulator.grab(fuel);
// }
`.trim();

export const DEFAULT_MANIPULATOR_CODE = `
// Manipulator Control
// Runs every tick (60Hz)

const detected = manipulator.sensor();

if (detected && detected.length > 0) {
  // Grab the first resource found
  // Note: Grab is an ASYNC action, use await!
  await manipulator.grab(detected[0]);
}
`.trim();

export const DEFAULT_BOT_CODE_RECRUIT = `// UNIT: ALPHA
// MISSION: STANDBY
// WAITING FOR MANUAL OVERRIDE...
`.trim();

export const AUTOMATION_READY_CODE_RECRUIT = `// UNIT: ALPHA
// MISSION: RETRIEVE & REFUEL
// AUTOMATIC CONTROL ESTABLISHED
// PREVIOUS ACTIONS DETECTED >>

// > await bot.move('right') 9 times
// > await bot.take()

// > await bot.move('left') 9 times
// > await bot.drop()
`.trim();

export const AUTOMATION_READY_CODE_EXP = `// UNIT: ALPHA
// MISSION: RETRIEVE & REFUEL
// AUTOMATIC CONTROL ESTABLISHED
// PREVIOUS ACTIONS DETECTED

// TODO: Implement refueling loop
// 1. Check inventory (bot.carry)
// 2. Navigate between 'buffer' and 'engine'
// 3. Transfer resources

// const info = bot.check();
// ...
`.trim();

export const DEFAULT_BOT_CODE_EXP = `
async function findAndMoveCarbonite() {
    const items = bot.peekTile();

    for (const item of items ) {
        if (bot.capacity <= bot.carry) {
            await fillEngineAndReturn(bot.getGridPos().col)
        }
        if (item.type === ItemType.CARBONITE) {
            await bot.takeOne(item);
        }
    }
}

async function fillEngineAndReturn(extra) {
    for (let i = 0; i < 9 + extra; i++) await bot.move('left')
    await bot.drop();
    for (let i = 0; i < 9 + extra; i++) await bot.move('right')
}

await findAndMoveCarbonite()
await bot.move('right')
await findAndMoveCarbonite()
await bot.move('down')
await findAndMoveCarbonite()
await bot.move('left')
await findAndMoveCarbonite()
await bot.move('up')
`.trim();

export const DEFAULT_GLOBAL_CODE = `
// Shared Library
// ============================================
// Any function or variable you define here 
// will be available to ALL Bots and the Manipulator.
// ============================================

// Example:
// function getDistance(a, b) {
//   const dx = a.x - b.x;
//   const dy = a.y - b.y;
//   return Math.sqrt(dx*dx + dy*dy);
// }
`.trim();
