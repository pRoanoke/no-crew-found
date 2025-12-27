
# STORY BIBLE & GDD: NO CREW FOUND

## 1. High Concept
**Premise**: You are the ship's AI. The crew is gone. The fuel is critical. You must program a lone industrial manipulator and a salvage droid ("Unit-Alpha") to harvest space debris and keep the engines running long enough to unlock the ship's sealed sectors.
**Genre**: Cozy Sci-Fi / Idle / Zachtronics-lite.
**Core Loop**: Harvest Debris -> Refuel Engine -> Unlock Systems -> Optimize Code.

## 2. The Vessel: Automation Ship 01
The ship is a modular logistics vessel consisting of a central hallway spine and 2x2 or 4x4 grid rooms.

| Room | Size | Status | Purpose |
|:---|:---|:---|:---|
| **Buffer** | 2x2 | **Active** | Entry point. Manipulator drops items here. |
| **Hallway** | 8x2 | **Active** | Connects Buffer to Engine. |
| **Engine** | 2x2 | **Active** | Contains the **Generator**. Incinerates items for Power. |
| **Storage** | 4x4 | *Locked* | High-capacity item storage (Top Right). |
| **Quarters** | 4x4 | *Locked* | Crew area (Top Left). |
| **Lab** | 4x4 | *Locked* | Research area (Bottom Right). |
| **Mining** | 4x4 | *Locked* | Processing area (Bottom Left). |

## 3. Resource & Economy
Items drift past the ship. The ship's speed (spawn rate of debris) depends on Fuel Level.
**Drift Mechanic**: 0% Fuel = 10% Speed (Slow spawns). 100% Fuel = 250% Speed (Fast spawns).

| Resource | Color | Value | Fuel | Purpose |
|:---|:---|:---|:---|:---|
| **CARBONITE** | Black | 3 | **100** | **Primary Fuel**. The objective. |
| **TRASH** | Slate | 1 | 30 | Emergency fuel. Construction material. |
| **ICE** | Blue | 20 | 0 | **Hazard**. Melts in engine (wasted space). |
| **IRON** | Grey | 10 | 15 | Low-grade fuel. Construction material. |
| **COPPER** | Orange | 15 | 5 | Conductive material. |
| **GOLD** | Yellow | 50 | 0 | High value. Do not burn. |

## 4. Progression Phases (The Quest Line)

### Phase 0: System Boot
- **Context**: Game Start.
- **Action**: Player watches the boot sequence terminal.
- **Outcome**: "Crew Not Found". Systems initialize in "Safe Mode".

### Phase 1: Diagnostics (The Red Light)
- **State**: Fog of War active. Code Editor Locked.
- **Task**: "Inspect Red Flashing Light (Engine Room)".
- **Action**: Player must visually locate the Engine Room (far left) and click the flashing generator tile.
- **Narrative**: Connectivity confirmed. Main bus power low.
- **Unlock**: **Manipulator Tab** (Code Editor).

### Phase 2: The Arm (Recovery)
- **State**: Manipulator code is corrupted (`BROKEN_MANIPULATOR_CODE`).
- **Task**: "Fix manipulator code to find and grab carbonite".
- **Action**: Player edits the code to target `'CARBONITE'` instead of `'ICE'`.
- **Unlock**: Manipulator begins filling the **Buffer** with items.

### Phase 3: Manual Override (The First Delivery)
- **Trigger**: First `CARBONITE` lands in the Buffer.
- **Event**: `DISCOVERY` Modal. "Unit-Alpha" found in debris.
- **Task**: "Deliver Carbonite to Engine".
- **Constraint**: Bot automation is offline.
- **Action**: Player uses **Manual Controls** (D-Pad or Buttons) to:
  1. Move Unit-Alpha to Buffer.
  2. `INTERACT` (Pick up Carbonite).
  3. Move to Engine.
  4. `DROP` (Incinerate for Fuel).
- **Outcome**: 
  - Upon 1st Drop: Objective updates to "Consistently fuel engine to unlock sealed sectors".
  - Upon 2nd Drop: Automation System (Bot Tab) unlocks.

### Phase 4: Automation (The Loop)
- **Trigger**: Second successful fuel delivery.
- **Event**: The Bot Terminal attempts to connect but gets "Radio Interference".
- **Action**: The "Corruption" sequence plays in the terminal. The AI forces an overwrite.
- **Unlock**: **Bot Code Editor** becomes available.
- **Goal**: Write a script to automate the `Buffer -> Engine` loop using the provided pseudocode comments as a guide.

### Phase 5: Stabilization (The Demo End)
- **Trigger**: Fuel reaches 50% capacity (1000/2000).
- **Event**: `STORAGE_UNLOCKED` / `STORY_MODAL`.
- **Outcome**: 
  - Bulkhead doors to Storage/Quarters/Lab/Mining open.
  - "Demo Complete" message shown.

## 5. Technical Rules for Players
1. **Async/Await**: Physical actions (`move`, `grab`, `take`, `drop`) take time. Players *must* use `await` (e.g., `await bot.move('up')`).
2. **Crash Safety**: If code errors, the bot/arm crashes. Player must fix syntax and click "Reboot".
3. **Persistance**: Game saves to LocalStorage on every major event or every 30 seconds.
4. **Fog of War**: Areas are only visible if illuminated by the Ship's Hull, Active Bots, or Powered Generators.

## 6. Future Roadmap (Post-Demo)
- **Crafting**: Use Mining Bay to process Iron/Gold.
- **Market**: Sell Gold to buy more Bots.
- **Hazards**: Asteroids that damage the hull if not grabbed/deflected.
- **Logic**: Global variables to coordinate multiple bots.
