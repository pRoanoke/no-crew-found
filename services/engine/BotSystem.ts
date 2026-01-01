
import { GameState, Bot, BotAction, ResourceType, ModalType } from '../../types';
import { 
    CELL_SIZE, BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BASE_STACK_LIMIT, STACK_LIMIT_INC,
    BASE_BUFFER_STACK, BUFFER_STACK_INC, BUILDING_COSTS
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

    private static reverseDir(dir: string): string {
        switch(dir) {
            case 'up': return 'down';
            case 'down': return 'up';
            case 'left': return 'right';
            case 'right': return 'left';
            default: return dir;
        }
    }

    private static initiateRollback(bot: Bot, cb: IEngineCallbacks) {
        bot.rollbackActive = true;
        cb.log(bot.name, "CRASH DETECTED. INITIATING ROLLBACK...", "system");
        
        const history = [...bot.moveHistory];
        bot.moveHistory = []; // Prevent infinite loops or double recording

        // Add actions to queue in reverse order
        for (let i = history.length - 1; i >= 0; i--) {
            const rev = BotSystem.reverseDir(history[i]);
            bot.actionQueue.push({ type: 'MOVE', payload: rev });
        }
    }

    static update(state: GameState, callbacks: IEngineCallbacks) {
        const now = Date.now();

        state.bots.forEach(bot => {
            // Check rollback completion
            if (bot.rollbackActive && !bot.currentAction && bot.actionQueue.length === 0) {
                bot.rollbackActive = false;
                callbacks.log(bot.name, "Rollback Complete. Systems Standby.", "system");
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
            if (bot.crashed && !bot.rollbackActive) return;

            if (bot.active && !bot.isRunning && !state.pauseRequested && !bot.rollbackActive) {
                // Throttle execution slightly to prevent absolute CPU hogging on infinite loops
                // Reduced from 100ms to 20ms for smoother looping response
                if (now - bot.lastExecutionTime < 20) return;

                if (bot.loop || bot.triggerOnce) {
                    if (bot.triggerOnce) bot.triggerOnce = false;
                    bot.isRunning = true;
                    bot.currentLine = undefined;
                    bot.lastExecutionTime = now;
                    bot.moveHistory = []; // Reset history at start of execution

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
                            if (bot.rollback && bot.moveHistory.length > 0) {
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
                        // Update lastExecutionTime again on completion to ensure throttle applies to duration + gap
                        bot.lastExecutionTime = Date.now();

                        // If not looping, turn off the bot so it doesn't stay in "Active/Standby" state.
                        // This prevents it from unexpectedly starting if the user toggles "Loop" later.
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
            // We use frame-based countdown instead of setTimeout to stay in sync with the game loop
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
            
            // BUILDING OUTPUT LOGIC
            // If on a building, prioritize taking from output buffer first
            if (cellInfo && cellInfo.cell.building && cellInfo.cell.building.output.length > 0) {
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

            if (!cellInfo || cellInfo.cell.items.length === 0) {
                action.reject?.("Nothing to take");
            } else {
                // SPECIAL CHEST HANDLING
                const chestIndex = cellInfo.cell.items.findIndex(i => i.type === ResourceType.CHEST);
                if (chestIndex !== -1) {
                    // Consume the chest (remove from grid)
                    cellInfo.cell.items.splice(chestIndex, 1);
                    state.flags.manuscriptFound = true;
                    cb.triggerModal('MANUSCRIPT_DISCOVERY');
                    cb.log(bot.name, 'Encrypted Cache Retrieved', 'system');
                    cb.save();
                    action.resolve?.();
                    bot.currentAction = null;
                    bot.currentLine = undefined;
                    return; // EXIT EARLY
                }
                
                // Standard TAKE logic
                if (bot.holding.length >= cap) {
                    action.reject?.("Inventory full");
                } else {
                    if (action.type === 'TAKE_ONE') {
                        let targetIndex = -1;
                        
                        // Determine index based on payload type
                        if (typeof action.payload === 'number') {
                            // By Index
                            targetIndex = action.payload;
                        } else if (action.payload && typeof action.payload === 'object' && action.payload.id) {
                            // By Item Object (ID)
                            targetIndex = cellInfo.cell.items.findIndex((i: any) => i.id === action.payload.id);
                        } else if (action.payload === undefined) {
                            // Default (No arg): Top of stack
                            targetIndex = cellInfo.cell.items.length - 1;
                        }

                        if (targetIndex >= 0 && targetIndex < cellInfo.cell.items.length) {
                            const [item] = cellInfo.cell.items.splice(targetIndex, 1);
                            if (item) bot.holding.push(item);
                            action.resolve?.();
                        } else {
                            // Failure case
                            if (action.payload !== undefined) {
                                action.reject?.("Specified item not found on tile");
                            } else {
                                action.reject?.("Nothing to take");
                            }
                        }
                    } else {
                        // TAKE ALL
                        const count = cap - bot.holding.length;
                        for(let i=0; i<count; i++) {
                            if (cellInfo.cell.items.length > 0 && bot.holding.length < cap) {
                                const item = cellInfo.cell.items.pop();
                                if(item) bot.holding.push(item);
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
                } else if (cellInfo.cell.items.length >= limit && cellInfo.type !== 'engine') {
                    action.reject?.("Floor full");
                } else {
                    const count = action.type === 'DROP_ONE' ? 1 : bot.holding.length;
                    let carboniteDropped = false;

                    for(let i=0; i<count; i++) {
                        if (bot.holding.length > 0 && (cellInfo.cell.items.length < limit || cellInfo.type === 'engine')) {
                            const item = bot.holding.pop();
                            if (item) {
                                cellInfo.cell.items.push(item);
                                if (cellInfo.type === 'engine' && item.type === ResourceType.CARBONITE) {
                                    carboniteDropped = true;
                                }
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
        }
        else if (action.type === 'MOVE') {
            // Track successful move for rollback
            if (!bot.rollbackActive) {
                bot.moveHistory.push(action.payload);
            }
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
                    
                    // Check Costs on floor
                    const items = [...cellInfo.cell.items];
                    let canBuild = true;
                    
                    for (const [resType, amt] of Object.entries(costs)) {
                        const count = items.filter(i => i.type === resType).length;
                        if (count < amt) { canBuild = false; break; }
                    }

                    if (!canBuild) {
                         action.reject?.("Construction failed: Insufficient resources on tile");
                    } else {
                        // Consume Resources
                        let newItems = [...cellInfo.cell.items];
                        for (const [resType, amt] of Object.entries(costs)) {
                            let needed = amt;
                            newItems = newItems.filter(i => {
                                if (i.type === resType && needed > 0) { needed--; return false; }
                                return true;
                            });
                        }
                        cellInfo.cell.items = newItems;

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
                             cellInfo.cell.building = { type: 'ASSEMBLER', status: 'IDLE', inventory: [], output: [], progress: 0 };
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
