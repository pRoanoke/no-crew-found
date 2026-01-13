
import React, { useRef, useEffect, useState } from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ResourceType } from '../../types';
import { 
    CANVAS_WIDTH, CANVAS_HEIGHT, SHIP_CENTER_Y, RESOURCE_COLORS,
    HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT,
    BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT,
    CELL_SIZE
} from '../../constants';
import { getMouseWorldCoords, getHitTarget } from './interaction';

// Renderers
import { drawBacking, drawGrids, drawDoor, drawEngines, drawLockedBulkhead, drawShipHull } from './render/ship';
import { drawResourceSprite, drawGridBuildings, drawGridItems } from './render/objects';
import { drawBots, drawManipulator } from './render/units';
import { drawParticles, drawFlashes, drawFogOverlay } from './render/vfx';

// Overlays
import BotTerminalDisplay from './overlays/BotTerminal';
import ManualControls from './overlays/ManualControls';

interface GameCanvasProps {
    engine: GameEngine;
    manipulatorCode: string;
    onToggleSensor: () => void;
    onSelectEngine: (index: number) => void;
    onSelectBuffer: (index: number) => void;
    onSelectBot: (botId: string) => void;
    onSelectTile: (type: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining', index: number) => void;
    onOpenInspector: () => void;
    showSensor: boolean;
    zoom: number;
    paused: boolean;
    panOffset: { x: number, y: number };
    onPanChange: (offset: { x: number, y: number }) => void;
    selectedBotId: string | null;
    isHUDVisible: boolean;
    editorUnlocked: boolean;
    onInsertCode: (code: string) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({
    engine,
    manipulatorCode,
    onToggleSensor,
    onSelectEngine,
    onSelectBuffer,
    onSelectBot,
    onSelectTile,
    onOpenInspector,
    showSensor,
    zoom,
    paused,
    panOffset,
    onPanChange,
    selectedBotId,
    isHUDVisible,
    editorUnlocked,
    onInsertCode
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const reqIdRef = useRef<number>(0);

    const [botAnimHistory, setBotAnimHistory] = useState<Set<string>>(new Set());
    const isBotLightningEnabledRef = useRef(false);
    const [controlsVisible, setControlsVisible] = useState(false);
    const [lightningEnabled, setLightningEnabled] = useState(false);

    // Light Animation
    const lightStateRef = useRef<'OFF' | 'IGNITING' | 'ON'>('OFF');
    const ignitionTimerRef = useRef(0);
    const lightValueRef = useRef(0);

    // Interaction State
    const [viewSize, setViewSize] = useState({ w: 1000, h: 800 });
    const [isDragging, setIsDragging] = useState(false);
    const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
    const [wasDrag, setWasDrag] = useState(false);
    const [cursorStyle, setCursorStyle] = useState('default');
    
    const flashRef = useRef<{ x: number, y: number, life: number, color: string }[]>([]);

    // Event Listener: Flashes
    useEffect(() => {
        const handleFlash = (e: any) => {
            const { type, x, y } = e.detail;
            const color = type === 'CARBONITE' ? '#3b82f6' : '#ffffff'; 
            flashRef.current.push({ x, y, life: 1.0, color });
        };
        window.addEventListener('resource-mined', handleFlash);
        return () => window.removeEventListener('resource-mined', handleFlash);
    }, []);

    // Resize Observer
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const observer = new ResizeObserver((entries) => {
            if (!entries || entries.length === 0) return;
            setViewSize({ w: entries[0].contentRect.width, h: entries[0].contentRect.height });
        });
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // Interaction Handlers
    const handleMouseDown = (e: React.MouseEvent) => { setIsDragging(true); setWasDrag(false); setLastMousePos({ x: e.clientX, y: e.clientY }); };
    const handleMouseMove = (e: React.MouseEvent) => {
        if (!canvasRef.current) return;
        if (isDragging) {
            const dx = e.clientX - lastMousePos.x; const dy = e.clientY - lastMousePos.y;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) setWasDrag(true);
            onPanChange({ x: Math.max(-1000, Math.min(500, panOffset.x + dx / zoom)), y: Math.max(-500, Math.min(500, panOffset.y + dy / zoom)) });
            setLastMousePos({ x: e.clientX, y: e.clientY }); setCursorStyle('grabbing');
        } else { 
            const rect = canvasRef.current.getBoundingClientRect();
            const world = getMouseWorldCoords(e.clientX, e.clientY, rect, viewSize, zoom, panOffset);
            setCursorStyle(getHitTarget(world.x, world.y, engine.state) ? 'pointer' : 'default'); 
        }
    };
    const handleMouseUp = (e: React.MouseEvent) => {
        setIsDragging(false); if (wasDrag) { setCursorStyle('grab'); return; }
        if (!canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const world = getMouseWorldCoords(e.clientX, e.clientY, rect, viewSize, zoom, panOffset);
        
        // Ctrl+Click for Coordinate Insertion
        if (e.ctrlKey || e.metaKey) {
            // Find which tile was clicked by checking if getHitTarget returns a tile
            const target = getHitTarget(world.x, world.y, engine.state);
            if (target && 'index' in target) {
                // Get the cell using standard lookup
                // We re-use logic similar to WorldHelper to find exact center
                let grids = [
                    engine.state.bufferGrid, engine.state.engineGrid, engine.state.hallwayGrid,
                    engine.state.storageGrid, engine.state.quartersGrid, engine.state.labGrid, engine.state.miningGrid
                ];
                
                for(const g of grids) {
                    const cell = g.find(c => Math.abs(c.x - world.x) < CELL_SIZE/2 && Math.abs(c.y - world.y) < CELL_SIZE/2);
                    if (cell) {
                        onInsertCode(`{ x: ${cell.x}, y: ${cell.y} }`);
                        // Visual feedback
                        window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'ui-click' } }));
                        return;
                    }
                }
            }
            return;
        }

        const t = getHitTarget(world.x, world.y, engine.state);

        if (t) {
            if (t.type === 'bot' && 'id' in t) {
                onSelectBot(t.id!);
                if (selectedBotId === t.id) onOpenInspector();
            } else if (t.type === 'manipulator') {
                if (editorUnlocked) {
                    onToggleSensor();
                }
            } else if ('index' in t) {
                onSelectTile(t.type as any, t.index);
            }
        }
    };
    const handleMouseLeave = () => { setIsDragging(false); setCursorStyle('default'); };

    // Sync Fog/Lightning
    // Check global intro flag
    const isIntroComplete = engine.state.flags.introSequenceComplete;
    const isAnimDone = selectedBotId ? (botAnimHistory.has(selectedBotId) || isIntroComplete) : false;

    useEffect(() => {
        // If the persistent flag is set, lightning is always enabled
        if (engine.state.flags.introSequenceComplete) {
            isBotLightningEnabledRef.current = true;
            setLightningEnabled(true);
            setControlsVisible(true);
            return;
        }

        if (selectedBotId && botAnimHistory.has(selectedBotId)) {
            isBotLightningEnabledRef.current = true;
            setLightningEnabled(true);
            setControlsVisible(true);
        } else {
            isBotLightningEnabledRef.current = false;
            setLightningEnabled(false);
            setControlsVisible(false);
        }
    }, [selectedBotId, botAnimHistory, engine.state.flags.introSequenceComplete]);

    // MAIN GAME LOOP
    useEffect(() => {
        const canvas = canvasRef.current; if (!canvas) return;
        const ctx = canvas.getContext('2d'); if (!ctx) return;
        const render = () => {
            if (!engine.state.paused) engine.update(manipulatorCode);
            const s = engine.state;
            const hasFuel = s.fuel > 0;
            const now = Date.now();

            // Lighting State Logic
            if (hasFuel) {
                if (lightStateRef.current === 'OFF') {
                    lightStateRef.current = 'IGNITING';
                    ignitionTimerRef.current = now + 1500;
                    window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'power-up' } }));
                }
            } else {
                if (lightStateRef.current !== 'OFF') {
                    lightStateRef.current = 'OFF';
                    window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'power-down' } }));
                }
            }

            // Calculate Light Value
            if (lightStateRef.current === 'ON') lightValueRef.current = 1.0;
            else if (lightStateRef.current === 'IGNITING') {
                if (now > ignitionTimerRef.current) { lightStateRef.current = 'ON'; lightValueRef.current = 1.0; } 
                else {
                    const duration = 1500; const elapsed = duration - (ignitionTimerRef.current - now); const progress = elapsed / duration;
                    if (progress < 0.3) lightValueRef.current = 0.2 + (Math.sin(elapsed * 0.02) * 0.1);
                    else if (progress < 0.5) lightValueRef.current = 0.8;
                    else if (progress < 0.6) lightValueRef.current = 0.1; 
                    else if (progress < 0.8) lightValueRef.current = 0.3 + (Math.random() * 0.4);
                    else lightValueRef.current = 0.7 + ((progress - 0.8) / 0.2) * 0.3;
                }
            } else { lightValueRef.current = 0.0; }

            const pulse = (Math.sin(Date.now() / 200) + 1) / 2;

            if (canvas.width !== viewSize.w || canvas.height !== viewSize.h) { canvas.width = viewSize.w; canvas.height = viewSize.h; }
            
            // --- DRAWING ---
            ctx.save(); 
            ctx.fillStyle = '#090e19'; ctx.fillRect(0, 0, viewSize.w, viewSize.h);
            ctx.translate(viewSize.w / 2, viewSize.h / 2); ctx.scale(zoom, zoom);
            ctx.translate(-CANVAS_WIDTH / 2 + panOffset.x, -CANVAS_HEIGHT / 2 + panOffset.y);
            
            // Stars
            s.backgroundStars.forEach(st => { ctx.fillStyle = `rgba(255, 255, 255, ${st.opacity})`; ctx.beginPath(); ctx.arc(st.x, st.y, st.size, 0, Math.PI*2); ctx.fill(); });
            
            drawBacking(ctx);
            drawGrids(ctx, s, pulse, hasFuel);
            
            // PASS 1: Buildings (Background)
            drawGridBuildings(ctx, s.bufferGrid, s);
            drawGridBuildings(ctx, s.engineGrid, s);
            drawGridBuildings(ctx, s.hallwayGrid, s);
            drawGridBuildings(ctx, s.storageGrid, s);
            drawGridBuildings(ctx, s.quartersGrid, s);
            drawGridBuildings(ctx, s.labGrid, s);
            drawGridBuildings(ctx, s.miningGrid, s);

            // PASS 2: Items (Foreground) - Fixes Clipping Animation
            drawGridItems(ctx, s.bufferGrid, s);
            drawGridItems(ctx, s.engineGrid, s);
            drawGridItems(ctx, s.hallwayGrid, s);
            drawGridItems(ctx, s.storageGrid, s);
            drawGridItems(ctx, s.quartersGrid, s);
            drawGridItems(ctx, s.labGrid, s);
            drawGridItems(ctx, s.miningGrid, s);

            // Hint Flash
            if (!s.flags.carboniteDelivered) {
                if (Math.floor(Date.now() / 300) % 2 === 0) {
                    s.bufferGrid.forEach(c => {
                        if (c.items.some(i => i.type === ResourceType.CARBONITE)) {
                            ctx.save(); ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2; ctx.shadowColor = '#3b82f6'; ctx.shadowBlur = 10; ctx.strokeRect(c.x - 12, c.y - 12, 24, 24); ctx.restore();
                        }
                    });
                }
            }

            s.resources.forEach(r => drawResourceSprite(ctx, r));
            drawParticles(ctx, s.particles);
            s.doors.forEach(d => drawDoor(ctx, d));
            drawEngines(ctx, s.fuel / s.maxFuel);

            if (!s.flags.storageUnlocked) {
                drawLockedBulkhead(ctx);
                ctx.save(); 
                ctx.fillStyle = '#f59e0b'; 
                ctx.font = 'bold 12px monospace'; 
                ctx.textAlign = 'center'; 
                // Draw text above the hallway (in top sealed area)
                ctx.fillText("RESTRICTED SECTOR", HALLWAY_START_X + HALLWAY_GRID_WIDTH / 2, HALLWAY_START_Y - 20);
                // Draw text below the hallway (in bottom sealed area)
                ctx.fillText("RESTRICTED SECTOR", HALLWAY_START_X + HALLWAY_GRID_WIDTH / 2, HALLWAY_START_Y + HALLWAY_GRID_HEIGHT + 30);
                ctx.restore();
            }

            drawFlashes(ctx, flashRef.current);
            // Prune flashes
            for (let i = flashRef.current.length - 1; i >= 0; i--) {
                flashRef.current[i].life -= 0.05;
                if (flashRef.current[i].life <= 0) flashRef.current.splice(i, 1);
            }

            drawBots(ctx, s.bots, s.fuel, isBotLightningEnabledRef.current);
            
            drawFogOverlay(ctx, s.bots, pulse, s.bufferGrid, s.flags.carboniteHarvested && !s.flags.carboniteDelivered, lightValueRef.current, isBotLightningEnabledRef.current);
            drawShipHull(ctx);
            
            const isBroken = s.manipulator.crashed;
            drawManipulator(ctx, s.manipulator, showSensor && editorUnlocked, !!isBroken);

            ctx.restore(); 
            reqIdRef.current = requestAnimationFrame(render);
        };
        reqIdRef.current = requestAnimationFrame(render);
        return () => { if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current); };
    }, [engine, manipulatorCode, showSensor, zoom, viewSize, panOffset, paused, lightningEnabled, editorUnlocked]);

    // HUD Logic
    const selectedBot = selectedBotId ? engine.state.bots.find(b => b.id === selectedBotId) : null;
    
    // Always show HUD if a bot is selected and visible
    const shouldShowHUD = isHUDVisible && selectedBot;
    const shouldShowControls = editorUnlocked || controlsVisible;

    // --- TUTORIAL ANCHOR POSITIONING ---
    // Helper to calculate CSS position from Game World Coords
    const getScreenPos = (worldX: number, worldY: number) => {
        const transX = worldX - (CANVAS_WIDTH / 2) + panOffset.x;
        const transY = worldY - (CANVAS_HEIGHT / 2) + panOffset.y;
        const scaledX = transX * zoom;
        const scaledY = transY * zoom;
        const finalX = scaledX + (viewSize.w / 2);
        const finalY = scaledY + (viewSize.h / 2);
        return { top: finalY, left: finalX };
    };

    // Find Bot Beta
    const botBeta = engine.state.bots.find(b => b.id === 'bot-beta');
    const chestCell = engine.state.quartersGrid.find(c => c.items.some(i => i.id === 'manuscript-chest'));
    
    const botBetaPos = botBeta ? getScreenPos(botBeta.pos.x, botBeta.pos.y) : { top: 0, left: 0 };
    const chestPos = chestCell ? getScreenPos(chestCell.x, chestCell.y) : { top: 0, left: 0 };
    
    // Buffer Anchor (Top-Left of Buffer)
    const bufferTopLeft = getScreenPos(BUFFER_START_X, BUFFER_START_Y);

    return (
        <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-slate-950">
            {/* Tutorial Anchors (Invisible targets for overlay) */}
            <div 
                id="loc-buffer" 
                className="absolute pointer-events-none"
                style={{ 
                    top: bufferTopLeft.top, 
                    left: bufferTopLeft.left,
                    width: BUFFER_GRID_WIDTH * zoom,
                    height: BUFFER_GRID_HEIGHT * zoom 
                }} 
            />
            {botBeta && (
                <div 
                    id="loc-bot-beta" 
                    className="absolute w-8 h-8 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ top: botBetaPos.top, left: botBetaPos.left }} 
                />
            )}
            {chestCell && (
                <div 
                    id="loc-chest" 
                    className="absolute w-8 h-8 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ top: chestPos.top, left: chestPos.left }} 
                />
            )}

            <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} className="block touch-none" style={{ cursor: cursorStyle }} />
            {paused && <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"><div className="bg-black/60 backdrop-blur text-white px-8 py-4 rounded-lg border border-white/10 shadow-2xl animate-pulse text-center"><div className="text-2xl font-bold tracking-widest uppercase">System Paused</div><div className="text-xs text-slate-400 mt-1">Click RESUME to continue</div></div></div>}
            
            {/* MANUAL CONTROL HUD */}
            {shouldShowHUD && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none transition-all duration-500 ease-out">
                    <div className="bg-slate-900/90 backdrop-blur border border-slate-700 p-4 rounded-xl shadow-2xl flex items-center gap-6 animate-slide-in pointer-events-auto relative">
                        
                        {/* Bot Info / Terminal */}
                        {(!editorUnlocked || !isIntroComplete) && (
                            <div className="flex flex-col items-start border-r border-slate-700 pr-6 gap-2">
                                <BotTerminalDisplay 
                                    logs={selectedBot.logs}
                                    key={selectedBot.id}
                                    instant={isAnimDone}
                                    corrupted={false}
                                    onMount={() => {
                                        // Only reset lightning if we haven't completed the intro sequence globally
                                        if (!isAnimDone && !isIntroComplete) {
                                            isBotLightningEnabledRef.current = false;
                                            setLightningEnabled(false);
                                            setControlsVisible(false);
                                        }
                                    }}
                                    onStep={(step) => {
                                        if (step === 1) { // Lightning Control
                                            isBotLightningEnabledRef.current = true;
                                            setLightningEnabled(true);
                                        }
                                        if (step === 2) { // Manual Control
                                            setControlsVisible(true);
                                            if (selectedBotId) {
                                                 setBotAnimHistory(prev => new Set(prev).add(selectedBotId));
                                                 // Mark intro as complete persistently
                                                 if (!engine.state.flags.introSequenceComplete) {
                                                     engine.state.flags.introSequenceComplete = true;
                                                     engine.saveGame();
                                                 }
                                            }
                                        }
                                    }}
                                />
                            </div>
                        )}

                        {shouldShowControls && (
                            <ManualControls engine={engine} selectedBotId={selectedBot.id} />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default GameCanvas;
