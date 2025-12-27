
# CHANGELOG / IMPLEMENTATION STATUS

## ✅ DONE (Functional)
- **UI & Animation**:
  - **Lazy Loading**: `CodeEditor` now mounts cleanly behind the scenes before animating its width (0 -> 600px). This eliminates the layout thrashing/lag when unlocking the editor in Phase 2.
  - **Tutorial Timing**: The "Initialize Sensors" tutorial overlay now waits for the editor expansion animation to finish before appearing, ensuring it anchors correctly to the visible element.
  - **Web Compatibility**: Hidden "EXIT" buttons in Main Menu and Pause Menu when running in a browser environment (non-Electron).
- **Tutorial System**:
  - **Refinement**: Added `activeTab` check to Tutorial Step 5 ("Action Memory"). This ensures the bot code explanation only appears **after** the player has actually clicked on the "Unit-Alpha" tab, preventing confusion when still on the Manipulator tab.
  - **Sequence**: "Automation Unlock" sequence now requires **2 distinct drop actions** into the Engine to trigger.
  - **New Step**: Added "Action Memory" step explaining the generated pseudocode.
  - Implemented `TutorialOverlay` and `TutorialManager`.
  - Added "New Recruit" walkthrough for the Manipulator coding interface.
  - **Helper Syntax**: Added concrete code examples for `console.log` and `Array.find`.
  - **Expansion**: Added multi-stage tutorial flow.
  - **Interaction**: Implemented "Click-Through" masking on the Tutorial Overlay.
- **Quest / Objectives**:
  - **Update**: Changed the "Refuel Engine" task logic to trigger immediately after the *first* piece of Carbonite is delivered.
- **Sound Effects**:
  - **Fix**: Restored missing audio (like Terminal Boot typing sounds) that occurred when `GameInterface` was removed from the Main Menu. Implemented a fallback SFX listener in `App.tsx` that handles non-spatial UI sounds when the game canvas is not active.
- **Performance & Initialization**:
  - **Optimization**: Completely removed `GameInterface` (Canvas/Editor) from the Main Menu render loop. The game now consumes zero resources until "New Game" or "Continue" is pressed.
  - **UX Fix**: Implemented a transition `LoadingScreen` to mask the initialization lag when mounting the heavy Code Editor and Canvas components. This eliminates the UI freeze when clicking "Proceed".
- **Manual Control**:
  - **Fix**: Manual controls are now persistently visible in the HUD even after automation (Unit-Alpha tab) is unlocked, allowing for emergency intervention at any time.
- **Console Performance & Reliability**:
  - **Optimization**: Memoized `LogMessageRenderer`.
  - **Fix**: `console.log` from within Bot scripts now correctly pipes to the Global Console (Bottom Right), in addition to the local Bot Terminal.
  - **Auto-Scroll**: Improved "Stick-to-bottom" logic using `setTimeout` to wait for layout repaint and increased tolerance threshold.
  - **Debouncing**: Implemented Log Debouncing in `GameEngine`.
- **UI Responsiveness**:
  - `CodeEditor` buttons now automatically compact (smaller text/padding) when the editor width drops below 600px.
- **Rollback System**:
  - Implemented `Bot.rollback` flag and UI toggle.
  - **Move Tracking**: System records successful `move` actions.
  - **Crash Reversal**: Bots execute inverse move history on crash if Rollback is enabled.
- **Core Game Loop**: `GameEngine.ts` successfully updates physics, spawns resources, and manages ticks.
- **Save/Load System**: Full serialization of `GameState` to `localStorage`.
- **Manipulator System**:
  - `sensor()` and `grab()` APIs functional.
  - **Mechanic**: Checks Buffer space before grabbing.
  - **Mechanic**: Predictive aiming for moving resources.
- **Bot System**:
  - Async/Await execution model.
  - Movement, Picking, Dropping, Inspecting.
- **Code Editor**:
  - Monaco integration with custom Theme.
  - Strict Error Checking & Context-Aware Docs.
- **Economy**:
  - Credits, Fuel, and Progression Mechanics.
- **Room System**:
  - Buffer, Engine, Hallway, Storage unlocked via flags.
- **Audio**: 
  - Spatial SFX, UI sounds, Music.
- **Settings**:
  - Interface Size slider (0.75x - 1.5x).

## 🚧 IN PROGRESS
- **Storage Bay Logic**: 
  - The grid exists (`storageGrid`), and bots can drop items there.
  - *Missing*: Complex organization logic or specific incentives to use it beyond just "more space".
- **Story Integration**: 
  - Modal system supports story beats.
  - *Missing*: A deeper quest line after "Storage Unlocked".

## 🐛 KNOWN ISSUES / TECH DEBT
- **Line Number mapping**: `GameEngine.calibrateStack()` is a heuristic.
- **Physics Tunneling**: Fast moving resources might clip through walls.
- **Performance**: High object counts rely on Canvas 2D.

## 📝 TODO
1. Implement "Crafting" or "Processing".
2. Add "Hazards".
3. Expand Bot API (`bot.say()` or `bot.signal()`).
