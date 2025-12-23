
# STORY_BIBLE: NO CREW FOUND

## 1. The Setting
**Vessel**: *Automation Vessel 01* (Modular Logistics Class).
**Status**: Drifting. Crew missing. Systems 90% offline. Fuel Critical.
**Tone**: Lonely, Industrial, Cold, Programmable. The player is the ship's AI attempting to survive by automating repair drones.

## 2. Resource Tiers
Defined in `types.ts` (`ResourceType`) and `constants.ts`.

| Resource | Color | Value | Fuel Potency | Purpose |
|:---|:---|:---|:---|:---|
| **TRASH** | Slate | 1 | 30 | Basic survival fuel. |
| **CARBONITE** | Black | 3 | 250 | **Primary Fuel**. The lifeblood of the ship. |
| **ICE** | Blue | 20 | 0 (Drains) | Hazard. Melts in engine, reduces efficiency. |
| **IRON** | Grey | 10 | 15 | Basic construction material. |
| **COPPER** | Orange | 15 | 5 | Conductive material. |
| **GOLD** | Yellow | 50 | 0 | High value trade good (Credits). |

## 3. Progression Milestones

### Phase 1: Diagnostics (System Wakeup)
- **State**: Critical power failure. Fog of War active. Editor Locked.
- **Trigger**: Boot sequence complete (`SYSTEM_BOOT`).
- **Goal**: Inspect the **Red Flashing Light** in the **Engine Room** (Generator Status).
- **Narrative**: The AI needs to verify power generation connectivity before enabling high-level subsystems.
- **Unlock**: Unlocks the **Code Editor** and **Manipulator** control.

### Phase 2: Reboot (The Manipulator)
- **State**: Generator confirmed active. Manipulator code corrupted (`BROKEN_MANIPULATOR_CODE`).
- **Goal**: Player fixes syntax errors (Recruit) or writes initial script (Experienced).
- **Unlock**: Manipulator starts harvesting resources into the **Buffer**.

### Phase 3: Logistics (The First Bot)
- **Trigger**: First resource harvested.
- **Event**: `DISCOVERY` modal.
- **Entity**: "Unit-Alpha" (Purple Bot) found in debris.
- **Goal**: Write code to move Carbonite from **Buffer** -> **Engine**.
- **Constraint**: Engine burns fuel every tick. If it hits 0, ship drift slows (spawning reduces).

### Phase 4: Expansion (The Hallway)
- **Trigger**: Fuel reaches 50% capacity (1000/2000).
- **Event**: `CORRIDOR_REACHED`.
- **Unlock**: 
  - Hallway Grid (4x2) unlocks.
  - Engine Room Grid (2x2) unlocks.
  - Bots can now traverse to the Engine explicitly.

### Phase 5: Storage (The Vault)
- **Trigger**: Fuel sustained > 50% for X ticks.
- **Event**: `STORAGE_UNLOCKED`.
- **Unlock**: Storage Bay (4x4) opens.
- **Current End State**: "Demo Complete" message.

## 4. Gameplay Loop
1. **Harvest**: Manipulator grabs floating debris.
2. **Sort**: Bots identify debris in Buffer.
3. **Refuel**: Bots carry Carbonite to Engine to keep system alive.
4. **Earn**: Bots (future) or Player sells high-value ores for Credits.
5. **Upgrade**: Credits spent on Bot Speed, Carry Cap, Buffer Size.
6. **Optimize**: Rewrite code to be more efficient as distances increase.
