
import React, { useRef, useEffect, useState } from 'react';
import { GameEngine } from '../services/GameEngine';
import { GameState, ResourceType, Resource, Particle, GridCell, Bot } from '../types';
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
    STORAGE_GRID_HEIGHT,
    QUARTERS_START_X,
    QUARTERS_START_Y,
    QUARTERS_GRID_WIDTH,
    QUARTERS_GRID_HEIGHT,
    LAB_START_X,
    LAB_START_Y,
    LAB_GRID_WIDTH,
    LAB_GRID_HEIGHT,
    MINING_START_X,
    MINING_START_Y,
    MINING_GRID_WIDTH,
    MINING_GRID_HEIGHT
} from '../constants';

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
    editorUnlocked: boolean; // Prop to know if editor is visible
}

// Mini Component for Terminal Animation
const BotTerminalDisplay: React.FC<{ 
    logs: string[], 
    onStep: (step: number) => void, 
    onMount: () => void, 
    instant: boolean,
    corrupted: boolean,
    onCorruptionComplete?: () => void
}> = ({ logs, onStep, onMount, instant, corrupted, onCorruptionComplete }) => {
    const [lines, setLines] = useState<string[]>([]);
    const [currentLineText, setCurrentLineText] = useState('');
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    
    // Normal Sequence
    const sequence = [
        { text: "> Connection to unit ..... ok", stepIndex: 0 },
        { text: "> Lightning control .... OK", stepIndex: 1 }, // Trigger Light
        { text: "> Manual control ........ ok", stepIndex: 2 }  // Trigger Controls
    ];

    // Corruption Sequence
    const corruptionSequence = [
        { text: "RADIO INTERFERENCE DETECTED...", delay: 50 },
        { text: "MANUAL CONTROL.. LOST..", delay: 800 },
        { text: "ENABLING AUTOMATION PROTOCOL ...", delay: 1000 },
        { text: "\\/-", delay: 1500 }
    ];

    useEffect(() => {
        if (corrupted) {
            let lineIdx = 0;
            setLines([]);
            setCurrentLineText('');
            
            const runCorruption = () => {
                if (lineIdx >= corruptionSequence.length) {
                    if (onCorruptionComplete) setTimeout(onCorruptionComplete, 500);
                    return;
                }
                const item = corruptionSequence[lineIdx];
                setLines(prev => [...prev, item.text]);
                lineIdx++;
                setTimeout(runCorruption, item.delay);
            };
            
            runCorruption();
            return;
        }

        if (instant) {
            setLines(sequence.map(s => s.text));
            onStep(2); // Final Step
            return;
        }

        onMount();
        
        let mounted = true;
        let lineIdx = 0;
        let charIdx = 0;
        let phase = 'TYPING'; // TYPING | WAITING

        const typeLoop = () => {
             if (!mounted) return;

             if (phase === 'TYPING') {
                 const targetText = sequence[lineIdx].text;
                 if (charIdx < targetText.length) {
                     setCurrentLineText(targetText.substring(0, charIdx + 1));
                     charIdx++;
                     setTimeout(typeLoop, 30); 
                 } else {
                     setLines(prev => [...prev, targetText]);
                     setCurrentLineText('');
                     onStep(sequence[lineIdx].stepIndex);
                     charIdx = 0;
                     lineIdx++;
                     if (lineIdx < sequence.length) {
                         phase = 'WAITING';
                         setTimeout(typeLoop, 500); 
                     }
                 }
             } else if (phase === 'WAITING') {
                 phase = 'TYPING';
                 typeLoop();
             }
        };

        typeLoop();

        return () => { 
            mounted = false;
        };
    }, [instant, corrupted]); // Re-run if corrupted state changes

    // Robust Auto-scroll to bottom
    useEffect(() => {
        requestAnimationFrame(() => {
            if (bottomRef.current) {
                bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
            }
            if (scrollContainerRef.current) {
                scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
            }
        });
    }, [lines, logs, logs.length, currentLineText]); 

    return (
        <div className={`font-mono text-[10px] bg-black/80 rounded p-2 h-24 w-64 overflow-hidden flex flex-col border shadow-inner ${corrupted ? 'border-red-500 text-red-400' : 'border-slate-800 text-green-400'}`}>
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto custom-scrollbar">
                {lines.map((l, i) => <div key={`intro-${i}`} className={`whitespace-nowrap ${corrupted ? 'animate-pulse' : 'opacity-60'}`}>{l}</div>)}
                
                {/* Manual Logs Section (Hidden if corrupted) */}
                {!corrupted && logs.length > 0 && <div className="my-1 border-t border-green-900/50"></div>}
                {!corrupted && logs.map((l, i) => (
                    <div key={`log-${i}`} className="whitespace-nowrap animate-fade-in break-all">
                        {l}
                    </div>
                ))}
                
                {!instant && !corrupted && currentLineText && <div className="whitespace-nowrap">{currentLineText}<span className="animate-pulse">_</span></div>}
                
                {/* Invisible Anchor for scrolling */}
                <div ref={bottomRef} className="w-full h-px"></div>
            </div>
        </div>
    );
};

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
                                                   editorUnlocked
                                               }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const reqIdRef = useRef<number>(0);

    // Track which bots have completed the intro animation
    const [botAnimHistory, setBotAnimHistory] = useState<Set<string>>(new Set());

    // Global visual state for bot "lightning" (Fog of War clearing)
    const isBotLightningEnabledRef = useRef(false);
    
    // UI State for controls visibility
    const [controlsVisible, setControlsVisible] = useState(false);
    
    // Helper state to force re-render when lightning is enabled (if needed for UI, though ref handles canvas)
    const [lightningEnabled, setLightningEnabled] = useState(false);

    // Light Animation State
    const lightStateRef = useRef<'OFF' | 'IGNITING' | 'ON'>('OFF');
    const ignitionTimerRef = useRef(0);
    const lightValueRef = useRef(0);

    const [viewSize, setViewSize] = useState({ w: 1000, h: 800 });
    const [isDragging, setIsDragging] = useState(false);
    const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
    const [wasDrag, setWasDrag] = useState(false);
    const [cursorStyle, setCursorStyle] = useState('default');
    
    // Flash Visual Effects State
    const flashRef = useRef<{ x: number, y: number, life: number, color: string }[]>([]);

    useEffect(() => {
        const handleFlash = (e: any) => {
            const { type, x, y } = e.detail;
            const color = type === 'CARBONITE' ? '#3b82f6' : '#ffffff'; // Blue for Carbonite
            flashRef.current.push({ x, y, life: 1.0, color });
        };
        window.addEventListener('resource-mined', handleFlash);
        return () => window.removeEventListener('resource-mined', handleFlash);
    }, []);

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
        const checkGrid = (grid: GridCell[], type: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining') => {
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
            hit = checkGrid(engine.state.quartersGrid, 'quarters');
            if (hit) return hit;
            hit = checkGrid(engine.state.labGrid, 'lab');
            if (hit) return hit;
            hit = checkGrid(engine.state.miningGrid, 'mining');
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
                if (selectedBotId === t.id) {
                    onOpenInspector();
                }
            } else if (t.type === 'manipulator') {
                onToggleSensor();
            } else if ('index' in t) {
                onSelectTile(t.type as any, t.index);
            }
        }
    };

    const handleMouseLeave = () => { setIsDragging(false); setCursorStyle('default'); };

    // Sync Fog of War state with Bot History
    useEffect(() => {
        if (selectedBotId && botAnimHistory.has(selectedBotId)) {
            isBotLightningEnabledRef.current = true;
            setLightningEnabled(true);
            setControlsVisible(true);
        } else {
            isBotLightningEnabledRef.current = false;
            setLightningEnabled(false);
            setControlsVisible(false);
        }
    }, [selectedBotId, botAnimHistory]);

    useEffect(() => {
        const canvas = canvasRef.current; if (!canvas) return;
        const ctx = canvas.getContext('2d'); if (!ctx) return;
        const render = () => {
            if (!engine.state.paused) engine.update(manipulatorCode);
            const s = engine.state;
            // Bot 0 is the vision source
            const unitBot = s.bots.length > 0 ? s.bots[0] : null;

            // Check ship fuel status for lighting
            const hasFuel = s.fuel > 0;
            const now = Date.now();

            // Lighting State Machine
            if (hasFuel) {
                if (lightStateRef.current === 'OFF') {
                    lightStateRef.current = 'IGNITING';
                    ignitionTimerRef.current = now + 1500; // 1.5s startup sequence
                    window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'power-up', x: SHIP_CENTER_Y, y: SHIP_CENTER_Y } }));
                }
            } else {
                if (lightStateRef.current !== 'OFF') {
                    lightStateRef.current = 'OFF';
                    window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'power-down', x: SHIP_CENTER_Y, y: SHIP_CENTER_Y } }));
                }
            }

            // Calculate Light Value based on State
            if (lightStateRef.current === 'ON') {
                lightValueRef.current = 1.0;
            } else if (lightStateRef.current === 'IGNITING') {
                if (now > ignitionTimerRef.current) {
                    lightStateRef.current = 'ON';
                    lightValueRef.current = 1.0;
                } else {
                    // Smoother Fluorescent Tube Flicker
                    // Sequence: Pulse Up -> Dim -> Flicker -> On
                    const duration = 1500;
                    const elapsed = duration - (ignitionTimerRef.current - now);
                    const progress = elapsed / duration;

                    if (progress < 0.3) {
                        // Initial low hum/glow
                        lightValueRef.current = 0.2 + (Math.sin(elapsed * 0.02) * 0.1);
                    } else if (progress < 0.5) {
                        // First bright flash attempt
                        lightValueRef.current = 0.8;
                    } else if (progress < 0.6) {
                        // Fail, back to dim
                        lightValueRef.current = 0.1; 
                    } else if (progress < 0.8) {
                        // Rapid flicker before stabilization
                        lightValueRef.current = 0.3 + (Math.random() * 0.4);
                    } else {
                        // Ramp up to full
                        lightValueRef.current = 0.7 + ((progress - 0.8) / 0.2) * 0.3;
                    }
                }
            } else {
                lightValueRef.current = 0.0;
            }

            // Global Animation Pulse for Generator
            const pulse = (Math.sin(Date.now() / 200) + 1) / 2; // 0 to 1

            if (canvas.width !== viewSize.w || canvas.height !== viewSize.h) { canvas.width = viewSize.w; canvas.height = viewSize.h; }
            ctx.save(); ctx.fillStyle = '#090e19'; ctx.fillRect(0, 0, viewSize.w, viewSize.h);
            ctx.translate(viewSize.w / 2, viewSize.h / 2); ctx.scale(zoom, zoom);
            ctx.translate(-CANVAS_WIDTH / 2 + panOffset.x, -CANVAS_HEIGHT / 2 + panOffset.y);
            s.backgroundStars.forEach(st => { ctx.fillStyle = `rgba(255, 255, 255, ${st.opacity})`; ctx.beginPath(); ctx.arc(st.x, st.y, st.size, 0, Math.PI*2); ctx.fill(); });
            
            // Draw Rooms Backing
            ctx.fillStyle = '#020617';
            ctx.fillRect(BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT);
            // No Intake Room
            ctx.fillRect(HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT);
            ctx.fillRect(ENGINE_START_X, ENGINE_START_Y, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT);
            // Station Rooms
            ctx.fillRect(STORAGE_START_X, STORAGE_START_Y, STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT);
            ctx.fillRect(QUARTERS_START_X, QUARTERS_START_Y, QUARTERS_GRID_WIDTH, QUARTERS_GRID_HEIGHT);
            ctx.fillRect(LAB_START_X, LAB_START_Y, LAB_GRID_WIDTH, LAB_GRID_HEIGHT);
            ctx.fillRect(MINING_START_X, MINING_START_Y, MINING_GRID_WIDTH, MINING_GRID_HEIGHT);

            // Draw Floors
            const drawGridFloor = (grid: GridCell[], isEngine: boolean) => {
                grid.forEach((c, i) => { 
                    if(c.unlocked) {
                        drawCellFloor(ctx, c, isEngine, isEngine ? s.fuel / s.maxFuel : 0);
                        if(isEngine && i === 1) drawGenerator(ctx, c.x, c.y, pulse, hasFuel);
                    }
                });
            };

            drawGridFloor(s.bufferGrid, false);
            drawGridFloor(s.hallwayGrid, false);
            drawGridFloor(s.storageGrid, false);
            drawGridFloor(s.engineGrid, true);
            // New Rooms
            drawGridFloor(s.quartersGrid, false);
            drawGridFloor(s.labGrid, false);
            drawGridFloor(s.miningGrid, false);

            // Draw Items
            drawGridZone(ctx, s.bufferGrid);
            drawGridZone(ctx, s.engineGrid);
            drawGridZone(ctx, s.hallwayGrid);
            drawGridZone(ctx, s.storageGrid);
            drawGridZone(ctx, s.quartersGrid);
            drawGridZone(ctx, s.labGrid);
            drawGridZone(ctx, s.miningGrid);

            // DELIVERY HINT: Flash Carbonite in Buffer if quest active
            // Modified: Only flash if we haven't delivered yet (Harvested check is implicit or we want hints even before?)
            if (!s.flags.carboniteDelivered) {
                const now = Date.now();
                const flash = Math.floor(now / 300) % 2 === 0;
                if (flash) {
                    s.bufferGrid.forEach(c => {
                        if (c.items.some(i => i.type === ResourceType.CARBONITE)) {
                            ctx.save();
                            ctx.strokeStyle = '#3b82f6';
                            ctx.lineWidth = 2;
                            ctx.shadowColor = '#3b82f6';
                            ctx.shadowBlur = 10;
                            ctx.strokeRect(c.x - 12, c.y - 12, 24, 24);
                            ctx.restore();
                        }
                    });
                }
            }

            s.resources.forEach(r => drawResourceSprite(ctx, r));
            s.particles.forEach(p => { ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); ctx.globalAlpha = 1.0; });

            s.doors.forEach(d => drawDoor(ctx, d));
            drawEngines(ctx, s.fuel / s.maxFuel);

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

            // DRAW FLASHES (On top of floor/items, below units)
            for (let i = flashRef.current.length - 1; i >= 0; i--) {
                const f = flashRef.current[i];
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
                f.life -= 0.05;
                if (f.life <= 0) flashRef.current.splice(i, 1);
            }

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

                // High-Contrast Shadow/Glow
                ctx.shadowBlur = 15;
                ctx.shadowColor = b.active ? b.color : 'rgba(0,0,0,0.8)';

                // Bot Chassis (Circle Base for high contrast)
                // Reduced size to radius 8 (diameter 16) to fit in 24px tile without clipping
                ctx.fillStyle = '#f8fafc'; // Almost White Slate 50
                ctx.beginPath();
                ctx.arc(0, 0, 8, 0, Math.PI * 2); 
                ctx.fill();

                // Tech Core (Octagon inside)
                ctx.shadowBlur = 0;
                ctx.fillStyle = b.active ? b.color : '#334155';
                ctx.beginPath();
                const r = 5; // Reduced from 7
                for (let i = 0; i < 8; i++) {
                    const theta = (i * Math.PI * 2) / 8 - Math.PI/8;
                    ctx.lineTo(Math.cos(theta) * r, Math.sin(theta) * r);
                }
                ctx.closePath();
                ctx.fill();

                // Border/Light Ring - CONTROLLED BY TERMINAL SEQUENCE OR FUEL
                if (isBotLightningEnabledRef.current || hasFuel) {
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.arc(0, 0, 9, 0, Math.PI * 2); // Reduced from 11
                    ctx.stroke();
                }

                // Center Eye
                ctx.fillStyle = b.active ? '#ffffff' : '#94a3b8';
                ctx.beginPath();
                ctx.arc(0, 0, 1.5, 0, Math.PI*2);
                ctx.fill();

                // Cargo Indicator (if holding something)
                if (b.holding && b.holding.length > 0) {
                    const itemType = b.holding[b.holding.length-1].type;
                    ctx.fillStyle = RESOURCE_COLORS[itemType];
                    ctx.strokeStyle = '#000';
                    ctx.lineWidth = 1;
                    // Draw box on back of bot
                    ctx.beginPath();
                    ctx.rect(-7, -3, 3, 6);
                    ctx.fill();
                    ctx.stroke();
                }

                ctx.restore();
            });

            // FOG OF WAR OVERLAY
            drawFogOverlay(ctx, unitBot, pulse, s.bufferGrid, s.flags.carboniteHarvested && !s.flags.carboniteDelivered, lightValueRef.current);

            // DRAW HULL STROKE (On top of fog to maintain outline)
            drawShipHull(ctx);

            // MANIPULATOR (DRAWN LAST TO BE ON TOP OF HULL/WALLS)
            drawManipulator(ctx, s.manipulator, showSensor);

            ctx.restore(); reqIdRef.current = requestAnimationFrame(render);
        };
        reqIdRef.current = requestAnimationFrame(render);
        return () => { if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current); };
    }, [engine, manipulatorCode, showSensor, zoom, viewSize, panOffset, paused, lightningEnabled, editorUnlocked]);

    const drawGenerator = (ctx: CanvasRenderingContext2D, x: number, y: number, pulse: number, hasFuel: boolean) => {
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

    const defineShipPath = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        // Start Nose Tip (Rightmost point)
        ctx.moveTo(SHIP_NOSE_X, SHIP_CENTER_Y);
        
        // 1. Top Edge: Buffer connects directly to Nose
        // Buffer Top Right
        ctx.lineTo(BUFFER_START_X + BUFFER_GRID_WIDTH, BUFFER_START_Y + 10); // Slight angle for nose connection
        ctx.lineTo(BUFFER_START_X + BUFFER_GRID_WIDTH, BUFFER_START_Y);
        // Buffer Top
        ctx.lineTo(BUFFER_START_X, BUFFER_START_Y);
        // Hallway Top (Right side up to Storage)
        ctx.lineTo(STORAGE_START_X + STORAGE_GRID_WIDTH, BUFFER_START_Y);
        
        // 2. Storage Wing (Top Right)
        ctx.lineTo(STORAGE_START_X + STORAGE_GRID_WIDTH, STORAGE_START_Y);
        ctx.lineTo(STORAGE_START_X, STORAGE_START_Y);
        
        // 3. Quarters Wing (Top Left)
        ctx.lineTo(QUARTERS_START_X, QUARTERS_START_Y);
        
        // 4. Engine Connection (Far Left)
        ctx.lineTo(QUARTERS_START_X, HALLWAY_START_Y); // Quarters Bottom Left meets Hallway Top Left
        ctx.lineTo(ENGINE_START_X + ENGINE_GRID_WIDTH, HALLWAY_START_Y);
        ctx.lineTo(ENGINE_START_X + ENGINE_GRID_WIDTH, ENGINE_START_Y);
        ctx.lineTo(ENGINE_START_X, ENGINE_START_Y);
        ctx.lineTo(ENGINE_START_X, ENGINE_START_Y + ENGINE_GRID_HEIGHT);
        ctx.lineTo(ENGINE_START_X + ENGINE_GRID_WIDTH, ENGINE_START_Y + ENGINE_GRID_HEIGHT);
        ctx.lineTo(ENGINE_START_X + ENGINE_GRID_WIDTH, HALLWAY_START_Y + HALLWAY_GRID_HEIGHT);
        
        // 5. Mining Bay (Bottom Left)
        ctx.lineTo(MINING_START_X, HALLWAY_START_Y + HALLWAY_GRID_HEIGHT); // Meet Mining Top Left
        ctx.lineTo(MINING_START_X, MINING_START_Y + MINING_GRID_HEIGHT);
        ctx.lineTo(MINING_START_X + MINING_GRID_WIDTH, MINING_START_Y + MINING_GRID_HEIGHT);
        
        // 6. Lab (Bottom Right)
        ctx.lineTo(LAB_START_X, LAB_START_Y + LAB_GRID_HEIGHT); // Meet Lab Bottom Left
        ctx.lineTo(LAB_START_X + LAB_GRID_WIDTH, LAB_START_Y + LAB_GRID_HEIGHT);
        ctx.lineTo(LAB_START_X + LAB_GRID_WIDTH, HALLWAY_START_Y + HALLWAY_GRID_HEIGHT);
        
        // 7. Back to Buffer Bottom
        ctx.lineTo(BUFFER_START_X, HALLWAY_START_Y + HALLWAY_GRID_HEIGHT); // Meet Hallway Bottom Right
        ctx.lineTo(BUFFER_START_X, BUFFER_START_Y + BUFFER_GRID_HEIGHT);
        ctx.lineTo(BUFFER_START_X + BUFFER_GRID_WIDTH, BUFFER_START_Y + BUFFER_GRID_HEIGHT);
        ctx.lineTo(BUFFER_START_X + BUFFER_GRID_WIDTH, BUFFER_START_Y + BUFFER_GRID_HEIGHT - 10);
        
        // Close at Nose
        ctx.lineTo(SHIP_NOSE_X, SHIP_CENTER_Y);
        ctx.closePath();
    };

    const drawFogOverlay = (ctx: CanvasRenderingContext2D, bot: Bot | null, pulse: number, bufferGrid: GridCell[], showCarbonite: boolean, lightValue: number) => {
        ctx.save();
        // Clip to interior
        defineShipPath(ctx);
        ctx.clip();

        const lights: {x: number, y: number, r: number}[] = [];

        // 1. Bot Light (If active/intro done)
        if (bot && isBotLightningEnabledRef.current) {
            lights.push({
                x: bot.pos.x,
                y: bot.pos.y,
                r: CELL_SIZE * 1.7
            });
        }

        // 2. Generator Light (Dynamic Red Pulse)
        // Center of Generator (Engine Index 1)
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

        // 3. CARBONITE REVEAL (If harvested but not delivered)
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

        // 4. FUEL LIGHTING (FLICKERING ANIMATION)
        // Starts at Generator, expands to fill screen
        if (lightValue > 0.01) {
            // Max radius needs to cover entire canvas width from engine room
            const maxR = CANVAS_WIDTH * 1.5;
            lights.push({
                x: genX,
                y: genY,
                r: lightValue * maxR
            });
        }

        // --- CREATE ONE MASTER FOG MASK ---
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = CANVAS_WIDTH;
        tempCanvas.height = CANVAS_HEIGHT;
        const tempCtx = tempCanvas.getContext('2d')!;

        tempCtx.fillStyle = 'rgba(0, 0, 0, 0.95)';
        tempCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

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

        ctx.drawImage(tempCanvas, 0, 0);

        ctx.restore();
    };

    const drawShipHull = (ctx: CanvasRenderingContext2D) => {
        ctx.save();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 6;
        ctx.lineJoin = 'round';
        defineShipPath(ctx);
        ctx.stroke();
        ctx.restore();
    };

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
        // Now covers Storage + Quarters + Lab + Mining entrances?
        // Let's just block the hallway vertical connections
        const width = STORAGE_GRID_WIDTH + QUARTERS_GRID_WIDTH;
        const dx = QUARTERS_START_X;
        
        ctx.save(); 
        
        // Top Bulkhead (Quarters+Storage)
        const dyTop = HALLWAY_START_Y;
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(dx, dyTop-3, width, 6); 
        ctx.fillStyle = '#000000'; ctx.beginPath();
        for(let i=0; i<width; i+=10) { ctx.moveTo(dx+i,dyTop-3); ctx.lineTo(dx+i+5,dyTop+3); ctx.lineTo(dx+i+10,dyTop+3); ctx.lineTo(dx+i+5,dyTop-3); } ctx.fill();
        
        // Bottom Bulkhead (Mining+Lab)
        const dyBot = HALLWAY_START_Y + HALLWAY_GRID_HEIGHT;
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(dx, dyBot-3, width, 6); 
        ctx.fillStyle = '#000000'; ctx.beginPath();
        for(let i=0; i<width; i+=10) { ctx.moveTo(dx+i,dyBot-3); ctx.lineTo(dx+i+5,dyBot+3); ctx.lineTo(dx+i+10,dyBot+3); ctx.lineTo(dx+i+5,dyBot-3); } ctx.fill();

        ctx.restore();
    };

    const drawDoor = (ctx: CanvasRenderingContext2D, d: any) => {
        ctx.save(); ctx.translate(d.x, d.y);
        
        if (d.vertical) {
            // Horizontal Door (Vertical orientation visually on the wall usually means the door moves vertically or is a thin vertical line? 
            // In 2D top down: Vertical Door = Thin line on X axis that opens up/down?
            // Existing logic: vertical=true -> width=6, height=gridHeight. This is a vertical wall door.
            // Let's stick to the existing drawing logic and trust coordinates.
            const hh = d.height / 2; const oa = d.openFactor * (hh - 2);
            ctx.fillStyle = '#334155'; ctx.fillRect(-3, -hh, 6, d.height); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#475569';
            ctx.fillRect(-2, -hh, 4, hh-oa); ctx.strokeRect(-2, -hh, 4, hh-oa); ctx.fillRect(-2, oa, 4, hh-oa); ctx.strokeRect(-2, oa, 4, hh-oa);
        } else {
            // Horizontal Door (Wide width, Short height)
            const hw = d.width / 2; const oa = d.openFactor * (hw - 2);
            ctx.fillStyle = '#334155'; ctx.fillRect(-hw, -3, d.width, 6); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#475569';
            ctx.fillRect(-hw, -2, hw-oa, 4); ctx.strokeRect(-hw, -2, hw-oa, 4); ctx.fillRect(oa, -2, hw-oa, 4); ctx.strokeRect(oa, -2, hw-oa, 4);
        }
        
        ctx.restore();
    };

    const drawEngines = (ctx: CanvasRenderingContext2D, f: number) => {
        const flicker = (Math.sin(Date.now()/100)*0.2+0.8)*(f>0?f:0.2); ctx.save(); ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.moveTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-15); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-20); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+20); ctx.lineTo(ENGINE_START_X-5, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+15); ctx.fill();
        if (f>0) { ctx.fillStyle = '#f97316'; ctx.shadowBlur = 20; ctx.shadowColor = '#fdba74'; ctx.beginPath(); ctx.moveTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2-10); ctx.lineTo(ENGINE_START_X-25-60*flicker, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2); ctx.lineTo(ENGINE_START_X-25, ENGINE_START_Y+ENGINE_GRID_HEIGHT/2+10); ctx.fill(); } ctx.restore();
    };

    const drawGridZone = (ctx: CanvasRenderingContext2D, grid: GridCell[]) => {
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

    const drawManipulator = (ctx: CanvasRenderingContext2D, man: any, showS: boolean) => {
        ctx.save(); 
        ctx.fillStyle = '#64748b'; 
        ctx.beginPath(); 
        ctx.arc(man.pos.x, man.pos.y, 10, 0, Math.PI*2); 
        ctx.fill(); 
        
        ctx.strokeStyle = '#cbd5e1'; 
        ctx.lineWidth = 6; 
        ctx.beginPath(); 
        ctx.moveTo(man.pos.x, man.pos.y); 
        ctx.lineTo(man.armPos.x, man.armPos.y); 
        ctx.stroke(); 
        
        ctx.translate(man.armPos.x, man.armPos.y); 
        ctx.fillStyle = '#94a3b8'; 
        ctx.fillRect(-6, -6, 12, 12); 
        
        if (man.holding) { 
            ctx.fillStyle = RESOURCE_COLORS[man.holding.type]; 
            ctx.beginPath(); 
            ctx.arc(0, -8, 4, 0, Math.PI*2); 
            ctx.fill(); 
        } 
        ctx.restore();

        // BROKEN STATE SPARKS
        const isBroken = !engine.state.flags.tutorialComplete || man.crashed;
        if (isBroken && Math.random() > 0.8) {
            ctx.save();
            ctx.translate(man.pos.x, man.pos.y);
            ctx.strokeStyle = '#facc15'; // Yellow
            ctx.lineWidth = 2;
            ctx.beginPath();
            const angle = Math.random() * Math.PI * 2;
            const len = Math.random() * 12 + 8;
            ctx.moveTo(0,0);
            ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
            ctx.stroke();
            ctx.restore();
        }

        if (showS) {
            const r = (4.0 + man.rangeLevel * 2) * 24;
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

    // Get selected bot data for HUD
    const selectedBot = selectedBotId ? engine.state.bots.find(b => b.id === selectedBotId) : null;
    const isAnimDone = selectedBotId ? botAnimHistory.has(selectedBotId) : false;

    // CORRUPTION LOGIC
    const isCorruptingRef = useRef(false);
    const [isCorrupting, setIsCorrupting] = useState(false);
    
    // Check if we need to show corruption
    const shouldCorrupt = selectedBot && engine.state.flags.carboniteDelivered && !engine.state.flags.automationStarted;

    useEffect(() => {
        if (shouldCorrupt && !isCorruptingRef.current) {
            isCorruptingRef.current = true;
            setIsCorrupting(true);
        }
    }, [shouldCorrupt]);

    // IF EDITOR IS UNLOCKED, we hide the terminal and force controls to show
    // Hide HUD if automationStarted is true (corruption finished)
    const shouldShowHUD = isHUDVisible && selectedBot && (!engine.state.flags.automationStarted || isCorrupting);
    const shouldShowControls = (editorUnlocked || controlsVisible) && !isCorrupting;

    return (
        <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-slate-950">
            <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} className="block touch-none" style={{ cursor: cursorStyle }} />
            {paused && <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"><div className="bg-black/60 backdrop-blur text-white px-8 py-4 rounded-lg border border-white/10 shadow-2xl animate-pulse text-center"><div className="text-2xl font-bold tracking-widest uppercase">System Paused</div><div className="text-xs text-slate-400 mt-1">Click RESUME to continue</div></div></div>}
            
            {/* MANUAL CONTROL HUD */}
            {shouldShowHUD && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none transition-all duration-500 ease-out">
                    <div className="bg-slate-900/90 backdrop-blur border border-slate-700 p-4 rounded-xl shadow-2xl flex items-center gap-6 animate-slide-in pointer-events-auto relative">
                        
                        {/* Bot Info / Terminal - HIDDEN IF EDITOR UNLOCKED */}
                        {(!editorUnlocked || isCorrupting) && (
                            <div className="flex flex-col items-start border-r border-slate-700 pr-6 gap-2">
                                {/* Animated Terminal Display - Replays when switching bots, unless already done */}
                                <BotTerminalDisplay 
                                    logs={selectedBot.logs}
                                    key={selectedBot.id}
                                    instant={isAnimDone && !isCorrupting}
                                    corrupted={isCorrupting}
                                    onCorruptionComplete={() => {
                                        engine.triggerAutomation(selectedBot.id);
                                        setIsCorrupting(false);
                                        isCorruptingRef.current = false;
                                    }}
                                    onMount={() => {
                                        if (!isAnimDone) {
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
                                            if (selectedBotId) setBotAnimHistory(prev => new Set(prev).add(selectedBotId));
                                        }
                                    }}
                                />
                            </div>
                        )}

                        {/* Controls - Only visible after "Manual control" step OR if Editor is unlocked */}
                        {/* HIDE CONTROLS IF CORRUPTING */}
                        {shouldShowControls && (
                            <div className="flex gap-6 animate-fade-in">
                                {/* D-Pad */}
                                <div className="grid grid-cols-3 gap-1">
                                    <div></div>
                                    <button onMouseDown={() => engine.manualBotMove(selectedBot.id, 'up')} className="w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">▲</button>
                                    <div></div>
                                    <button onMouseDown={() => engine.manualBotMove(selectedBot.id, 'left')} className="w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">◀</button>
                                    <button onMouseDown={() => engine.manualBotMove(selectedBot.id, 'down')} className="w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">▼</button>
                                    <button onMouseDown={() => engine.manualBotMove(selectedBot.id, 'right')} className="w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">▶</button>
                                </div>

                                {/* Actions */}
                                <div className="flex flex-col gap-2 justify-center">
                                    <button onClick={() => engine.manualBotAction(selectedBot.id, 'TAKE')} className="px-3 py-1 bg-green-900/50 hover:bg-green-600 border border-green-800 text-green-200 text-[10px] font-bold rounded uppercase transition-colors">INTERACT</button>
                                    <button onClick={() => engine.manualBotAction(selectedBot.id, 'DROP')} className="px-3 py-1 bg-yellow-900/50 hover:bg-yellow-600 border border-yellow-800 text-yellow-200 text-[10px] font-bold rounded uppercase transition-colors">DROP</button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default GameCanvas;
