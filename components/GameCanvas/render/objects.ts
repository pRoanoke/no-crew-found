import { GridCell, Resource, ResourceType } from '../../../types';
import { RESOURCE_COLORS } from '../../../constants';

export const drawResourceSprite = (ctx: CanvasRenderingContext2D, r: Resource) => {
    ctx.save(); ctx.translate(r.pos.x, r.pos.y); ctx.fillStyle = RESOURCE_COLORS[r.type];
    if (r.type === ResourceType.CARBONITE) { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI*2); ctx.fill(); }
    else if (r.type === ResourceType.COPPER) { ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-2, -2, 4, 4); }
    else if (r.type === ResourceType.IRON) { ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, -6); ctx.lineTo(8, 2); ctx.lineTo(2, 8); ctx.lineTo(-6, 6); ctx.lineTo(-8, -2); ctx.fill(); }
    else if (r.type === ResourceType.GOLD) { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'white'; ctx.beginPath(); ctx.moveTo(4,-4); ctx.lineTo(5,-4); ctx.lineTo(4.5,-3); ctx.fill(); }
    else if (r.type === ResourceType.ICE) { ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -6); ctx.lineTo(4, 6); ctx.lineTo(-4, 4); ctx.fill(); }
    ctx.restore();
};

export const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
    grid.forEach(c => {
        if (!c.unlocked || c.items.length === 0) return;
        const t = c.items[c.items.length-1];
        ctx.fillStyle = RESOURCE_COLORS[t.type];
        ctx.fillRect(c.x-9, c.y-9, 18, 18);
        if (c.items.length > 1) {
            ctx.fillStyle = 'white';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(c.items.length.toString(), c.x, c.y+4);
        }
    });
};