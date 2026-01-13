
import { GameState, Bot, BotAction, ResourceType, ModalType } from '../../types';
import { 
    CELL_SIZE, BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BASE_STACK_LIMIT, STACK_LIMIT_INC,
    BASE_BUFFER_STACK, BUFFER_STACK_INC, BUILDING_COSTS, ASSEMBLER_RECIPES
} from '../../constants';
import { WorldHelper } from './WorldHelper';
import { CodeExecutor } from '../CodeExecutor';
import { APIFactory } from './APIFactory';

export interface IEngineCallbacks {
    log: (source: string, msg: string, type: 'info'|'error'|'user'|'system') => void;
    showToast: (title: string, msg: string, type: 'mission'|'error'|'info') => void;
    save: () => void;
    emitLineChange: (id: string, line: number) => void;
    getCallerLine: () => number;
    getRelativeLine: (raw: number) => number;
    triggerModal: (type: ModalType) => void;
}

const ERROR_HINTS: Record<string, string> = {
    "Wall or locked sector": "Use bot.canMove(dir) or bot.inspect() to check surroundings before moving.",
    "Nothing to take": "Tile is empty. Use `bot.peekTile()` or `bot.inspect()` to check for items before taking.",
    "Inventory full": "Cargo capacity reached. Check `if (bot.carry < bot.capacity)` or drop items.",
    "Nothing to drop": "Inventory is empty. Check bot.hasItem() before dropping.",
    "Floor full": "Tile stack limit reached. Use `bot.inspect()` to find space and move to a different tile.",
    "Invalid move": "Check if the direction is valid ('up', 'down', 'left', 'right').",
    "Construction failed": "Check if the tile is empty (no buildings) and if sufficient resources are present on the floor.",
    "Missing Manuscript": "Advanced construction requires the 'Manuscript' item found in the Quarters.",
    "Invalid Building Type": "Valid types are 'SMELTERY', 'ASSEMBLER', 'CONVEYOR', 'CHEST', 'LAB'."
};

export class BotSystem {
    
    private static getHint(errorMsg: string): string | null {
        // Exact matches for logic errors
        if (ERROR_HINTS[errorMsg]) return ERROR_HINTS[errorMsg];
        
        // Fuzzy matches for Runtime/JS errors
        const lower = errorMsg.toLowerCase();
        if (lower.includes('undefined') && lower.includes('reading')) return "You are trying to read a property of null/undefined. Did a sensor return null?";
        if (lower.includes('is not a function')) return "Check the API Manual for correct method names (e.g. bot.move vs bot.Move).";
        if (lower.includes('is not defined')) return "Variable not found. Did you forget 'let' or 'const'?";
        
        return null;
    }

    private static initiateRollback(bot: Bot, cb: IEngineCallbacks) {
        if (!bot.startPos) {
            cb.log(bot.name, "CRASH DETECTED. Cannot rollback (No start position).", "error");
            return;
        }

        bot.rollbackActive = true;
        cb.log(bot.name, "CRASH DETECTED. RETURNING TO START.", "system");
        
        // Reset Execution State
        bot.actionQueue = [];
        bot.currentAction = null;
        bot.moveHistory = [];
        bot.currentVelocity = {x: 0, y: 0};
        bot.targetPos = null;
        
        // We do NOT teleport. 
        // Logic in update() handles the movement towards startPos when rollbackActive is true.
    }

    static update(state: GameState, callbacks: IEngineCallbacks) {
        const now = Date.now();

        state.bots.forEach(bot => {
            // ROLLBACK MOVEMENT LOGIC
            if (bot.rollbackActive && bot.startPos) {
                const speed = bot.speed * 1.5; // Move back slightly faster
                const dx = bot.startPos.x - bot.pos.x;
                const dy = bot.startPos.y - bot.pos.y;
                const dist = Math.sqrt(dx*dx + dy*dy);

                if (dist < speed) {
                    // Arrived
                    bot.pos.x = bot.startPos.x;
                    bot.pos.y = bot.startPos.y;
                    bot.rollbackActive = false;
                    bot.currentVelocity = {x:0, y:0};
                    callbacks.log(bot.name, "Systems Reset. Standby.", "system");
                    callbacks.save();
                } else {
                    // Move
                    bot.currentVelocity = { x: (dx/dist)*speed, y: (dy/dist)*speed };
                    bot.pos.x += bot.currentVelocity.x;
                    bot.pos.y += bot.currentVelocity.y;
                }
                return; // Skip other logic while rolling back
            }

            // 1. Handle Animation (Highest Priority)
            if (bot.currentAction) {
                BotSystem.processActionFrame(state, bot, callbacks);
                return;
            }

            // 2. Consume Queue (Priority over script execution to allow manual override even if crashed)
            if (bot.actionQueue.length > 0) {
                const action = bot.actionQueue.shift();
                if (action) {
                    bot.currentAction = action;
                    BotSystem.startAction(state, bot, action, callbacks);
                }
                return;
            }

            // 3. Execute Script (Only if NOT crashed and NOT paused)
            if (bot.crashed) return;

            if (bot.active && !bot.isRunning && !state.pauseRequested) {
                // Throttle execution slightly to prevent absolute CPU hogging on infinite loops
                if (now - bot.lastExecutionTime < 20) return;

                if (bot.loop || bot.triggerOnce) {
                    if (bot.triggerOnce) bot.triggerOnce = false;
                    bot.isRunning = true;
                    bot.currentLine = undefined;
                    bot.lastExecutionTime = now;
                    bot.moveHistory = []; 
                    
                    // SAVE START POSITION FOR ROLLBACK
                    bot.startPos = { ...bot.pos };

                    const botAPI = APIFactory.createBotAPI(bot, state, callbacks);
                    const roomsAPI = APIFactory.createRoomsAPI(state);

                    CodeExecutor.executeBotAsync(
                        bot,
                        state.globalCode,
                        botAPI,
                        roomsAPI,
                        (error) => {
                            bot.crashed = true;
                            bot.errorMessage = error;
                            bot.isRunning = false;
                            bot.active = false;
                            bot.overrideCode = undefined; // Clear override
                            
                            // Log Critical Error
                            callbacks.log(bot.name, `CRITICAL: ${error}`, 'error');
                            callbacks.showToast('BOT CRASHED', `${bot.name}: ${error}`, 'error');
                            
                            // Log to Bot Terminal
                            bot.logs.push(`ERR: ${error}`);

                            // Hint System
                            const hint = BotSystem.getHint(error);
                            if (hint) {
                                callbacks.log('System', `Hint: ${hint}`, 'info');
                                bot.logs.push(`HINT: ${hint}`);
                            }

                            if (bot.logs.length > 50) bot.logs.shift();

                            // ROLLBACK TRIGGER
                            if (bot.rollback) {
                                BotSystem.initiateRollback(bot, callbacks);
                            }
                        },
                        (log) => { 
                            // Log to Bot Terminal
                            bot.logs.push(`> ${log}`);
                            if (bot.logs.length > 50) bot.logs.shift();

                            // Log to Global Console
                            callbacks.log(bot.name, log, 'user');
                        }
                    ).then(() => {
                        bot.isRunning = false;
                        bot.overrideCode = undefined; // Clear override on success/finish
                        // Update lastExecutionTime again on completion to ensure throttle applies to duration + gap
                        bot.lastExecutionTime = Date.now();

                        // If not looping, turn off the bot so it doesn't stay in "Active/Standby" state.
                        if (!bot.loop) {
                            bot.active = false;
                        }
                    });
                }
            }
        });
    }

    private static startAction(state: GameState, bot: Bot, action: BotAction, cb: IEngineCallbacks) {
        if (action.lineNumber !== undefined) {
            bot.currentLine = action.lineNumber;
            cb.emitLineChange(bot.id, action.lineNumber);
        }

        if (action.type === 'MOVE') {
            const dir = action.payload;
            const target = BotSystem.getTargetPos(bot.pos, dir);
            
            // Check Collision
            const cellInfo = WorldHelper.getCellAt(state, target.x, target.y);
            if (cellInfo && cellInfo.cell.unlocked) {
                bot.targetPos = target;
                const dx = target.x - bot.pos.x;
                const dy = target.y - bot.pos.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                const speed = bot.speed;
                bot.currentVelocity = { x: (dx/dist)*speed, y: (dy/dist)*speed };
                window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-move', x: bot.pos.x, y: bot.pos.y } }));
            } else {
                if (action.reject) action.reject("Wall or locked sector");
                else {
                    cb.log(bot.name, "Invalid move", "error");
                    bot.logs.push(`ERR: Invalid move`);
                }
                bot.currentAction = null;
                bot.currentVelocity = {x:0, y:0};
            }
        } else if (action.type === 'WAIT') {
             // Unified frame-based delay logic
             action.remainingTime = action.payload || 0;
             if (action.remainingTime <= 0) BotSystem.finishAction(state, bot, cb);
        } else if (action.type === 'BUILD') {
             // Construction takes longer (1.5 seconds)
             action.remainingTime = 1500;
        } else {
            // Physical Actions have delay (100ms)
            action.remainingTime = 80; // Slightly faster interaction (was 100)
        }
    }

    private static processActionFrame(state: GameState, bot: Bot, cb: IEngineCallbacks) {
        const action = bot.currentAction;
        if (!action) return;

        if (action.type === 'MOVE') {
            if (bot.targetPos) {
                bot.pos.x += bot.currentVelocity!.x;
                bot.pos.y += bot.currentVelocity!.y;
                const dx = bot.targetPos.x - bot.pos.x;
                const dy = bot.targetPos.y - bot.pos.y;
                
                // Check if we overshot or reached
                if ((dx*dx + dy*dy) < (bot.speed * bot.speed * 1.5)) {
                    bot.pos.x = bot.targetPos.x;
                    bot.pos.y = bot.targetPos.y;
                    bot.currentVelocity = {x:0, y:0};
                    bot.targetPos = null;
                    BotSystem.finishAction(state, bot, cb);
                }
            }
        } else if (action.remainingTime !== undefined) {
             // Handle delays (Wait, Take, Drop, Build) in the loop
             action.remainingTime -= 16.66; // Approx 1 frame at 60fps
             if (action.remainingTime <= 0) {
                 BotSystem.finishAction(state, bot, cb);
             }
        }
    }

    private static finishAction(state: GameState, bot: Bot, cb: IEngineCallbacks) {
        const action = bot.currentAction;
        if (!action) return;

        // RESOLVE LOGIC
        if (action.type === 'TAKE' || action.type === 'TAKE_ONE') {
            const cellInfo = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
            const cap = BASE_BOT_CAPACITY + (bot.carryLevel || 0) * BOT_CAPACITY_INC;
            
            // BUILDING OUTPUT LOGIC (Machines/Chests)
            if (cellInfo && cellInfo.cell.building && cellInfo.cell.building.type !== 'CONVEYOR' && cellInfo.cell.building.output.length > 0) {
                if (bot.holding.length >= cap) {
                    action.reject?.("Inventory full");
                } else {
                    const item = cellInfo.cell.building.output.shift();
                    if (item) bot.holding.push(item);
                    action.resolve?.();
                }
                bot.currentAction = null;
                bot.currentLine = undefined;
                return; // Early exit
            }

            // FLOOR ITEMS & CONVEYOR BELT ITEMS
            // Logic: Priority to floor items. If floor empty, check belt.
            let targetSource: 'FLOOR' | 'BELT' | 'NONE' = 'NONE';
            
            if (cellInfo && cellInfo.cell.items.length > 0) {
                targetSource = 'FLOOR';
            } else if (cellInfo && cellInfo.cell.building && cellInfo.cell.building.type === 'CONVEYOR' && cellInfo.cell.building.holding) {
                targetSource = 'BELT';
            }

            if (targetSource === 'NONE') {
                action.reject?.("Nothing to take");
            } else {
                // SPECIAL CHEST HANDLING (Floor only)
                if (targetSource === 'FLOOR') {
                    const chestIndex = cellInfo!.cell.items.findIndex(i => i.type === ResourceType.CHEST);
                    if (chestIndex !== -1) {
                        cellInfo!.cell.items.splice(chestIndex, 1);
                        state.flags.manuscriptFound = true;
                        cb.triggerModal('MANUSCRIPT_DISCOVERY');
                        cb.log(bot.name, 'Encrypted Cache Retrieved', 'system');
                        cb.save();
                        action.resolve?.();
                        bot.currentAction = null;
                        bot.currentLine = undefined;
                        return; 
                    }
                }
                
                // Standard TAKE logic
                if (bot.holding.length >= cap) {
                    action.reject?.("Inventory full");
                } else {
                    if (action.type === 'TAKE_ONE') {
                        // TAKE ONE ITEM
                        if (targetSource === 'BELT') {
                            // Take from belt
                            const item = cellInfo!.cell.building!.holding;
                            cellInfo!.cell.building!.holding = null;
                            if (item) bot.holding.push(item);
                            action.resolve?.();
                        } else {
                            // Take from floor
                            let targetIndex = -1;
                            // ID-BASED TARGETING
                            if (action.payload && typeof action.payload === 'object' && action.payload.id) {
                                targetIndex = cellInfo!.cell.items.findIndex((i: any) => i.id === action.payload.id);
                            } 
                            // INDEX
                            else if (typeof action.payload === 'number') {
                                targetIndex = action.payload;
                            } else {
                                targetIndex = cellInfo!.cell.items.length - 1; // Default top
                            }

                            if (targetIndex >= 0 && targetIndex < cellInfo!.cell.items.length) {
                                const [item] = cellInfo!.cell.items.splice(targetIndex, 1);
                                if (item) bot.holding.push(item);
                                action.resolve?.();
                            } else {
                                action.reject?.("Item not found on tile");
                            }
                        }
                    } else {
                        // TAKE ALL (Loop)
                        // Note: Belt only holds 1 item max
                        let capacityLeft = cap - bot.holding.length;
                        
                        if (targetSource === 'BELT' && capacityLeft > 0) {
                             const item = cellInfo!.cell.building!.holding;
                             cellInfo!.cell.building!.holding = null;
                             if(item) {
                                 bot.holding.push(item);
                                 capacityLeft--;
                             }
                        } else if (targetSource === 'FLOOR') {
                            while(capacityLeft > 0 && cellInfo!.cell.items.length > 0) {
                                const item = cellInfo!.cell.items.pop();
                                if(item) {
                                    bot.holding.push(item);
                                    capacityLeft--;
                                }
                            }
                        }
                        action.resolve?.();
                    }
                }
            }
        } 
        else if (action.type === 'DROP' || action.type === 'DROP_ONE') {
            const cellInfo = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
            if (!cellInfo) {
                action.resolve?.();
            } else {
                const limit = BotSystem.getStackLimit(state, cellInfo.cell);
                
                if (bot.holding.length === 0) {
                    action.reject?.("Nothing to drop");
                    bot.currentAction = null;
                    return;
                } 
                
                // --- BUILDING VALIDATION ---
                // Prevent dropping invalid recipes into machines
                let validationError: string | null = null;
                if (cellInfo.cell.building) {
                    const bType = cellInfo.cell.building.type;
                    const itemsToDrop = action.type === 'DROP_ONE' 
                        ? [bot.holding[bot.holding.length - 1]] 
                        : bot.holding;

                    if (bType === 'SMELTERY') {
                        const invalid = itemsToDrop.some(i => i && i.type !== ResourceType.IRON && i.type !== ResourceType.COPPER);
                        if (invalid) validationError = "Smeltery only accepts Iron/Copper Ore";
                    } else if (bType === 'ASSEMBLER') {
                        const recipeId = cellInfo.cell.building.recipe;
                        if (!recipeId) {
                            validationError = "Assembler has no recipe selected";
                        } else {
                            const recipe = ASSEMBLER_RECIPES[recipeId];
                            if (recipe) {
                                const allowedInputs = Object.keys(recipe.inputs);
                                const invalid = itemsToDrop.some(i => i && !allowedInputs.includes(i.type));
                                if (invalid) validationError = `Assembler (Recipe: ${recipe.name}) rejects this item`;
                            }
                        }
                    } else if (bType === 'LAB') {
                        const invalid = itemsToDrop.some(i => i && i.type !== ResourceType.COPPER);
                        if (invalid) validationError = "Lab currently only accepts COPPER";
                    }
                }

                if (validationError) {
                    action.reject?.(validationError);
                    bot.currentAction = null;
                    bot.currentLine = undefined;
                    return;
                }
                // ---------------------------

                // --- CONVEYOR LOGIC (SEQUENTIAL) ---
                if (cellInfo.cell.building && cellInfo.cell.building.type === 'CONVEYOR') {
                    const belt = cellInfo.cell.building;
                    
                    if (!belt.holding) {
                        // Success: Belt is empty, drop one item
                        const item = bot.holding.pop();
                        if (item) {
                            belt.holding = item;
                            belt.progress = 0;
                        }
                        
                        // If we are supposed to DROP ALL and still have items
                        if (action.type === 'DROP' && bot.holding.length > 0) {
                            // Re-queue action to wait for next slot
                            // 50 ticks (at 0.02 speed) is the theoretical minimum. 
                            // We use 900ms (~54 ticks) to be safe and ensure the previous item has vacated the tile logically.
                            action.remainingTime = 900; 
                            return; // KEEP ACTIVE, DO NOT RESOLVE
                        }
                        
                        // Done (Empty or DropOne)
                        action.resolve?.();
                    } else {
                        // Fail: Belt is full
                        // If we are in a sequence (implied by this not being first tick? No simple way to check, 
                        // but logic implies if we are here and full, we either waited and it didn't clear, or it was full to begin with).
                        // Requirement: "if there is no more space ... bot just marks drop as complete"
                        // So we resolve successfully (skipping remaining items).
                        action.resolve?.();
                    }
                    
                    bot.currentAction = null;
                    bot.currentLine = undefined;
                    return;
                }
                // -----------------------------------

                const count = action.type === 'DROP_ONE' ? 1 : bot.holding.length;
                let carboniteDropped = false;

                // ATTEMPT DROP LOOP (Floor / Machines)
                for(let i=0; i<count; i++) {
                    if (bot.holding.length > 0) {
                        let canDrop = false;
                        
                        if (cellInfo.cell.building) {
                            const b = cellInfo.cell.building;
                            const cap = b.type === 'CHEST' ? 20 : 5;
                            if (b.inventory.length < cap) canDrop = true;
                        } else {
                            // Floor Drop
                            // ONLY allow floor drop if NO building is present
                            if (!cellInfo.cell.building) {
                                if (cellInfo.cell.items.length < limit || cellInfo.type === 'engine') canDrop = true;
                            }
                        }

                        if (canDrop) {
                            const item = bot.holding.pop();
                            if (item) {
                                if (cellInfo.cell.building) {
                                    cellInfo.cell.building.inventory.push(item);
                                } else {
                                    cellInfo.cell.items.push(item);
                                    if (cellInfo.type === 'engine' && item.type === ResourceType.CARBONITE) {
                                        carboniteDropped = true;
                                    }
                                }
                            }
                        } else {
                            // Target Full - Stop trying to drop
                            break;
                        }
                    }
                }

                if (carboniteDropped) {
                    state.manualFuelDeposited++;
                    if (!state.flags.carboniteDelivered) {
                        state.flags.carboniteDelivered = true;
                        cb.showToast("Objective Complete", "Fuel delivered.", 'mission');
                    }
                    cb.save();
                }

                action.resolve?.();
            }
        }
        else if (action.type === 'MOVE') {
            action.resolve?.();
        }
        else if (action.type === 'WAIT') {
            action.resolve?.();
        }
        else if (action.type === 'BUILD') {
            const cellInfo = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
            const { type: buildingType, options } = action.payload || {};
            
            if (!state.flags.manuscriptFound) {
                 action.reject?.("Missing Manuscript");
            } else if (!cellInfo || cellInfo.cell.building) {
                 action.reject?.("Construction failed: Tile occupied or invalid");
            } else {
                // Valid types?
                if (!['SMELTERY', 'ASSEMBLER', 'CONVEYOR', 'CHEST', 'LAB'].includes(buildingType)) {
                     action.reject?.("Invalid Building Type");
                } else {
                    const costs = BUILDING_COSTS[buildingType as keyof typeof BUILDING_COSTS];
                    
                    // --- HYBRID COST CHECK (Floor + Inventory) ---
                    // Combine valid items from floor and bot hand
                    const floorItems = [...cellInfo.cell.items];
                    const handItems = [...bot.holding];
                    const pool = [...floorItems, ...handItems]; // Virtual pool for check
                    
                    let canBuild = true;
                    
                    for (const [resType, amt] of Object.entries(costs)) {
                        const count = pool.filter(i => i.type === resType).length;
                        if (count < amt) { canBuild = false; break; }
                    }

                    if (!canBuild) {
                         action.reject?.("Construction failed: Insufficient resources (Check floor and inventory)");
                    } else {
                        // CONSUME RESOURCES
                        // Priority: Consume from Floor first, then Hand.
                        for (const [resType, amt] of Object.entries(costs)) {
                            let needed = amt;
                            
                            // 1. Remove from Floor
                            for (let i = cellInfo.cell.items.length - 1; i >= 0; i--) {
                                if (needed <= 0) break;
                                if (cellInfo.cell.items[i].type === resType) {
                                    cellInfo.cell.items.splice(i, 1);
                                    needed--;
                                }
                            }
                            
                            // 2. Remove from Hand
                            if (needed > 0) {
                                for (let i = bot.holding.length - 1; i >= 0; i--) {
                                    if (needed <= 0) break;
                                    if (bot.holding[i].type === resType) {
                                        bot.holding.splice(i, 1);
                                        needed--;
                                    }
                                }
                            }
                        }

                        // Create Building
                        if (buildingType === 'CONVEYOR') {
                             cellInfo.cell.building = { 
                                type: 'CONVEYOR', 
                                status: 'IDLE', 
                                inventory: [], 
                                output: [], 
                                progress: 0,
                                direction: options?.direction || 'right',
                                holding: null
                            };
                        } else if (buildingType === 'SMELTERY') {
                             cellInfo.cell.building = { type: 'SMELTERY', status: 'IDLE', inventory: [], output: [], progress: 0 };
                        } else if (buildingType === 'ASSEMBLER') {
                             cellInfo.cell.building = { type: 'ASSEMBLER', status: 'IDLE', inventory: [], output: [], progress: 0, recipe: undefined };
                        } else if (buildingType === 'CHEST') {
                             cellInfo.cell.building = { type: 'CHEST', status: 'IDLE', inventory: [], output: [], progress: 0 };
                        } else if (buildingType === 'LAB') {
                             cellInfo.cell.building = { type: 'LAB', status: 'IDLE', inventory: [], output: [], progress: 0 };
                        }

                        cb.log(bot.name, `Constructed ${buildingType}`, 'system');
                        cb.save();
                        action.resolve?.();
                    }
                }
            }
        }

        bot.currentAction = null;
        bot.currentLine = undefined;
    }

    private static getTargetPos(current: {x:number, y:number}, dir: string) {
        const d = CELL_SIZE;
        if (dir === 'up') return { x: current.x, y: current.y - d };
        if (dir === 'down') return { x: current.x, y: current.y + d };
        if (dir === 'left') return { x: current.x - d, y: current.y };
        if (dir === 'right') return { x: current.x + d, y: current.y };
        return { x: current.x, y: current.y };
    }

    private static getStackLimit(state: GameState, cell: any): number {
        const type = WorldHelper.getRoomTypeOfCell(state, cell);
        if (type === 'buffer') return BASE_BUFFER_STACK + state.bufferStackLevel * BUFFER_STACK_INC;
        if (type === 'engine') return BASE_STACK_LIMIT + state.stackLevel * STACK_LIMIT_INC;
        return BASE_STACK_LIMIT + state.stackLevel * STACK_LIMIT_INC;
    }
}
