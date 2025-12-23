
# CHANGELOG / IMPLEMENTATION STATUS

## ✅ DONE (Functional)
- **Core Game Loop**: `GameEngine.ts` successfully updates physics, spawns resources, and manages ticks.
- **Save/Load System**: Full serialization of `GameState` to `localStorage` (Key: `void_scripter_save_v14`).
- **Manipulator System**:
  - `sensor()` API functional.
  - `grab()` API functional with visual arm extension.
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
- **Economy**:
  - Credits system linked to upgrades.
  - Fuel consumption logic.
- **Room System**:
  - Buffer (Input).
  - Engine (Fuel consumption).
  - Hallway (Traversal).
  - Storage (Expansion).
  - Logic for unlocking rooms based on flags (`hallwayUnlocked`, `storageUnlocked`).
- **Audio**: 
  - Spatial SFX triggering based on Canvas pan/zoom.
  - **UI Sound Effects**: Global click listener and Toast alert sounds implemented.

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
