
// ... existing imports ...
import { GameState, ResourceType, Bot, GridCell } from '../../types';
import { 
    FUEL_CONSUMPTION_RATE, RESOURCE_FUEL_VALUES, ENGINE_START_X, ENGINE_START_Y, 
    BUFFER_STACK_INC, BASE_BUFFER_STACK, RESOURCE_VALUES, ASSEMBLER_RECIPES,
    BASE_STACK_LIMIT, STACK_LIMIT_INC
} from '../../constants';
import { IEngineCallbacks } from './BotSystem';
import { WorldHelper } from './WorldHelper';

export class RoomSystem {
    private static lastFuelWarningTick = 0;

    static update(state: GameState, cb: IEngineCallbacks) {
        RoomSystem.updateFuel(state, cb);
        RoomSystem.updateDoors(state);
        RoomSystem.updateBuildings(state, cb); // Pass cb for saving/logging
        RoomSystem.updateConveyors(state);
        RoomSystem.checkUnlocks(state, cb);
    }

    private static getStackLimit(state: GameState, cell: GridCell): number {
        const type = WorldHelper.getRoomTypeOfCell(state, cell);
        if (type === 'buffer') return BASE_BUFFER_STACK + state.bufferStackLevel * BUFFER_STACK_INC;
        if (type === 'engine') return BASE_STACK_LIMIT + state.stackLevel * STACK_LIMIT_INC;
        return BASE_STACK_LIMIT + state.stackLevel * STACK_LIMIT_INC;
    }

    private static updateConveyors(state: GameState) {
        const CONVEYOR_SPEED = 0.02; // Slowed down from 0.05 to 0.02 for smoother visual tracking

        const allGrids = [
            state.storageGrid, state.quartersGrid, state.labGrid, state.miningGrid,
            state.hallwayGrid, state.bufferGrid
        ];

        allGrids.forEach(grid => {
            grid.forEach(cell => {
                if (cell.building && cell.building.type === 'CONVEYOR') {
                    const conv = cell.building;
                    if (!conv.direction || conv.disabled) return; // SKIP IF DISABLED
                    
                    // Initialize progress if needed
                    if (typeof conv.progress !== 'number') conv.progress = 0;

                    // 0. SELF PICKUP (Priority): If item dropped on this tile, grab it
                    if (!conv.holding && cell.items.length > 0) {
                        conv.holding = cell.items.shift() || null;
                        conv.progress = 0;
                        return; // Action taken
                    }

                    // 1. PUSH LOGIC (If holding item)
                    if (conv.holding) {
                        const nextProgress = conv.progress + CONVEYOR_SPEED;
                        let blocked = false;

                        // Check ahead if approaching edge or center
                        const target = WorldHelper.getNeighbor(state, cell, conv.direction);
                        
                        // Validation: Is target valid/accepting?
                        let canPush = false;
                        if (target && target.cell) {
                            if (target.cell.building) {
                                const nextB = target.cell.building;
                                if (nextB.type === 'CONVEYOR') {
                                    canPush = !nextB.holding; // Only if empty
                                } else {
                                    // Chest/Machine Logic
                                    if (nextB.type === 'ASSEMBLER') {
                                        // Strict Assembler Logic
                                        if (!nextB.recipe) {
                                            canPush = false; // Block if no recipe
                                        } else {
                                            const recipe = ASSEMBLER_RECIPES[nextB.recipe];
                                            const itemType = conv.holding.type;
                                            
                                            // Check if item is valid ingredient AND check quantity
                                            const required = recipe?.inputs[itemType] || 0;
                                            if (required > 0) {
                                                // Strict Ratio: Only push if inventory has LESS than required for 1 batch
                                                const currentCount = nextB.inventory.filter((i: any) => i.type === itemType).length;
                                                canPush = currentCount < required;
                                            } else {
                                                canPush = false; // Block invalid ingredient
                                            }
                                        }
                                    } else if (nextB.type === 'SMELTERY') {
                                        // Smeltery accepts Iron/Copper
                                        const valid = conv.holding.type === ResourceType.IRON || conv.holding.type === ResourceType.COPPER;
                                        const limit = 5;
                                        canPush = valid && nextB.inventory.length < limit;
                                    } else {
                                        // Chest/Lab
                                        const isChest = nextB.type === 'CHEST';
                                        const limit = isChest ? 20 : 5;
                                        canPush = nextB.inventory.length < limit;
                                    }
                                }
                            } else {
                                // Floor Limit Check
                                const limit = RoomSystem.getStackLimit(state, target.cell);
                                canPush = target.cell.items.length < limit;
                            }
                        }

                        if (!canPush && nextProgress > 0.5) {
                            // BLOCKED! Clamp to center (0.5)
                            conv.progress = 0.5;
                            blocked = true;
                        } else {
                            conv.progress = nextProgress;
                        }

                        // Reached end of belt?
                        if (!blocked && conv.progress >= 1.0) {
                            // conv.progress = 1.0; // Don't clamp here, wait to see if we push

                            if (canPush && target && target.cell) {
                                let pushed = false;
                                
                                // Target is a Building
                                if (target.cell.building) {
                                    const nextB = target.cell.building;
                                    
                                    // If target is Conveyor, hand off
                                    if (nextB.type === 'CONVEYOR') {
                                        if (!nextB.holding) {
                                            nextB.holding = conv.holding;
                                            
                                            // SMOOTH TRANSITION LOGIC
                                            if (conv.direction === nextB.direction) {
                                                // Aligned: Maintain momentum
                                                nextB.progress = conv.progress - 1.0; 
                                            } else {
                                                // Perpendicular/Corner: Drop to Center to avoid "sliding from back" visual bug
                                                nextB.progress = 0.5;
                                            }
                                            
                                            pushed = true;
                                        }
                                    } 
                                    // If target is Processor/Chest
                                    else {
                                        nextB.inventory.push(conv.holding!);
                                        pushed = true;
                                    }
                                }
                                // Target is Floor
                                else {
                                    // Double check limit before pushing (concurrency safety)
                                    const limit = RoomSystem.getStackLimit(state, target.cell);
                                    if (target.cell.items.length < limit) { 
                                        target.cell.items.push(conv.holding!);
                                        pushed = true;
                                    }
                                }

                                if (pushed) {
                                    conv.holding = null;
                                    conv.progress = 0;
                                } else {
                                    // If push failed logic (redundant check?), clamp
                                    conv.progress = 1.0;
                                }
                            } else {
                                conv.progress = 1.0;
                            }
                        }
                    } 
                    
                    // 2. PULL LOGIC (If empty)
                    if (!conv.holding) {
                        // STRICT PULL: Only pull from the tile DIRECTLY BEHIND this conveyor.
                        // Do not check sides. Machines must output into the back of a conveyor to load it.
                        // Side-loading is only permitted if a Conveyor pushes into the side (handled by Push logic above).
                        
                        // Helper to extract item from source
                        const tryPullFrom = (neighbor: { cell: GridCell, type: string } | null) => {
                            if (!neighbor || !neighbor.cell) return false;
                            
                            const nb = neighbor.cell.building;
                            if (nb) {
                                // If it's a conveyor, it MUST be pointing at us to be a valid input.
                                // However, Conveyors push, so we don't need to pull from them actively here.
                                if (nb.type === 'CONVEYOR') {
                                    return false; 
                                }
                                
                                // If it's a Machine/Chest, we PULL from it (since they don't push)
                                if (nb.type === 'CHEST') {
                                    if (nb.inventory.length > 0) {
                                        conv.holding = nb.inventory.shift() || null;
                                        conv.progress = 0;
                                        return true;
                                    }
                                } else {
                                    // Machines output
                                    if (nb.output.length > 0) {
                                        conv.holding = nb.output.shift() || null;
                                        conv.progress = 0;
                                        return true;
                                    }
                                }
                            }
                            return false;
                        };

                        // Determine Neighbors based on relative direction
                        // BACK is opposite of direction
                        const backDir = RoomSystem.getOppositeDir(conv.direction);
                        const backSource = WorldHelper.getNeighbor(state, cell, backDir);
                        
                        tryPullFrom(backSource);
                    }
                }
            });
        });
    }

    private static getOppositeDir(dir: 'up'|'down'|'left'|'right'): 'up'|'down'|'left'|'right' {
        switch(dir) {
            case 'up': return 'down';
            case 'down': return 'up';
            case 'left': return 'right';
            case 'right': return 'left';
        }
        return 'down';
    }

    private static getRelativeSides(dir: 'up'|'down'|'left'|'right'): { left: 'up'|'down'|'left'|'right', right: 'up'|'down'|'left'|'right' } {
        switch(dir) {
            case 'up': return { left: 'left', right: 'right' };
            case 'down': return { left: 'right', right: 'left' }; // Inverted because down
            case 'left': return { left: 'down', right: 'up' };
            case 'right': return { left: 'up', right: 'down' };
        }
        return { left: 'left', right: 'right' };
    }

    private static updateBuildings(state: GameState, cb: IEngineCallbacks) {
        if (state.tick % 5 !== 0) return; // Process every 5 ticks

        const processGrid = (grid: any[]) => {
            grid.forEach(cell => {
                if (cell.building && cell.building.type !== 'CONVEYOR') {
                    const b = cell.building;
                    const isChest = b.type === 'CHEST';
                    const cap = isChest ? 20 : 5; // Chest limit 20
                    
                    // 1. INPUT LOGIC (Floor -> Input Buffer)
                    if (cell.items.length > 0 && b.inventory.length < cap) {
                        if (isChest) {
                             const item = cell.items.shift();
                             if(item) b.inventory.push(item);
                        } else {
                            // ASSEMBLER STRICT RECIPE INTAKE
                            if (b.type === 'ASSEMBLER') {
                                if (!b.recipe) {
                                    // No Recipe? No Input.
                                    return; 
                                }
                                
                                const recipe = ASSEMBLER_RECIPES[b.recipe];
                                if (recipe) {
                                    // Check items on floor
                                    // We iterate backwards to safely splice
                                    for (let i = cell.items.length - 1; i >= 0; i--) {
                                        const floorItem = cell.items[i];
                                        const requiredAmount = recipe.inputs[floorItem.type];
                                        
                                        if (requiredAmount) {
                                            // How many do we have?
                                            const currentCount = b.inventory.filter((inv: any) => inv.type === floorItem.type).length;
                                            
                                            // Cap at Required Amount
                                            if (currentCount < requiredAmount) {
                                                const [taken] = cell.items.splice(i, 1);
                                                b.inventory.push(taken);
                                            }
                                        }
                                    }
                                }
                            } 
                            // SMELTERY LOGIC (Simple)
                            else if (b.type === 'SMELTERY') {
                                let neededTypes = [ResourceType.IRON, ResourceType.COPPER];
                                const idx = cell.items.findIndex((i: any) => neededTypes.includes(i.type));
                                if (idx !== -1) {
                                    const [item] = cell.items.splice(idx, 1);
                                    b.inventory.push(item);
                                }
                            }
                        }
                    }

                    // 2. PROCESSING LOGIC
                    if (b.status === 'PROCESSING') {
                        b.progress += 0.02; // 50 ticks to process (approx 1 sec)
                        if (b.progress >= 1.0) {
                            b.status = 'DONE';
                            b.progress = 0;
                            
                            // PRODUCE OUTPUT
                            let outputType: ResourceType | null = null;
                            
                            if (b.type === 'SMELTERY') {
                                if (b.recipe === 'COPPER') outputType = ResourceType.COPPER_INGOT;
                                else outputType = ResourceType.IRON_INGOT;
                                
                            } else if (b.type === 'ASSEMBLER' && b.recipe) {
                                const r = ASSEMBLER_RECIPES[b.recipe];
                                if (r) outputType = Object.keys(r.outputs)[0] as ResourceType;
                            }

                            if (outputType) {
                                // Output multiplier? For now 1 to 1 unless recipe says otherwise
                                // The recipe says outputs: { WIRE: 5 }.
                                let quantity = 1;
                                if (b.type === 'ASSEMBLER' && b.recipe) {
                                    const r = ASSEMBLER_RECIPES[b.recipe];
                                    if (r && r.outputs[outputType]) quantity = r.outputs[outputType]!;
                                }

                                for(let k=0; k<quantity; k++) {
                                    if (b.output.length < 5) {
                                        b.output.push({ type: outputType, value: RESOURCE_VALUES[outputType], id: Math.random().toString(36).substr(2,9) });
                                    }
                                }
                                
                                if (typeof state.resourcesRefined === 'undefined') state.resourcesRefined = 0;
                                state.resourcesRefined++;
                                cb.save();
                            }
                        }
                    } else if (b.status === 'IDLE' || b.status === 'DONE') {
                        // Check if can start processing
                        if (b.output.length < 5) { // Output Buffer Limit
                            if (b.type === 'SMELTERY') {
                                // Check for Iron
                                const ironIdx = b.inventory.findIndex((i:any) => i.type === ResourceType.IRON);
                                if (ironIdx !== -1) {
                                    b.inventory.splice(ironIdx, 1);
                                    b.status = 'PROCESSING';
                                    b.recipe = 'IRON'; // Abuse recipe field for state
                                    b.progress = 0;
                                } else {
                                    // Check Copper
                                    const copperIdx = b.inventory.findIndex((i:any) => i.type === ResourceType.COPPER);
                                    if (copperIdx !== -1) {
                                        b.inventory.splice(copperIdx, 1);
                                        b.status = 'PROCESSING';
                                        b.recipe = 'COPPER';
                                        b.progress = 0;
                                    }
                                }
                            } else if (b.type === 'ASSEMBLER' && b.recipe) {
                                // Check Recipe Ingredients
                                const recipe = ASSEMBLER_RECIPES[b.recipe];
                                if (recipe) {
                                    const required = recipe.inputs;
                                    // Check if we have all ingredients
                                    let hasAll = true;
                                    // Count inventory
                                    const counts: Record<string, number> = {};
                                    b.inventory.forEach(i => counts[i.type] = (counts[i.type] || 0) + 1);
                                    
                                    for (const [type, amt] of Object.entries(required)) {
                                        if ((counts[type] || 0) < amt) hasAll = false;
                                    }

                                    if (hasAll) {
                                        // Consume
                                        for (const [type, amt] of Object.entries(required)) {
                                            let needed = amt;
                                            // Remove N items of type
                                            let removed = 0;
                                            let i = 0;
                                            while (removed < needed && i < b.inventory.length) {
                                                if (b.inventory[i].type === type) {
                                                    b.inventory.splice(i, 1);
                                                    removed++;
                                                } else {
                                                    i++;
                                                }
                                            }
                                        }
                                        b.status = 'PROCESSING';
                                        b.progress = 0;
                                    }
                                }
                            }
                        }
                    }
                }
            });
        };

        processGrid(state.storageGrid);
        processGrid(state.quartersGrid);
        processGrid(state.labGrid);
        processGrid(state.miningGrid);
    }

    private static updateFuel(state: GameState, cb: IEngineCallbacks) {
        const now = performance.now();
        if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - FUEL_CONSUMPTION_RATE);

        // FUEL REWARD CHECK (52%)
        const fuelRatio = state.fuel / state.maxFuel;
        if (fuelRatio > 0.52 && !state.flags.searchAlgorithmUnlocked) {
            state.flags.searchAlgorithmUnlocked = true;
            cb.showToast("System Upgrade", "Search Algorithm Uploaded. bot.search() unlocked.", 'mission');
            cb.log('System', 'New API Method: bot.search(type, count)', 'system');
            cb.save();
        }

        if (state.fuel < state.maxFuel) {
            outer: for(const cell of state.engineGrid) {
                if (cell.items.length > 0) {
                    const item = cell.items.pop();
                    if (item) {
                        if (item.type !== ResourceType.CARBONITE && item.type !== ResourceType.TRASH) {
                            if (now - RoomSystem.lastFuelWarningTick > 10000) {
                                cb.showToast("Efficiency Alert", `Engine struggling with ${item.type}.`, 'error');
                                RoomSystem.lastFuelWarningTick = now;
                            }
                        }
                        const val = RESOURCE_FUEL_VALUES[item.type] || 0;
                        state.fuel = Math.min(state.maxFuel, state.fuel + val);
                        if (state.tick % 32 === 0) {
                            window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'engine-burn', x: ENGINE_START_X, y: ENGINE_START_Y } }));
                        }
                        break outer;
                    }
                }
            }
        }
    }

    private static updateDoors(state: GameState) {
        state.doors.forEach(door => {
            const triggerDist = 40;
            let shouldOpen = false;
            for (const bot of state.bots) {
                if (Math.abs(bot.pos.x - door.x) < triggerDist && Math.abs(bot.pos.y - door.y) < triggerDist) {
                    shouldOpen = true;
                    break;
                }
            }
            if (shouldOpen) door.openFactor = Math.min(1.0, door.openFactor + 0.1);
            else door.openFactor = Math.max(0.0, door.openFactor - 0.1);
        });
    }

    private static checkUnlocks(state: GameState, cb: IEngineCallbacks) {
        if (state.fuel >= state.maxFuel * 0.5 && !state.flags.storageUnlocked && state.fuel > 0) {
            state.flags.storageUnlocked = true;
            const unlock = (g: any[]) => g.forEach(c => c.unlocked = true);
            unlock(state.storageGrid);
            unlock(state.quartersGrid);
            unlock(state.labGrid);
            unlock(state.miningGrid);
            
            // 1. Spawn Unit-Beta in Mining Sector (Bottom Left)
            // Mining is 4x4. We spawn in the center-ish (Index 5: 1,1)
            const miningSpawn = state.miningGrid[5];
            if (miningSpawn && !state.bots.some(b => b.id === 'bot-beta')) {
                // CONDITIONAL CODE based on Experience Mode
                const UNIT_BETA_CODE = state.flags.experiencedMode ? `
await findAndGrab(bot, [{ type: ItemType.CARBONITE, count: 2 }])
await bot.drop();

await findAndGrab(bot, [{ type: ItemType.IRON, count: 5 }])
await bot.drop();
await bot.build(BuildingType.SMELTERY)
await findAndGrab(bot, [{ type: ItemType.COPPER, count: 5 }])
await bot.drop();
                `.trim() : "// Unit-Beta Online.\n// Program me to assist Unit-Alpha.";

                const newBot: Bot = { 
                    id: `bot-beta`, name: `Unit-Beta`, color: '#3b82f6', // Blue
                    pos: { x: miningSpawn.x, y: miningSpawn.y }, 
                    targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, 
                    holding: [], speed: 2.0, efficiency: 1, active: false, loop: false, triggerOnce: false, 
                    code: UNIT_BETA_CODE, draftCode: UNIT_BETA_CODE, logs: [], lastExecutionTime: 0, crashed: false, 
                    carryLevel: 0, failureCount: 0, runId: 0, isRunning: false,
                    rollback: false, rollbackActive: false, moveHistory: []
                };
                state.bots.push(newBot);
                window.dispatchEvent(new CustomEvent('bot-discovered', { detail: { id: newBot.id } }));
            }

            // 2. Spawn The Manuscript Chest in Quarters (Index 0: Top Left Corner)
            const targetCell = state.quartersGrid[0];
            if (targetCell && targetCell.items.length === 0 && !state.flags.manuscriptFound) {
                 targetCell.items.push({ type: ResourceType.CHEST, value: 0, id: 'manuscript-chest' });
            }

            cb.log('System', 'Station power restored. Sectors unlocked.', 'system');
            cb.save();
        }
    }
}
