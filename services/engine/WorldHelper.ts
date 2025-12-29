
import { GameState, GridCell } from '../../types';
import { 
    CELL_SIZE, BUFFER_START_X, BUFFER_START_Y, ENGINE_START_X, ENGINE_START_Y,
    HALLWAY_START_X, HALLWAY_START_Y, STORAGE_START_X, STORAGE_START_Y,
    QUARTERS_START_X, QUARTERS_START_Y, LAB_START_X, LAB_START_Y, MINING_START_X, MINING_START_Y
} from '../../constants';

export class WorldHelper {
    static getCellAt(state: GameState, x: number, y: number): { type: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining', cell: GridCell } | null {
        const check = (grid: GridCell[], type: any) => { 
            const cell = grid.find(c => Math.abs(c.x - x) < CELL_SIZE/2 && Math.abs(c.y - y) < CELL_SIZE/2); 
            if (cell) return { type, cell }; 
            return null; 
        };
        
        let res = check(state.bufferGrid, 'buffer'); if (res) return res; 
        res = check(state.engineGrid, 'engine'); if (res) return res; 
        res = check(state.hallwayGrid, 'hallway'); if (res) return res; 
        res = check(state.storageGrid, 'storage'); if (res) return res; 
        res = check(state.quartersGrid, 'quarters'); if (res) return res;
        res = check(state.labGrid, 'lab'); if (res) return res;
        res = check(state.miningGrid, 'mining'); if (res) return res;
        return null; 
    }

    static getNeighbor(state: GameState, cell: GridCell, dir: 'up' | 'down' | 'left' | 'right'): { cell: GridCell, type: string } | null {
        let dx = 0, dy = 0;
        if (dir === 'up') dy = -CELL_SIZE;
        else if (dir === 'down') dy = CELL_SIZE;
        else if (dir === 'left') dx = -CELL_SIZE;
        else if (dir === 'right') dx = CELL_SIZE;

        const res = WorldHelper.getCellAt(state, cell.x + dx, cell.y + dy);
        if (res) return { cell: res.cell, type: res.type };
        return null;
    }

    static getRoomTypeOfCell(state: GameState, cell: GridCell): string {
        if (state.bufferGrid.includes(cell)) return 'buffer';
        if (state.engineGrid.includes(cell)) return 'engine';
        if (state.hallwayGrid.includes(cell)) return 'hallway';
        if (state.storageGrid.includes(cell)) return 'storage';
        if (state.quartersGrid.includes(cell)) return 'quarters';
        if (state.labGrid.includes(cell)) return 'lab';
        if (state.miningGrid.includes(cell)) return 'mining';
        return 'void';
    }

    static inspectTile(state: GameState, x: number, y: number) {
        const cellInfo = WorldHelper.getCellAt(state, x, y);
        if (cellInfo) {
            return { type: cellInfo.type, items: JSON.parse(JSON.stringify(cellInfo.cell.items)) };
        }
        return { type: 'void', items: [] };
    }

    static getGridPos(x: number, y: number, roomType: string) {
        let startX = 0, startY = 0;
        switch(roomType) {
            case 'buffer': startX = BUFFER_START_X; startY = BUFFER_START_Y; break;
            case 'engine': startX = ENGINE_START_X; startY = ENGINE_START_Y; break;
            case 'hallway': startX = HALLWAY_START_X; startY = HALLWAY_START_Y; break;
            case 'storage': startX = STORAGE_START_X; startY = STORAGE_START_Y; break;
            case 'quarters': startX = QUARTERS_START_X; startY = QUARTERS_START_Y; break;
            case 'lab': startX = LAB_START_X; startY = LAB_START_Y; break;
            case 'mining': startX = MINING_START_X; startY = MINING_START_Y; break;
            default: return null;
        }
        
        const col = Math.floor((x - startX) / CELL_SIZE);
        const row = Math.floor((y - startY) / CELL_SIZE);
        return { col, row };
    }
}
