
import { GridCell, Resource, ResourceType } from '../../../types';
import { RESOURCE_COLORS, CELL_SIZE } from '../../../constants';

// Shared shape renderer for both floating resources and grid items
export const drawItemShape = (ctx: CanvasRenderingContext2D, type: ResourceType) => {
    ctx.fillStyle = RESOURCE_COLORS[type];
    
    if (type === ResourceType.CARBONITE) { 
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); 
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI*2); ctx.fill(); 
    }
    else if (type === ResourceType.COPPER) { 
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); ctx.fill(); 
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-2, -2, 4, 4); 
    }
    else if (type === ResourceType.IRON) { 
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, -6); ctx.lineTo(8, 2); ctx.lineTo(2, 8); ctx.lineTo(-6, 6); ctx.lineTo(-8, -2); ctx.fill(); 
    }
    else if (type === ResourceType.GOLD) { 
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); 
        ctx.fillStyle = 'white'; ctx.beginPath(); ctx.moveTo(4,-4); ctx.lineTo(5,-4); ctx.lineTo(4.5,-3); ctx.fill(); 
    }
    else if (type === ResourceType.ICE) { 
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.fill(); 
    }
    else if (type === ResourceType.IRON_INGOT) { 
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-6, -4, 12, 8); 
        ctx.fillStyle = '#f1f5f9'; ctx.fillRect(-4, -2, 8, 2); 
    }
    else if (type === ResourceType.GEAR) { 
        ctx.fillStyle = '#60a5fa'; 
        ctx.beginPath(); 
        for(let i=0; i<6; i++) { 
            const a = (i/6)*Math.PI*2; 
            ctx.lineTo(Math.cos(a)*7, Math.sin(a)*7); 
            ctx.lineTo(Math.cos(a+0.5)*4, Math.sin(a+0.5)*4); 
        } 
        ctx.fill(); 
        ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0,0,2,0,Math.PI*2); ctx.fill();
    }
    else if (type === ResourceType.TRASH) {
        ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -6); ctx.lineTo(4, 6); ctx.lineTo(-4, 4); ctx.fill();
    }
    else { 
        // Fallback
        ctx.fillRect(-5, -5, 10, 10);
    }
};

export const drawResourceSprite = (ctx: CanvasRenderingContext2D, r: Resource) => {
    ctx.save(); 
    ctx.translate(r.pos.x, r.pos.y); 
    drawItemShape(ctx, r.type);
    ctx.restore();
};

const getNeighbor = (grid: GridCell[], x: number, y: number) => {
    return grid.find(c => Math.abs(c.x - x) < 5 && Math.abs(c.y - y) < 5);
};

// Separated function to just draw the building geometry
const drawBuildingSprite = (ctx: CanvasRenderingContext2D, c: GridCell, grid: GridCell[]) => {
    if (!c.building) return;
    
    ctx.save();
    ctx.translate(c.x, c.y);
    
    if (c.building.type === 'SMELTERY') {
        ctx.fillStyle = '#7c2d12'; ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#ea580c'; ctx.fillRect(2, -12, 6, 8);
        ctx.fillStyle = '#fdba74'; ctx.fillRect(-6, 2, 8, 4);
        if (c.building.status === 'PROCESSING') {
            ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10;
            ctx.fillStyle = `rgba(255, 100, 0, ${0.5 + Math.sin(Date.now()/100)*0.2})`;
            ctx.fillRect(-6, 2, 8, 4);
        }
    } 
    else if (c.building.type === 'ASSEMBLER') {
        ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
        if (c.building.status === 'PROCESSING') {
            ctx.save(); ctx.rotate(Date.now()/500); ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
            ctx.restore();
        }
    } 
    else if (c.building.type === 'CHEST') {
        // Main Box
        ctx.fillStyle = '#b45309'; // Amber-700
        ctx.fillRect(-10, -8, 20, 16);
        
        // Lid / Rim
        ctx.fillStyle = '#d97706'; // Amber-600
        ctx.fillRect(-11, -8, 22, 4);
        
        // Metal Corners
        ctx.fillStyle = '#fcd34d'; // Amber-300 (Goldish)
        ctx.fillRect(-10, -8, 2, 16);
        ctx.fillRect(8, -8, 2, 16);
        
        // Lock
        ctx.fillStyle = '#fff';
        ctx.fillRect(-2, -4, 4, 6);
    }
    else if (c.building.type === 'LAB') {
        // Base
        ctx.fillStyle = '#4c1d95'; // Violet-900
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = '#a78bfa'; // Violet-400
        ctx.lineWidth = 1;
        ctx.strokeRect(-10, -10, 20, 20);
        
        // Screen / Flask
        ctx.fillStyle = '#000';
        ctx.fillRect(-6, -6, 12, 12);
        
        // Bubbling Flask Animation
        const t = Date.now() / 300;
        ctx.fillStyle = '#a855f7'; // Purple-500
        ctx.beginPath();
        ctx.arc(0, 2, 4, 0, Math.PI*2);
        ctx.rect(-1, -4, 2, 6);
        ctx.fill();
        
        // Bubbles
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath();
        ctx.arc(Math.sin(t)*2, -4 - (t%1)*4, 1, 0, Math.PI*2);
        ctx.fill();
    }
    else if (c.building.type === 'CONVEYOR') {
        const dir = c.building.direction || 'right';
        let rot = 0;
        let backX = 0, backY = 0;
        let leftX = 0, leftY = 0;
        let rightX = 0, rightY = 0;

        if (dir === 'right') { rot = 0; backX = -CELL_SIZE; backY = 0; leftX = 0; leftY = -CELL_SIZE; rightX = 0; rightY = CELL_SIZE; } 
        else if (dir === 'down') { rot = Math.PI/2; backX = 0; backY = -CELL_SIZE; leftX = CELL_SIZE; leftY = 0; rightX = -CELL_SIZE; rightY = 0; } 
        else if (dir === 'left') { rot = Math.PI; backX = CELL_SIZE; backY = 0; leftX = 0; leftY = CELL_SIZE; rightX = 0; rightY = -CELL_SIZE; } 
        else if (dir === 'up') { rot = -Math.PI/2; backX = 0; backY = CELL_SIZE; leftX = -CELL_SIZE; leftY = 0; rightX = CELL_SIZE; rightY = 0; }

        const backCell = getNeighbor(grid, c.x + backX, c.y + backY);
        const leftCell = getNeighbor(grid, c.x + leftX, c.y + leftY);
        const rightCell = getNeighbor(grid, c.x + rightX, c.y + rightY);

        const isInput = (n: GridCell | undefined, requiredDir: string) => {
            if (!n) return false;
            if (n.building && n.building.type === 'CONVEYOR') return n.building.direction === requiredDir;
            return !!n.building; 
        };

        const dirMap: any = {
            'right': { left: 'down', right: 'up' },
            'down': { left: 'left', right: 'right' },
            'left': { left: 'up', right: 'down' },
            'up': { left: 'right', right: 'left' }
        };
        
        const myMap = dirMap[dir];
        const hasBackInput = isInput(backCell, dir); 
        const hasLeftInput = isInput(leftCell, myMap.left);
        const hasRightInput = isInput(rightCell, myMap.right);

        let bend = 0;
        if (!hasBackInput) {
            if (hasLeftInput) bend = -1;
            else if (hasRightInput) bend = 1;
        }

        ctx.rotate(rot);

        // Base Plate
        ctx.fillStyle = '#0f172a'; // Darker Slate
        ctx.fillRect(-12, -12, 24, 24);
        
        const animOffset = (Date.now() / 20) % 10;

        if (bend === 0) {
            // STRAIGHT
            ctx.fillStyle = '#334155'; ctx.fillRect(-12, -10, 24, 20); 
            ctx.fillStyle = '#64748b'; ctx.fillRect(-12, -12, 24, 3); ctx.fillRect(-12, 9, 24, 3);
            
            ctx.beginPath(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
            for(let i=-10; i<14; i+=10) {
                const x = i + animOffset - 12; 
                const renderX = (x > 12) ? x - 24 : x;
                if (renderX > -12 && renderX < 12) {
                    ctx.moveTo(renderX-2, -4); ctx.lineTo(renderX+2, 0); ctx.lineTo(renderX-2, 4);
                }
            }
            ctx.stroke();
        } 
        else if (bend === -1) {
            // LEFT TURN
            ctx.fillStyle = '#334155'; ctx.beginPath();
            ctx.moveTo(-12, -12); ctx.quadraticCurveTo(-10, 10, 12, 10); ctx.lineTo(12, -12); ctx.lineTo(-12, -12); ctx.fill();
            ctx.fillStyle = '#64748b'; ctx.beginPath();
            ctx.moveTo(-12, -12); ctx.quadraticCurveTo(-10, -10, 12, -10); ctx.lineTo(12, -12); ctx.lineTo(-12, -12); ctx.fill();
            ctx.beginPath(); ctx.moveTo(12, 12); ctx.quadraticCurveTo(8, 8, -4, 12); ctx.lineTo(12, 12); ctx.fill();
        }
        else if (bend === 1) {
            // RIGHT TURN
            ctx.fillStyle = '#334155'; ctx.beginPath();
            ctx.moveTo(-12, 12); ctx.quadraticCurveTo(-10, -10, 12, -10); ctx.lineTo(12, 12); ctx.lineTo(-12, 12); ctx.fill();
            ctx.fillStyle = '#64748b'; ctx.beginPath();
            ctx.moveTo(-12, 12); ctx.quadraticCurveTo(-10, 10, 12, 10); ctx.lineTo(12, 12); ctx.lineTo(-12, 12); ctx.fill();
            ctx.beginPath(); ctx.moveTo(12, -12); ctx.quadraticCurveTo(8, -8, -4, -12); ctx.lineTo(12, -12); ctx.fill();
        }
    }
    
    ctx.restore();
};

const drawGridItems = (ctx: CanvasRenderingContext2D, c: GridCell, grid: GridCell[]) => {
    // 1. Draw Items (ONLY if no building, or if Building is a CHEST which holds them visually, or transparent)
    const shouldDrawFloorItems = !c.building;

    // Draw Floor Items
    if (shouldDrawFloorItems && c.items.length > 0) {
        const uniqueTypes = Array.from(new Set(c.items.map(i => i.type)));
        if (uniqueTypes.length === 1) {
            const renderCount = Math.min(c.items.length, 3);
            const type = uniqueTypes[0];
            for (let i = 0; i < renderCount; i++) {
                ctx.save();
                let offsetX = 0; let offsetY = 0;
                if (renderCount > 1) {
                    if (i === 0) { offsetX = 3; offsetY = 3; }      
                    else if (i === 1 && renderCount === 3) { offsetX = -3; offsetY = 1; }
                    else { offsetX = 0; offsetY = -2; }             
                }
                ctx.translate(c.x + offsetX, c.y + offsetY);
                drawItemShape(ctx, type);
                ctx.restore();
            }
        } else {
            const typesToShow = uniqueTypes.slice(0, 4);
            const scale = 0.75;
            typesToShow.forEach((type, i) => {
                ctx.save();
                let offsetX = 0; let offsetY = 0;
                const dist = 6;
                if (typesToShow.length === 2) { if (i === 0) { offsetX = -dist; offsetY = -dist; } if (i === 1) { offsetX = dist; offsetY = dist; } }
                else { if (i === 0) { offsetX = -dist; offsetY = -dist; } if (i === 1) { offsetX = dist; offsetY = -dist; } if (i === 2) { offsetX = -dist; offsetY = dist; } if (i === 3) { offsetX = dist; offsetY = dist; } }
                ctx.translate(c.x + offsetX, c.y + offsetY);
                ctx.scale(scale, scale);
                drawItemShape(ctx, type);
                ctx.restore();
            });
        }
        if (c.items.length > 1) {
            ctx.save();
            ctx.translate(c.x + 8, c.y + 8);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(c.items.length.toString(), 0, 0.5);
            ctx.restore();
        }
    }

    // Draw Chest Indicator (Overlay on top of chest building)
    if (c.building && c.building.type === 'CHEST' && c.items.length > 0) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.arc(0, 4, 3, 0, Math.PI*2); ctx.fill();
        ctx.restore();
    }

    // Draw Conveyor Items
    if (c.building && c.building.type === 'CONVEYOR' && c.building.holding) {
        const dir = c.building.direction || 'right';
        
        // Recalculate bend logic locally to position item
        let rot = 0;
        let backX = 0, backY = 0;
        let leftX = 0, leftY = 0;
        let rightX = 0, rightY = 0;

        if (dir === 'right') { rot = 0; backX = -CELL_SIZE; backY = 0; leftX = 0; leftY = -CELL_SIZE; rightX = 0; rightY = CELL_SIZE; } 
        else if (dir === 'down') { rot = Math.PI/2; backX = 0; backY = -CELL_SIZE; leftX = CELL_SIZE; leftY = 0; rightX = -CELL_SIZE; rightY = 0; } 
        else if (dir === 'left') { rot = Math.PI; backX = CELL_SIZE; backY = 0; leftX = 0; leftY = CELL_SIZE; rightX = 0; rightY = -CELL_SIZE; } 
        else if (dir === 'up') { rot = -Math.PI/2; backX = 0; backY = CELL_SIZE; leftX = -CELL_SIZE; leftY = 0; rightX = CELL_SIZE; rightY = 0; }

        const backCell = getNeighbor(grid, c.x + backX, c.y + backY);
        const leftCell = getNeighbor(grid, c.x + leftX, c.y + leftY);
        const rightCell = getNeighbor(grid, c.x + rightX, c.y + rightY);

        const isInput = (n: GridCell | undefined, requiredDir: string) => {
            if (!n) return false;
            if (n.building && n.building.type === 'CONVEYOR') return n.building.direction === requiredDir;
            return !!n.building; 
        };

        const dirMap: any = {
            'right': { left: 'down', right: 'up' },
            'down': { left: 'left', right: 'right' },
            'left': { left: 'up', right: 'down' },
            'up': { left: 'right', right: 'left' }
        };
        
        const myMap = dirMap[dir];
        const hasBackInput = isInput(backCell, dir); 
        const hasLeftInput = isInput(leftCell, myMap.left);
        const hasRightInput = isInput(rightCell, myMap.right);

        let bend = 0;
        if (!hasBackInput) {
            if (hasLeftInput) bend = -1;
            else if (hasRightInput) bend = 1;
        }

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(rot);

        let t = typeof c.building.progress === 'number' ? c.building.progress : 0;
        if (t > 1) t = 1;

        let ix = 0, iy = 0, angle = 0;

        if (bend === 0) {
            ix = (t - 0.5) * 24;
            iy = 0;
        } 
        else if (bend === -1) {
            const inv = 1 - t;
            ix = t*t*12;
            iy = (inv*inv)*(-12);
            const nextT = t + 0.01;
            const nextInv = 1 - nextT;
            const nextX = nextT*nextT*12;
            const nextY = (nextInv*nextInv)*(-12);
            angle = Math.atan2(nextY - iy, nextX - ix);
        }
        else if (bend === 1) {
            const inv = 1 - t;
            ix = t*t*12;
            iy = (inv*inv)*(12);
            const nextT = t + 0.01;
            const nextInv = 1 - nextT;
            const nextX = nextT*nextT*12;
            const nextY = (nextInv*nextInv)*(12);
            angle = Math.atan2(nextY - iy, nextX - ix);
        }

        ctx.translate(ix, iy);
        ctx.rotate(angle);
        drawItemShape(ctx, c.building.holding.type);
        ctx.restore();
    }
}

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
    // Pass 1: Draw Buildings / Floor (Base Layer)
    grid.forEach(c => {
        if (!c.unlocked) return;
        drawBuildingSprite(ctx, c, grid);
    });

    // Pass 2: Draw Items (Top Layer)
    // Ensures items are always drawn on top of buildings, preventing clipping when moving between tiles
    grid.forEach(c => {
        if (!c.unlocked) return;
        drawGridItems(ctx, c, grid);
    });
};
