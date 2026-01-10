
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
    else if (type === ResourceType.COPPER_INGOT) {
        ctx.fillStyle = '#f97316'; ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = '#fdba74'; ctx.fillRect(-4, -2, 8, 2);
    }
    else if (type === ResourceType.WIRE) {
        ctx.strokeStyle = '#fdba74';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-3, 0, 3, 0, Math.PI * 2);
        ctx.arc(3, 0, 3, 0, Math.PI * 2);
        ctx.stroke();
    }
    else if (type === ResourceType.MICRO_SCHEME) {
        ctx.fillStyle = '#22c55e'; // Green
        ctx.fillRect(-6, -6, 12, 12);
        ctx.fillStyle = '#fbbf24'; // Gold legs
        ctx.fillRect(-8, -4, 2, 2); ctx.fillRect(-8, 2, 2, 2);
        ctx.fillRect(6, -4, 2, 2);  ctx.fillRect(6, 2, 2, 2);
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

// HELPER: Calculate conveyor visuals + return bend info for item animation
const getConveyorVisuals = (c: GridCell, state: GameState) => {
    if (!c.building || c.building.type !== 'CONVEYOR') return { bend: 0, rot: 0 };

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
        if (!n || !n.building) return false;
        if (n.building.type === 'CONVEYOR') {
            return n.building.direction === requiredDir;
        }
        return true;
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

    return { bend, rot };
};

// Separated function to just draw the building geometry
const drawBuildingSprite = (ctx: CanvasRenderingContext2D, c: GridCell, state: GameState) => {
    if (!c.building) return;
    
    ctx.save();
    ctx.translate(c.x, c.y);
    
    // Scale Animation for working machines
    if (c.building.status === 'PROCESSING') {
        const pulse = 1.0 - (Math.sin(Date.now() / 150) * 0.08); 
        ctx.scale(pulse, pulse);
    }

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
        
        // RECIPE INDICATOR
        if (c.building.recipe) {
             ctx.fillStyle = c.building.recipe === 'WIRE' ? '#fdba74' : c.building.recipe === 'MICRO_SCHEME' ? '#4ade80' : '#bfdbfe';
             ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI*2); ctx.fill();
        }

        if (c.building.status === 'PROCESSING') {
            ctx.save(); ctx.rotate(Date.now()/500); ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
            ctx.restore();
        }
    } 
    else if (c.building.type === 'CHEST') {
        ctx.fillStyle = '#b45309'; 
        ctx.fillRect(-10, -8, 20, 16);
        ctx.fillStyle = '#d97706'; 
        ctx.fillRect(-11, -8, 22, 4);
        ctx.fillStyle = '#fcd34d'; 
        ctx.fillRect(-10, -8, 2, 16);
        ctx.fillRect(8, -8, 2, 16);
        ctx.fillStyle = '#fff';
        ctx.fillRect(-2, -4, 4, 6);
    }
    else if (c.building.type === 'LAB') {
        ctx.fillStyle = '#4c1d95'; 
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = '#a78bfa'; 
        ctx.lineWidth = 1;
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.fillStyle = '#000';
        ctx.fillRect(-6, -6, 12, 12);
        
        const t = Date.now() / 300;
        ctx.fillStyle = '#a855f7'; 
        ctx.beginPath();
        ctx.arc(0, 2, 4, 0, Math.PI*2);
        ctx.rect(-1, -4, 2, 6);
        ctx.fill();
        
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath();
        ctx.arc(Math.sin(t)*2, -4 - (t%1)*4, 1, 0, Math.PI*2);
        ctx.fill();
    }
    else if (c.building.type === 'CONVEYOR') {
        const { bend, rot } = getConveyorVisuals(c, state);
        
        ctx.rotate(rot);

        const beltWidth = 18;
        const railColor = '#334155';
        const trackColor = '#0f172a';
        const plateColor = '#1e293b';
        const arrowColor = '#38bdf8';

        ctx.lineCap = 'butt';

        // 1. Rails
        ctx.strokeStyle = railColor;
        ctx.lineWidth = beltWidth + 4; 
        ctx.beginPath();
        if (bend === 0) { ctx.moveTo(-12, 0); ctx.lineTo(12, 0); } 
        else if (bend === -1) ctx.arc(12, -12, 12, Math.PI, Math.PI / 2, true);
        else if (bend === 1) ctx.arc(12, 12, 12, Math.PI, 3 * Math.PI / 2, false);
        ctx.stroke();

        // 2. Track Background
        ctx.strokeStyle = trackColor;
        ctx.lineWidth = beltWidth;
        ctx.stroke(); 

        // 3. Moving Plates
        ctx.strokeStyle = plateColor;
        ctx.lineWidth = beltWidth - 4; 
        ctx.setLineDash([2, 6]); 
        const animOffset = (Date.now() / 40) % 8; 
        ctx.lineDashOffset = -animOffset;
        ctx.stroke();
        ctx.setLineDash([]); 

        // 4. Directional Chevrons
        ctx.strokeStyle = arrowColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 20]); 
        ctx.lineDashOffset = -animOffset * 2; 
        ctx.globalAlpha = 0.6; 
        ctx.stroke();
        ctx.globalAlpha = 1.0;
        ctx.setLineDash([]);
    }
    
    ctx.restore();
};

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[], state: GameState) => {
    grid.forEach(c => {
        if (!c.unlocked) return;

        // 1. Draw Building
        if (c.building) {
            drawBuildingSprite(ctx, c, state);
            
            // Conveyor Item
            if (c.building.type === 'CONVEYOR' && c.building.holding) {
                const { bend, rot } = getConveyorVisuals(c, state);
                const p = c.building.progress || 0;
                
                ctx.save();
                ctx.translate(c.x, c.y);
                ctx.rotate(rot);

                // ANIMATE ITEM POSITION BASED ON BEND
                if (bend === 0) {
                    // Straight: Move from Left (-12) to Right (12)
                    // Note: visual context rotates so "Forward" is positive X
                    const x = (p * 24) - 12;
                    ctx.translate(x, 0);
                } else if (bend === -1) {
                    // Left Input: Curve from Bottom (0, 12) to Right (12, 0) relative to rotated context?
                    // "Left Input" in visual calculation means input is at (-90 deg). 
                    // Visual context: Forward is Right (0 deg).
                    // Left (visually) is Top (-90 deg) in canvas coords (y is down).
                    // In canvas: rot aligns output to Right (0 rad).
                    // "Left Input" means source is at -PI/2.
                    // Visual calculation: arc center at (12, -12).
                    // Angle moves from PI (180) to PI/2 (90).
                    const radius = 12;
                    const angle = Math.PI - (p * (Math.PI / 2)); 
                    const x = 12 + Math.cos(angle) * radius;
                    const y = -12 + Math.sin(angle) * radius;
                    ctx.translate(x, y);
                } else if (bend === 1) {
                    // Right Input: Curve from Bottom (+90 deg).
                    // Visual calculation: arc center at (12, 12).
                    // Angle moves from PI (180) to 3PI/2 (270).
                    const radius = 12;
                    const angle = Math.PI + (p * (Math.PI / 2));
                    const x = 12 + Math.cos(angle) * radius;
                    const y = 12 + Math.sin(angle) * radius;
                    ctx.translate(x, y);
                }
                
                ctx.scale(0.65, 0.65);
                // Counter-rotate item so it stays upright
                ctx.rotate(-rot);
                drawItemShape(ctx, c.building.holding.type);
                ctx.restore();
            }
        }

        // 2. Draw Floor Items (Stacks) - IMPROVED VISIBILITY
        if (c.items.length > 0) {
            ctx.save();
            ctx.translate(c.x, c.y);
            
            if (c.building) ctx.scale(0.5, 0.5);

            // Group by Type
            const counts: Record<string, number> = {};
            c.items.forEach(i => counts[i.type] = (counts[i.type] || 0) + 1);
            const types = Object.keys(counts);

            if (types.length === 1) {
                // Single Type: Draw Center + Count
                drawItemShape(ctx, types[0] as ResourceType);
                if (c.items.length > 1) {
                    // Draw Pill Background for number
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                    ctx.beginPath();
                    // Centered pill (width 16, height 10, centered at 0,0)
                    ctx.roundRect(-8, -5, 16, 10, 4);
                    ctx.fill();

                    ctx.fillStyle = 'white';
                    ctx.font = 'bold 10px monospace';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(c.items.length.toString(), 0, 0); // Text centered
                }
            } else {
                // Mixed Types: Draw 2x2 Grid (Max 4 types shown)
                const positions = [
                    {x: -5, y: -5}, {x: 5, y: -5},
                    {x: -5, y: 5},  {x: 5, y: 5}
                ];
                
                types.slice(0, 4).forEach((t, idx) => {
                    ctx.save();
                    ctx.translate(positions[idx].x, positions[idx].y);
                    ctx.scale(0.7, 0.7);
                    drawItemShape(ctx, t as ResourceType);
                    
                    // Small count for each type if > 1
                    if (counts[t] > 1) {
                        ctx.fillStyle = 'rgba(0,0,0,0.8)';
                        // Centered small pill for multi-stack
                        ctx.fillRect(-4, -4, 8, 8);
                        ctx.fillStyle = 'white';
                        ctx.font = 'bold 8px monospace';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(counts[t].toString(), 0, 0);
                    }
                    ctx.restore();
                });
            }
            
            ctx.restore();
        }
    });
};
