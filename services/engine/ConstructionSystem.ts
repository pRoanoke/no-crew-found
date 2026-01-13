
import { GameState, GridCell } from '../../types';
import { 
    BUILDING_COSTS, STORAGE_COLS, STORAGE_ROWS, QUARTERS_COLS, QUARTERS_ROWS,
    LAB_COLS, LAB_ROWS, MINING_COLS, MINING_ROWS, HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES
} from '../../constants';
import { IEngineCallbacks } from './BotSystem';

export class ConstructionSystem {

    private static getGridAndDimensions(state: GameState, gridType: string) {
        let grid = state.storageGrid;
        let w = STORAGE_COLS;
        let h = STORAGE_ROWS;

        if (gridType === 'quarters') { grid = state.quartersGrid; w = QUARTERS_COLS; h = QUARTERS_ROWS; }
        else if (gridType === 'lab') { grid = state.labGrid; w = LAB_COLS; h = LAB_ROWS; }
        else if (gridType === 'mining') { grid = state.miningGrid; w = MINING_COLS; h = MINING_ROWS; }
        else if (gridType === 'hallway') { grid = state.hallwayGrid; w = HALLWAY_LENGTH_TILES; h = HALLWAY_WIDTH_TILES; }
        else if (gridType === 'buffer') { grid = state.bufferGrid; w = 2; h = 2; } // Buffer dimensions
        else if (gridType === 'engine') { grid = state.engineGrid; w = 2; h = 2; }

        return { grid, w, h };
    }

    // AUTO ROTATE LOGIC for Conveyors
    private static autoRotateConveyorNeighbors(grid: GridCell[], index: number, w: number, h: number) {
        const cell = grid[index];
        // Only runs if the newly built thing is a conveyor
        if (!cell.building || cell.building.type !== 'CONVEYOR') return;

        const getIdx = (c: number, r: number) => {
            if (c < 0 || c >= w || r < 0 || r >= h) return -1;
            return r * w + c;
        };

        const cx = index % w;
        const cy = Math.floor(index / w);

        // Directions neighbors need to point to connect to us
        const neighbors = [
            { dir: 'down', idx: getIdx(cx, cy - 1) },  // Top neighbor (y-1) needs to point DOWN to hit us (y)
            { dir: 'up', idx: getIdx(cx, cy + 1) },    // Bottom neighbor (y+1) needs to point UP to hit us (y)
            { dir: 'right', idx: getIdx(cx - 1, cy) }, // Left neighbor (x-1) needs to point RIGHT to hit us (x)
            { dir: 'left', idx: getIdx(cx + 1, cy) }   // Right neighbor (x+1) needs to point LEFT to hit us (x)
        ];

        neighbors.forEach(n => {
            if (n.idx === -1) return;
            const nbCell = grid[n.idx];
            
            if (nbCell.building && nbCell.building.type === 'CONVEYOR') {
                const currDir = nbCell.building.direction || 'right';
                if (currDir === n.dir) return;

                const nx = n.idx % w;
                const ny = Math.floor(n.idx / w);
                
                let targetIdx = -1;
                if (currDir === 'up') targetIdx = getIdx(nx, ny - 1);
                else if (currDir === 'down') targetIdx = getIdx(nx, ny + 1);
                else if (currDir === 'left') targetIdx = getIdx(nx - 1, ny);
                else if (currDir === 'right') targetIdx = getIdx(nx + 1, ny);

                let hasTail = false;
                if (targetIdx !== -1) {
                    const targetCell = grid[targetIdx];
                    if (targetCell && targetCell.building) {
                        hasTail = true;
                    }
                }

                if (!hasTail) {
                    nbCell.building.direction = n.dir as any;
                }
            }
        });
    }

    static constructBuilding(
        state: GameState, 
        gridType: string, 
        index: number, 
        buildingType: 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB', 
        direction: 'up' | 'down' | 'left' | 'right' | undefined, 
        cb: IEngineCallbacks
    ) {
        const { grid, w, h } = this.getGridAndDimensions(state, gridType);

        const cell = grid[index];
        if (!cell || cell.building) return;

        const items = [...cell.items];
        
        const checkCost = (costs: Record<string, number>) => {
            // TESTING MODE: BUILDINGS ARE FREE
            return true;
            /*
            for (const [type, amt] of Object.entries(costs)) {
                const count = items.filter(i => i.type === type).length;
                if (count < amt) return false;
            }
            return true;
            */
        };

        const consumeCost = (costs: Record<string, number>) => {
            // TESTING MODE: BUILDINGS ARE FREE - NO CONSUMPTION
            return;
            /*
            let newItems = [...cell.items];
            for (const [type, amt] of Object.entries(costs)) {
                let needed = amt;
                newItems = newItems.filter(i => {
                    if (i.type === type && needed > 0) { needed--; return false; }
                    return true;
                });
            }
            cell.items = newItems;
            */
        };

        if (buildingType === 'CONVEYOR') {
            if (checkCost(BUILDING_COSTS.CONVEYOR)) {
                consumeCost(BUILDING_COSTS.CONVEYOR);
                cell.building = { 
                    type: 'CONVEYOR', 
                    status: 'IDLE', 
                    inventory: [], 
                    output: [], 
                    progress: 0,
                    direction: direction || 'right',
                    holding: null,
                    disabled: false
                };
                this.autoRotateConveyorNeighbors(grid, index, w, h);
                cb.log('Construction', 'Conveyor Belt Deployed', 'system');
                cb.save();
            }
        } else if (buildingType === 'SMELTERY') {
            if (checkCost(BUILDING_COSTS.SMELTERY)) {
                consumeCost(BUILDING_COSTS.SMELTERY);
                cell.building = { type: 'SMELTERY', status: 'IDLE', inventory: [], output: [], progress: 0 };
                cb.log('Construction', 'Smeltery Built', 'system');
                cb.save();
            }
        } else if (buildingType === 'ASSEMBLER') {
            if (checkCost(BUILDING_COSTS.ASSEMBLER)) {
                consumeCost(BUILDING_COSTS.ASSEMBLER);
                cell.building = { type: 'ASSEMBLER', status: 'IDLE', inventory: [], output: [], progress: 0, recipe: undefined };
                cb.log('Construction', 'Assembler Built', 'system');
                cb.save();
            }
        } else if (buildingType === 'CHEST') {
            if (checkCost(BUILDING_COSTS.CHEST)) {
                consumeCost(BUILDING_COSTS.CHEST);
                cell.building = { type: 'CHEST', status: 'IDLE', inventory: [], output: [], progress: 0 };
                cb.log('Construction', 'Storage Chest Built', 'system');
                cb.save();
            }
        } else if (buildingType === 'LAB') {
            if (checkCost(BUILDING_COSTS.LAB)) {
                consumeCost(BUILDING_COSTS.LAB);
                cell.building = { type: 'LAB', status: 'IDLE', inventory: [], output: [], progress: 0 };
                cb.log('Construction', 'Research Lab Built', 'system');
                cb.save();
            }
        }
    }

    static demolishBuilding(state: GameState, gridType: string, index: number, cb: IEngineCallbacks) {
        const { grid } = this.getGridAndDimensions(state, gridType);

        const cell = grid[index];
        if (cell && cell.building) {
            // Refund contents to floor
            if (cell.building.inventory) cell.items.push(...cell.building.inventory);
            if (cell.building.output) cell.items.push(...cell.building.output);
            if (cell.building.holding) cell.items.push(cell.building.holding);
            
            cell.building = undefined;
            cb.log('Construction', 'Building Demolished', 'system');
            cb.save();
        }
    }

    static rotateConveyor(state: GameState, gridType: string, index: number, dir: 'up' | 'down' | 'left' | 'right', cb: IEngineCallbacks) {
        const { grid } = this.getGridAndDimensions(state, gridType);

        const cell = grid[index];
        if (cell && cell.building && cell.building.type === 'CONVEYOR') {
            cell.building.direction = dir;
            cb.save();
        }
    }
    
    static setBuildingRecipe(state: GameState, gridType: string, index: number, recipeId: string, cb: IEngineCallbacks) {
        const { grid } = this.getGridAndDimensions(state, gridType);
        
        const cell = grid[index];
        if (cell && cell.building && cell.building.type === 'ASSEMBLER') {
            cell.building.recipe = recipeId;
            cb.log('System', `Assembler recipe set to ${recipeId}`, 'info');
            cb.save();
        }
    }

    static toggleBuildingPower(state: GameState, gridType: string, index: number, cb: IEngineCallbacks) {
        const { grid } = this.getGridAndDimensions(state, gridType);
        const cell = grid[index];
        if (cell && cell.building) {
            cell.building.disabled = !cell.building.disabled;
            cb.save();
        }
    }
}
