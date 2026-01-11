
export const DOCS_CONTENT = {
  ACADEMY: [
    {
      title: "👋 Flight Academy: New Recruit",
      type: "intro",
      content: "Welcome to the Flight Academy. This crash course covers the JavaScript basics required to operate this vessel."
    },
    {
      title: "📦 Variables",
      type: "lesson",
      desc: "Use `const` for values that don't change, and `let` for values that do.",
      code: `// Define a target once
const target = ItemType.CARBONITE;

// A counter that changes
let foundCount = 0;
foundCount = foundCount + 1;`
    },
    {
      title: "🔀 Logic (If / Else)",
      type: "lesson",
      desc: "Robots need to make decisions. Use `if` statements to check conditions.",
      code: `const items = bot.peekTile();

if (items.length > 0) {
    // Found something!
    await bot.take();
} else {
    // Floor is empty
    await bot.move('right');
}`
    },
    {
      title: "🔄 Loops",
      type: "lesson",
      desc: "Repeat actions or check lists using loops.",
      code: `// Move right 3 times
for (let i = 0; i < 3; i++) {
    await bot.move('right');
}

// Check a list of items
const items = bot.peekTile();
for (const item of items) {
    if (item.type === ItemType.ICE) {
        console.log("Ice detected!");
    }
}`
    },
    {
      title: "⏳ The \"Await\" Rule",
      type: "lesson",
      desc: "**JavaScript is fast. Robots are slow.**\n\nPhysical actions (move, take, grab) return a `Promise`. You MUST use `await` to pause the code until the robot finishes the action.",
      code: `await bot.move('right'); // Waits for arrival
await bot.take();        // Waits for pickup`
    }
  ],
  SHORTCUTS: [
      {
          title: "Navigation & Docs",
          type: "guide",
          desc: "Speed up your workflow with these mouse interactions.",
          items: [
              { label: "Ctrl + Click (Code)", desc: "Hold Ctrl (or Cmd) and click on any keyword (e.g., `move`, `ItemType`) in the editor to open its Manual page." },
              { label: "Ctrl + Click (Console)", desc: "Clicking error messages or logs with Ctrl held will also search the manual." },
              { label: "Ctrl + Scroll", desc: "Zoom the font size of the code editor in or out." }
          ]
      },
      {
          title: "Editor Power Tools",
          type: "guide",
          desc: "The code editor is powered by Monaco (VS Code). Most standard shortcuts apply.",
          items: [
              { label: "F1", desc: "Opens the Command Palette. Access Find/Replace, Theme settings, and more." },
              { label: "Alt + Click", desc: "Add multiple cursors to edit multiple lines at once." },
              { label: "Ctrl + F", desc: "Open the Find widget." },
              { label: "Ctrl + Space", desc: "Trigger IntelliSense / Autocomplete manually." },
              { label: "Ctrl + Click (Canvas)", desc: "Click on any tile in the game view while holding Ctrl to insert its coordinates into your code." }
          ]
      }
  ],
  ESSENTIALS: [
    {
      title: "Core Concepts",
      type: "intro",
      content: "Deep dive into the mechanics of the ship's automation systems."
    },
    {
      title: "Functions & Reuse",
      type: "lesson",
      desc: "Don't copy-paste code. Wrap common tasks in functions. If the function moves a bot, make it `async`.",
      code: `// Define a reusable task
async function dropAndReturn() {
    await bot.drop();
    await bot.move('left');
}

// Use it anywhere
if (bot.carry >= bot.capacity) {
    await dropAndReturn();
}`
    },
    {
      title: "Async Functions",
      type: "lesson",
      desc: "When you create your own functions that use `await`, you must mark them as `async`.",
      code: `async function myTask() {
  await bot.move('up'); // This works
}

function badTask() {
  await bot.move('up'); // ERROR: 'await' only allowed in async functions
}`
    },
    {
      title: "Environment Inspection",
      type: "lesson",
      desc: "Blindly moving or dropping items can be dangerous. Use `bot.inspect()` to check adjacent tiles before interacting with them.",
      code: `const radar = bot.inspect();

// Check if the tile to the left is an Engine
if (radar.left.type === 'engine') {
   console.log("Warning: Incinerator ahead");
}

// Check if there are items below before taking
if (radar.down.items.length > 0) {
   await bot.move('down');
   await bot.take();
}`
    },
    {
        title: "Coordinate System",
        type: "lesson",
        desc: "The ship grid is 24x24 pixels per tile. Bots report position in pixels (`bot.x`), but you can calculate grid coordinates to align logic.",
        code: `const TILE_SIZE = 24;
const gridX = Math.floor(bot.x / TILE_SIZE);
const gridY = Math.floor(bot.y / TILE_SIZE);`
    },
    {
        title: "Blocking vs Non-Blocking",
        type: "lesson",
        desc: "Most checks (like `bot.check()`, `bot.inspect()`) are instant and free. Physical actions (like `await bot.move()`, `await bot.take()`) take time. Inspect freely to make smart decisions without slowing down the bot."
    }
  ],
  WORKFLOW: [
    {
        title: "Tile Inspection & Emergency",
        type: "guide",
        desc: "Interact directly with the environment to debug or clear jams.",
        items: [
            { label: "Click to Inspect", desc: "Click on any grid tile (Buffer, Engine, Storage) to view its inventory." },
            { label: "Incinerate All", desc: "Found inside the Tile Inspector. Instantly destroys all items on that tile. Use this to clear 'Floor Full' errors or remove wrong fuel types from the Engine input." }
        ],
        highlight: "If a bot is stuck waiting for space, check the tile inspector!"
    },
    {
        title: "Manual Override",
        type: "guide",
        desc: "Sometimes automated protocols fail. You can manually control any bot to get it unstuck.",
        items: [
            { label: "Direct Control", desc: "Click the 'Inspect' button (magnifying glass) on any bot to open the Terminal. Use the on-screen D-PAD." },
            { label: "Emergency Actions", desc: "The Terminal also has 'GRAB ALL' and 'DROP ALL' buttons for quick inventory management." }
        ]
    },
    {
        title: "Resource Destruction",
        type: "guide",
        desc: "Not all rooms are for storage. The **Engine Room** incinerates items to create fuel.",
        items: [
            { label: "The Incinerator", desc: "Any item dropped on an Engine tile is instantly destroyed." },
            { label: "Refueling", desc: "Dropping CARBONITE generates fuel. Dropping TRASH destroys it safely." },
            { label: "Hazards", desc: "Dropping valuable ORES (Gold, Iron) destroys them forever. Dropping ICE damages fuel efficiency." }
        ],
        highlight: "Always check the room type using bot.check() or bot.inspect() before dropping items!"
    },
    {
        title: "Execution Modes",
        type: "guide",
        desc: "Choose how your code runs based on the mission requirements.",
        items: [
            { label: "RUN ONCE", desc: "Executes the script one time. When the script finishes, the bot stops." },
            { label: "LOOP", desc: "Automatically restarts the script immediately after it finishes. Useful for patrol routes." },
            { label: "RUN SELECTION", desc: "Highlight specific lines of code and click RUN to execute ONLY that part." }
        ]
    },
    {
        title: "Console & Logging",
        type: "guide",
        desc: "Use the console to debug your logic.",
        items: [
            { label: "console.log(...args)", desc: "Prints values to the black console window at the bottom right." },
            { label: "Renaming Bots", desc: "Double-click a bot's tab name to rename it. Use names like 'MINER-1' to keep organized." }
        ]
    }
  ],
  ACTIONS: [
    { title: "pick", signature: "pick(type: ItemType, count?: number): Promise<void>", desc: "**New Recruit Only**.\n\nIntelligently picks up a specific type of item from the current tile, ignoring other items. Automatically handles stacks.", isAsync: true, example: `await bot.pick(ItemType.IRON, 5); // Pick 5 Iron`, beginnerOnly: true },
    { title: "bring", signature: "bring(type: ItemType, count?: number): Promise<void>", desc: "**New Recruit Only**.\n\nHigh-level automation command. The bot will search for the specified item, travel to it, pick it up, return to the starting location, and drop it.\n\nIt repeats this process until the TOTAL requested count has been delivered.", isAsync: true, example: `// Fetch 5 Carbonite total\nawait bot.bring(ItemType.CARBONITE, 5);`, beginnerOnly: true },
    { title: "goTo", signature: "goTo(tile: {x: number, y: number}): Promise<void>", desc: "**New Recruit Only**.\n\nTravels to a specific coordinate.\n\n**Tip:** Ctrl+Click any tile in the game view to instantly insert its coordinates into your code!", isAsync: true, example: `await bot.goTo({ x: 744, y: 348 });`, beginnerOnly: true },
    { title: "move", signature: "move(dir: Direction): Promise<void>", desc: "Queues a movement command. Resolves when destination is reached.", isAsync: true, example: `await bot.move('up');` },
    { title: "take", signature: "take(): Promise<void>", desc: "Takes ALL items from current tile.", isAsync: true, example: `await bot.take();` },
    { title: "drop", signature: "drop(): Promise<void>", desc: "Drops ALL items to current tile.", isAsync: true, example: `await bot.drop();` },
    { title: "takeOne", signature: "takeOne(item?): Promise<void>", desc: "Takes a single item (or specific item stack) from tile.", isAsync: true, example: `await bot.takeOne();` },
    { title: "dropOne", signature: "dropOne(): Promise<void>", desc: "Drops a single item.", isAsync: true, example: `await bot.dropOne();` },
    { title: "wait", signature: "wait(ms: number): Promise<void>", desc: "Pauses bot execution for a specified duration in milliseconds.", isAsync: true, example: `await bot.wait(1000); // Wait 1 second` },
    { title: "waitFor", signature: "waitFor(condition: () => boolean): Promise<void>", desc: "Pauses execution until the condition function returns true. Checks every 50ms.", isAsync: true, example: `await bot.waitFor(() => bot.carry < bot.capacity);` }
  ],
  CONSTRUCTION: [
    { title: "Automated Construction", type: "intro", content: "With the blueprints decrypted, you can now program bots to construct facility modules directly." },
    { 
        title: "build", 
        signature: "build(type: BuildingType, options?): Promise<void>", 
        desc: "Constructs a building on the current tile. The required resources MUST be present on the floor of the tile. The tile must be empty of other buildings.\n\nLike all physical actions, you MUST use `await`.", 
        isAsync: true, 
        example: `// Build a conveyor facing right
await bot.build('CONVEYOR', { direction: 'right' });

// Build a storage chest
await bot.build('CHEST');` 
    },
    {
        title: "Building Types",
        type: "code",
        desc: "Available building types.",
        code: `type BuildingType = 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB';`
    }
  ],
  SENSORS: [
    { title: "peekTile", signature: "peekTile(): Item[]", desc: "Returns array of items on current tile.", isAsync: false, example: `const items = bot.peekTile();` },
    { title: "check", signature: "check(): { type: RoomType, items: string[] }", desc: "Returns current room type and item types.", isAsync: false, example: `const info = bot.check();` },
    { title: "canMove", signature: "canMove(dir: Direction): boolean", desc: "Returns true if direction is passable.", isAsync: false, example: `if (bot.canMove('up')) { ... }` },
    { title: "inspect", signature: "inspect(): InspectResult", desc: "Returns info about all 4 adjacent tiles.", isAsync: false, example: `const radar = bot.inspect();\nif (radar.up.type !== 'wall') ...` },
    { title: "getGridPos", signature: "getGridPos(): {room: RoomType, col, row} | null", desc: "Returns grid coordinates relative to current room.", isAsync: false, example: `const pos = bot.getGridPos();` },
    { title: "findItems", signature: "findItems(type: ItemType): SearchResult[]", desc: "Scans ALL unlocked rooms for specific items. Returns list of locations sorted by distance.", isAsync: false, example: `const ironLocs = bot.findItems(ItemType.IRON);` }
  ],
  PROPERTIES: [
    { title: "bot.x / bot.y", desc: "World pixel coordinates.", example: `if (bot.x > 500) ...` },
    { title: "bot.carry", desc: "Current load count.", example: `if (bot.carry >= bot.capacity) ...` },
    { title: "bot.capacity", desc: "Max load capacity.", example: `console.log(bot.capacity);` },
    { title: "bot.id", desc: "Unique Bot ID.", example: `console.log(bot.id);` }
  ],
  GAME_API: [
    { title: "Global Methods", type: "intro", content: "These methods are provided by the game OS and are available in ALL scopes (Bots, Manipulator, and Global Lib)." },
    { 
        title: "rooms.inspect(roomName)", 
        desc: "Returns a 2D matrix of TileInfo for a specific room. Useful for writing advanced pathfinding or scanning algorithms.", 
        example: `const storageMap = rooms.inspect('storage');
// Check top-left cell
console.log(storageMap[0][0].items);`
    },
    { 
        title: "console.log(msg)", 
        desc: "Prints message to the system log panel.", 
        example: `console.log("Hello World");`
    }
  ],
  GLOBAL_LIB: [
    { title: "Global Shared Library", type: "intro", content: "The **Global Lib** tab is a special file. Any function or variable you define here is accessible by **ALL** Bots and the Manipulator.\n\nUse it to store helper functions like `getDistance`, `findClosest`, or shared configuration." },
    { title: "Usage Example", type: "code", code: `// IN GLOBAL LIB TAB:
function isFull(bot) {
    return bot.carry >= bot.capacity;
}

// IN BOT TAB:
if (isFull(bot)) {
    await bot.drop();
}` }
  ],
  MANIPULATOR: [
    { title: "sensor", signature: "sensor(): Resource[]", desc: "Returns array of floating resources in range.", isAsync: false, example: `const res = manipulator.sensor();` },
    { title: "grab", signature: "grab(resource: Resource): Promise<boolean>", desc: "Extends arm to grab a resource.", isAsync: true, example: `if (res.length) await manipulator.grab(res[0]);` }
  ],
  TYPES: [
    { 
        title: "Item Interface", 
        type: "code", 
        desc: "Represents a stack of items on the floor or in inventory.",
        code: `interface Item {
  type: ItemType;
  count: number;
}` 
    },
    {
        title: "InspectResult Interface",
        type: "code", 
        desc: "Returned by bot.inspect(). Contains info about all 4 directions.",
        code: `interface InspectResult {
  up: TileInfo;
  down: TileInfo;
  left: TileInfo;
  right: TileInfo;
}`
    },
    {
        title: "TileInfo Interface",
        type: "code", 
        desc: "Details about a specific grid cell.",
        code: `interface TileInfo {
  type: RoomType; // 'void', 'wall', 'buffer', etc
  items: Item[];
}`
    },
    {
        title: "ItemType Enum",
        type: "code",
        desc: "All available resource types.",
        code: `enum ItemType {
  IRON = 'IRON',
  GOLD = 'GOLD',
  ICE = 'ICE',
  TRASH = 'TRASH',
  COPPER = 'COPPER',
  CARBONITE = 'CARBONITE'
}`
    }
  ],
};

// Helper: Resolve keyword to Category
export const resolveDocsCategory = (keyword: string): string | null => {
    if (!keyword) return null;
    const key = keyword.trim().replace(/^bot\./, '').replace(/^manipulator\./, '').replace(/\(\)/, '');
    
    // Check main sections
    const sections: Record<string, string[]> = {
        'ACTIONS': ['move', 'take', 'drop', 'takeOne', 'dropOne', 'pick', 'bring', 'goTo', 'wait', 'waitFor'],
        'CONSTRUCTION': ['build'],
        'SENSORS': ['peekTile', 'check', 'canMove', 'inspect', 'getGridPos', 'findItems'],
        'PROPERTIES': ['x', 'y', 'carry', 'capacity', 'id'],
        'MANIPULATOR': ['sensor', 'grab'],
        'TYPES': ['Item', 'ItemType', 'TileInfo', 'InspectResult', 'Direction', 'RoomType', 'Resource', 'BuildingType'],
        'GAME_API': ['rooms', 'console']
    };

    for (const [cat, keys] of Object.entries(sections)) {
        if (keys.some(k => k === key || k.toLowerCase() === key.toLowerCase())) {
            return cat;
        }
    }

    return null;
};
