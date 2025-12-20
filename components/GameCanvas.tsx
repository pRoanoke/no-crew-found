
import React, { useRef, useEffect, useState } from 'react';
import { GameEngine } from '../services/GameEngine';
import { GameState, ResourceType, Resource, Particle, GridCell } from '../types';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  CELL_SIZE, 
  RESOURCE_COLORS, 
  SHIP_NOSE_X, 
  SHIP_CENTER_Y, 
  BUFFER_START_X, 
  BUFFER_START_Y, 
  BUFFER_GRID_WIDTH, 
  BUFFER_GRID_HEIGHT, 
  ENGINE_START_X, 
  ENGINE_START_Y, 
  ENGINE_GRID_WIDTH, 
  ENGINE_GRID_HEIGHT, 
  HALLWAY_START_X, 
  HALLWAY_START_Y, 
  HALLWAY_GRID_WIDTH, 
  HALLWAY_GRID_HEIGHT, 
  STORAGE_START_X, 
  STORAGE_START_Y, 
  STORAGE_GRID_WIDTH, 
  STORAGE_GRID_HEIGHT 
} from '../constants';

interface GameCanvasProps {
  engine: GameEngine;
  manipulatorCode: string;
  onToggleSensor: () => void;
  onSelectEngine: (index: number) => void;
  onSelectBuffer: (index: number) => void;
  onSelectBot: (botId: string) => void;
  onSelectTile: (type: 'buffer'|'engine'|'hallway'|'storage', index: number) => void;
  showSensor: boolean;
  zoom: number;
  paused: boolean;
  panOffset: { x: number, y: number };
  onPanChange: (offset: { x: number, y: number }) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  engine, 
  manipulatorCode, 
  onToggleSensor,
  onSelectEngine,
  onSelectBuffer,
  onSelectBot,
  onSelectTile,
  showSensor,
  zoom,
  paused,
  panOffset,
  onPanChange
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reqIdRef = useRef<number>(0);
  
  const [viewSize, setViewSize] = useState({ w: 1000, h: 800 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const [wasDrag, setWasDrag] = useState(false);
  const [cursorStyle, setCursorStyle] = useState('default');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    // Use ResizeObserver to detect container size changes (e.g. sidebar resize)
    const observer = new ResizeObserver((entries) => {
        if (!entries || entries.length === 0) return;
        const entry = entries[0];
        if (entry) {
            setViewSize({ 
                w: entry.contentRect.width, 
                h: entry.contentRect.height 
            });
        }
    });
    
    observer.observe(container);
    
    return () => {
        observer.disconnect();
    };
  }, []);

  const getMouseWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current; if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - viewSize.w / 2) / zoom + (CANVAS_WIDTH / 2) - panOffset.x;
    const y = (clientY - rect.top - viewSize.h / 2) / zoom + (CANVAS_HEIGHT / 2) - panOffset.y;
    return { x, y };
  };

  const getHitTarget = (x: number, y: number) => {
     for (const b of engine.state.bots) { if (Math.sqrt(Math.pow(x-b.pos.x,2)+Math.pow(y-b.pos.y,2)) < 12) return { type:'bot', id:b.id }; }
     
     // Check ALL grids
     const checkGrid = (grid: GridCell[], type: 'buffer'|'engine'|'hallway'|'storage') => {
         const idx = grid.findIndex(c => x >= c.x-12 && x <= c.x+12 && y >= c.y-12 && y <= c.y+12);
         if (idx !== -1 && grid[idx].items.length > 0) return { type, index: idx };
         return null;
     };

     let hit = checkGrid(engine.state.bufferGrid, 'buffer');
     if (hit) return hit;
     
     if (engine.state.flags.hallwayUnlocked) {
         hit = checkGrid(engine.state.engineGrid, 'engine');
         if (hit) return hit;
         hit = checkGrid(engine.state.hallwayGrid, 'hallway');
         if (hit) return hit;
     }
     
     if (engine.state.flags.storageUnlocked) {
         hit = checkGrid(engine.state.storageGrid, 'storage');
         if (hit) return hit;
     }

    if (Math.sqrt(Math.pow(x-SHIP_NOSE_X,2)+Math.pow(y-SHIP_CENTER_Y,2)) < 15) return { type:'manipulator' };
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent) => { setIsDragging(true); setWasDrag(false); setLastMousePos({ x: e.clientX, y: e.clientY }); };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      const dx = e.clientX - lastMousePos.x; const dy = e.clientY - lastMousePos.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) setWasDrag(true);
      onPanChange({ x: Math.max(-1000, Math.min(500, panOffset.x + dx / zoom)), y: Math.max(-500, Math.min(500, panOffset.y + dy / zoom)) });
      setLastMousePos({ x: e.clientX, y: e.clientY }); setCursorStyle('grabbing');
    } else { const world = getMouseWorldCoords(e.clientX, e.clientY); setCursorStyle(getHitTarget(world.x, world.y) ? 'pointer' : 'default'); }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    setIsDragging(false); if (wasDrag) { setCursorStyle('grab'); return; }
    const world = getMouseWorldCoords(e.clientX, e.clientY); const t = getHitTarget(world.x, world.y);
    
    if (t) {
        if (t.type === 'bot' && 'id' in t) {
            onSelectBot(t.id);
        } else if (t.type === 'manipulator') {
            onToggleSensor();
        } else if ('index' in t) {
            onSelectTile(t.type as any, t.index);
        }
    }
  };

  const handleMouseLeave = () => { setIsDragging(false); setCursorStyle('default'); };

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const render = () => {
      if (!engine.state.paused) engine.update(manipulatorCode);
      const s = engine.state;
      if (canvas.width !== viewSize.w || canvas.height !== viewSize.h) { canvas.width = viewSize.w; canvas.height = viewSize.h; }
      ctx.save(); ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, viewSize.w, viewSize.h);
      ctx.translate(viewSize.w / 2, viewSize.h / 2); ctx.scale(zoom, zoom);
      ctx.translate(-CANVAS_WIDTH / 2 + panOffset.x, -CANVAS_HEIGHT / 2 + panOffset.y);
      s.backgroundStars.forEach(st => { ctx.fillStyle = `rgba(255, 255, 255, ${st.opacity})`; ctx.beginPath(); ctx.arc(st.x, st.y, st.size, 0, Math.PI*2); ctx.fill(); });
      ctx.fillStyle = '#020617'; ctx.fillRect(BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT); ctx.fillRect(HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT); ctx.fillRect(ENGINE_START_X, ENGINE_START_Y, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT); ctx.fillRect(STORAGE_START_X, STORAGE_START_Y, STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT);
      s.bufferGrid.forEach(c => { if(c.unlocked) drawCellFloor(ctx, c, false, 0); });
      s.hallwayGrid.forEach(c => { if(c.unlocked) drawCellFloor(ctx, c, false, 0); });
      s.storageGrid.forEach(c => { if(c.unlocked) drawCellFloor(ctx, c, false, 0); });
      s.engineGrid.forEach(c => { if(c.unlocked) drawCellFloor(ctx, c, true, s.fuel / s.maxFuel); });
      drawShipHull(ctx); s.doors.forEach(d => drawDoor(ctx, d)); drawEngines(ctx, s.fuel / s.maxFuel);
      
      if (!s.flags.storageUnlocked) {
           drawLockedBulkhead(ctx);
           // Draw "SEALED SECTION" text
           ctx.save();
           ctx.fillStyle = '#f59e0b';
           ctx.font = 'bold 12px monospace';
           ctx.textAlign = 'center';
           ctx.fillText("SEALED SECTION", STORAGE_START_X + STORAGE_GRID_WIDTH/2, STORAGE_START_Y + STORAGE_GRID_HEIGHT/2 + 4);
           ctx.restore();
      }

      drawGridZone(ctx, s.bufferGrid); drawGridZone(ctx, s.engineGrid); drawGridZone(ctx, s.hallwayGrid); drawGridZone(ctx, s.storageGrid);
      s.resources.forEach(r => drawResourceSprite(ctx, r));
      s.particles.forEach(p => { ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); ctx.globalAlpha = 1.0; });
      
      // DRAW BOTS
      s.bots.forEach(b => {
        ctx.save(); ctx.translate(b.pos.x, b.pos.y); 
        
        // Engine Trail for Bots
        if (b.currentVelocity && (Math.abs(b.currentVelocity.x) > 0.01 || Math.abs(b.currentVelocity.y) > 0.01)) {
            const flicker = Math.random() * 0.5 + 0.5;
            ctx.save();
            ctx.rotate(Math.atan2(b.currentVelocity.y, b.currentVelocity.x));
            ctx.fillStyle = `rgba(56, 189, 248, ${0.8 * flicker})`; // Sky Blue
            ctx.beginPath();
            ctx.moveTo(-6, 0); // Start behind bot
            ctx.lineTo(-12 - (flicker * 3), -3);
            ctx.lineTo(-12 - (flicker * 3), 3);
            ctx.fill();
            ctx.restore();
        }

        // Draw Advanced Bot Sprite
        let angle = 0;
        if (b.currentVelocity && (b.currentVelocity.x !== 0 || b.currentVelocity.y !== 0)) {
            angle = Math.atan2(b.currentVelocity.y, b.currentVelocity.x);
        }
        ctx.rotate(angle);

        // Shadow
        ctx.shadowBlur = 10;
        ctx.shadowColor = b.active ? b.color : 'rgba(0,0,0,0.5)';
        
        // Main Chassis (Octagon)
        ctx.fillStyle = '#1e293b'; // Slate 800
        ctx.beginPath();
        const r = 9;
        for (let i = 0; i < 8; i++) {
            const theta = (i * Math.PI * 2) / 8 - Math.PI/8;
            ctx.lineTo(Math.cos(theta) * r, Math.sin(theta) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Border/Light Ring
        ctx.strokeStyle = b.active ? b.color : '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Inner Tech Detail
        ctx.fillStyle = b.active ? b.color : '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI*2);
        ctx.fill();

        // Direction Indicator (Visor) - ONLY DRAW IF MOVING
        if (b.currentVelocity && (Math.abs(b.currentVelocity.x) > 0.05 || Math.abs(b.currentVelocity.y) > 0.05)) {
            ctx.fillStyle = b.active ? '#ffffff' : '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(4, -3);
            ctx.lineTo(8, 0);
            ctx.lineTo(4, 3);
            ctx.fill();
        }

        // Cargo Indicator (if holding something) - Draw relative to bot rotation but upright? 
        // No, keep relative to make it look attached
        if (b.holding && b.holding.length > 0) { 
             // Draw a small crate on top
             ctx.fillStyle = RESOURCE_COLORS[b.holding[b.holding.length-1].type]; 
             ctx.strokeStyle = '#000';
             ctx.lineWidth = 1;
             ctx.beginPath(); 
             ctx.rect(-3, -3, 6, 6);
             ctx.fill(); 
             ctx.stroke();
        }
        
        ctx.restore();
      });

      drawManipulator(ctx, s.manipulator, showSensor);
      ctx.restore(); reqIdRef.current = requestAnimationFrame(render);
    };
    reqIdRef.current = requestAnimationFrame(render);
    return () => { if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current); };
  }, [engine, manipulatorCode, showSensor, zoom, viewSize, panOffset, paused]);

  const drawCellFloor = (ctx: CanvasRenderingContext2D, c: GridCell, isEngine: boolean, f: number) => {
    ctx.fillStyle = isEngine ? `rgba(30, 27, 75, ${0.8 + (f * 0.2)})` : '#1e293b'; ctx.fillRect(c.x - 12, c.y - 12, 24, 24);
    ctx.strokeStyle = isEngine ? '#4f46e5' : '#334155'; ctx.lineWidth = 1; ctx.strokeRect(c.x - 12, c.y - 12, 24, 24);
    if (isEngine && f > 0) { ctx.fillStyle = `rgba(249, 115, 22, ${f * 0.1})`; ctx.fillRect(c.x - 12, c.y - 12, 24, 24); }
  };

  const drawResourceSprite = (ctx: CanvasRenderingContext2D, r: Resource) => {
    ctx.save(); ctx.translate(r.pos.x, r.pos.y); ctx.fillStyle = RESOURCE_COLORS[r.type];
    if (r.type === ResourceType.CARBONITE) { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI*2); ctx.fill(); }
    else if (r.type === ResourceType.COPPER) { ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-2, -2, 4, 4); }
    else if (r.type === ResourceType.IRON) { ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, -6); ctx.lineTo(8, 2); ctx.lineTo(2, 8); ctx.lineTo(-6, 6); ctx.lineTo(-8, -2); ctx.fill(); }
    else if (r.type === ResourceType.GOLD) { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'white'; ctx.beginPath(); ctx.moveTo(4,-4); ctx.lineTo(5,-4); ctx.lineTo(4.5,-3); ctx.fill(); }
    else if (r.type === ResourceType.ICE) { ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -6); ctx.lineTo(4, 6); ctx.lineTo(-4, 4); ctx.fill(); }
    ctx.restore();
  };

  const drawLockedBulkhead = (ctx: CanvasRenderingContext2D) => {
      const dx = STORAGE_START_X; const dy = HALLWAY_START_Y; const dw = STORAGE_GRID_WIDTH;
      ctx.save(); ctx.fillStyle = '#f59e0b'; ctx.fillRect(dx, dy-3, dw, 6); ctx.fillStyle = '#000000'; ctx.beginPath();
      for(let i=0; i<dw; i+=10) { ctx.moveTo(dx+i,dy-3); ctx.lineTo(dx+i+5,dy+3); ctx.lineTo(dx+i+10,dy+3); ctx.lineTo(dx+i+5,dy-3); } ctx.fill(); ctx.restore();
  };
  
  const drawDoor = (ctx: CanvasRenderingContext2D, d: any) => {
      ctx.save(); ctx.translate(d.x, d.y); const hh = d.height / 2; const oa = d.openFactor * (hh - 2);
      ctx.fillStyle = '#334155'; ctx.fillRect(-3, -hh, 6, d.height); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#475569';
      ctx.fillRect(-2, -hh, 4, hh-oa); ctx.strokeRect(-2, -hh, 4, hh-oa); ctx.fillRect(-2, oa, 4, hh-oa); ctx.strokeRect(-2, oa, 4, hh-oa); ctx.restore();
  };

  const drawShipHull = (ctx: CanvasRenderingContext2D) => {
    ctx.save(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(SHIP_NOSE_X, SHIP_CENTER_Y); ctx.lineTo(BUFFER_START_X+BUFFER_GRID_WIDTH+10, BUFFER_START_Y-10); ctx.lineTo(BUFFER_START_X+BUFFER_GRID_WIDTH, BUFFER_START_Y); ctx.lineTo(STORAGE_START_X+STORAGE_GRID_WIDTH, BUFFER_START_Y); ctx.lineTo(STORAGE_START_X+STORAGE_GRID_WIDTH, STORAGE_START_Y); ctx.lineTo(STORAGE_START_X, STORAGE_START_Y); ctx.lineTo(STORAGE_START_X, BUFFER_START_Y); ctx.lineTo(ENGINE_START_X, BUFFER_START_Y); ctx.lineTo(ENGINE_START_X, BUFFER_START_Y+BUFFER_GRID_HEIGHT); ctx.lineTo(BUFFER_START_X+BUFFER_GRID_WIDTH, BUFFER_START_Y+BUFFER_GRID_HEIGHT); ctx.lineTo(BUFFER_START_X+BUFFER_GRID_WIDTH+10, BUFFER_START_Y+BUFFER_GRID_HEIGHT+10); ctx.lineTo(SHIP_NOSE_X, SHIP_CENTER_Y); ctx.closePath(); ctx.stroke(); ctx.restore();
  };

  const drawEngines = (ctx: CanvasRenderingContext2D, f: number) => {
    const flicker = (Math.sin(Date.now()/100)*0.2+0.8)*(f>0?f:0.2); ctx.save(); ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.moveTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-15); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-20); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+20); ctx.lineTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+15); ctx.fill();
    if (f>0) { ctx.fillStyle = '#f97316'; ctx.shadowBlur = 20; ctx.shadowColor = '#fdba74'; ctx.beginPath(); ctx.moveTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-10); ctx.lineTo(ENGINE_START_X-25-60*flicker, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+10); ctx.fill(); } ctx.restore();
  };

  const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
    grid.forEach(c => { if (!c.unlocked || c.items.length === 0) return; const t = c.items[c.items.length-1]; ctx.fillStyle = RESOURCE_COLORS[t.type]; ctx.fillRect(c.x-9, c.y-9, 18, 18); if (c.items.length > 1) { ctx.fillStyle = 'white'; ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillText(c.items.length.toString(), c.x, c.y+4); } });
  };

  const drawManipulator = (ctx: CanvasRenderingContext2D, man: any, showS: boolean) => {
    ctx.save(); ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.arc(man.pos.x, man.pos.y, 10, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(man.pos.x, man.pos.y); ctx.lineTo(man.armPos.x, man.armPos.y); ctx.stroke(); ctx.translate(man.armPos.x, man.armPos.y); ctx.fillStyle = '#94a3b8'; ctx.fillRect(-6, -6, 12, 12); if (man.holding) { ctx.fillStyle = RESOURCE_COLORS[man.holding.type]; ctx.beginPath(); ctx.arc(0, -8, 4, 0, Math.PI*2); ctx.fill(); } ctx.restore();
    if (showS) { 
        const r = (2.5 + man.rangeLevel * 2) * 24; 
        const limit = 70 * (Math.PI / 180);
        ctx.save(); 
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)'; 
        ctx.setLineDash([4, 4]); 
        ctx.beginPath();
        // Draw Sector
        ctx.moveTo(man.pos.x, man.pos.y);
        ctx.arc(man.pos.x, man.pos.y, r, -limit, limit);
        ctx.lineTo(man.pos.x, man.pos.y); // Close shape
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.1)'; 
        ctx.fill(); 
        ctx.restore(); 
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-slate-950">
      <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} className="block touch-none" style={{ cursor: cursorStyle }} />
      {paused && <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"><div className="bg-black/60 backdrop-blur text-white px-8 py-4 rounded-lg border border-white/10 shadow-2xl animate-pulse text-center"><div className="text-2xl font-bold tracking-widest uppercase">System Paused</div><div className="text-xs text-slate-400 mt-1">Click RESUME to continue</div></div></div>}
    </div>
  );
};

export default GameCanvas;
