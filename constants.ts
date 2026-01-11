
import { ResourceType } from './types';
import { BUILDINGS } from './constants/buildings';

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
  [ResourceType.COPPER_INGOT]: '#f97316', // Orange 500 (Refined Copper)
  [ResourceType.GEAR]: '#60a5fa', // Blue 400 (Tech)
  [ResourceType.WIRE]: '#fdba74', // Orange 300
  [ResourceType.MICRO_SCHEME]: '#4ade80', // Green 400
};

export const RESOURCE_VALUES: Record<ResourceType, number> = {
  [ResourceType.IRON]: 10,
  [ResourceType.GOLD]: 50,
  [ResourceType.ICE]: 20,
  [ResourceType.TRASH]: 1,
  [ResourceType.COPPER]: 15,
  [ResourceType.CARBONITE]: 3, // Cheap fuel
  [ResourceType.CHEST]: 0, // No monetary value, story item
  [ResourceType.IRON_INGOT]: 25, 
  [ResourceType.COPPER_INGOT]: 30,
  [ResourceType.GEAR]: 75,
  [ResourceType.WIRE]: 15,
  [ResourceType.MICRO_SCHEME]: 200,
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
  [ResourceType.COPPER_INGOT]: 0,
  [ResourceType.GEAR]: 0,
  [ResourceType.WIRE]: 0,
  [ResourceType.MICRO_SCHEME]: 0,
};

// RECIPES
export interface Recipe {
    id: string;
    name: string;
    inputs: Partial<Record<ResourceType, number>>;
    outputs: Partial<Record<ResourceType, number>>;
}

export const ASSEMBLER_RECIPES: Record<string, Recipe> = {
    'GEAR': {
        id: 'GEAR',
        name: 'Iron Gear',
        inputs: { [ResourceType.IRON_INGOT]: 1 },
        outputs: { [ResourceType.GEAR]: 1 }
    },
    'WIRE': {
        id: 'WIRE',
        name: 'Copper Wire',
        inputs: { [ResourceType.COPPER_INGOT]: 1 },
        outputs: { [ResourceType.WIRE]: 5 }
    },
    'MICRO_SCHEME': {
        id: 'MICRO_SCHEME',
        name: 'Micro Scheme',
        inputs: { [ResourceType.WIRE]: 2, [ResourceType.IRON_INGOT]: 1 },
        outputs: { [ResourceType.MICRO_SCHEME]: 1 }
    }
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

// Mapped from BUILDINGS config
export const BUILDING_COSTS = {
    SMELTERY: BUILDINGS.SMELTERY.cost,
    ASSEMBLER: BUILDINGS.ASSEMBLER.cost,
    CONVEYOR: BUILDINGS.CONVEYOR.cost,
    CHEST: BUILDINGS.CHEST.cost,
    LAB: BUILDINGS.LAB.cost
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

// Use the Global Library helper
await scanAndGrab(ItemType.CARBONITE);
await scanAndGrab(ItemType.IRON);
`.trim();

export const DEFAULT_BOT_CODE_RECRUIT = `// UNIT: ALPHA
// MISSION: STANDBY
// WAITING FOR MANUAL OVERRIDE...
`.trim();

export const AUTOMATION_READY_CODE_RECRUIT = `// UNIT: ALPHA
// MISSION: RETRIEVE & REFUEL
// AUTOMATIC CONTROL ESTABLISHED

// We need to keep the engine running.
// Instead of writing complex loops manually, use the automated command:

await bot.bring(ItemType.CARBONITE, 5);

// This will automatically:
// 1. Find Carbonite
// 2. Go get it
// 3. Bring it here
// 4. Drop it
// 5. Repeat until 5 units are delivered
`.trim();

export const AUTOMATION_READY_CODE_EXP = `
async function fillEngineAndReturn(extra) {
    for (let i = 0; i < 9 + extra; i++) await bot.move('left')
    await bot.drop();
    for (let i = 0; i < 9 + extra; i++) await bot.move('right')
}

await findAndGrab(bot, [{ type: ItemType.CARBONITE, count: 5 }])

await fillEngineAndReturn(bot.getGridPos().col);
`.trim();

export const DEFAULT_BOT_CODE_EXP = `
async function fillEngineAndReturn(extra) {
    for (let i = 0; i < 9 + extra; i++) await bot.move('left')
    await bot.drop();
    for (let i = 0; i < 9 + extra; i++) await bot.move('right')
}

await findAndGrab(bot, [{ type: ItemType.CARBONITE, count: 5 }])

await fillEngineAndReturn(bot.getGridPos().col);
`.trim();

export const DEFAULT_GLOBAL_CODE_RECRUIT = `
// Shared Library
// Define helper functions here to use them in any Bot or the Manipulator.
`.trim();

export const BEGINNER_GRAB_FUNC = `
/**
 * Helper: Grab a specific resource
 * Usage: await grab(ItemType.CARBONITE);
 */
async function grab(type) {
  // Only works for Manipulator
  if (typeof manipulator === 'undefined') return false;
  
  const resources = manipulator.sensor();
  const target = resources.find(r => r.type === type);
  
  if (target) {
    return await manipulator.grab(target);
  }
  return false;
}
`;

export const DEFAULT_GLOBAL_CODE_EXP = `
// Shared Library
// ============================================
// Helper functions for Bots and Manipulator
// ============================================

const ROOMS = {
  buffer:   { x: 732, y: 360 },
  hallway:  { x: 540, y: 360 },
  engine:   { x: 492, y: 360 },
  storage:  { x: 636, y: 264 },
  quarters: { x: 540, y: 264 },
  lab:      { x: 636, y: 408 },
  mining:   { x: 540, y: 408 }
};

const TILE_SIZE = 24;

/**
 * MANIPULATOR: Auto-grab a specific resource type
 */
async function scanAndGrab(type) {
  // Only works for Manipulator
  if (typeof manipulator === 'undefined') return false;
  
  const resources = manipulator.sensor();
  const target = resources.find(r => r.type === type);
  
  if (target) {
    return await manipulator.grab(target);
  }
  return false;
}

/**
 * BOT: Move N times in a direction
 */
async function moveRel(bot, dir, steps) {
  for (let i = 0; i < steps; i++) {
    await bot.move(dir);
  }
}

/**
 * BOT: Navigate to a Room
 * Usage: await goTo(bot, 'engine', 1, 0);
 */
async function goTo(bot, roomName, col = 0, row = 0) {
  const room = ROOMS[roomName];
  if (!room) {
    console.error('Unknown room:', roomName);
    return;
  }

  // Calculate target pixel coordinates (center of tile)
  const tx = room.x + (col * TILE_SIZE) + (TILE_SIZE / 2);
  const ty = room.y + (row * TILE_SIZE) + (TILE_SIZE / 2);

  // Pathfinding (Hallway Spinal Logic)
  // 1. If in Hallway band (vertical center), align X first.
  // 2. Otherwise align Y to reach Hallway band.
  let safety = 100;
  while (safety-- > 0) {
    const dx = tx - bot.x;
    const dy = ty - bot.y;

    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) break;

    const inHallwayBand = bot.y > 350 && bot.y < 420;
    let dir = '';

    if (inHallwayBand && Math.abs(dx) > 12) {
       dir = dx > 0 ? 'right' : 'left';
    } else if (Math.abs(dy) > 12) {
       dir = dy > 0 ? 'down' : 'up';
    } else if (Math.abs(dx) > 12) {
       dir = dx > 0 ? 'right' : 'left';
    }
    
    if (dir && bot.canMove(dir)) {
        await bot.move(dir);
    } else {
        break;
    }
  }
}

/**
 * BOT: Find and Gather Items
 * Scans all known sectors for specific items, navigates to them, grabs them, 
 * and returns to the starting position.
 * 
 * Usage: await findAndGrab(bot, [{ type: ItemType.IRON, count: 5 }]);
 */
async function findAndGrab(bot, requirements) {
    const startPos = bot.getGridPos();
    if (!startPos) {
        console.error("Unknown start position. Cannot return.");
        return;
    }

    for (const req of requirements) {
        let collected = 0;
        
        while (collected < req.count) {
            // Capacity Check
            if (bot.carry >= bot.capacity) {
                console.log("Bot capacity full. Returning.");
                break;
            }

            const locations = bot.findItems(req.type);
            if (!locations || locations.length === 0) {
                console.log("No " + req.type + " found in unlocked sectors.");
                break;
            }

            // Sort by distance (Nearest first)
            locations.sort((a, b) => {
                const distA = Math.abs(a.x - bot.x) + Math.abs(a.y - bot.y);
                const distB = Math.abs(b.x - bot.x) + Math.abs(b.y - bot.y);
                return distA - distB;
            });

            const target = locations[0];
            await goTo(bot, target.room, target.col, target.row);

            // Take logic (Handle stacks)
            let foundOnTile = true;
            while (foundOnTile && collected < req.count && bot.carry < bot.capacity) {
                const currentItems = bot.peekTile();
                const idx = currentItems.findIndex(i => i.type === req.type);
                
                if (idx !== -1) {
                    await bot.takeOne(idx);
                    collected++;
                } else {
                    foundOnTile = false;
                }
            }
        }
    }

    // Return to start
    await goTo(bot, startPos.room, startPos.col, startPos.row);
}
`.trim();
