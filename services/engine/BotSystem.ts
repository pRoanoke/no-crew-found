
import { GameState, Bot, BotAction, ResourceType, ModalType } from '../../types';
import { 
    CELL_SIZE, BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BASE_STACK_LIMIT, STACK_LIMIT_INC,
    BASE_BUFFER_STACK, BUFFER_STACK_INC 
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
    "Invalid move": "Check if the direction is valid ('up', 'down', 'left', 'right')."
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

    static update(state: GameState, callbacks: IEngineCallbacks) {
        const now = Date.now();

        state.bots.forEach(bot => {
            if (bot.crashed) return;

            // 1. Handle Animation
            if (bot.currentAction) {
                BotSystem.processActionFrame(bot, callbacks);
                return;
            }

            // 2. Consume Queue
            if (bot.actionQueue.length > 0) {
                const action = bot.actionQueue.shift();
                if (action) {
                    bot.currentAction = action;
                    BotSystem.startAction(state, bot, action, callbacks);
                }
                return;
            }

            // 3. Execute Script
            if (bot.active && !bot.isRunning && !state.pauseRequested) {
                // Throttle execution (min 100ms between runs to prevent hot-loop GC pressure)
                if (now - bot.lastExecutionTime < 100) return;

                if (bot.loop || bot.triggerOnce) {
                    if (bot.triggerOnce) bot.triggerOnce = false;
                    bot.isRunning = true;
                    bot.currentLine = undefined;
                    bot.lastExecutionTime = now;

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
                        },
                        (log) => { 
                            // Log to Bot Terminal
                            bot.logs.push(`> ${log}`);
                            if (bot.logs.length > 50) bot.logs.shift();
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
                window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'robot-move', x: bot.pos.x, y: bot.pos.y, maxDistance: 400 } }));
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
            // Check for immediate completion (0 duration)
            if ((action.payload || 0) <= 0) {
                BotSystem.finishAction(state, bot, cb);
            }
            // Otherwise, processActionFrame handles the countdown
        } else {
            // Physical Actions have delay
            setTimeout(() => BotSystem.finishAction(state, bot, cb), 100);
        }
    }

    private static processActionFrame(bot: Bot, cb: IEngineCallbacks) {
        const action = bot.currentAction;
        if (!action) return;

        if (action.type === 'MOVE') {
            if (bot.targetPos) {
                bot.pos.x += bot.currentVelocity!.x;
                bot.pos.y += bot.currentVelocity!.y;
                const dx = bot.targetPos.x - bot.pos.x;
                const dy = bot.targetPos.y - bot.pos.y;
                if ((dx*dx + dy*dy) < (bot.speed * bot.speed)) {
                    bot.pos.x = bot.targetPos.x;
                    bot.pos.y = bot.targetPos.y;
                    bot.currentVelocity = {x:0, y:0};
                    bot.targetPos = null;
                    BotSystem.finishAction(null as any, bot, cb);
                }
            }
        } else if (action.type === 'WAIT') {
             // Decrement duration by approx frame time (16ms)
             action.payload -= 16.66;
             if (action.payload <= 0) {
                 BotSystem.finishAction(null as any, bot, cb);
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
            
            if (!cellInfo || cellInfo.cell.items.length === 0) {
                action.reject?.("Nothing to take");
            } else if (bot.holding.length >= cap) {
                action.reject?.("Inventory full");
            } else {
                const count = action.type === 'TAKE_ONE' ? 1 : cap - bot.holding.length;
                for(let i=0; i<count; i++) {
                    if (cellInfo.cell.items.length > 0 && bot.holding.length < cap) {
                        const item = cellInfo.cell.items.pop();
                        if(item) bot.holding.push(item);
                    }
                }
                action.resolve?.();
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
                    for(let i=0; i<count; i++) {
                        if (bot.holding.length > 0 && (cellInfo.cell.items.length < limit || cellInfo.type === 'engine')) {
                            const item = bot.holding.pop();
                            if (item) {
                                cellInfo.cell.items.push(item);
                                // Quest Check
                                if (cellInfo.type === 'engine' && item.type === ResourceType.CARBONITE) {
                                    if (!state.flags.carboniteDelivered) {
                                        state.flags.carboniteDelivered = true;
                                        cb.save();
                                        cb.showToast("Objective Complete", "Fuel delivered.", 'mission');
                                    }
                                }
                            }
                        }
                    }
                    action.resolve?.();
                }
            }
        }
        else if (action.type === 'MOVE') {
            action.resolve?.();
        }
        else if (action.type === 'WAIT') {
            action.resolve?.();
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
