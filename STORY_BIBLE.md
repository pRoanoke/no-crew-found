
# STORY BIBLE & GDD: NO CREW FOUND

## 1. High Concept
**Premise**: You are the ship's AI. The crew is gone. The fuel is critical. You must program a lone industrial manipulator and a salvage droid ("Unit-Alpha") to harvest space debris and keep the engines running long enough to unlock the ship's sealed sectors and rebuild the automated infrastructure.
**Genre**: Cozy Sci-Fi / Idle / Zachtronics-lite.
**Core Loop**: Harvest Debris -> Refuel Engine -> Unlock Systems -> Industrialize.

## 2. The Vessel: Automation Ship 01
The ship is a modular logistics vessel consisting of a central hallway spine and 4x4 grid rooms.

| Room | Size | Status | Purpose |
|:---|:---|:---|:---|
| **Buffer** | 2x2 | **Active** | Entry point. Manipulator drops items here. |
| **Hallway** | 8x2 | **Active** | Connects Buffer to Engine. |
| **Engine** | 2x2 | **Active** | Contains the **Generator**. Incinerates items for Power. |
| **Storage** | 4x4 | *Locked* | General purpose build area (Top Right). |
| **Quarters** | 4x4 | *Locked* | Crew area. Contains the Manuscript (Top Left). |
| **Lab** | 4x4 | *Locked* | Research area (Bottom Right). |
| **Mining** | 4x4 | *Locked* | Processing area. Contains Unit-Beta (Bottom Left). |

## 3. Resource & Economy
Items drift past the ship. The ship's speed (spawn rate of debris) depends on Fuel Level.
**Drift Mechanic**: 0% Fuel = 10% Speed (Slow spawns). 100% Fuel = 250% Speed (Fast spawns).

| Resource | Color | Fuel Value | Usage |
|:---|:---|:---|:---|
| **CARBONITE** | Black | **100** | **Primary Fuel**. The objective. |
| **IRON** | Grey | 15 | Basic construction material (Smelter, Conveyor). |
| **COPPER** | Orange | 5 | Advanced construction material (Wire, Chips). |
| **GOLD** | Yellow | 0 | High value (Future trade). |

*Note: Trash and Ice have been purged from the debris field to optimize system scanning.*

## 4. Progression Phases (The Quest Line)

### Phase 0: System Boot
- **Context**: Game Start.
- **Action**: Player watches the boot sequence terminal.
- **Outcome**: "Crew Not Found". Systems initialize in "Safe Mode".

### Phase 1: Diagnostics (The Red Light)
- **State**: Fog of War active. Code Editor Locked.
- **Task**: "Inspect Red Flashing Light (Engine Room)".
- **Action**: Player must visually locate the Engine Room (far left) and click the flashing generator tile.
- **Unlock**: **Manipulator Tab** (Code Editor).

### Phase 2: The Arm (Recovery)
- **State**: Manipulator code is corrupted.
- **Task**: "Fix manipulator code to find and grab carbonite".
- **Action**: Player edits the code to target `'CARBONITE'`.
- **Unlock**: Manipulator begins filling the **Buffer**.

### Phase 3: Manual Override (The First Delivery)
- **Trigger**: First `CARBONITE` lands in the Buffer.
- **Event**: `DISCOVERY` Modal. "Unit-Alpha" found in debris.
- **Task**: "Deliver Carbonite to Engine".
- **Action**: Player uses **Manual Controls** (D-Pad or Buttons) to Move -> Take -> Move -> Drop.
- **Outcome**: Automation System (Bot Tab) unlocks after 2 successful manual deliveries.

### Phase 4: Automation (The Loop)
- **Trigger**: Second successful fuel delivery.
- **Event**: Bot Terminal "Corruption" sequence.
- **Unlock**: **Bot Code Editor** becomes available.
- **Goal**: Write a script to automate the `Buffer -> Engine` loop using `await bot.move()`, `take()`, and `drop()`.

### Phase 5: Stabilization & Expansion
- **Trigger**: Fuel reaches 50% capacity.
- **Event**: `STORAGE_UNLOCKED`. Bulkhead doors open.
- **Task**: "Locate Secure Cache".
- **Action**: Bot must travel to the Quarters (Top Left) and pick up the Chest.
- **Outcome**: **Blueprints Decrypted**. Construction of buildings is now enabled.

### Phase 6: Industrialization (Current End Game)
- **Goal**: Build a self-sustaining factory.
- **Step A**: Harvest **IRON** (Update Manipulator code).
- **Step B**: Build a **SMELTERY** (Requires 5 Iron, 2 Carbonite).
- **Step C**: Smelt **Iron Ingots**.
- **Step D**: Build an **ASSEMBLER** (Requires 5 Iron Ingots).
- **Step E**: Refine **Copper** and produce **Wires** / **Micro Schemes**.
- **Final Goal**: Build the **RESEARCH LAB** (Requires 4 Micro Schemes, 2 Copper Ingots).

## 5. Technical Rules for Players
1. **Async/Await**: Physical actions take time. Players *must* use `await`.
2. **Crash Safety**: Bots crash on errors but can be rebooted.
3. **Non-Blocking Drops**: If a target inventory is full, the bot drops as much as it can and keeps the rest. It does not hang.
4. **Fog of War**: Areas are only visible if illuminated.

