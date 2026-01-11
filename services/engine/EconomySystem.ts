
import { GameState } from '../../types';
import { 
    MANIPULATOR_UPGRADE_COSTS, BUFFER_UPGRADE_COSTS, BOT_UPGRADE_COSTS,
    BASE_BUFFER_STACK, BUFFER_STACK_INC
} from '../../constants';
import { IEngineCallbacks } from './BotSystem';

export class EconomySystem {

    static upgradeManipulator(state: GameState, type: 'RANGE'|'SPEED', cb: IEngineCallbacks, onCreditsChange: (c: number) => void) {
        const man = state.manipulator;
        const level = type === 'RANGE' ? man.rangeLevel : man.speedLevel;
        const costs = type === 'RANGE' ? MANIPULATOR_UPGRADE_COSTS.RANGE : MANIPULATOR_UPGRADE_COSTS.SPEED;
        const cost = costs[level + 1];
        
        if (cost && state.credits >= cost) {
            state.credits -= cost;
            if (type === 'RANGE') man.rangeLevel++;
            else {
                man.speedLevel++;
                man.maxCooldown = Math.max(10, 60 - (man.speedLevel * 10));
            }
            cb.log('System', `Manipulator ${type} Upgraded`, 'system');
            onCreditsChange(state.credits);
            cb.save();
        }
    }
  
    static upgradeBuffer(state: GameState, cb: IEngineCallbacks, onCreditsChange: (c: number) => void) {
        const cost = BUFFER_UPGRADE_COSTS.STACK[state.bufferStackLevel + 1];
        if (cost && state.credits >= cost) {
            state.credits -= cost;
            state.bufferStackLevel++;
            cb.log('System', `Buffer Stack Limit: ${BASE_BUFFER_STACK + state.bufferStackLevel * BUFFER_STACK_INC}`, 'system');
            onCreditsChange(state.credits);
            cb.save();
        }
    }
  
    static upgradeBot(state: GameState, id: string, cb: IEngineCallbacks, onCreditsChange: (c: number) => void) {
        const bot = state.bots.find(b => b.id === id);
        if(bot) {
            const cost = BOT_UPGRADE_COSTS.CARRY[bot.carryLevel + 1];
            if (cost && state.credits >= cost) {
                state.credits -= cost;
                bot.carryLevel++;
                cb.log('System', `${bot.name} Carry Upgraded`, 'system');
                onCreditsChange(state.credits);
                cb.save();
            }
        }
    }
  
    static sellResourcesInCell(state: GameState, type: any, index: number, cb: IEngineCallbacks) {
        let grid = state.bufferGrid;
        if (type === 'engine') grid = state.engineGrid;
        const cell = grid[index];
        if (cell && cell.items.length > 0) {
            cell.items = [];
            cb.log('System', 'Incinerated.', 'system');
            cb.save();
        }
    }
}
