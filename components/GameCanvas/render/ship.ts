import { GridCell } from '../../../types';
import { 
    BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT,
    ENGINE_START_X, ENGINE_START_Y, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT,
    HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT,
    STORAGE_START_X, STORAGE_START_Y, STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT,
    QUARTERS_START_X, QUARTERS_START_Y, QUARTERS_GRID_WIDTH, QUARTERS_GRID_HEIGHT,
    LAB_START_X, LAB_START_Y, LAB_GRID_WIDTH, LAB_GRID_HEIGHT,
    MINING_START_X, MINING_START_Y, MINING_GRID_WIDTH, MINING_GRID_HEIGHT,
    CELL_SIZE
} from '../../../constants';
import { defineShipPath } from './utils';

export const drawBacking = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#020617';
    ctx.fillRect(BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT);
    ctx.fillRect(HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT);
    ctx.fillRect(ENGINE_START_X, ENGINE_START_Y, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT);
    ctx.fillRect(STORAGE_START_X, STORAGE_START_Y, STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT);
    ctx.fillRect(QUARTERS_START_X, QUARTERS_START_Y, QUARTERS_GRID_WIDTH, QUARTERS_GRID_HEIGHT);
    ctx.fillRect(LAB_START_X, LAB_START_Y, LAB_GRID_WIDTH, LAB_GRID_HEIGHT);
    ctx.fillRect(MINING_START_X, MINING_START_Y, MINING_GRID_WIDTH, MINING_GRID_HEIGHT);
};

export const drawGenerator = (ctx: CanvasRenderingContext2D, x: number, y: number, pulse: number, hasFuel: boolean) => {
    ctx.save();
    ctx.translate(x, y);

    // Base Computer Chassis
    ctx.fillStyle = '#1e293b'; // Slate 800
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(-8, -8, 16, 16);

    // Color Logic
    let baseColor = 'rgba(239, 68, 68, 0.3)'; // Red
    let shadowColor = '#ef4444';
    let blur = 10 * pulse;

    if (hasFuel) {
        baseColor = 'rgba(16, 185, 129, 0.8)'; // Green/Emerald
        shadowColor = '#10b981';
        blur = 5 + (2 * pulse); // Steady glow
    } else {
        baseColor = `rgba(239, 68, 68, ${0.3 + (pulse * 0.7)})`; // Red pulsing
    }

    // Flashing Light / Screen
    ctx.fillStyle = baseColor;
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = blur;

    // Inner Screen
    ctx.fillRect(-4, -4, 8, 8);

    // Tech Highlight
    ctx.fillStyle = `rgba(255, 255, 255, ${0.8 * (hasFuel ? 0.9 : pulse)})`;
    ctx.fillRect(-2, -2, 4, 4);

    ctx.restore();
};

const drawCellFloor = (ctx: CanvasRenderingContext2D, c: GridCell, isEngine: boolean, f: number) => {
    ctx.fillStyle = isEngine ? `rgba(30, 27, 75, ${0.8 + (f * 0.2)})` : '#1e293b'; 
    ctx.fillRect(c.x - 12, c.y - 12, 24, 24);
    ctx.strokeStyle = isEngine ? '#4f46e5' : '#334155'; 
    ctx.lineWidth = 1; 
    ctx.strokeRect(c.x - 12, c.y - 12, 24, 24);
    if (isEngine && f > 0) { 
        ctx.fillStyle = `rgba(249, 115, 22, ${f * 0.1})`; 
        ctx.fillRect(c.x - 12, c.y - 12, 24, 24); 
    }
};

export const drawGrids = (ctx: CanvasRenderingContext2D, state: any, pulse: number, hasFuel: boolean) => {
    const draw = (grid: GridCell[], isEngine: boolean) => {
        grid.forEach((c, i) => { 
            if(c.unlocked) {
                drawCellFloor(ctx, c, isEngine, isEngine ? state.fuel / state.maxFuel : 0);
                if(isEngine && i === 1) drawGenerator(ctx, c.x, c.y, pulse, hasFuel);
            }
        });
    };

    draw(state.bufferGrid, false);
    draw(state.hallwayGrid, false);
    draw(state.storageGrid, false);
    draw(state.engineGrid, true);
    draw(state.quartersGrid, false);
    draw(state.labGrid, false);
    draw(state.miningGrid, false);
};

export const drawDoor = (ctx: CanvasRenderingContext2D, d: any) => {
    ctx.save(); ctx.translate(d.x, d.y);
    
    if (d.vertical) {
        const hh = d.height / 2; const oa = d.openFactor * (hh - 2);
        ctx.fillStyle = '#334155'; ctx.fillRect(-3, -hh, 6, d.height); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#475569';
        ctx.fillRect(-2, -hh, 4, hh-oa); ctx.strokeRect(-2, -hh, 4, hh-oa); ctx.fillRect(-2, oa, 4, hh-oa); ctx.strokeRect(-2, oa, 4, hh-oa);
    } else {
        const hw = d.width / 2; const oa = d.openFactor * (hw - 2);
        ctx.fillStyle = '#334155'; ctx.fillRect(-hw, -3, d.width, 6); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#475569';
        ctx.fillRect(-hw, -2, hw-oa, 4); ctx.strokeRect(-hw, -2, hw-oa, 4); ctx.fillRect(oa, -2, hw-oa, 4); ctx.strokeRect(oa, -2, hw-oa, 4);
    }
    
    ctx.restore();
};

export const drawEngines = (ctx: CanvasRenderingContext2D, f: number) => {
    const flicker = (Math.sin(Date.now()/100)*0.2+0.8)*(f>0?f:0.2); 
    ctx.save(); 
    ctx.fillStyle = '#64748b'; 
    ctx.beginPath(); 
    ctx.moveTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-15); 
    ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-20); 
    ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+20); 
    ctx.lineTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+15); 
    ctx.fill();
    
    if (f>0) { 
        ctx.fillStyle = '#f97316'; 
        ctx.shadowBlur = 20; 
        ctx.shadowColor = '#fdba74'; 
        ctx.beginPath(); 
        ctx.moveTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-10); 
        ctx.lineTo(ENGINE_START_X-25-60*flicker, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2); 
        ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+10); 
        ctx.fill(); 
    } 
    ctx.restore();
};

export const drawLockedBulkhead = (ctx: CanvasRenderingContext2D) => {
    const width = STORAGE_GRID_WIDTH + QUARTERS_GRID_WIDTH;
    const dx = QUARTERS_START_X;
    
    ctx.save(); 
    
    const dyTop = HALLWAY_START_Y;
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(dx, dyTop-3, width, 6); 
    ctx.fillStyle = '#000000'; ctx.beginPath();
    for(let i=0; i<width; i+=10) { ctx.moveTo(dx+i,dyTop-3); ctx.lineTo(dx+i+5,dyTop+3); ctx.lineTo(dx+i+10,dyTop+3); ctx.lineTo(dx+i+5,dyTop-3); } ctx.fill();
    
    const dyBot = HALLWAY_START_Y + HALLWAY_GRID_HEIGHT;
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(dx, dyBot-3, width, 6); 
    ctx.fillStyle = '#000000'; ctx.beginPath();
    for(let i=0; i<width; i+=10) { ctx.moveTo(dx+i,dyBot-3); ctx.lineTo(dx+i+5,dyBot+3); ctx.lineTo(dx+i+10,dyBot+3); ctx.lineTo(dx+i+5,dyBot-3); } ctx.fill();

    ctx.restore();
};

export const drawShipHull = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    defineShipPath(ctx);
    ctx.stroke();
    ctx.restore();
};