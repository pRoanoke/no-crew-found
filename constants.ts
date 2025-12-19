
import { ResourceType } from './types';

export const CELL_SIZE = 24; 
export const CANVAS_WIDTH = 1000;
export const CANVAS_HEIGHT = 800;

// Align center to a grid line to ensure even spacing
export const SHIP_CENTER_Y = Math.floor((CANVAS_HEIGHT / 2) / CELL_SIZE) * CELL_SIZE;

// Layout Anchors (Right-facing ship)
export const SHIP_NOSE_X = 800; 

// Buffer Room (2x2) - COMPACT
export const BUFFER_ROWS = 2;
export const BUFFER_COLS = 2;
export const BUFFER_GRID_WIDTH = BUFFER_COLS * CELL_SIZE;
export const BUFFER_GRID_HEIGHT = BUFFER_ROWS * CELL_SIZE;
export const BUFFER_START_X = SHIP_NOSE_X - BUFFER_GRID_WIDTH - 20; 
export const BUFFER_START_Y = SHIP_CENTER_Y - (BUFFER_GRID_HEIGHT / 2);

// Hallway (Connector)
export const HALLWAY_LENGTH_TILES = 4;
export const HALLWAY_WIDTH_TILES = 2; // Increased to 2 for better alignment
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

// Storage Room (4x4) - FIRST EXPANSION
export const STORAGE_ROWS = 4;
export const STORAGE_COLS = 4;
export const STORAGE_GRID_WIDTH = STORAGE_COLS * CELL_SIZE;
export const STORAGE_GRID_HEIGHT = STORAGE_ROWS * CELL_SIZE;
// Attached to top of Hallway, centered
export const STORAGE_START_X = HALLWAY_START_X + (HALLWAY_GRID_WIDTH / 2) - (STORAGE_GRID_WIDTH / 2);
export const STORAGE_START_Y = HALLWAY_START_Y - STORAGE_GRID_HEIGHT; 

// Fuel
export const INITIAL_FUEL = 850;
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
};

export const RESOURCE_VALUES: Record<ResourceType, number> = {
  [ResourceType.IRON]: 10,
  [ResourceType.GOLD]: 50,
  [ResourceType.ICE]: 20,
  [ResourceType.TRASH]: 1,
  [ResourceType.COPPER]: 15,
  [ResourceType.CARBONITE]: 3, // Cheap fuel
};

export const RESOURCE_FUEL_VALUES: Record<ResourceType, number> = {
  [ResourceType.TRASH]: 30, // Low but useful
  [ResourceType.CARBONITE]: 250, // INCREASED: Good low-tier fuel
  [ResourceType.IRON]: 15,  // Bad
  [ResourceType.ICE]: 0,    // Consumed but no fuel (melts)
  [ResourceType.GOLD]: 0,   // Waste
  [ResourceType.COPPER]: 5,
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
// SYSTEM BOOT... FAILED.
// ERROR: Syntax Corruption Detected.

// HINT: Check the symbols!
// Functions need parentheses () to run.
// If statements need parentheses () around the condition.

const items = manipulator.sensor[]; // <--- ERROR 1

if (items.length > 0] {             // <--- ERROR 2
   // Grab the first resource
   await manipulator.grab(items[0]);
}
`.trim();

export const EXPERIENCED_MANIPULATOR_CODE = `
// MANIPULATOR CONTROL SYSTEM
// STATUS: OFFLINE. NO FIRMWARE DETECTED.
//
// API REFERENCE:
// manipulator.sensor() -> Returns array of {x, y, type, id}
// await manipulator.grab({x, y}) -> Moves arm and grabs item. Returns boolean.
//
// TODO: Implement search and retrieval logic.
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

export const DEFAULT_BOT_CODE_RECRUIT = `// UNIT MALFUNCTION DETECTED
// AUTOMATED NAVIGATION OFFLINE.
//
// TASK: Use Manual Override (Inspect Bot) to reach the corridor.
`.trim();

export const DEFAULT_BOT_CODE_EXP = `
// LOGISTICS UNIT ONLINE.
// We are drifting slow. Engines are at 42%.

// Scanner indicates the Engine Room is 
// directly WEST (LEFT) from this Buffer zone.

// MISSION:
// 1. Move to buffer items.
// 2. Take Carbonite.
// 3. Move left into hallway, then left into Engine.
// 4. Drop Carbonite.
`.trim();

export const DEFAULT_GLOBAL_CODE = `
// Shared Library
// Functions defined here are available to all Bots and the Manipulator.

function getDistance(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx*dx + dy*dy);
}

// Returns true if the entity's inventory is full
function isFull(entity) {
  return entity.carry >= entity.capacity;
}

// Returns true if the entity has any items
function hasItems(entity) {
  return entity.carry > 0;
}

// Find the closest item from a list
function findClosest(entity, items) {
  let min = Infinity;
  let closest = null;
  for (const item of items) {
     const d = getDistance(entity, item);
     if (d < min) {
       min = d;
       closest = item;
     }
  }
  return closest;
}
`.trim();
