
import { GameState, Bot, Manipulator, GridCell } from '../../types';
import {
    CELL_SIZE, BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BASE_BUFFER_STACK, BUFFER_STACK_INC,
    BASE_STACK_LIMIT, STACK_LIMIT_INC, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT,
    ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT, BUFFER_START_X, BUFFER_START_Y,
    BUFFER_COLS, BUFFER_ROWS, ENGINE_COLS, ENGINE_ROWS, STORAGE_COLS, STORAGE_ROWS,
    QUARTERS_COLS, QUARTERS_ROWS, LAB_COLS, LAB_ROWS, MINING_COLS, MINING_ROWS, HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES
} from '../../constants';
import { WorldHelper } from './WorldHelper';
import { IEngineCallbacks } from './BotSystem';
import { PhysicsSystem } from './PhysicsSystem';

export class APIFactory {

    static createManipulatorAPI(man: Manipulator, state: GameState, cb: IEngineCallbacks) {
        const SENSOR_RADIUS_BASE = 6.0; // Increased base radius (was 4.0)
        const CONE_ANGLE = 45 * (Math.PI / 180); // 45 Degree half-angle (Forward cone)

        const isInCone = (dx: number, dy: number) => {
            // Forward means positive X (Right)
            if (dx <= 0) return false;
            // Check Angle: angle = atan2(dy, dx). Check abs(angle) < limit.
            const angle = Math.atan2(dy, dx);
            return Math.abs(angle) < CONE_ANGLE;
        };

        return {
            sensor: () => {
                const r = (SENSOR_RADIUS_BASE + man.rangeLevel * 2) * CELL_SIZE;
                const rSq = r * r;
                return state.resources.filter(res => {
                    const dx = res.pos.x - man.pos.x;
                    const dy = res.pos.y - man.pos.y;
                    return (dx*dx + dy*dy) <= rSq && isInCone(dx, dy);
                }).map(r => ({ x: r.pos.x, y: r.pos.y, type: r.type, id: r.id, value: r.value }));
            },
            grab: (arg: any) => {
                return new Promise<boolean>((resolve) => {
                    // Block if already holding or busy
                    if (man.cooldown > 0 || man.holding) { resolve(false); return; }

                    // SAFETY CHECK: Buffer Full?
                    const maxStack = BASE_BUFFER_STACK + (state.bufferStackLevel * BUFFER_STACK_INC);
                    const hasSpace = state.bufferGrid.some(c => c.items.length < maxStack);

                    if (!hasSpace) {
                        // DEBOUNCE LOGGING: Only log once every 60 ticks (approx 1 sec)
                        const nowTick = state.tick;
                        if (!man.lastErrorTick || (nowTick - man.lastErrorTick > 60)) {
                            cb.log('Manipulator', 'Buffer Full. Grab Aborted.', 'error');
                            man.lastErrorTick = nowTick;
                        }
                        resolve(false);
                        return;
                    }

                    const raw = cb.getCallerLine();
                    if(raw !== -1) cb.emitLineChange('manipulator', cb.getRelativeLine(raw));

                    let targetId: string | null = null;

                    // 1. ARG IS ID OBJECT
                    if (arg && arg.id) {
                        targetId = arg.id;
                    } 
                    // 2. ARG IS COORDINATES {x, y}
                    else if (arg && typeof arg.x === 'number' && typeof arg.y === 'number') {
                        // Find closest resource to point
                        const r = (SENSOR_RADIUS_BASE + man.rangeLevel * 2) * CELL_SIZE;
                        const rSq = r * r;
                        let bestDist = Infinity;
                        let bestRes = null;

                        state.resources.forEach(res => {
                            // First check if resource is in range of manipulator
                            const dx = res.pos.x - man.pos.x;
                            const dy = res.pos.y - man.pos.y;
                            if ((dx*dx + dy*dy) <= rSq && isInCone(dx, dy)) {
                                // Now check distance to TARGET POINT
                                const dtx = res.pos.x - arg.x;
                                const dty = res.pos.y - arg.y;
                                const dist = dtx*dtx + dty*dty;
                                
                                // Must be reasonably close to target point (e.g. within 30px) to consider it a "click" on that item
                                if (dist < 900 && dist < bestDist) {
                                    bestDist = dist;
                                    bestRes = res;
                                }
                            }
                        });

                        if (bestRes) {
                            targetId = bestRes.id;
                        } else {
                            cb.log('Manipulator', 'No target found at coordinates.', 'error');
                            resolve(false);
                            return;
                        }
                    }

                    if (targetId) {
                        const res = state.resources.find(r => r.id === targetId);
                        if (res) {
                            // VALIDATE RANGE AND CONE AGAIN
                            const r = (SENSOR_RADIUS_BASE + man.rangeLevel * 2) * CELL_SIZE;
                            const rSq = r * r;
                            const dx = res.pos.x - man.pos.x;
                            const dy = res.pos.y - man.pos.y;
                            
                            if ((dx*dx + dy*dy) > rSq || !isInCone(dx, dy)) {
                                cb.log('Manipulator', 'Target out of range or sensor cone.', 'error');
                                resolve(false);
                                return;
                            }

                            man.targetResourceId = targetId;

                            // --- PREDICTIVE AIMING ---
                            // Calculate where the arm will be when it extends
                            const driftMod = PhysicsSystem.getDriftMod(state);
                            const animationSpeed = state.fuel > 0 ? 1.5 : 0.5; // Matches ManipulatorSystem update logic

                            // Peak extension is at 50% of the cooldown cycle.
                            // cooldown ticks = maxCooldown
                            // ticks to reach target = (maxCooldown / 2) / animationSpeed
                            const ticksToImpact = (man.maxCooldown / 2) / animationSpeed;

                            // Project position: x - speed * drift * ticks
                            const predictedX = res.pos.x - (res.driftSpeed * driftMod * ticksToImpact);

                            man.targetPos = { x: predictedX, y: res.pos.y };
                            man.cooldown = man.maxCooldown;

                            const i = setInterval(() => {
                                if (man.crashed || !man.isRunning) { clearInterval(i); resolve(false); }
                                if (man.cooldown === 0) { clearInterval(i); resolve(!!man.holding); }
                            }, 100);
                            return;
                        }
                    }
                    resolve(false);
                });
            }
        };
    }

    static createBotAPI(bot: Bot, state: GameState, cb: IEngineCallbacks) {
        // Capture current runId to invalidate stale promises if bot is halted/reset
        const currentRunId = bot.runId;

        const queueAction = (type: string, payload?: any) => {
            return new Promise<void>((resolve, reject) => {
                // SMART HALT CHECK
                // If runId has changed since this API was created, it means the bot was halted or reset.
                // We reject with a special 'EXIT_THREAD' string that CodeExecutor catches silently.
                if (bot.runId !== currentRunId) {
                    reject('EXIT_THREAD');
                    return;
                }

                const raw = cb.getCallerLine();
                const line = raw !== -1 ? cb.getRelativeLine(raw) : undefined;
                bot.actionQueue.push({ type: type as any, payload, resolve, reject, lineNumber: line });
            });
        };

        // Navigation Helper for internal API use (pathfinding)
        const internalMoveTo = async (targetX: number, targetY: number) => {
            let safety = 100;
            const destX = targetX;
            const destY = targetY;

            while (safety-- > 0) {
                const dx = destX - bot.pos.x;
                const dy = destY - bot.pos.y;

                if (Math.abs(dx) < 12 && Math.abs(dy) < 12) break;

                const inHallwayBand = bot.pos.y > 350 && bot.pos.y < 420;
                let dir = '';

                // Simple Hallway Routing Logic
                if (inHallwayBand && Math.abs(dx) > 12) {
                   dir = dx > 0 ? 'right' : 'left';
                } else if (Math.abs(dy) > 12) {
                   dir = dy > 0 ? 'down' : 'up';
                } else if (Math.abs(dx) > 12) {
                   dir = dx > 0 ? 'right' : 'left';
                }
                
                if (dir) {
                    await queueAction('MOVE', dir);
                } else {
                    break;
                }
            }
        };

        const api = {
            get x() { return bot.pos.x; },
            get y() { return bot.pos.y; },
            get tile() { return { x: Math.floor(bot.pos.x / CELL_SIZE), y: Math.floor(bot.pos.y / CELL_SIZE) }; },
            get carry() { return bot.holding.length; },
            get capacity() { return BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC); },
            get id() { return bot.id; },

            hasItem: () => bot.holding.length > 0,
            peekTile: () => {
                const c = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
                return c ? JSON.parse(JSON.stringify(c.cell.items)) : [];
            },
            check: () => {
                const c = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
                return c ? { type: c.type, items: c.cell.items.map(i => i.type) } : null;
            },
            inspect: () => ({
                up: WorldHelper.inspectTile(state, bot.pos.x, bot.pos.y - CELL_SIZE),
                down: WorldHelper.inspectTile(state, bot.pos.x, bot.pos.y + CELL_SIZE),
                left: WorldHelper.inspectTile(state, bot.pos.x - CELL_SIZE, bot.pos.y),
                right: WorldHelper.inspectTile(state, bot.pos.x + CELL_SIZE, bot.pos.y)
            }),
            canMove: (dir: string) => {
                let dx=0, dy=0;
                if (dir === 'up') dy = -CELL_SIZE; else if (dir === 'down') dy = CELL_SIZE; else if (dir === 'left') dx = -CELL_SIZE; else if (dir === 'right') dx = CELL_SIZE;
                const c = WorldHelper.getCellAt(state, bot.pos.x + dx, bot.pos.y + dy);
                return !!(c && c.cell.unlocked);
            },
            getGridPos: () => {
                const info = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
                if (!info) return null;
                const p = WorldHelper.getGridPos(bot.pos.x, bot.pos.y, info.type);
                return p ? { room: info.type, ...p } : null;
            },
            findItems: (type: string) => {
                const results: any[] = [];
                const searchGrid = (grid: GridCell[], roomName: string) => {
                    grid.forEach(cell => {
                        if (cell.unlocked) {
                            const count = cell.items.filter(i => i.type === type).length;
                            const buildOutCount = cell.building ? cell.building.output.filter(i => i.type === type).length : 0;
                            
                            if (count > 0 || buildOutCount > 0) {
                                const gp = WorldHelper.getGridPos(cell.x, cell.y, roomName);
                                if (gp) {
                                    results.push({
                                        room: roomName,
                                        col: gp.col,
                                        row: gp.row,
                                        x: cell.x,
                                        y: cell.y,
                                        count: count + buildOutCount
                                    });
                                }
                            }
                        }
                    });
                };

                searchGrid(state.bufferGrid, 'buffer');
                searchGrid(state.storageGrid, 'storage');
                searchGrid(state.quartersGrid, 'quarters');
                searchGrid(state.labGrid, 'lab');
                searchGrid(state.miningGrid, 'mining');
                searchGrid(state.hallwayGrid, 'hallway');
                
                return results;
            },

            move: (dir: string) => queueAction('MOVE', dir),
            take: () => queueAction('TAKE'),
            drop: () => queueAction('DROP'),
            takeOne: (arg?: any) => queueAction('TAKE_ONE', arg),
            dropOne: () => queueAction('DROP_ONE'),
            
            // --- NEW RECRUIT ABSTRACTIONS ---
            // removed runtime difficulty check to allow expert use without editor prompts
            pick: async (type: string, count: number = 1) => {
                let picked = 0;
                const maxCapacity = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC);
                
                while(picked < count) {
                    if (bot.holding.length >= maxCapacity) break;
                    
                    const items = api.peekTile();
                    const idx = items.findIndex(i => i.type === type);
                    
                    if (idx !== -1) {
                        await queueAction('TAKE_ONE', idx);
                        picked++;
                    } else {
                        break; 
                    }
                }
            },

            // removed runtime difficulty check
            bring: async (type: string, count: number = 1) => {
                const startX = bot.pos.x;
                const startY = bot.pos.y;
                let delivered = 0;
                const maxCapacity = BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC);

                while (delivered < count) {
                    // 1. Gather
                    // Do we already have it?
                    const inHold = bot.holding.filter(i => i.type === type).length;
                    
                    if (inHold === 0) {
                        // Find
                        const locs = api.findItems(type);
                        if (!locs || locs.length === 0) {
                            cb.log(bot.name, `bring(): Could not find ${type}`, 'error');
                            break;
                        }

                        // Sort nearest
                        locs.sort((a, b) => {
                            const distA = Math.abs(a.x - bot.pos.x) + Math.abs(a.y - bot.pos.y);
                            const distB = Math.abs(b.x - bot.pos.x) + Math.abs(b.y - bot.pos.y);
                            return distA - distB;
                        });

                        // Go
                        await internalMoveTo(locs[0].x, locs[0].y);

                        // Pick (using internal logic, not the API call to avoid double overhead)
                        const space = maxCapacity - bot.holding.length;
                        // Grab as much as we need or can carry
                        const needed = count - delivered;
                        const toGrab = Math.min(space, needed, locs[0].count);

                        for(let i=0; i<toGrab; i++) {
                            const cellInfo = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
                            if (cellInfo) {
                                // Try floor
                                let targetIdx = cellInfo.cell.items.findIndex(it => it.type === type);
                                if (targetIdx !== -1) {
                                    await queueAction('TAKE_ONE', targetIdx);
                                } else if (cellInfo.cell.building && cellInfo.cell.building.output.length > 0) {
                                    // Try output
                                    await queueAction('TAKE_ONE'); 
                                }
                            }
                        }
                    }

                    // 2. Return
                    await internalMoveTo(startX, startY);

                    // 3. Drop and Verify Count
                    const holdCountBefore = bot.holding.filter(i => i.type === type).length;
                    
                    // Drop all items
                    await queueAction('DROP');
                    
                    // Verify what was dropped
                    const holdCountAfter = bot.holding.filter(i => i.type === type).length;
                    const amountDropped = holdCountBefore - holdCountAfter;
                    
                    delivered += amountDropped;
                    
                    // Safety: If we moved to source, tried to pick, moved back, and dropped nothing, break loop.
                    if (inHold === 0 && amountDropped === 0 && bot.holding.length === 0) {
                         break;
                    }
                }
            },
            
            // removed runtime difficulty check
            goTo: async (tile: { x: number, y: number }) => {
                await internalMoveTo(tile.x, tile.y);
            },

            wait: (ms: number) => queueAction('WAIT', ms),
            waitFor: async (condition: () => boolean) => {
                while(!condition()) {
                    await queueAction('WAIT', 50);
                }
            },

            build: (buildingType: string, options?: any) => queueAction('BUILD', { type: buildingType, options }),

            // --- ADVANCED API: SEARCH ---
            search: async (type: string, count: number = 1) => {
                if (!state.flags.searchAlgorithmUnlocked) {
                    throw new Error("API Limit: Upgrade Engine Efficiency to > 52% to unlock search().");
                }

                // 1. Record Start Position
                const startX = bot.pos.x;
                const startY = bot.pos.y;

                let collected = 0;
                
                while (collected < count) {
                    if (bot.holding.length >= (BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC))) break;

                    // 2. Find Targets
                    const locations = api.findItems(type);
                    if (!locations || locations.length === 0) break;

                    // 3. Sort by Distance
                    locations.sort((a, b) => {
                        const distA = Math.abs(a.x - bot.pos.x) + Math.abs(a.y - bot.pos.y);
                        const distB = Math.abs(b.x - bot.pos.x) + Math.abs(b.y - bot.pos.y);
                        return distA - distB;
                    });

                    const target = locations[0];

                    // 4. Move to Target
                    await internalMoveTo(target.x, target.y);

                    // 5. Take
                    let foundOnTile = true;
                    while (foundOnTile && collected < count && bot.holding.length < (BASE_BOT_CAPACITY + (bot.carryLevel * BOT_CAPACITY_INC))) {
                        const cellInfo = WorldHelper.getCellAt(state, bot.pos.x, bot.pos.y);
                        const currentItems = cellInfo ? cellInfo.cell.items : [];
                        const idx = currentItems.findIndex(i => i.type === type);
                        
                        if (idx !== -1) {
                            await queueAction('TAKE_ONE', idx);
                            collected++;
                        } else {
                            // Check output buffer of building
                            if (cellInfo && cellInfo.cell.building && cellInfo.cell.building.output.some(i => i.type === type)) {
                                await queueAction('TAKE_ONE'); // Auto-pulls from output
                                collected++;
                            } else {
                                foundOnTile = false;
                            }
                        }
                    }
                }

                // 6. Return to Start
                await internalMoveTo(startX, startY);
            }
        };

        return api;
    }

    static createRoomsAPI(state: GameState) {
        const getStats = (grid: any[], w: number, h: number, maxStackBase: number, level: number, inc: number) => {
            return {
                width: w / CELL_SIZE, height: h / CELL_SIZE,
                maxStack: maxStackBase + (level * inc),
                totalItems: grid.reduce((a,c) => a + c.items.length, 0)
            };
        };
        
        return {
            buffer: getStats(state.bufferGrid, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT, BASE_BUFFER_STACK, state.bufferStackLevel, BUFFER_STACK_INC),
            engine: { ...getStats(state.engineGrid, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT, BASE_STACK_LIMIT, state.stackLevel, STACK_LIMIT_INC), fuel: state.fuel, maxFuel: state.maxFuel },
            hallway: { width: HALLWAY_GRID_WIDTH / CELL_SIZE, height: HALLWAY_GRID_HEIGHT / CELL_SIZE },
            
            inspect: (roomName: string) => {
                let grid: GridCell[] = [];
                let cols = 0;
                let rows = 0;

                switch(roomName) {
                    case 'buffer': grid = state.bufferGrid; cols = BUFFER_COLS; rows = BUFFER_ROWS; break;
                    case 'engine': grid = state.engineGrid; cols = ENGINE_COLS; rows = ENGINE_ROWS; break;
                    case 'storage': grid = state.storageGrid; cols = STORAGE_COLS; rows = STORAGE_ROWS; break;
                    case 'quarters': grid = state.quartersGrid; cols = QUARTERS_COLS; rows = QUARTERS_ROWS; break;
                    case 'lab': grid = state.labGrid; cols = LAB_COLS; rows = LAB_ROWS; break;
                    case 'mining': grid = state.miningGrid; cols = MINING_COLS; rows = MINING_ROWS; break;
                    case 'hallway': grid = state.hallwayGrid; cols = HALLWAY_LENGTH_TILES; rows = HALLWAY_WIDTH_TILES; break;
                    default: return [];
                }

                if (!grid || grid.length === 0) return [];

                // Create 2D Matrix
                const matrix: any[][] = [];
                for(let r=0; r<rows; r++) {
                    const row: any[] = [];
                    for(let c=0; c<cols; c++) {
                        const index = r * cols + c;
                        const cell = grid[index];
                        if (cell) {
                            row.push({
                                type: roomName,
                                items: JSON.parse(JSON.stringify(cell.items)), // Deep Copy for safety
                                building: cell.building ? { type: cell.building.type, status: cell.building.status } : undefined
                            });
                        } else {
                            row.push(null);
                        }
                    }
                    matrix.push(row);
                }
                return matrix;
            }
        };
    }
}
