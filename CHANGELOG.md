
# CHANGELOG / IMPLEMENTATION STATUS

## ✅ DONE (Functional)
- **Rollback System**:
  - Implemented `Bot.rollback` flag and UI toggle in Code Editor.
  - **Move Tracking**: System now records every successful `move` action during a run into `Bot.moveHistory`.
  - **Crash Reversal**: If a bot crashes and Rollback is enabled, it automatically executes the inverse of its move history (e.g., UP becomes DOWN) to return to the start point.
  - **Safety**: Rollback execution blocks new commands until complete.
  - **Safety**: Locked the "Loop" and "Rollback" switches while bots are running or performing actions to prevent ambiguous state changes.
  - **Fix**: Replaced custom event logic for "Loop" and "Run" triggers with direct component callbacks. Fixed issue where "Stop Loop" and "Run Once" buttons were unresponsive.
  - **Fix**: Resolved issue where stopping a loop on an idle bot left the controls disabled (stuck in 'Active' state). System now auto-powers down idle bots when loop is disabled.
- **Core Game Loop**: `GameEngine.ts` successfully updates physics, spawns resources, and manages ticks.
- **Save/Load System**: Full serialization of `GameState` to `localStorage` (Key: `void_scripter_save_v15`).
- **Manipulator System**:
  - `sensor()` API functional.
  - `grab()` API functional with visual arm extension.
  - **Mechanic Update**: Manipulator now checks for Buffer space before grabbing. If full, it aborts execution to prevent item loss.
  - **Mechanic Update**: Improved manipulator aiming. It now predicts resource velocity during the extension phase to prevent visual "lag" where the arm misses the drifting resource.
  - Upgrade logic (Speed/Range) implemented.
- **Bot System**:
  - Async/Await execution model (The "Bot API").
  - Movement, Picking, Dropping, Inspecting.
  - Visual customization (Color, Engine trails).
  - Manual Override (D-Pad in Inspector).
- **Code Editor**:
  - Monaco integration with custom Theme.
  - **Strict Error Checking**: `checkJs` enabled, custom Linter for missing `await`.
  - **Sync Safety**: deploy buttons disabled if syntax errors exist.
  - **Context-Aware Docs**: Ctrl+Click (or Cmd+Click) on keywords in code (e.g., `move`, `take`) opens the relevant Documentation page.
  - **Shortcut Hints**: Added full "Editor Shortcuts" manual page.
- **Economy**:
  - Credits system linked to upgrades.
  - Fuel consumption logic.
  - **Progression Mechanics**: 
    - Ship speed (drift rate) now scales with Fuel level (1x at 0% -> 2.5x at 100%).
    - Resource spawn rate decreases as speed increases (to balance resource influx).
    - **Balance Update**: Smoothed drift speed curve (10% to 100% of max). Reduced high-speed spawn penalties so resources remain plentiful.
- **Room System**:
  - Buffer (Input).
  - Engine (Fuel consumption).
  - Hallway (Traversal).
  - Storage (Expansion).
  - Logic for unlocking rooms based on flags.
- **Audio**: 
  - Spatial SFX triggering based on Canvas pan/zoom.
  - **UI Sound Effects**: Global click listener and Toast alert sounds implemented.
  - **Control**: Added `sfx-stop` event to allow programmatic stopping of looping sound effects.
- **Settings**:
  - Added "Interface Size" slider to Settings Menu (0.75x to 1.5x scaling).
  - **Safe Scaling**: Implemented resolution-aware clamping. The app now automatically caps the effective UI scale based on `window.innerHeight` to prevent clipping on small screens (e.g., 720p displays max out at 1.0x).
- **Fixes**:
  - **State Sync**: Fixed critical race condition where starting a "New Game" immediately after playing a previous session would display stale bot tabs in the Editor. Force-synced flags in `App.tsx`.
  - **Auto-Select**: 
    - **Reverted/Improved**: Implemented global auto-select. If a bot exists and nothing is selected, it is selected immediately. This ensures the Bot Terminal and "Connecting..." animation always appear at the start of a New Game.
    - **Terminal Logic**: Fixed bug where the "Connecting..." initialization sequence was hidden because the Editor was already unlocked. Added explicit check for `!introSequenceComplete`.
  - **Shadow Start**: Fixed an issue where the game loop and HUD would start initializing in the background ("shadowly") while the Boot Sequence modal was still active. The game state now remains in `MENU` until the user clicks "Proceed" in the terminal.
  - **UI Scaling**: Replaced hardcoded pixel values (e.g., `text-[10px]`) with `rem` units across the HUD, Bot Terminal, and Modals. This ensures the "Interface Size" setting correctly scales all UI text.
  - **Error Handling**: Fixed "Unknown Runtime Error" by correctly processing string exceptions from Promises.
  - **Helpful Hints**: Added actionable hints (e.g., "Check bot.carry < bot.capacity") when bots crash due to logic errors.
  - **Generator Interaction**: Correctly triggers the `GENERATOR_DIAGNOSTIC` modal via Manual Bot Control ("INTERACT" button) near the Generator.
  - **Click Interaction**: Reverted tile click to standard behavior (Manager Modal).
  - **Flag Cleanup**: Removed redundant `hallwayUnlocked` flag.
  - **Bot Terminal Logs**: Restored manual action logging to bot terminal.
  - **God Class Refactor**: Decoupled `GameEngine` into `services/engine/*`.
  - **Console**: Added granular keyword highlighting. Ctrl+Click on underlined words (like `bot.move`) now opens the relevant docs. Removed generic row-click behavior.
  - **Progression Logic**: Fixed `triggerAutomation` to correctly apply `AUTOMATION_READY_CODE` templates based on selected difficulty.
  - **Modal Triggers**: Fixed `STORAGE_UNLOCKED` (Demo Complete) modal not appearing by passing `triggerModal` callback safely through the engine loop instead of relying on global window scope.
  - **Map Update**: Removed doors connecting Hallway to 4x4 sectors (Storage/Quarters/Lab/Mining) to improve flow.
  - **Settings Separation**: Moved Volume settings to a separate `localStorage` key (`void_scripter_settings_v1`) to prevent data loss on game wipes or new game starts.
  - **Menu Logic**: Closing the Settings modal via Escape or Close button now correctly unpauses the game if it was running before.
  - **UI Polish**: Added "Connect to Interface" label to Generator modal and implemented improved typing+spinner animation for Bot Terminal initialization sequences.
  - **Bot Visuals**: Moved carried item sprite to the front of the bot to reduce perceived "lagging" when turning. Fixed Terminal auto-scroll by tracking log array length.
  - **Visual Clarity**: Moved "RESTRICTED SECTOR" text to properly indicate the top and bottom locked zones instead of the hallway.
  - **Editor UX**: Disabled width transition during manual drag resizing to prevent visual lag.
  - **Refactor**: Decoupled `GameModals.tsx` into smaller components under `components/modals/*`.
  - **Performance**: Optimized Fog overlay rendering by caching offscreen canvas. Throttled rapid bot re-execution to reduce GC pressure.
  - **Logic Fix**: Bots now correctly power down (Active = False) after a "Run Once" execution completes, preventing them from unexpectedly starting if the Loop toggle is switched later.
  - **Bot API**: Added `bot.wait(ms)` and `bot.waitFor(condition)` functions to allow for time-based pauses and dynamic waiting in scripts.
  - **Visuals**: Implemented `shipPath.ts` to separate hull drawing logic and created a smoother, organic "FTL-style" ship outline.
  - **Crash Fix**: Resolved React Error #310 by moving task logic hooks to the top level of `App.tsx`, preventing hook count mismatch during conditional rendering.

## 🚧 IN PROGRESS
- **Storage Bay Logic**: 
  - The grid exists (`storageGrid`), and bots can drop items there.
  - *Missing*: Complex organization logic or specific incentives to use it beyond just "more space".
- **Story Integration**: 
  - Modal system supports story beats (`DISCOVERY`, `CORRIDOR_REACHED`).
  - *Missing*: A deeper quest line after "Storage Unlocked". currently ends at "Demo Complete".
- **Tutorial**:
  - "New Recruit" vs "Experienced" toggle works.
  - Documentation is populated.
  - *Missing*: Interactive highlighting/guidance elements (currently just text in docs).

## 🐛 KNOWN ISSUES / TECH DEBT
- **Line Number mapping**: `GameEngine.calibrateStack()` is a heuristic to map runtime errors to editor lines. It is fragile across different browsers/V8 versions.
- **Physics Tunneling**: Fast moving resources (high drift speed) might clip through walls due to simple discrete steps in `updatePhysics`.
- **Race Conditions**: Rapid tab switching in `CodeEditor` required complex `useEffect` cleanup (fixed in recent patch, but needs monitoring).
- **Performance**: High object counts (Particles + Starfield + 50 resources) rely on Canvas 2D. No spatial partitioning implemented; collision checks are O(N) or O(N*M).

## 📝 TODO
1. Implement "Crafting" or "Processing" to give value to Iron/Gold/Copper beyond simple hoarding.
2. Add "Hazards" (Asteroids colliding with ship hull).
3. Expand Bot API with communication (`bot.say()` or `bot.signal()`).
