
# CHANGELOG / IMPLEMENTATION STATUS

## ✅ DONE (Functional)
- **Balancing**:
  - **Resource Spawning**: Removed Ice and Trash. Adjusted ratios to Iron 40%, Copper 40%, Gold 20%. Carbonite remains dynamic.
  - **Construction**: Updated Research Lab cost to 4 Micro Schemes + 2 Copper Ingots.
- **Bot Behavior**:
  - **Drop Logic Fixed**: Bots no longer freeze ("wait") when trying to drop items into a full container. They now perform a partial drop (dropping as much as fits) and continue execution with the remaining items in their inventory.
- **UI & Animation**:
  - **Clean Up**: Hidden "Credits" display and removed "Upgrade" buttons from the Grid Inspector to streamline the interface.
  - **Lazy Loading**: `CodeEditor` now mounts cleanly behind the scenes before animating its width.
  - **Tutorial Timing**: The "Initialize Sensors" tutorial overlay now waits for the editor expansion.
  - **Web Compatibility**: Hidden "EXIT" buttons in Main Menu and Pause Menu when running in a browser environment.
- **Tutorial System**:
  - **Refinement**: Added `activeTab` check to Tutorial Step 5.
  - **Sequence**: "Automation Unlock" sequence now requires **2 distinct drop actions**.
  - **Expansion**: Added multi-stage tutorial flow.
  - **Interaction**: Implemented "Click-Through" masking on the Tutorial Overlay.
- **Quest / Objectives**:
  - **Update**: Changed the "Refuel Engine" task logic to trigger immediately after the *first* piece of Carbonite is delivered.
- **Performance & Initialization**:
  - **Optimization**: Completely removed `GameInterface` from the Main Menu render loop.
  - **UX Fix**: Implemented a transition `LoadingScreen`.
- **Manual Control**:
  - **Fix**: Manual controls are now persistently visible in the HUD.
- **Console Performance**:
  - **Optimization**: Memoized `LogMessageRenderer`.
- **Rollback System**:
  - Implemented `Bot.rollback` flag and UI toggle.
- **Core Game Loop**: `GameEngine.ts` successfully updates physics, spawns resources, and manages ticks.
- **Save/Load System**: Full serialization of `GameState` to `localStorage`.
- **Manipulator System**:
  - `sensor()` and `grab()` APIs functional.
- **Bot System**:
  - Async/Await execution model.
  - Movement, Picking, Dropping, Inspecting.
- **Code Editor**:
  - Monaco integration with custom Theme.
- **Economy**:
  - Credits, Fuel, and Progression Mechanics.
- **Room System**:
  - Buffer, Engine, Hallway, Storage unlocked via flags.
- **Audio**: 
  - Spatial SFX, UI sounds, Music.

## 🚧 IN PROGRESS
- **Storage Bay Logic**: 
  - The grid exists (`storageGrid`), and bots can drop items there.
- **Story Integration**: 
  - Modal system supports story beats.

## 🐛 KNOWN ISSUES / TECH DEBT
- **Line Number mapping**: `GameEngine.calibrateStack()` is a heuristic.
- **Physics Tunneling**: Fast moving resources might clip through walls.

## 📝 TODO
1. Implement "Crafting" or "Processing" (Phase 2).
2. Add "Hazards".
3. Expand Bot API (`bot.say()` or `bot.signal()`).
