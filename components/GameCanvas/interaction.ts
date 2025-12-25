
import { GameState, GridCell } from '../../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT, SHIP_NOSE_X, SHIP_CENTER_Y } from '../../constants';

export const getMouseWorldCoords = (
    clientX: number, 
    clientY: number, 
    rect: DOMRect, 
    viewSize: { w: number, h: number }, 
    zoom: number, 
    panOffset: { x: number, y: number }
) => {
    const x = (clientX - rect.left - viewSize.w / 2) / zoom + (CANVAS_WIDTH / 2) - panOffset.x;
    const y = (clientY - rect.top - viewSize.h / 2) / zoom + (CANVAS_HEIGHT / 2) - panOffset.y;
    return { x, y };
};

export const getHitTarget = (x: number, y: number, state: GameState) => {
    for (const b of state.bots) { 
        if (Math.sqrt(Math.pow(x-b.pos.x,2)+Math.pow(y-b.pos.y,2)) < 12) return { type:'bot', id:b.id }; 
    }

    // Check ALL grids
    const checkGrid = (grid: GridCell[], type: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining') => {
        const idx = grid.findIndex(c => x >= c.x-12 && x <= c.x+12 && y >= c.y-12 && y <= c.y+12);
        // Fixed: Allow selecting empty tiles (for inspection/generator access)
        if (idx !== -1) return { type, index: idx };
        return null;
    };

    let hit = checkGrid(state.bufferGrid, 'buffer');
    if (hit) return hit;

    // ENGINE and HALLWAY are always visible/rendered, so we must allow interaction regardless of unlock status
    // This fixes the bug where the Generator (in Engine) couldn't be clicked in Phase 1
    hit = checkGrid(state.engineGrid, 'engine');
    if (hit) return hit;
    
    hit = checkGrid(state.hallwayGrid, 'hallway');
    if (hit) return hit;

    if (state.flags.storageUnlocked) {
        hit = checkGrid(state.storageGrid, 'storage');
        if (hit) return hit;
        hit = checkGrid(state.quartersGrid, 'quarters');
        if (hit) return hit;
        hit = checkGrid(state.labGrid, 'lab');
        if (hit) return hit;
        hit = checkGrid(state.miningGrid, 'mining');
        if (hit) return hit;
    }

    if (Math.sqrt(Math.pow(x-SHIP_NOSE_X,2)+Math.pow(y-SHIP_CENTER_Y,2)) < 15) return { type:'manipulator' };
    return null;
};
