
import React, { useState, useEffect } from 'react';
import { GameEngine } from '../services/GameEngine';
import { ModalType, GameState, LogEntry, Bot, Manipulator } from '../types';
import { audioManager } from '../services/AudioManager';
import { CANVAS_WIDTH, CANVAS_HEIGHT, BUFFER_START_X, BUFFER_START_Y, CELL_SIZE } from '../constants';

import GameCanvas from './GameCanvas';
import { CodeEditor } from './CodeEditor/index';
import Console from './Console';
import HUD from './HUD';
import TutorialManager from './TutorialManager';

// Define the subset of state provided by useGameEngine
interface UIState {
    credits: number;
    fuel: number;
    logs: LogEntry[];
    bots: Bot[];
    manipulator: Manipulator;
    manipulatorCode: string;
    globalCode: string;
    bufferStackLevel: number;
    flags: GameState['flags'];
    paused: boolean;
    pauseRequested: boolean;
}

interface GameInterfaceProps {
    engine: GameEngine;
    state: UIState;
    actions: any; // State setters
    onOpenModal: (type: ModalType) => void;
    onSelectStorage: (type: any, index: number) => void;
    onSelectBot: (id: string | null) => void;
    selectedBotId: string | null;
    onEditorReady?: () => void;
}

const GameInterface: React.FC<GameInterfaceProps> = ({ 
    engine, 
    state, 
    actions, 
    onOpenModal, 
    onSelectStorage, 
    onSelectBot,
    selectedBotId,
    onEditorReady
}) => {
    // --- LAYOUT STATE ---
    const [editorWidth, setEditorWidth] = useState(600); 
    const [isResizing, setIsResizing] = useState(false);
    const [activeTab, setActiveTab] = useState<string>('manipulator');
    const [showSensor, setShowSensor] = useState(false);

    const showEditor = state.flags.editorUnlocked;
    
    // Animation Completion state (used by Tutorial to anchor popups correctly after slide-in)
    const [animComplete, setAnimComplete] = useState(false);
    useEffect(() => {
        if (showEditor) {
            const t = setTimeout(() => setAnimComplete(true), 600); // Match CSS duration
            return () => clearTimeout(t);
        } else {
            setAnimComplete(false);
        }
    }, [showEditor]);

    // --- SYNC SELECTION & TABS ---
    // If parent selects a bot (e.g. via discovery event), switch tab to it
    useEffect(() => {
        if (selectedBotId && selectedBotId !== activeTab) {
            setActiveTab(selectedBotId);
        }
    }, [selectedBotId]);

    // Safety: If no bots found yet, force manipulator tab to avoid headless editor state
    useEffect(() => {
        if (!state.flags.firstBotFound && activeTab !== 'manipulator' && activeTab !== 'global') {
            setActiveTab('manipulator');
        }
    }, [state.flags.firstBotFound, activeTab]);

    // --- CAMERA STATE ---
    const initialBotX = BUFFER_START_X + (CELL_SIZE / 2);
    const initialBotY = BUFFER_START_Y + (CELL_SIZE / 2);
    const [zoom, setZoom] = useState(1.5);
    const [panOffset, setPanOffset] = useState({ 
        x: (CANVAS_WIDTH / 2) - initialBotX, 
        y: (CANVAS_HEIGHT / 2) - initialBotY 
    });

   // --- AUDIO LISTENERS (Spatial) ---
    useEffect(() => {
        const lastPlayMap = new Map<string, number>();

        const handleSfx = (e: any) => {
            const { id, x, y, maxDistance = 1200, cooldown = 50 } = e.detail;

            const now = Date.now();
            const lastPlay = lastPlayMap.get(id) || 0;
            if (now - lastPlay < cooldown) return; // Skip if within cooldown
            lastPlayMap.set(id, now);

            // Spatio ensures x and y presented
            let vol = 1;
            if (x && y) {
                // Calculate spatial volume
                const camCenterX = -panOffset.x + CANVAS_WIDTH / 2;
                const camCenterY = -panOffset.y + CANVAS_HEIGHT / 2;
                const dx = x - camCenterX;
                const dy = y - camCenterY;
                const dist = Math.sqrt(dx * dx + dy * dy);

                const spatialCoefficient = 2;

                vol = Math.max(0, 1 - (dist / maxDistance) * spatialCoefficient) * Math.min(1.5, zoom);
            }

            audioManager.playSfx(id, vol);
        };

        const handleSfxStop = (e: any) => {
            const { id } = e.detail;
            audioManager.stopSfx(id);
        };

        window.addEventListener('sfx-trigger', handleSfx);
        window.addEventListener('sfx-stop', handleSfxStop);
        return () => {
            window.removeEventListener('sfx-trigger', handleSfx);
            window.removeEventListener('sfx-stop', handleSfxStop);
        };
    }, [panOffset, zoom]);

    // --- RESIZE LOGIC ---
    const startResizing = () => {
        setIsResizing(true);
        document.body.style.userSelect = 'none'; 
        document.body.style.cursor = 'col-resize';
    };
    const stopResizing = () => {
        setIsResizing(false);
        document.body.style.userSelect = ''; 
        document.body.style.cursor = '';
    };
    const resize = (e: MouseEvent) => {
        if (isResizing) {
            const newWidth = window.innerWidth - e.clientX;
            const minW = 400; 
            const maxW = window.innerWidth * 0.8; 
            if (newWidth > minW && newWidth < maxW) setEditorWidth(newWidth);
        }
    };
    useEffect(() => {
        window.addEventListener('mousemove', resize);
        window.addEventListener('mouseup', stopResizing);
        return () => {
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResizing);
        };
    }, [isResizing]);

    // --- TASK LOGIC ---
    let currentTaskText = "Scanning...";
    let isTaskComplete = false;
    
    // (Logic moved from App.tsx)
    if (state.flags.tutorialComplete && !state.flags.generatorInspected) {
        currentTaskText = "Inspect Red Flashing Light (Engine Room)";
    } else if (state.flags.generatorInspected && !state.flags.carboniteHarvested) {
        currentTaskText = "Fix manipulator code to find and grab carbonite from the space junk flying around";
    } else if (state.flags.carboniteHarvested && !state.flags.carboniteDelivered) {
        // Phase 3a: Harvested, needs first manual drop
        isTaskComplete = false;
        currentTaskText = "Deliver Carbonite to Engine (Use 'Interact' to pick up, move to Engine, 'Drop')";
    } else if (state.flags.carboniteDelivered) {
        // Phase 3b: First drop done. Now we need volume/automation.
        // Triggers once the first piece of fuel hits the engine manually.
        isTaskComplete = state.flags.storageUnlocked;
        currentTaskText = "Need to fuel engine consistently to support high drift speed. Sealed sections will be opened after > 50% of fuel capacity.";
    } else {
        currentTaskText = "Complete Boot Sequence";
    }

    // --- HANDLERS ---
    const togglePause = () => {
        if (state.paused) engine.setPaused(false);
        else engine.setPaused(true);
    };

    // HUD Logic
    const selectedBot = selectedBotId ? state.bots.find(b => b.id === selectedBotId) : null;
    
    // Always show HUD if a bot is selected and visible
    const shouldShowHUD = selectedBot !== null;

    // EDITOR VISIBILITY
    // We control width via CSS. The component is always rendered if unlocked to ensure state persistence and readiness.
    const currentEditorWidth = showEditor ? editorWidth : 0;

    return (
        <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans relative">
            <TutorialManager 
                engine={engine} 
                state={state} 
                actions={actions} 
                activeTab={activeTab} 
                isAnimationComplete={animComplete}
            />
            
            {/* LEFT: CANVAS */}
            <div className="flex-1 relative h-full min-w-0 flex flex-col" id="game-canvas-container">
                <div className="flex-1 relative overflow-hidden" onWheel={(e) => {
                    const delta = e.deltaY > 0 ? -0.1 : 0.1;
                    setZoom(z => Math.max(0.5, Math.min(3.0, z + delta)));
                }}>
                    <GameCanvas 
                        engine={engine} 
                        manipulatorCode={state.manipulatorCode} 
                        onToggleSensor={() => setShowSensor(!showSensor)}
                        onSelectBuffer={(idx) => onSelectStorage('buffer', idx)}
                        onSelectEngine={(idx) => onSelectStorage('engine', idx)}
                        onSelectTile={(type, idx) => onSelectStorage(type, idx)}
                        onSelectBot={(id) => {
                            onSelectBot(id);
                            // Note: setActiveTab is handled by the useEffect above monitoring selectedBotId
                        }}
                        onOpenInspector={() => onOpenModal('BOT_INSPECT')}
                        showSensor={showSensor || activeTab === 'manipulator'}
                        zoom={zoom}
                        paused={state.paused}
                        panOffset={panOffset}
                        onPanChange={setPanOffset}
                        selectedBotId={selectedBotId}
                        isHUDVisible={shouldShowHUD}
                        editorUnlocked={state.flags.editorUnlocked}
                    />

                    <HUD 
                        credits={state.credits}
                        fuel={state.fuel}
                        zoom={zoom}
                        setZoom={setZoom}
                        paused={state.paused}
                        pauseRequested={state.pauseRequested}
                        togglePause={togglePause}
                        currentTaskText={currentTaskText}
                        isTaskComplete={isTaskComplete}
                    />
                </div>
            </div>

            {/* RESIZER */}
            {state.flags.editorUnlocked && (
                <div 
                    className="w-1 h-full cursor-col-resize bg-slate-800 hover:bg-space-accent hover:w-1 transition-colors flex flex-col justify-center items-center z-40"
                    onMouseDown={startResizing}
                />
            )}

            {/* RIGHT: EDITOR */}
            <div 
                className={`flex flex-col h-full bg-slate-900 border-l border-slate-700 overflow-hidden ${!isResizing ? 'transition-[width] duration-500 ease-out' : ''}`}
                style={{ width: currentEditorWidth }}
            >
                {/* 
                    We render the CodeEditor component immediately if unlocked.
                    Because App.tsx now mounts GameInterface behind the loading screen,
                    Monaco has time to initialize and stabilize before being revealed to the user.
                */}
                {showEditor && (
                    <>
                        <div className="flex-1 overflow-hidden relative">
                            <CodeEditor 
                                bots={state.bots}
                                manipulator={state.manipulator}
                                credits={state.credits}
                                bufferStackLevel={state.bufferStackLevel}
                                manipulatorCode={state.manipulatorCode}
                                globalCode={state.globalCode}
                                activeTab={activeTab}
                                onTabChange={(id) => {
                                    setActiveTab(id);
                                    if (id !== 'manipulator' && id !== 'global') {
                                        onSelectBot(id);
                                    }
                                }}
                                onUpdateManipulator={(c) => { actions.setManipulatorCode(c); engine.updateManipulatorCode(c); engine['log']('System', 'Manipulator updated.'); }}
                                onUpdateGlobal={(c) => { actions.setGlobalCode(c); engine.updateGlobalCode(c); engine['log']('System', 'Global Lib updated.'); }}
                                onUpdateBot={(id, c) => { engine.updateBotCode(id, c); engine['log']('System', 'Bot code updated.'); actions.setBots([...engine.state.bots]); }}
                                
                                onUpdateManipulatorDraft={(c) => engine.updateManipulatorDraft(c)}
                                onUpdateGlobalDraft={(c) => engine.updateGlobalDraft(c)}
                                onUpdateBotDraft={(id, c) => engine.updateBotDraft(id, c)}
                                
                                onRenameBot={(id, n) => { engine.renameBot(id, n); actions.setBots([...engine.state.bots]); }}
                                onBuyBot={() => { engine.buyBot(); actions.setBots([...engine.state.bots]); }}
                                onUpgradeManipulator={(t) => { engine.upgradeManipulator(t); actions.setManipulator({...engine.state.manipulator}); actions.setCredits(engine.state.credits); }}
                                onUpgradeBuffer={(t) => { engine.upgradeBuffer(t); actions.setBufferStackLevel(engine.state.bufferStackLevel); actions.setCredits(engine.state.credits); }}
                                onToggleBotActive={(id) => { engine.toggleBotActive(id); actions.setBots([...engine.state.bots]); }}
                                onToggleBotLoop={(id, loop) => { engine.setBotLoop(id, loop); actions.setBots([...engine.state.bots]); }}
                                onTriggerBot={(id) => { engine.triggerBotExecution(id); actions.setBots([...engine.state.bots]); }}
                                onRunSelectedBot={(id, c) => engine.runBotWithOverrides(id, c)}
                                onForceHaltBot={(id) => { engine.hardStopBot(id); actions.setBots([...engine.state.bots]); }}
                                onOpenAcademy={() => window.dispatchEvent(new CustomEvent('open-docs', { detail: { category: state.flags.showTutorialBasics ? 'ACADEMY' : undefined } }))}
                                showTutorialBasics={state.flags.showTutorialBasics}
                                firstBotFound={state.flags.firstBotFound}
                                manuscriptFound={state.flags.manuscriptFound}
                                editorWidth={editorWidth}
                                onToggleBotRollback={(id) => { engine.setBotRollback(id, !engine.state.bots.find(b => b.id === id)?.rollback); actions.setBots([...engine.state.bots]); }}
                                onReady={onEditorReady}
                                
                                manipulatorDraftCode={engine.state.manipulatorDraftCode}
                                globalDraftCode={engine.state.globalDraftCode}
                            />
                        </div>
                        
                        <div className="flex-shrink-0">
                            <Console logs={state.logs} onClear={() => engine.clearLogs()} />
                        </div>
                    </>
                )}
            </div>

        </div>
    );
};

export default GameInterface;
