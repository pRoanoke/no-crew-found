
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

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
    grid.forEach(c => {
        if (!c.unlocked) return;

        // 1. Draw Items
        if (c.items.length > 0) {
            const chest = c.items.find(i => i.type === ResourceType.CHEST);
            if (chest) {
                ctx.save();
                ctx.translate(c.x, c.y);
                ctx.fillStyle = RESOURCE_COLORS[ResourceType.CHEST];
                ctx.fillRect(-8, -6, 16, 12);
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 1;
                ctx.strokeRect(-8, -6, 16, 12);
                ctx.fillStyle = '#fde047';
                ctx.fillRect(-2, -2, 4, 4);
                ctx.restore();
            } else {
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
        }

        // 2. Draw Building
        if (c.building) {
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
            } else if (c.building.type === 'ASSEMBLER') {
                ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-10, -10, 20, 20);
                ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
                if (c.building.status === 'PROCESSING') {
                    ctx.save(); ctx.rotate(Date.now()/500); ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
                    ctx.restore();
                }
            } else if (c.building.type === 'CONVEYOR') {
                const dir = c.building.direction || 'right';
                let rot = 0;
                let backX = 0, backY = 0;
                let leftX = 0, leftY = 0;
                let rightX = 0, rightY = 0;

                // Setup Neighbors relative to World Space
                // Local "Forward" is Right (0 rad)
                if (dir === 'right') { 
                    rot = 0; 
                    backX = -CELL_SIZE; backY = 0; 
                    leftX = 0; leftY = -CELL_SIZE; 
                    rightX = 0; rightY = CELL_SIZE; 
                } else if (dir === 'down') { 
                    rot = Math.PI/2; 
                    backX = 0; backY = -CELL_SIZE; 
                    leftX = CELL_SIZE; leftY = 0; 
                    rightX = -CELL_SIZE; rightY = 0;
                } else if (dir === 'left') { 
                    rot = Math.PI; 
                    backX = CELL_SIZE; backY = 0; 
                    leftX = 0; leftY = CELL_SIZE; 
                    rightX = 0; rightY = -CELL_SIZE;
                } else if (dir === 'up') { 
                    rot = -Math.PI/2; 
                    backX = 0; backY = CELL_SIZE; 
                    leftX = -CELL_SIZE; leftY = 0; 
                    rightX = CELL_SIZE; rightY = 0;
                }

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

                // --- DRAWING LOGIC ---
                // Base Plate (Darker to show it's a floor object)
                ctx.fillStyle = '#0f172a'; // Darker Slate
                ctx.fillRect(-12, -12, 24, 24);
                
                const animOffset = (Date.now() / 20) % 10;

                if (bend === 0) {
                    // STRAIGHT
                    // Metal Plate Background
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(-12, -10, 24, 20); // Slightly narrower than tile

                    // Rails
                    ctx.fillStyle = '#64748b';
                    ctx.fillRect(-12, -12, 24, 3); // Top Rail
                    ctx.fillRect(-12, 9, 24, 3);  // Bottom Rail
                    
                    // Moving Parts
                    ctx.beginPath();
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 1;
                    for(let i=-10; i<14; i+=10) {
                        const x = i + animOffset - 12; // Wrap logic
                        const renderX = (x > 12) ? x - 24 : x;
                        if (renderX > -12 && renderX < 12) {
                            ctx.moveTo(renderX-2, -4); ctx.lineTo(renderX+2, 0); ctx.lineTo(renderX-2, 4);
                        }
                    }
                    ctx.stroke();
                } 
                else if (bend === -1) {
                    // LEFT TURN (Input Top -> Output Right)
                    
                    // Plate (Curve)
                    ctx.fillStyle = '#334155';
                    ctx.beginPath();
                    ctx.moveTo(-12, -12);
                    ctx.quadraticCurveTo(-10, 10, 12, 10); // Inner Edge
                    ctx.lineTo(12, -12); // Corner
                    ctx.lineTo(-12, -12);
                    ctx.fill();

                    // Outer Rail
                    ctx.fillStyle = '#64748b';
                    ctx.beginPath();
                    ctx.moveTo(-12, -12);
                    ctx.quadraticCurveTo(-10, -10, 12, -10);
                    ctx.lineTo(12, -12); // Fill corner
                    ctx.lineTo(-12, -12);
                    ctx.fill();

                    // Inner Rail
                    ctx.beginPath();
                    ctx.moveTo(12, 12);
                    ctx.quadraticCurveTo(8, 8, -4, 12); // Smoother inner curve
                    ctx.lineTo(12, 12);
                    ctx.fill();

                    // Arrows
                    const tVal = (Date.now() % 1000) / 1000;
                    const drawArrowAt = (t: number) => {
                        // Quadratic Bezier from Top(-12) to Right(12)
                        // P0=(0, -12), P1=(0,0), P2=(12,0)
                        // Using a slightly offset curve for the arrows to be centered
                        const inv = 1 - t;
                        const x = t*t*12;
                        const y = (inv*inv)*(-12);
                        
                        // Tangent approximation
                        const nextT = t + 0.01;
                        const nextInv = 1 - nextT;
                        const nextX = nextT*nextT*12;
                        const nextY = (nextInv*nextInv)*(-12);
                        const angle = Math.atan2(nextY - y, nextX - x);

                        ctx.save();
                        ctx.translate(x, y);
                        ctx.rotate(angle);
                        ctx.beginPath();
                        ctx.strokeStyle = '#94a3b8';
                        ctx.moveTo(-2, -4); ctx.lineTo(2, 0); ctx.lineTo(-2, 4);
                        ctx.stroke();
                        ctx.restore();
                    };
                    for(let k=0; k<3; k++) {
                        let t = (tVal + k*0.33) % 1.0;
                        drawArrowAt(t);
                    }
                }
                else if (bend === 1) {
                    // RIGHT TURN (Input Bottom -> Output Right)
                    
                    // Plate
                    ctx.fillStyle = '#334155';
                    ctx.beginPath();
                    ctx.moveTo(-12, 12);
                    ctx.quadraticCurveTo(-10, -10, 12, -10);
                    ctx.lineTo(12, 12);
                    ctx.lineTo(-12, 12);
                    ctx.fill();

                    // Outer Rail
                    ctx.fillStyle = '#64748b';
                    ctx.beginPath();
                    ctx.moveTo(-12, 12);
                    ctx.quadraticCurveTo(-10, 10, 12, 10);
                    ctx.lineTo(12, 12);
                    ctx.lineTo(-12, 12);
                    ctx.fill();

                    // Inner Rail
                    ctx.beginPath();
                    ctx.moveTo(12, -12);
                    ctx.quadraticCurveTo(8, -8, -4, -12);
                    ctx.lineTo(12, -12);
                    ctx.fill();

                    // Arrows
                    const tVal = (Date.now() % 1000) / 1000;
                    const drawArrowAt = (t: number) => {
                        // P0=(0, 12), P1=(0,0), P2=(12,0)
                        const inv = 1 - t;
                        const x = t*t*12;
                        const y = (inv*inv)*(12);
                        
                        const nextT = t + 0.01;
                        const nextInv = 1 - nextT;
                        const nextX = nextT*nextT*12;
                        const nextY = (nextInv*nextInv)*(12);
                        const angle = Math.atan2(nextY - y, nextX - x);

                        ctx.save();
                        ctx.translate(x, y);
                        ctx.rotate(angle);
                        ctx.beginPath();
                        ctx.strokeStyle = '#94a3b8';
                        ctx.moveTo(-2, -4); ctx.lineTo(2, 0); ctx.lineTo(-2, 4);
                        ctx.stroke();
                        ctx.restore();
                    };
                    for(let k=0; k<3; k++) {
                        let t = (tVal + k*0.33) % 1.0;
                        drawArrowAt(t);
                    }
                }

                // ITEM RENDERING ON BELT
                if (c.building.holding) {
                    ctx.save();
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
            
            ctx.restore();
        }
    });
};
