
import { GameState, ResourceType, Bot } from '../../types';
import { 
    FUEL_CONSUMPTION_RATE, RESOURCE_FUEL_VALUES, ENGINE_START_X, ENGINE_START_Y, 
    BUFFER_STACK_INC, BASE_BUFFER_STACK, DEFAULT_BOT_CODE_RECRUIT, RESOURCE_VALUES
} from '../../constants';
import { IEngineCallbacks } from './BotSystem';
import { WorldHelper } from './WorldHelper';

export class RoomSystem {
    private static lastFuelWarningTick = 0;

    static update(state: GameState, cb: IEngineCallbacks) {
        RoomSystem.updateFuel(state, cb);
        RoomSystem.updateDoors(state);
        RoomSystem.updateBuildings(state);
        RoomSystem.updateConveyors(state);
        RoomSystem.checkUnlocks(state, cb);
    }

    private static updateConveyors(state: GameState) {
        const CONVEYOR_SPEED = 0.05; // 5% traversal per tick (approx 20 ticks or 0.33s per tile)

        const allGrids = [
            state.storageGrid, state.quartersGrid, state.labGrid, state.miningGrid,
            state.hallwayGrid, state.bufferGrid
        ];

        allGrids.forEach(grid => {
            grid.forEach(cell => {
                if (cell.building && cell.building.type === 'CONVEYOR') {
                    const conv = cell.building;
                    if (!conv.direction) return;
                    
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
                                    // Chest/Machine: Can always push if inventory space
                                    const isChest = nextB.type === 'CHEST';
                                    const limit = isChest ? 20 : 5;
                                    canPush = nextB.inventory.length < limit;
                                }
                            } else {
                                // Floor
                                canPush = target.cell.items.length < 5;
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
                            conv.progress = 1.0; 

                            if (canPush && target && target.cell) {
                                let pushed = false;
                                
                                // Target is a Building
                                if (target.cell.building) {
                                    const nextB = target.cell.building;
                                    
                                    // If target is Conveyor, hand off
                                    if (nextB.type === 'CONVEYOR') {
                                        if (!nextB.holding) {
                                            nextB.holding = conv.holding;
                                            nextB.progress = 0; 
                                            pushed = true;
                                        }
                                    } 
                                    // If target is Processor/Chest
                                    else {
                                        const isChest = nextB.type === 'CHEST';
                                        const limit = isChest ? 20 : 5;
                                        if (nextB.inventory.length < limit) {
                                            nextB.inventory.push(conv.holding);
                                            pushed = true;
                                        }
                                    }
                                }
                                // Target is Floor
                                else {
                                    if (target.cell.items.length < 5) { 
                                        target.cell.items.push(conv.holding);
                                        pushed = true;
                                    }
                                }

                                if (pushed) {
                                    conv.holding = null;
                                    conv.progress = 0;
                                }
                            }
                        }
                    } 
                    
                    // 2. PULL LOGIC (If empty)
                    if (!conv.holding) {
                        const backDir = RoomSystem.getOppositeDir(conv.direction);
                        const source = WorldHelper.getNeighbor(state, cell, backDir);
                        
                        if (source && source.cell) {
                            // Source is Building
                            if (source.cell.building) {
                                // If Smelter/Assembler, take from OUTPUT
                                if (source.cell.building.type !== 'CONVEYOR') {
                                    if (source.cell.building.type === 'CHEST') {
                                        if (source.cell.building.inventory.length > 0) {
                                            conv.holding = source.cell.building.inventory.shift() || null;
                                            conv.progress = 0;
                                        }
                                    } else {
                                        if (source.cell.building.output.length > 0) {
                                            conv.holding = source.cell.building.output.shift() || null;
                                            conv.progress = 0;
                                        }
                                    }
                                }
                            }
                        }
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

    private static updateBuildings(state: GameState) {
        if (state.tick % 5 !== 0) return; // Process every 5 ticks

        const processGrid = (grid: any[]) => {
            grid.forEach(cell => {
                if (cell.building && cell.building.type !== 'CONVEYOR') {
                    const b = cell.building;
                    const isChest = b.type === 'CHEST';
                    const cap = isChest ? 20 : 5; // Chest limit 20
                    
                    // 1. INPUT LOGIC (Floor -> Input Buffer)
                    // Automatically slurp valid items from floor to building inventory
                    if (cell.items.length > 0 && b.inventory.length < cap) {
                        if (isChest) {
                             // Chests accept all items
                             const item = cell.items.shift();
                             if(item) b.inventory.push(item);
                        } else {
                            // Machines require specific input
                            const neededType = b.type === 'SMELTERY' ? ResourceType.IRON : ResourceType.IRON_INGOT;
                            const idx = cell.items.findIndex((i: any) => i.type === neededType);
                            if (idx !== -1) {
                                const [item] = cell.items.splice(idx, 1);
                                b.inventory.push(item);
                            }
                        }
                    }

                    // 2. PROCESSING LOGIC
                    if (b.status === 'PROCESSING') {
                        b.progress += 0.02; // 50 ticks to process (approx 1 sec)
                        if (b.progress >= 1.0) {
                            b.status = 'DONE';
                            b.progress = 0;
                            // Produce Output
                            if (b.type === 'SMELTERY') {
                                b.output.push({ type: ResourceType.IRON_INGOT, value: RESOURCE_VALUES[ResourceType.IRON_INGOT], id: Math.random().toString(36).substr(2,9) });
                            } else if (b.type === 'ASSEMBLER') {
                                b.output.push({ type: ResourceType.GEAR, value: RESOURCE_VALUES[ResourceType.GEAR], id: Math.random().toString(36).substr(2,9) });
                            }
                        }
                    } else if (b.status === 'IDLE' || b.status === 'DONE') {
                        // Check if can start processing
                        if (b.output.length < 5) { // Output Buffer Limit
                            if (b.type === 'SMELTERY') {
                                // Recipe: 1 Iron
                                const idx = b.inventory.findIndex((i:any) => i.type === ResourceType.IRON);
                                if (idx !== -1) {
                                    b.inventory.splice(idx, 1);
                                    b.status = 'PROCESSING';
                                    b.progress = 0;
                                }
                            } else if (b.type === 'ASSEMBLER') {
                                // Recipe: 1 Iron Ingot
                                const idx = b.inventory.findIndex((i:any) => i.type === ResourceType.IRON_INGOT);
                                if (idx !== -1) {
                                    b.inventory.splice(idx, 1);
                                    b.status = 'PROCESSING';
                                    b.progress = 0;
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
                const newBot: Bot = { 
                    id: `bot-beta`, name: `Unit-Beta`, color: '#3b82f6', // Blue
                    pos: { x: miningSpawn.x, y: miningSpawn.y }, 
                    targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, 
                    holding: [], speed: 2.0, efficiency: 1, active: false, loop: false, triggerOnce: false, 
                    code: DEFAULT_BOT_CODE_RECRUIT, logs: [], lastExecutionTime: 0, crashed: false, 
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
            cb.triggerModal('STORAGE_UNLOCKED');
        }
    }
}
