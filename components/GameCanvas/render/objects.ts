
import { GridCell, Resource, ResourceType } from '../../../types';
import { RESOURCE_COLORS } from '../../../constants';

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
        // Fallback (e.g. Chest shouldn't be here usually, or new types)
        ctx.fillRect(-5, -5, 10, 10);
    }
};

export const drawResourceSprite = (ctx: CanvasRenderingContext2D, r: Resource) => {
    ctx.save(); 
    ctx.translate(r.pos.x, r.pos.y); 
    drawItemShape(ctx, r.type);
    ctx.restore();
};

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
    grid.forEach(c => {
        if (!c.unlocked) return;

        // 1. Draw Items (Stack) FIRST so they appear under buildings or on the floor
        if (c.items.length > 0) {
            const topItem = c.items[c.items.length-1];
            
            if (topItem.type === ResourceType.CHEST) {
                ctx.save();
                ctx.translate(c.x, c.y);
                ctx.fillStyle = RESOURCE_COLORS[ResourceType.CHEST];
                ctx.fillRect(-8, -6, 16, 12);
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 1;
                ctx.strokeRect(-8, -6, 16, 12);
                ctx.fillStyle = '#fde047';
                ctx.fillRect(-2, -2, 4, 4);
                const p = (Math.sin(Date.now() / 300) + 1) / 2;
                ctx.shadowColor = '#fde047';
                ctx.shadowBlur = 5 + (p * 10);
                ctx.strokeStyle = `rgba(253, 224, 71, ${0.3 + (p*0.5)})`;
                ctx.strokeRect(-10, -8, 20, 16);
                ctx.restore();
            } else {
                // Stack Visualization
                // Draw up to 3 items to simulate a pile
                const renderCount = Math.min(c.items.length, 3);
                const startIndex = c.items.length - renderCount;

                for (let i = 0; i < renderCount; i++) {
                    const item = c.items[startIndex + i];
                    ctx.save();
                    
                    // Calculate random-looking but deterministic offsets based on index/stack position
                    let offsetX = 0;
                    let offsetY = 0;

                    if (renderCount > 1) {
                        if (i === 0) { // Bottom
                            offsetX = 3; offsetY = 3;
                        } else if (i === 1 && renderCount === 3) { // Middle
                            offsetX = -3; offsetY = 1;
                        } else { // Top
                            offsetX = 0; offsetY = -2;
                        }
                    }

                    ctx.translate(c.x + offsetX, c.y + offsetY);
                    drawItemShape(ctx, item.type);
                    ctx.restore();
                }

                // Draw Count Badge if stack > 1
                if (c.items.length > 1) {
                    ctx.save();
                    ctx.translate(c.x + 8, c.y + 8);
                    
                    // Badge Background
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'; // Slate 900
                    ctx.strokeStyle = '#475569';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(0, 0, 6, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    // Count Text
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 8px monospace';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(c.items.length.toString(), 0, 0.5);
                    
                    ctx.restore();
                }
            }
        }

        // 2. Draw Building SECOND so it appears ON TOP of items
        if (c.building) {
            ctx.save();
            ctx.translate(c.x, c.y);
            
            if (c.building.type === 'SMELTERY') {
                ctx.fillStyle = '#7c2d12'; // Dark Orange/Brown
                ctx.fillRect(-10, -10, 20, 20);
                // Chimney
                ctx.fillStyle = '#ea580c';
                ctx.fillRect(2, -12, 6, 8);
                // Grate
                ctx.fillStyle = '#fdba74';
                ctx.fillRect(-6, 2, 8, 4);
                // Glow if working
                if (c.building.status === 'PROCESSING') {
                    ctx.shadowColor = '#f97316';
                    ctx.shadowBlur = 10;
                    ctx.fillStyle = `rgba(255, 100, 0, ${0.5 + Math.sin(Date.now()/100)*0.2})`;
                    ctx.fillRect(-6, 2, 8, 4);
                }
            } else if (c.building.type === 'ASSEMBLER') {
                ctx.fillStyle = '#1e3a8a'; // Dark Blue
                ctx.fillRect(-10, -10, 20, 20);
                // Gear/Tech
                ctx.fillStyle = '#60a5fa';
                ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
                if (c.building.status === 'PROCESSING') {
                    ctx.save();
                    ctx.rotate(Date.now()/500);
                    ctx.strokeStyle = '#bfdbfe';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
                    ctx.moveTo(0, -8); ctx.lineTo(0, 8);
                    ctx.stroke();
                    ctx.restore();
                }
            } else if (c.building.type === 'CONVEYOR') {
                const dir = c.building.direction || 'right';
                // Rotate to match direction
                let rot = 0;
                if (dir === 'down') rot = Math.PI/2;
                if (dir === 'left') rot = Math.PI;
                if (dir === 'up') rot = -Math.PI/2;
                ctx.rotate(rot);

                // Belt Base
                ctx.fillStyle = '#1e293b'; 
                ctx.fillRect(-10, -8, 20, 16);
                
                // Animated Arrows
                const offset = (Date.now() / 20) % 10;
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 2;
                ctx.beginPath();
                // Draw multiple chevrons
                for(let i=-10; i<10; i+=10) {
                    const x = i + offset;
                    if (x > -10 && x < 10) {
                        ctx.moveTo(x-2, -4);
                        ctx.lineTo(x+2, 0);
                        ctx.lineTo(x-2, 4);
                    }
                }
                ctx.stroke();

                // Side rails
                ctx.fillStyle = '#64748b';
                ctx.fillRect(-10, -10, 20, 2);
                ctx.fillRect(-10, 8, 20, 2);

                // Item on belt (Animated)
                if (c.building.holding) {
                    ctx.save();
                    
                    // Translate along the belt based on progress (from -12 to 12)
                    // progress 0 = -12, progress 1 = 12
                    const progress = typeof c.building.progress === 'number' ? c.building.progress : 0;
                    const shiftX = (progress - 0.5) * 24; 
                    
                    ctx.translate(shiftX, 0);
                    
                    // Undo rotation to draw item upright
                    ctx.rotate(-rot); 
                    
                    drawItemShape(ctx, c.building.holding.type);
                    
                    ctx.restore();
                }
            }
            
            ctx.restore();
        }
    });
};
