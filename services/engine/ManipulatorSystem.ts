
import { GameState, ResourceType } from '../../types';
import { BASE_BUFFER_STACK, BUFFER_STACK_INC } from '../../constants';
import { APIFactory } from './APIFactory';
import { CodeExecutor } from '../CodeExecutor';
import { IEngineCallbacks } from './BotSystem';

export class ManipulatorSystem {
    
    static update(state: GameState, cb: IEngineCallbacks) {
        const man = state.manipulator;
        
        // Physics / Animation
        if (man.cooldown > 0) {
            const speedMod = state.fuel > 0 ? 1.5 : 0.5;
            man.cooldown -= speedMod;
            if (man.cooldown <= 0) man.cooldown = 0;
            
            const progress = 1 - (man.cooldown / man.maxCooldown);
            if (progress < 0.5) {
                // Extending
                man.state = 'EXTENDING';
                const t = progress * 2;
                man.armPos.x = man.pos.x + (man.targetPos.x - man.pos.x) * t;
                man.armPos.y = man.pos.y + (man.targetPos.y - man.pos.y) * t;
                
                // Grab Logic at extension peak
                if (progress > 0.45 && progress < 0.55 && man.targetResourceId && !man.holding) {
                    const idx = state.resources.findIndex(r => r.id === man.targetResourceId);
                    if (idx !== -1) {
                        const res = state.resources[idx];
                        man.holding = { type: res.type, value: res.value };
                        state.resources.splice(idx, 1);
                        man.targetResourceId = null;
                        cb.save();
                    } else {
                        man.targetResourceId = null; // Missed
                    }
                }
            } else {
                // Retracting
                man.state = 'RETRACTING';
                const t = (progress - 0.5) * 2;
                man.armPos.x = man.targetPos.x + (man.pos.x - man.targetPos.x) * t;
                man.armPos.y = man.targetPos.y + (man.pos.y - man.targetPos.y) * t;
            }

            if (man.cooldown === 0) {
                // Finished
                if (man.holding) {
                    // Drop to buffer
                    const maxStack = BASE_BUFFER_STACK + (state.bufferStackLevel * BUFFER_STACK_INC);
                    for (const cell of state.bufferGrid) {
                        if (cell.items.length < maxStack) {
                            cell.items.push(man.holding);
                            
                            // Visual Event
                            if (man.holding.type === ResourceType.CARBONITE) {
                                if (!state.flags.carboniteHarvested) {
                                    state.flags.carboniteHarvested = true;
                                    cb.save();
                                }
                                window.dispatchEvent(new CustomEvent('resource-mined', { detail: { type: 'CARBONITE', x: cell.x, y: cell.y } }));
                            }
                            
                            state.resourcesMined++;
                            window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'manipulator-grab', x: man.pos.x, y: man.pos.y } }));
                            break;
                        }
                    }
                    man.holding = null;
                }
                man.state = 'IDLE';
                man.armPos.x = man.pos.x;
                man.armPos.y = man.pos.y;
            }
        } else if (man.targetResourceId && man.state === 'EXTENDING') {
            // Tracking moving target (if logic allowed it, currently simplistic)
            const targetRes = state.resources.find(r => r.id === man.targetResourceId);
            if (targetRes) {
                man.targetPos.x = targetRes.pos.x;
                man.targetPos.y = targetRes.pos.y;
            }
        }

        // Logic Execution
        if (!man.isRunning && !state.pauseRequested && state.flags.tutorialComplete && state.flags.editorUnlocked) {
            if (man.crashed) return;
            man.isRunning = true;
            const api = APIFactory.createManipulatorAPI(man, state, cb);
            CodeExecutor.executeManipulatorAsync(
                state.manipulatorCode,
                state.globalCode,
                api,
                (msg) => {
                    man.crashed = true;
                    man.errorMessage = msg;
                    man.isRunning = false;
                    cb.log('Manipulator', `Crashed: ${msg}`, 'error');
                },
                (msg) => cb.log('Manipulator', msg, 'user')
            ).then(() => {
                man.isRunning = false;
            });
        }
    }
}
