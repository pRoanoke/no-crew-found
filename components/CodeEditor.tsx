
import React, { useState, useEffect, useRef } from 'react';
import { Bot, Manipulator } from '../types';
import Editor from '@monaco-editor/react';

interface CodeEditorProps {
  bots: Bot[];
  manipulator: Manipulator;
  manipulatorCode: string;
  globalCode: string;
  activeTab: string;
  onTabChange: (id: string) => void;
  onUpdateManipulator: (code: string) => void;
  onUpdateGlobal: (code: string) => void;
  onUpdateBot: (id: string, code: string) => void;
  onRenameBot: (id: string, name: string) => void;
  onBuyBot: () => void;
  onUpgradeManipulator: (type: 'RANGE' | 'SPEED') => void;
  onUpgradeBuffer: (type: 'STACK') => void;
  onToggleBotActive: (id: string) => void;
  onRunSelectedBot: (id: string, code: string) => void;
  onOpenAcademy: () => void;
  credits: number;
  bufferStackLevel: number;
  showTutorialBasics: boolean;
  editorWidth: number;
}

// -- TYPESCRIPT DEFINITIONS --
const COMMON_DTS = `
  type Direction = 'up' | 'down' | 'left' | 'right';
  type RoomType = 'buffer' | 'engine' | 'hallway' | 'void' | 'wall' | 'storage';
  
  enum ItemType {
    IRON = 'IRON',
    GOLD = 'GOLD',
    ICE = 'ICE',
    TRASH = 'TRASH',
    COPPER = 'COPPER',
    CARBONITE = 'CARBONITE',
  }

  interface Item {
    type: string;
    value: number;
    count: number;
  }

  // Explicitly Whitelist Console methods
  declare var console: {
      log(...args: any[]): void;
      warn(...args: any[]): void;
      error(...args: any[]): void;
      info(...args: any[]): void;
  };

  declare var Math: Math;
`;

const BOT_DTS = `
  ${COMMON_DTS}

  interface TileInfo {
    type: RoomType;
    items: Item[];
  }
  
  interface InspectResult {
    up: TileInfo;
    down: TileInfo;
    left: TileInfo;
    right: TileInfo;
  }

  interface BotAPI {
    readonly x: number;
    readonly y: number;
    readonly tile: { x: number; y: number };
    readonly room: RoomType;
    readonly carry: number;
    readonly capacity: number;
    
    hasItem(): boolean;
    move(dir: Direction): Promise<void>;
    take(): Promise<void>;
    drop(): Promise<void>;
    takeOne(indexOrItem: number | Item): Promise<void>;
    dropOne(): Promise<void>;
    peekTile(): Item[];
    inspect(): InspectResult;
    check(): { type: RoomType, items: string[] } | null;
    canMove(dir: Direction): boolean;
    scanBuffer(): { x: number, y: number, count: number } | null;
    getGridPos(): { room: RoomType, col: number, row: number } | null;
  }
  
  interface RoomsAPI {
    buffer: { width: number, height: number, maxStack: number, totalItems: number };
    engine?: { width: number, height: number, maxStack: number, totalItems: number, fuel: number, maxFuel: number };
    hallway?: { width: number, height: number };
  }

  declare var bot: BotAPI;
  declare var rooms: RoomsAPI;
`;

const MANIPULATOR_DTS = `
  ${COMMON_DTS}

  interface Resource {
    x: number;
    y: number;
    type: string;
    id: string;
  }

  interface ManipulatorAPI {
    sensor(): Resource[];
    grab(x: number, y: number): Promise<boolean>;
    grab(res: Resource): Promise<boolean>;
  }
  
  declare var manipulator: ManipulatorAPI;
`;

// -- DOCUMENTATION UI COMPONENTS --
const DocCodeBlock = ({ code }: { code: string }) => (
  <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 my-3 font-mono text-sm text-blue-300 relative group overflow-x-auto shadow-inner">
    <pre>{code}</pre>
    <button 
      onClick={() => navigator.clipboard.writeText(code)}
      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-slate-800 text-slate-400 hover:text-white text-xs px-2 py-1 rounded transition-opacity"
    >
      Copy
    </button>
  </div>
);

const DocCard = ({ title, signature, desc, params, returns, example, isAsync }: any) => (
  <div className="mb-8 group">
    <div className="flex justify-between items-baseline mb-2 border-b border-slate-700 pb-2">
       <h4 className="text-lg font-bold text-space-accent font-mono flex items-center gap-2">
         <span className="w-2 h-2 bg-space-accent rounded-full opacity-50 group-hover:opacity-100 transition-opacity"></span>
         {title}
       </h4>
       <div className="flex gap-2">
         {isAsync && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-900/50 text-purple-300 border border-purple-700 tracking-wider">ASYNC</span>}
         {!isAsync && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-900/50 text-blue-300 border border-blue-700 tracking-wider">SYNC</span>}
       </div>
    </div>
    
    <div className="pl-4 border-l-2 border-slate-800 group-hover:border-slate-700 transition-colors">
       {signature && <div className="text-xs text-slate-500 font-mono mb-2 bg-black/20 p-1 rounded inline-block px-2">{signature}</div>}
       <p className="text-slate-300 mb-4 leading-relaxed">{desc}</p>
       
       {params && (
         <div className="mb-3">
           <span className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Parameters</span>
           <ul className="mt-1 space-y-1">
             {params.map((p: string, i: number) => (
               <li key={i} className="text-sm text-slate-400 font-mono pl-2">{p}</li>
             ))}
           </ul>
         </div>
       )}

       {returns && (
         <div className="mb-3">
           <span className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Returns</span>
           <p className="text-sm text-slate-400 font-mono mt-1">{returns}</p>
         </div>
       )}

       {example && (
         <div className="mt-4">
           <span className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Example Usage</span>
           <DocCodeBlock code={example} />
         </div>
       )}
    </div>
  </div>
);

const DocsOverlay = ({ onClose, activeTab, startCategory }: { onClose: () => void, activeTab: string, startCategory?: string }) => {
  const isManipulator = activeTab === 'manipulator';
  const isGlobal = activeTab === 'global';
  const isBot = !isManipulator && !isGlobal;
  const [category, setCategory] = useState<'ACADEMY' | 'ESSENTIALS' | 'ACTIONS' | 'SENSORS' | 'PROPERTIES' | 'WORKFLOW' | 'TYPES' | 'GLOBAL'>('ESSENTIALS');

  useEffect(() => {
      if (startCategory) {
          setCategory(startCategory as any);
      } else if (isGlobal) {
          setCategory('GLOBAL');
      }
  }, [startCategory, isGlobal]);

  useEffect(() => {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
  }, []);

  return (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm font-sans text-slate-300 animate-fade-in p-4 sm:p-8">
    <div className="w-full max-w-6xl h-full max-h-[90vh] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden relative">
        <div className="h-16 border-b border-slate-700 flex justify-between items-center px-6 bg-slate-950 shrink-0">
           <div className="flex items-center gap-4">
             <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center text-2xl border border-slate-700">
               {isBot ? '🤖' : isManipulator ? '🏗️' : '🌍'}
             </div>
             <div>
                 <h2 className="text-xl font-bold text-white tracking-tight">
                   {category === 'ACADEMY' ? 'Flight Academy' : (isManipulator ? 'Manipulator API' : isGlobal ? 'Global Library' : 'Bot Unit API')}
                 </h2>
                 <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">System Documentation v1.0</p>
             </div>
           </div>
           <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors text-xl font-bold">✕</button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="w-64 bg-slate-925 border-r border-slate-700 flex flex-col p-4 gap-2 shrink-0 overflow-y-auto">
             {startCategory === 'ACADEMY' && (
                 <button onClick={() => setCategory('ACADEMY')} className={`text-left px-4 py-3 mb-4 rounded-lg text-sm font-bold transition-all border border-yellow-500/30 ${category === 'ACADEMY' ? 'bg-yellow-900/20 text-yellow-400 shadow-lg' : 'text-yellow-600 hover:bg-slate-800 hover:text-yellow-400'}`}>
                    🎓 Flight Academy
                 </button>
             )}
             {isBot && (
               <>
                 <div className="text-xs text-slate-500 font-bold uppercase tracking-widest px-3 mt-4 mb-2">Guide</div>
                 <button onClick={() => setCategory('ESSENTIALS')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'ESSENTIALS' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Core Concepts</button>
                 <button onClick={() => setCategory('WORKFLOW')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'WORKFLOW' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Workflow & Tools</button>
                 <div className="text-xs text-slate-500 font-bold uppercase tracking-widest px-3 mt-6 mb-2">Reference</div>
                 <button onClick={() => setCategory('ACTIONS')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'ACTIONS' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Physical Actions</button>
                 <button onClick={() => setCategory('SENSORS')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'SENSORS' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Sensors & Vision</button>
                 <button onClick={() => setCategory('PROPERTIES')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'PROPERTIES' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Unit Properties</button>
                 <button onClick={() => setCategory('TYPES')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'TYPES' ? 'bg-slate-800 text-space-accent border-slate-600 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Data Structures</button>
                 <button onClick={() => setCategory('GLOBAL')} className={`text-left px-4 py-3 rounded-lg text-sm font-bold transition-all border ${category === 'GLOBAL' ? 'bg-purple-900/50 text-purple-300 border-purple-500 shadow-lg' : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>Global Lib</button>
               </>
             )}
             {isManipulator && (
                 <div className="p-4 bg-slate-800/50 rounded border border-slate-700 text-xs text-slate-400">The Manipulator is a stationary arm. It uses a simplified API focused on finding and grabbing items.</div>
             )}
             {isGlobal && (
                 <div className="p-4 bg-slate-800/50 rounded border border-slate-700 text-xs text-slate-400">Global code is shared. Use it for helper functions like distance checks or pathfinding logic.</div>
             )}
          </div>
          <div className="flex-1 overflow-y-auto p-8 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent bg-slate-900">
            <div className="max-w-4xl mx-auto">
              {/* --- ACADEMY FOR BEGINNERS (ELI7) --- */}
              {category === 'ACADEMY' && (
                  <div className="space-y-12 animate-fade-in">
                      <div className="bg-gradient-to-r from-purple-900/50 to-slate-900 border border-purple-500/30 p-8 rounded-2xl">
                          <h3 className="text-3xl font-bold text-white mb-4">👋 Welcome, Cadet!</h3>
                          <p className="text-lg text-slate-300 leading-relaxed">
                              You are the commander of this ship. You do not fly it manually. You write the <b className="text-white">Orders</b> (Code), and the Bots follow them.
                          </p>
                      </div>
                      <div>
                          <h4 className="text-2xl font-bold text-yellow-400 mb-4 flex items-center gap-3">
                              <span>📦</span> Lesson 1: Safe Typing
                          </h4>
                          <p className="text-slate-300 mb-4">
                             Computers are literal. If you type "Crbonite" instead of "Carbonite", the ship crashes.
                             Use the <code>ItemType</code> list. It's safer.
                          </p>
                          <DocCodeBlock code={`// Bad - Speling mistakes cause crashes
if (item.type === "Crbonite") { ... } 

// Good - The ship knows what this is
if (item.type === ItemType.CARBONITE) { ... }`} />
                      </div>
                      <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
                          <h4 className="text-2xl font-bold text-red-400 mb-4 flex items-center gap-3">
                              <span>⏳</span> Lesson 2: The "Await" Rule
                          </h4>
                          <p className="text-slate-300 mb-4">
                              <b>JavaScript is fast. Robots are slow.</b>
                          </p>
                          <p className="text-slate-300 mb-4">
                              If you tell a bot to <code>move</code>, it takes time for the motors to turn. You MUST tell the code to <b>wait</b> for the bot to finish moving before giving the next command.
                          </p>
                          <p className="text-slate-300 mb-4">We do this with the keyword <code>await</code>.</p>
                          <DocCodeBlock code={`// 1. Start moving right... AND WAIT until arrived.
await bot.move('right');

// 2. Now that we are there, pick up the item.
await bot.take();`} />
                      </div>
                      <div>
                          <h4 className="text-2xl font-bold text-purple-400 mb-4 flex items-center gap-3">
                              <span>🧩</span> Lesson 3: Functions
                          </h4>
                          <p className="text-slate-300 mb-4">
                              You can group commands into your own functions to keep code clean.
                              <b>Important:</b> If your function moves a bot, it must be <code>async</code>.
                          </p>
                          <DocCodeBlock code={`// Define a custom job
async function deliverPayload() {
   await bot.move('left');
   await bot.drop();
}

// Use it
if (bot.carry > 0) {
   await deliverPayload();
}`} />
                      </div>
                      <div>
                          <h4 className="text-2xl font-bold text-cyan-400 mb-4 flex items-center gap-3">
                              <span>🔄</span> Lesson 4: Loops
                          </h4>
                          <p className="text-slate-300 mb-4">
                              Use loops to check lists of items.
                          </p>
                          <DocCodeBlock code={`const items = bot.peekTile();

// Check every item on the floor
for (const item of items) {
    if (item.type === ItemType.CARBONITE) {
        console.log("Found fuel!");
    }
}`} />
                      </div>
                  </div>
              )}
              {isBot && category === 'ESSENTIALS' && (
                <div className="space-y-8 animate-fade-in">
                   <div className="bg-gradient-to-br from-indigo-900/40 to-slate-900 border border-indigo-500/30 p-8 rounded-2xl">
                      <h3 className="text-2xl font-bold text-white mb-4">The Async World</h3>
                      <p className="text-slate-300 mb-6 text-lg leading-relaxed">
                        Unlike standard programming, your bots exist in a physical simulation. Moving a motor or grabbing an item takes <b>time</b>.
                        Because of this, all physical actions return a <code>Promise</code> that resolves when the action completes.
                      </p>
                      
                      <div className="bg-slate-950/80 p-6 rounded-xl border border-slate-800">
                         <h4 className="text-red-400 font-bold mb-2 flex items-center gap-2">
                             <span>⚠️</span> IMPORTANT RULE
                         </h4>
                         <p className="text-slate-400 mb-4">
                            You MUST use the <code className="text-yellow-400 font-bold bg-slate-900 px-1 rounded">await</code> keyword before any action command.
                         </p>
                         <DocCodeBlock code={`// ✅ CORRECT: The script waits for the move to finish before taking.
await bot.move('right');
await bot.take();

// ❌ INCORRECT: The script fires 'move' then immediately tries to 'take'.
// This will likely fail because the bot hasn't reached the items yet.
bot.move('right'); 
bot.take();`} />
                      </div>
                   </div>
                </div>
              )}
              {isBot && category === 'WORKFLOW' && (
                <div className="animate-fade-in">
                   <h3 className="text-2xl font-bold text-white mb-8 border-b border-slate-800 pb-4">Workflow & Tools</h3>
                   <DocCard title="Run Mode: LOOP vs ONCE" desc={<><p className="mb-2">There are two ways to execute your bot code:</p><ul className="list-disc pl-5 space-y-2 mb-4 text-slate-300"><li><b className="text-blue-400">Run Once:</b> Executes the script from top to bottom exactly one time. When the script finishes, the bot goes into STANDBY mode. This is safe for testing logic.</li><li><b className="text-space-accent">Loop Mode:</b> When the script finishes, it immediately starts again from the top. This is used for automation.</li></ul></>} isAsync={false} />
                   <DocCard title="Run Selected Code" desc={<><p className="mb-2">You don't always have to run the entire file. You can test small snippets of logic quickly:</p><ol className="list-decimal pl-5 space-y-2 mb-4 text-slate-300"><li>Highlight a specific block of code in the editor.</li><li>The "RUN" button will change to <b className="text-white bg-blue-600 px-1 rounded text-xs">RUN SELECTED</b>.</li><li>Click it to execute <i>only</i> that snippet immediately.</li></ol></>} isAsync={false} />
                   <DocCard title="Bot Inspector & Manual Override" desc={<><p className="mb-2">Click on any bot directly on the <b>Game Canvas</b> to open the Inspector Terminal.</p><ul className="list-disc pl-5 space-y-2 mb-4 text-slate-300"><li><b>Inventory View:</b> See exactly what items (and how many) are in the cargo hold.</li><li><b>Status Log:</b> View the current action state or crash errors.</li><li><b>Manual D-Pad:</b> Manually move the bot (Up/Down/Left/Right) to unstick it.</li><li><b>Emergency Dump:</b> Buttons to instantly "Grab All" or "Drop All" items on the current tile.</li></ul></>} isAsync={false} />
                </div>
              )}
              {isBot && category === 'ACTIONS' && (
                <div className="animate-fade-in">
                  <h3 className="text-2xl font-bold text-white mb-8 border-b border-slate-800 pb-4">Physical Actions</h3>
                  <DocCard title="move" signature="move(direction: 'up'|'down'|'left'|'right'): Promise<void>" desc="Queues a movement command. The bot will engage motors to move one grid tile in the specified direction. If the path is blocked by a wall or void, the promise rejects (throws error)." isAsync={true} example={`await bot.move('up');\nawait bot.move('right');`} />
                  <DocCard title="take / takeOne" signature="take(): Promise<void> | takeOne(indexOrItem): Promise<void>" desc="Transfers items from the floor tile to the bot's internal cargo. 'take()' attempts to fill the cargo capacity with any available items. 'takeOne' accepts an index OR an item object to grab specifically." params={['indexOrItem: The array index OR the item object itself (from peekTile) to grab.']} isAsync={true} example={`const items = bot.peekTile();\n// Grab by object\nif (items[0].type === ItemType.CARBONITE) {\n    await bot.takeOne(items[0]);\n}`} />
                  <DocCard title="drop / dropOne" signature="drop(): Promise<void> | dropOne(): Promise<void>" desc="Unloads items from the bot's cargo to the floor. 'drop()' unloads everything. 'dropOne()' acts like a stack pop, dropping the last item that was added." isAsync={true} example={`await bot.move('right');\nawait bot.drop();`} />
                </div>
              )}
              {isBot && category === 'SENSORS' && (
                <div className="animate-fade-in">
                  <h3 className="text-2xl font-bold text-white mb-8 border-b border-slate-800 pb-4">Sensors & Inspection</h3>
                  <DocCard title="inspect" signature="inspect(): { up: TileInfo, down: TileInfo, left: TileInfo, right: TileInfo }" desc="Activates the short-range scanner. Returns a snapshot of the four adjacent tiles." isAsync={false} returns="Object containing tile info (type, items[]) for each direction." example={`const surroundings = bot.inspect();\nif (surroundings.right.type === 'wall') {\n    console.log("Blocked to the right!");\n}`} />
                  <DocCard title="peekTile" signature="peekTile(): Item[]" desc="Scans the tile directly underneath the bot. Useful for checking what items are available to pickup." isAsync={false} returns="Array of { type, value, count } objects." example={`const items = bot.peekTile();\nfor (const item of items) {\n    console.log("I am standing on " + item.type);\n}`} />
                  <DocCard title="check" signature="check(): { type: RoomType, items: string[] }" desc="A lightweight alternative to peekTile. Returns the room type (e.g., 'buffer', 'engine') and a list of item names." isAsync={false} example={`const loc = bot.check();\nif (loc.type === 'engine') {\n    await bot.drop();\n}`} />
                  <DocCard title="canMove" signature="canMove(dir: Direction): boolean" desc="Predictive sensor. Checks if moving in the given direction would result in a collision or falling into the void." isAsync={false} returns="true if safe to move, false otherwise." example={`while (bot.canMove('right')) {\n    await bot.move('right');\n}`} />
                </div>
              )}
              {isBot && category === 'PROPERTIES' && (
                <div className="animate-fade-in">
                   <h3 className="text-2xl font-bold text-white mb-8 border-b border-slate-800 pb-4">Bot Properties</h3>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-space-accent transition-colors group"><code className="text-lg text-space-accent font-bold group-hover:text-white transition-colors">bot.x, bot.y</code><p className="text-sm text-slate-400 mt-2">Current absolute world coordinates in pixels.</p></div>
                      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-space-accent transition-colors group"><code className="text-lg text-space-accent font-bold group-hover:text-white transition-colors">bot.tile.x, bot.tile.y</code><p className="text-sm text-slate-400 mt-2">Current grid coordinates (useful for logic mapping).</p></div>
                      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-space-accent transition-colors group"><code className="text-lg text-space-accent font-bold group-hover:text-white transition-colors">bot.carry</code><p className="text-sm text-slate-400 mt-2">Total number of items currently in inventory.</p></div>
                      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-space-accent transition-colors group"><code className="text-lg text-space-accent font-bold group-hover:text-white transition-colors">bot.capacity</code><p className="text-sm text-slate-400 mt-2">Maximum items this bot can hold (Upgradeable).</p></div>
                   </div>
                   <div className="mt-8"><DocCard title="getGridPos" signature="getGridPos(): { room: string, col: number, row: number }" desc="Returns coordinates relative to the specific room the bot is in (e.g. Buffer Row 0, Col 1). Useful for precise room-based logic." isAsync={false} example={`const pos = bot.getGridPos();\nif (pos.room === 'buffer' && pos.col === 0 && pos.row === 0) {\n    console.log("At spawn point");\n}`} /></div>
                </div>
              )}
              {isBot && category === 'TYPES' && (
                 <div className="animate-fade-in space-y-6">
                     <h3 className="text-2xl font-bold text-white mb-6 border-b border-slate-800 pb-4">Data Structures</h3>
                     <p className="text-slate-400 mb-4">Reference for the object shapes returned by API calls.</p>
                     <div><h4 className="text-space-accent font-bold font-mono mb-2">Item</h4><DocCodeBlock code={`interface Item {\n  type: string;\n  value: number;\n  count: number;\n}`} /></div>
                     <div><h4 className="text-space-accent font-bold font-mono mb-2">TileInfo</h4><DocCodeBlock code={`interface TileInfo {\n  type: 'buffer' | 'engine' | 'hallway' | 'storage' | 'wall' | 'void';\n  items: Item[];\n}`} /></div>
                     <div><h4 className="text-space-accent font-bold font-mono mb-2">InspectResult</h4><DocCodeBlock code={`interface InspectResult {\n  up: TileInfo;\n  down: TileInfo;\n  left: TileInfo;\n  right: TileInfo;\n}`} /></div>
                 </div>
              )}
              {isManipulator && (
                <div className="space-y-8 animate-fade-in">
                   <div className="bg-slate-800 p-8 rounded-xl border border-slate-700"><h3 className="text-xl font-bold text-white mb-4">Manipulator System</h3><p className="text-slate-300 leading-relaxed">The manipulator arm is a stationary crane used to salvage resources. It uses a simplified API focused on finding and grabbing items.</p></div>
                   <DocCard title="manipulator.sensor" signature="sensor(): Resource[]" desc="Activates the deep-space radar. Returns an array of resources (asteroids, scrap) currently within reach of the arm." isAsync={false} returns="Array of { x, y, type, id }" example={`const targets = manipulator.sensor();\nconsole.log("Found " + targets.length + " objects.");`} />
                   <DocCard title="manipulator.grab" signature="grab(resource: Resource): Promise<boolean>" desc="Directs the arm to extend towards a target resource. If the resource is still there when the arm arrives, it grabs it and deposits it into the Buffer. Requires await." isAsync={true} params={['resource: The object object returned from sensor() to grab.']} example={`const items = manipulator.sensor();\nif (items.length > 0) {\n  await manipulator.grab(items[0]);\n}`} />
                </div>
              )}
              {(isGlobal || category === 'GLOBAL') && (
                <div className="space-y-8 animate-fade-in">
                    <div className="bg-slate-800 p-8 rounded-xl border border-slate-700"><h3 className="text-xl font-bold text-white mb-4">Global Shared Library</h3><p className="text-slate-300 leading-relaxed">The Global Library is a special script file. Functions and variables defined here are injected into the scope of <b>ALL</b> Bots and the Manipulator.</p></div>
                   <DocCard title="How to Use" desc="Code written in the 'Global Lib' tab is automatically loaded before any Bot code runs." isAsync={false} example={`// 1. Define in Global Tab:\nfunction sayHello(name) {\n    console.log("Hello " + name);\n}\n\n// 2. Use in Bot Tab:\nsayHello(bot.name);`} />
                   <DocCard title="Example: Distance Calculator" signature="function getDistance(a, b)" desc="A common helper to find the distance between two points." isAsync={false} example={`function getDistance(a, b) {\n  const dx = a.x - b.x;\n  const dy = a.y - b.y;\n  return Math.sqrt(dx*dx + dy*dy);\n}`} />
                </div>
              )}
            </div>
          </div>
        </div>
    </div>
  </div>
  );
};

const CodeEditor = ({ 
  bots, 
  manipulator,
  manipulatorCode, 
  globalCode, 
  activeTab, 
  onTabChange, 
  onUpdateManipulator, 
  onUpdateGlobal, 
  onUpdateBot, 
  onRenameBot, 
  onBuyBot, 
  onUpgradeManipulator, 
  onUpgradeBuffer, 
  onToggleBotActive, 
  onRunSelectedBot, 
  onOpenAcademy,
  credits, 
  bufferStackLevel, 
  showTutorialBasics,
  editorWidth 
}: CodeEditorProps) => {
  const [tempCode, setTempCode] = useState('');
  const [showDocs, setShowDocs] = useState(false);
  const [docsCategory, setDocsCategory] = useState<string | undefined>(undefined);
  const [selectedText, setSelectedText] = useState<string>('');
  const [executionLine, setExecutionLine] = useState<number | undefined>(undefined);
  
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<any[]>([]);
  const draftsRef = useRef<{ [key: string]: string }>({});

  const isManipulator = activeTab === 'manipulator';
  const isGlobal = activeTab === 'global';
  const activeBot = bots.find(b => b.id === activeTab);

  const getDeployedCode = (tabId: string) => {
     if (tabId === 'manipulator') return manipulatorCode;
     if (tabId === 'global') return globalCode;
     const bot = bots.find(b => b.id === tabId);
     return bot ? bot.code : '';
  };
  
  const registerTypes = (tab: string) => {
      if (!monacoRef.current) return;
      const monaco = monacoRef.current;
      monaco.languages.typescript.javascriptDefaults.setExtraLibs([]);
      let libSource = COMMON_DTS;
      if (tab === 'manipulator') libSource += MANIPULATOR_DTS;
      else if (tab === 'global') libSource += COMMON_DTS;
      else libSource += BOT_DTS;
      monaco.languages.typescript.javascriptDefaults.addExtraLib(libSource, 'ts:filename.d.ts');
  };

  useEffect(() => {
      const draft = draftsRef.current[activeTab];
      if (draft !== undefined) setTempCode(draft);
      else setTempCode(getDeployedCode(activeTab));
      if (monacoRef.current) registerTypes(activeTab);
      setExecutionLine(undefined);
      setEditingTabId(null);
  }, [activeTab]); 

  useEffect(() => {
      const handler = (e: any) => {
          if (e.detail.botId === activeTab) setExecutionLine(e.detail.line);
          else if (activeTab === 'manipulator' && e.detail.botId === 'manipulator') setExecutionLine(e.detail.line);
      };
      window.addEventListener('bot-line-change', handler);
      return () => window.removeEventListener('bot-line-change', handler);
  }, [activeTab]);

  useEffect(() => {
      if (activeTab === 'manipulator' && !draftsRef.current['manipulator_dirty']) {
          setTempCode(manipulatorCode);
      }
  }, [manipulatorCode]);

  useEffect(() => {
      const handleOpenDocs = (e: any) => {
          if (e.detail?.category) setDocsCategory(e.detail.category);
          else if (e.detail?.tab === 'bot' && !isManipulator) {}
          else setDocsCategory(undefined);
          setShowDocs(true);
      };
      window.addEventListener('open-docs', handleOpenDocs);
      return () => window.removeEventListener('open-docs', handleOpenDocs);
  }, [isManipulator]);

  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.defineTheme('void-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: { 'editor.background': '#0f172a', 'editor.lineHighlightBackground': '#1e293b' }
    });
    monaco.editor.setTheme('void-dark');
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ES2020,
        allowNonTsExtensions: true,
        lib: ['es2020'], 
    });
    editor.onDidChangeCursorSelection((e: any) => {
        const selection = editor.getModel()?.getValueInRange(e.selection);
        setSelectedText(selection || '');
    });
    registerTypes(activeTab);
  };

  const handleEditorChange = (value: string | undefined) => {
    const val = value || '';
    setTempCode(val);
    draftsRef.current[activeTab] = val;
    if (activeTab === 'manipulator') draftsRef.current['manipulator_dirty'] = 'true';
  };

  const handleSave = () => {
      if (isManipulator) {
          onUpdateManipulator(tempCode);
          draftsRef.current['manipulator_dirty'] = '';
      } else if (isGlobal) {
          onUpdateGlobal(tempCode);
      } else {
          onUpdateBot(activeTab, tempCode);
      }
  };
  
  const finishRenaming = () => {
      if (editingTabId && editName.trim()) {
          onRenameBot(editingTabId, editName.trim());
      }
      setEditingTabId(null);
  };

  // --- Run Logic ---
  let mainButtonText = "RUN";
  let mainButtonColor = "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20";
  let isButtonDisabled = false;
  
  const botIsLooping = activeBot?.loop || false;
  const botIsActive = activeBot?.active || false; 
  const botIsRunning = activeBot?.isRunning || false;
  const botHasActions = (activeBot?.actionQueue.length || 0) > 0 || !!activeBot?.currentAction;
  const botIsBusy = botIsRunning || botHasActions;

  if (selectedText) {
      mainButtonText = "RUN SELECTION";
      mainButtonColor = "bg-blue-600 hover:bg-blue-500 text-white";
  } else if (isManipulator) {
      mainButtonText = "DEPLOY PATCH";
      if (manipulator.crashed) {
          mainButtonText = "REBOOT SYSTEM";
          mainButtonColor = "bg-red-500 hover:bg-red-400 text-white";
      }
  } else if (isGlobal) {
      mainButtonText = "UPDATE LIB";
      mainButtonColor = "bg-purple-600 hover:bg-purple-500 text-white";
  } else if (activeBot) {
      if (activeBot.crashed) {
          mainButtonText = "FIX & REBOOT";
          mainButtonColor = "bg-red-500 hover:bg-red-400 text-white";
      } else if (botIsActive && botIsLooping) {
          mainButtonText = "STOP LOOP";
          mainButtonColor = "bg-orange-600 hover:bg-orange-500 text-white";
      } else if (botIsActive && !botIsLooping && botIsBusy) {
          if (activeBot.triggerOnce) {
               mainButtonText = "RUNNING...";
          } else {
               mainButtonText = "FINISHING...";
          }
          isButtonDisabled = true;
          mainButtonColor = "bg-slate-700 text-slate-400 cursor-not-allowed";
      } else {
          if (botIsLooping) {
              mainButtonText = "START LOOP";
          } else {
              mainButtonText = "RUN ONCE";
          }
      }
  }

  const handleRun = () => {
      if (isButtonDisabled) return;
      if (selectedText) {
          if (!isManipulator && !isGlobal) onRunSelectedBot(activeTab, selectedText);
          else handleSave();
          return;
      }
      if (isManipulator || isGlobal) {
          handleSave();
          return;
      }
      if (activeBot) {
          if (activeBot.crashed) {
              handleSave();
              onToggleBotActive(activeBot.id);
          } else if (activeBot.loop && activeBot.active) {
              window.dispatchEvent(new CustomEvent('set-bot-loop', { detail: { id: activeBot.id, loop: false } }));
          } else {
              handleSave();
              if (activeBot.loop) {
                   if (!activeBot.active) onToggleBotActive(activeBot.id);
              } else {
                   window.dispatchEvent(new CustomEvent('trigger-bot-run', { detail: { id: activeBot.id } }));
              }
          }
      }
  };

  const handleToggleLoop = () => {
      if (activeBot) {
          window.dispatchEvent(new CustomEvent('set-bot-loop', { detail: { id: activeTab, loop: !activeBot.loop } }));
      }
  }

  useEffect(() => {
      if (!editorRef.current || !monacoRef.current) return;
      const editor = editorRef.current;
      const monaco = monacoRef.current;
      if (executionLine !== undefined && executionLine >= 0) {
          const line = executionLine + 1;
          decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
              { range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: 'bg-yellow-900/30 border-l-2 border-yellow-500' } }
          ]);
      } else {
          decorationsRef.current = editor.deltaDecorations(decorationsRef.current, []);
      }
  }, [executionLine]);

  const hasUnsavedChanges = ((activeBot && activeBot.code !== tempCode) || (isManipulator && manipulatorCode !== tempCode));

  return (
    <div className="flex flex-col h-full bg-slate-900">
        {showDocs && <DocsOverlay onClose={() => setShowDocs(false)} activeTab={activeTab} startCategory={docsCategory} />}

        {/* Tabs */}
        <div className="flex bg-slate-950 border-b border-slate-800 scrollbar-none items-end">
            <button onClick={() => onTabChange('manipulator')} className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-r border-slate-800 shrink-0 transition-colors ${isManipulator ? 'bg-slate-900 text-cyan-400 border-t-2 border-t-cyan-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}><span>🏗️</span> Manipulator</button>
            {bots.map(bot => (
                <div 
                    key={bot.id} 
                    className={`flex items-center border-r border-slate-800 shrink-0 transition-colors group relative ${activeTab === bot.id ? 'bg-slate-900 text-white border-t-2 border-t-space-accent' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                    style={activeTab === bot.id ? { borderTopColor: bot.color } : {}}
                >
                    {editingTabId === bot.id ? (
                        <input 
                            autoFocus
                            className="bg-slate-800 text-white text-xs px-2 py-2 m-1 w-24 rounded border border-slate-600 outline-none"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onBlur={finishRenaming}
                            onKeyDown={(e) => e.key === 'Enter' && finishRenaming()}
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <button 
                            onClick={() => onTabChange(bot.id)} 
                            onDoubleClick={() => {
                                setEditingTabId(bot.id);
                                setEditName(bot.name);
                            }}
                            className="px-4 py-3 text-xs font-bold flex items-center gap-2 w-full h-full"
                        >
                            <span className="w-2 h-2 rounded-full" style={{backgroundColor: bot.color}}></span>
                            {bot.name}
                            {bot.crashed && <span className="text-red-500 ml-1 animate-pulse">!</span>}
                        </button>
                    )}
                </div>
            ))}
            <button onClick={onBuyBot} className="px-4 py-3 text-xs font-bold text-slate-600 hover:text-white hover:bg-slate-800 transition-colors border-r border-slate-800" title="Found a new bot?">+</button>
            <div className="flex-1 border-b border-slate-800"></div>
            <button onClick={() => onTabChange('global')} className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-l border-slate-800 shrink-0 transition-colors ${isGlobal ? 'bg-slate-900 text-purple-400 border-t-2 border-t-purple-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}><span>🌍</span> Global Lib</button>
        </div>

        {/* Toolbar */}
        <div className="h-10 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 shrink-0">
             <div className="flex items-center gap-2"></div>
             <div className="flex items-center gap-2">
                 <button onClick={onOpenAcademy} className="px-3 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded flex items-center gap-2">
                    <span>🎓</span> Academy
                 </button>
             </div>
        </div>

        <div className="flex-1 relative bg-slate-900 overflow-hidden">
             <Editor
                height="100%"
                defaultLanguage="javascript"
                theme="void-dark"
                path={activeTab} 
                defaultValue={getDeployedCode(activeTab)}
                value={tempCode}
                onChange={handleEditorChange}
                onMount={handleEditorDidMount}
                options={{
                    minimap: { enabled: true, scale: 0.5 },
                    fontSize: 13,
                    fontFamily: '"JetBrains Mono", monospace',
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    padding: { top: 16 }
                }}
             />
        </div>

        {/* MODERN CONTROL BAR */}
        <div className="h-16 bg-slate-950 border-t border-slate-800 flex items-center justify-between px-6 shrink-0 z-20 shadow-[0_-5px_15px_rgba(0,0,0,0.3)]">
             {/* Left: Status */}
             <div className={`flex items-center gap-4 ${editorWidth < 500 ? 'hidden' : ''}`}>
                 <div className="text-xs text-slate-500 font-mono">
                     Ln {executionLine !== undefined ? executionLine + 1 : '-'}
                 </div>
                 <div className="h-4 w-px bg-slate-800"></div>
                 <span className={`text-xs font-bold flex items-center gap-2 ${hasUnsavedChanges ? 'text-yellow-500' : 'text-emerald-500'}`}>
                     <div className={`w-2 h-2 rounded-full ${hasUnsavedChanges ? 'bg-yellow-500 animate-pulse' : 'bg-emerald-500'}`}></div>
                     {hasUnsavedChanges ? 'UNSAVED' : 'READY'}
                 </span>
             </div>

             {/* Right: Actions */}
             <div className="flex items-center gap-4 flex-1 justify-end">
                 
                 {/* LOOP SWITCH - Moved Left of Run Button */}
                 {!isManipulator && !isGlobal && activeBot && (
                     <div 
                        onClick={handleToggleLoop}
                        className={`group relative flex items-center gap-3 px-3 py-1.5 rounded-lg border transition-all cursor-pointer select-none ${activeBot.loop ? 'bg-indigo-900/30 border-indigo-500/50' : 'bg-slate-900 border-slate-700 hover:border-slate-600'}`}
                     >
                         <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Loop</div>
                         <div className={`w-8 h-4 rounded-full relative transition-colors shadow-inner ${activeBot.loop ? 'bg-indigo-500' : 'bg-slate-700'}`}>
                             <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow-sm transition-transform duration-200 ${activeBot.loop ? 'translate-x-4' : 'translate-x-0'}`}></div>
                         </div>
                     </div>
                 )}

                 {/* SAVE BUTTON */}
                 {hasUnsavedChanges && !isManipulator && !isGlobal && (
                     <button onClick={handleSave} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded border border-slate-700 transition-colors whitespace-nowrap">
                        SAVE
                     </button>
                 )}

                 {/* MAIN RUN BUTTON */}
                 <button 
                    onClick={handleRun}
                    disabled={isButtonDisabled}
                    className={`
                        relative overflow-hidden group
                        px-10 py-3 rounded-md font-bold text-base tracking-widest shadow-lg
                        transition-all duration-200 transform
                        flex items-center gap-2 whitespace-nowrap
                        ${isButtonDisabled ? 'opacity-70 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}
                        ${mainButtonColor}
                    `}
                 >
                    <span>{mainButtonText}</span>
                    {!isButtonDisabled && (
                        <div className="absolute inset-0 -translate-x-full group-hover:animate-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent z-10"></div>
                    )}
                 </button>
             </div>
        </div>
    </div>
  );
};

export default CodeEditor;
