
import { CANVAS_WIDTH, CANVAS_HEIGHT, ENGINE_START_X, ENGINE_START_Y, CELL_SIZE } from '../../../constants';
import { Bot, GridCell, ResourceType } from '../../../types';
import { defineShipPath } from './utils';

// Cached offscreen canvas to prevent GC pressure
let cachedFogCanvas: HTMLCanvasElement | null = null;
let cachedFogCtx: CanvasRenderingContext2D | null = null;

const getFogCanvas = () => {
    if (!cachedFogCanvas) {
        cachedFogCanvas = document.createElement('canvas');
        cachedFogCanvas.width = CANVAS_WIDTH;
        cachedFogCanvas.height = CANVAS_HEIGHT;
        cachedFogCtx = cachedFogCanvas.getContext('2d', { willReadFrequently: true });
    }
    return { canvas: cachedFogCanvas, ctx: cachedFogCtx! };
};

export const drawParticles = (ctx: CanvasRenderingContext2D, particles: any[]) => {
    particles.forEach(p => { 
        ctx.globalAlpha = p.life; 
        ctx.fillStyle = p.color; 
        ctx.fillRect(p.x, p.y, p.size, p.size); 
        ctx.globalAlpha = 1.0; 
    });
};

export const drawFlashes = (ctx: CanvasRenderingContext2D, flashes: any[]) => {
    for (const f of flashes) {
        ctx.save();
        ctx.globalAlpha = f.life;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 15;
        ctx.strokeRect(f.x - 12, f.y - 12, 24, 24);
        ctx.fillStyle = f.color;
        ctx.globalAlpha = f.life * 0.3;
        ctx.fillRect(f.x - 12, f.y - 12, 24, 24);
        ctx.restore();
    }
};

export const drawFogOverlay = (ctx: CanvasRenderingContext2D, bots: Bot[], pulse: number, bufferGrid: GridCell[], showCarbonite: boolean, lightValue: number, isLightningEnabled: boolean) => {
    ctx.save();
    // Clip to interior
    defineShipPath(ctx);
    ctx.clip();

    const lights: {x: number, y: number, r: number}[] = [];

    // 1. Bot Lights (Iterate all bots)
    if (isLightningEnabled) {
        bots.forEach(bot => {
            if (bot.active || bot.id === 'bot-alpha' || bot.id === 'bot-beta') {
                lights.push({
                    x: bot.pos.x,
                    y: bot.pos.y,
                    r: CELL_SIZE * 1.7
                });
            }
        });
    }

    // 2. Generator Light (Dynamic Red Pulse)
    const genX = ENGINE_START_X + (1 * CELL_SIZE) + (CELL_SIZE/2);
    const genY = ENGINE_START_Y + (0 * CELL_SIZE) + (CELL_SIZE/2);
    const genRadius = Math.max(0, (pulse - 0.4) * (CELL_SIZE * 1.8));

    if (genRadius > 0) {
        lights.push({
            x: genX,
            y: genY,
            r: genRadius
        });
    }

    // 3. CARBONITE REVEAL
    if (showCarbonite) {
        bufferGrid.forEach(c => {
            if (c.items.some(i => i.type === ResourceType.CARBONITE)) {
                lights.push({
                    x: c.x,
                    y: c.y,
                    r: CELL_SIZE * 1.2
                });
            }
        });
    }

    // 4. FUEL LIGHTING
    if (lightValue > 0.01) {
        const maxR = CANVAS_WIDTH * 1.5;
        lights.push({
            x: genX,
            y: genY,
            r: lightValue * maxR
        });
    }

    // --- USE CACHED CANVAS ---
    const { canvas, ctx: tempCtx } = getFogCanvas();
    
    // Clear previous frame
    tempCtx.globalCompositeOperation = 'source-over';
    tempCtx.fillStyle = 'rgba(0, 0, 0, 0.95)';
    tempCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Cutout lights
    tempCtx.globalCompositeOperation = 'destination-out';

    lights.forEach(l => {
        const rInner = l.r * 0.3;
        const grad = tempCtx.createRadialGradient(l.x, l.y, rInner, l.x, l.y, l.r);
        grad.addColorStop(0, 'rgba(255,255,255,1)');   // Full cutout at center
        grad.addColorStop(1, 'rgba(255,255,255,0)');   // No cutout at edge

        tempCtx.fillStyle = grad;
        tempCtx.beginPath();
        tempCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        tempCtx.fill();
    });

    ctx.drawImage(canvas, 0, 0);

    ctx.restore();
};
