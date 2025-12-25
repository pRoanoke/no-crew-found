
import { GameState, ResourceType } from '../../types';
import { 
    FUEL_CONSUMPTION_RATE, RESOURCE_FUEL_VALUES, ENGINE_START_X, ENGINE_START_Y, 
    BUFFER_STACK_INC, BASE_BUFFER_STACK 
} from '../../constants';
import { IEngineCallbacks } from './BotSystem';

export class RoomSystem {
    private static lastFuelWarningTick = 0;

    static update(state: GameState, cb: IEngineCallbacks) {
        RoomSystem.updateFuel(state, cb);
        RoomSystem.updateDoors(state);
        RoomSystem.checkUnlocks(state, cb);
    }

    private static updateFuel(state: GameState, cb: IEngineCallbacks) {
        const now = performance.now();
        if (state.fuel > 0) {
            if (state.tick % 64 === 0) {
                window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'engine-burn', x: ENGINE_START_X, y: ENGINE_START_Y, maxDistance: 200 } }));
            }
            state.fuel = Math.max(0, state.fuel - FUEL_CONSUMPTION_RATE);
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
            cb.log('System', 'Station power restored. Sectors unlocked.', 'system');
            cb.save();
            cb.triggerModal('STORAGE_UNLOCKED');
        }
    }
}
