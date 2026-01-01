
import { GridCell, Resource, ResourceType, GameState } from '../../../types';
import { RESOURCE_COLORS, CELL_SIZE } from '../../../constants';
import { WorldHelper } from '../../../services/engine/WorldHelper';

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

const getGlobalNeighbor = (state: GameState, x: number, y: number) => {
    const res = WorldHelper.getCellAt(state, x, y);
    return res ? res.cell : undefined;
};

// Separated function to just draw the building geometry
const drawBuildingSprite = (ctx: CanvasRenderingContext2D, c: GridCell, state: GameState) => {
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

        const backCell = getGlobalNeighbor(state, c.x + backX, c.y + backY);
        const leftCell = getGlobalNeighbor(state, c.x + leftX, c.y + leftY);
        const rightCell = getGlobalNeighbor(state, c.x + rightX, c.y + rightY);

        const isInput = (n: GridCell | undefined, requiredDir: string) => {
            if (!n || !n.building || n.building.type !== 'CONVEYOR') return false;
            return n.building.direction === requiredDir;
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

        // --- CONVEYOR VISUALS ---
        const beltWidth = 18;
        const railColor = '#334155'; // Slate 700
        const trackColor = '#0f172a'; // Slate 900
        const plateColor = '#1e293b'; // Slate 800
        const arrowColor = '#38bdf8'; // Sky 400 (Neon)

        ctx.lineCap = 'butt';

        // 1. Rails (Sides)
        ctx.strokeStyle = railColor;
        ctx.lineWidth = beltWidth + 4; // Slightly wider for rails
        ctx.beginPath();
        if (bend === 0) { ctx.moveTo(-12, 0); ctx.lineTo(12, 0); } 
        else if (bend === -1) ctx.arc(12, -12, 12, Math.PI, Math.PI / 2, true);
        else if (bend === 1) ctx.arc(12, 12, 12, Math.PI, 3 * Math.PI / 2, false);
        ctx.stroke();

        // 2. Track Background (Dark)
        ctx.strokeStyle = trackColor;
        ctx.lineWidth = beltWidth;
        ctx.stroke(); // Re-stroke same path with inner width

        // 3. Moving Plates (Texture)
        ctx.strokeStyle = plateColor;
        ctx.lineWidth = beltWidth - 4; 
        ctx.setLineDash([2, 6]); // Thin plates, wide gaps
        const animOffset = (Date.now() / 40) % 8; // Speed
        ctx.lineDashOffset = -animOffset;
        ctx.stroke();
        ctx.setLineDash([]); // Reset

        // 4. Directional Chevrons (Arrows)
        ctx.strokeStyle = arrowColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 20]); // Arrow spacing
        ctx.lineDashOffset = -animOffset * 2; // Move faster than plates for visibility
        ctx.globalAlpha = 0.6; // Slight transparency
        ctx.stroke();
        ctx.globalAlpha = 1.0;
        ctx.setLineDash([]);
    }
    
    ctx.restore();
};

const drawGridItems = (ctx: CanvasRenderingContext2D, c: GridCell, state: GameState) => {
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
        
        let rot = 0;
        let backX = 0, backY = 0;
        let leftX = 0, leftY = 0;
        let rightX = 0, rightY = 0;

        if (dir === 'right') { rot = 0; backX = -CELL_SIZE; backY = 0; leftX = 0; leftY = -CELL_SIZE; rightX = 0; rightY = CELL_SIZE; } 
        else if (dir === 'down') { rot = Math.PI/2; backX = 0; backY = -CELL_SIZE; leftX = CELL_SIZE; leftY = 0; rightX = -CELL_SIZE; rightY = 0; } 
        else if (dir === 'left') { rot = Math.PI; backX = CELL_SIZE; backY = 0; leftX = 0; leftY = CELL_SIZE; rightX = 0; rightY = -CELL_SIZE; } 
        else if (dir === 'up') { rot = -Math.PI/2; backX = 0; backY = CELL_SIZE; leftX = -CELL_SIZE; leftY = 0; rightX = CELL_SIZE; rightY = 0; }

        const backCell = getGlobalNeighbor(state, c.x + backX, c.y + backY);
        const leftCell = getGlobalNeighbor(state, c.x + leftX, c.y + leftY);
        const rightCell = getGlobalNeighbor(state, c.x + rightX, c.y + rightY);

        const isInput = (n: GridCell | undefined, requiredDir: string) => {
            if (!n || !n.building || n.building.type !== 'CONVEYOR') return false;
            return n.building.direction === requiredDir;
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
            // LEFT TURN: Circular path
            // Center (12, -12), R=12. Angle PI -> PI/2
            // Angle = PI - (t * PI/2)
            const theta = Math.PI - (t * Math.PI / 2);
            ix = 12 + 12 * Math.cos(theta);
            iy = -12 + 12 * Math.sin(theta);
            angle = theta + Math.PI / 2; // Tangent
        }
        else if (bend === 1) {
            // RIGHT TURN: Circular path
            // Center (12, 12), R=12. Angle PI -> 3PI/2
            // Angle = PI + (t * PI/2)
            const theta = Math.PI + (t * Math.PI / 2);
            ix = 12 + 12 * Math.cos(theta);
            iy = 12 + 12 * Math.sin(theta);
            angle = theta + Math.PI / 2; // Tangent
        }

        ctx.translate(ix, iy);
        ctx.rotate(angle);
        drawItemShape(ctx, c.building.holding.type);
        ctx.restore();
    }
}

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[], state: GameState) => {
    // Pass 1: Draw Buildings / Floor (Base Layer)
    grid.forEach(c => {
        if (!c.unlocked) return;
        drawBuildingSprite(ctx, c, state);
    });

    // Pass 2: Draw Items (Top Layer)
    // Ensures items are always drawn on top of buildings, preventing clipping when moving between tiles
    grid.forEach(c => {
        if (!c.unlocked) return;
        drawGridItems(ctx, c, state);
    });
};
