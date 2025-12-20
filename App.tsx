
import React, { useState, useEffect, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import CodeEditor from './components/CodeEditor';
import Console from './components/Console';
import GameModals from './components/GameModals';
import MainMenu from './components/MainMenu';
import { GameEngine } from './services/GameEngine';
import { audioManager } from './services/AudioManager';
import { LogEntry, Bot, ModalType, Manipulator, Toast } from './types';
import { MAX_FUEL_CAPACITY, CANVAS_WIDTH, CANVAS_HEIGHT } from './constants';

const App: React.FC = () => {
  const engineRef = useRef<GameEngine>(new GameEngine());
  
  // Game State
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING'>('MENU');
  
  const [credits, setCredits] = useState(0);
  const [fuel, setFuel] = useState(MAX_FUEL_CAPACITY);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [bots, setBots] = useState<Bot[]>([]);
  const [manipulator, setManipulator] = useState<Manipulator>(engineRef.current.state.manipulator);
  const [manipulatorCode, setManipulatorCode] = useState(engineRef.current.state.manipulatorCode);
  const [globalCode, setGlobalCode] = useState(engineRef.current.state.globalCode);
  const [bufferStackLevel, setBufferStackLevel] = useState(0);
  const [showTutorialBasics, setShowTutorialBasics] = useState(false);
  const [firstBotFound, setFirstBotFound] = useState(false);
  
  // Canvas State (Lifted)
  const [zoom, setZoom] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: -384, y: 0 }); // Default centered view
  
  const [showSensor, setShowSensor] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pauseRequested, setPauseRequested] = useState(false);

  // Audio State
  const [volumeSettings, setVolumeSettings] = useState({ music: 0.5, sfx: 0.5 });

  const [activeTab, setActiveTab] = useState<string>('manipulator');

  const [modalType, setModalType] = useState<ModalType>('NONE');
  const [selectedStorageIndex, setSelectedStorageIndex] = useState<number | null>(null);
  const [selectedGridType, setSelectedGridType] = useState<'buffer'|'engine'|'hallway'|'storage'>('buffer');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);

  const [editorWidth, setEditorWidth] = useState(450); 
  const [isResizing, setIsResizing] = useState(false);
  
  const [activeToast, setActiveToast] = useState<Toast | null>(null);

  // Track pause state before opening menu to restore correctly
  const wasPausedBeforeMenuRef = useRef(false);

  useEffect(() => {
    const engine = engineRef.current;
    
    // Initial sync
    setCredits(engine.state.credits);
    setFuel(engine.state.fuel);
    setBots([...engine.state.bots]);
    setManipulatorCode(engine.state.manipulatorCode);
    setGlobalCode(engine.state.globalCode);
    setManipulator({...engine.state.manipulator});
    setBufferStackLevel(engine.state.bufferStackLevel);
    setPaused(engine.state.paused);
    setShowTutorialBasics(engine.state.flags.showTutorialBasics);
    setFirstBotFound(engine.state.flags.firstBotFound);
    
    // Pause initially if in menu
    engine.setPaused(true);

    engine.setLogCallback((newLogs) => setLogs([...newLogs]));
    engine.setCreditsCallback((newCredits) => {
       setCredits(newCredits);
       setManipulator({...engine.state.manipulator});
    });
    
    engine.setModalCallback((type) => {
        setModalType(type);
    });
    
    engine.setPausedChangeCallback((isPaused) => {
        setPaused(isPaused);
        setPauseRequested(false);
    });
    
    engine.setToastCallback((toast) => {
        setActiveToast(toast);
        // Auto dismiss after 8 seconds
        setTimeout(() => {
            setActiveToast(current => (current?.id === toast.id ? null : current));
        }, 8000);
    });
    
    const syncInterval = setInterval(() => {
        setFuel(engine.state.fuel);
        setBots([...engine.state.bots]);
        setManipulator({...engine.state.manipulator});
        setBufferStackLevel(engine.state.bufferStackLevel);
        setShowTutorialBasics(engine.state.flags.showTutorialBasics);
        setFirstBotFound(engine.state.flags.firstBotFound);
        if (engine.state.manipulatorCode !== manipulatorCode) {
            setManipulatorCode(engine.state.manipulatorCode);
        }
    }, 500);
    return () => clearInterval(syncInterval);
  }, [manipulatorCode]); 

  // Initialize Audio
  useEffect(() => {
      audioManager.setMusicVolume(volumeSettings.music);
      audioManager.setSfxVolume(volumeSettings.sfx);
      audioManager.playMusic(); // Will fail silently until user interaction
  }, [volumeSettings]);

  // Handle SFX Trigger events from GameEngine
  useEffect(() => {
      const handleSfx = (e: any) => {
          const { id, x, y } = e.detail;
          
          // Calculate Spatial Volume
          // Center of camera in world space
          const camCenterX = -panOffset.x + (CANVAS_WIDTH / 2); // Approximate center based on pan logic
          const camCenterY = -panOffset.y + (CANVAS_HEIGHT / 2);
          
          const dx = x - camCenterX;
          const dy = y - camCenterY;
          const dist = Math.sqrt(dx*dx + dy*dy);
          
          // Max audible distance (e.g. 1000 pixels)
          const maxDist = 1200; 
          
          // Louder when zoomed in? User said "zoomed out it's less loud"
          // So volume scales with Zoom factor directly
          let vol = Math.max(0, 1 - (dist / maxDist));
          
          // Combine with Zoom factor (capped at 1.5x boost for high zoom)
          vol = vol * Math.min(1.5, zoom); 
          
          audioManager.playSfx(id, vol);
      };

      window.addEventListener('sfx-trigger', handleSfx);
      return () => window.removeEventListener('sfx-trigger', handleSfx);
  }, [panOffset, zoom]);

  // Handlers for Pause Menu Logic
  const openPauseMenu = () => {
      wasPausedBeforeMenuRef.current = engineRef.current.state.paused;
      engineRef.current.setPaused(true);
      setModalType('PAUSE_MENU');
  };

  const closePauseMenu = () => {
      // Restore previous state. If it was paused, keep paused. If running, resume.
      engineRef.current.setPaused(wasPausedBeforeMenuRef.current);
      setModalType('NONE');
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (gameState !== 'PLAYING') return;

          // Ignore if user is typing in the code editor
          const tag = (e.target as HTMLElement).tagName;
          if (tag === 'TEXTAREA' || tag === 'INPUT') return;

          // Space trigger removed to prevent conflicts
          
          if (e.code === 'Escape') {
              if (modalType === 'NONE') {
                  openPauseMenu();
              } else if (modalType === 'PAUSE_MENU') {
                  closePauseMenu();
              } else if (modalType === 'SETTINGS') {
                  // Go back to pause menu or close depending on context
                  // For simplicity, close settings
                  setModalType('NONE'); 
                  // If we were in pause menu, maybe go back there? 
                  // But standard UX often just closes.
                  // Since we usually access settings from Pause Menu, lets assume we want to stay paused?
                  // Let's just restore previous state via closePauseMenu logic if we want to resume
              } else {
                  // If another modal is open, close it (e.g. Inspector)
                  setModalType('NONE');
              }
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, modalType, paused]);

  useEffect(() => {
     const handleUpgradeEvent = (e: any) => {
        const id = e.detail?.id;
        if (id) {
           engineRef.current.upgradeBot(id);
           setBots([...engineRef.current.state.bots]);
        }
     };

     const handleSetBotLoop = (e: any) => {
         const { id, loop } = e.detail;
         engineRef.current.setBotLoop(id, loop);
         setBots([...engineRef.current.state.bots]);
     };

     const handleTriggerBotRun = (e: any) => {
         const { id } = e.detail;
         engineRef.current.triggerBotExecution(id);
         setBots([...engineRef.current.state.bots]);
     };

     const handleBotDiscovered = (e: any) => {
         const id = e.detail?.id;
         setBots([...engineRef.current.state.bots]);
         if (id) {
             setActiveTab(id);
         }
     }

     window.addEventListener('upgrade-bot', handleUpgradeEvent);
     window.addEventListener('set-bot-loop', handleSetBotLoop);
     window.addEventListener('trigger-bot-run', handleTriggerBotRun);
     window.addEventListener('bot-discovered', handleBotDiscovered);

     return () => {
         window.removeEventListener('upgrade-bot', handleUpgradeEvent);
         window.removeEventListener('set-bot-loop', handleSetBotLoop);
         window.removeEventListener('trigger-bot-run', handleTriggerBotRun);
         window.removeEventListener('bot-discovered', handleBotDiscovered);
     };
  }, []);

  const handleUpdateManipulator = (code: string) => {
    setManipulatorCode(code);
    engineRef.current.updateManipulatorCode(code);
    engineRef.current['log']('System', 'Manipulator code updated.');
  };

  const handleUpdateGlobal = (code: string) => {
    setGlobalCode(code);
    engineRef.current.updateGlobalCode(code);
    engineRef.current['log']('System', 'Global Shared Library updated.');
  };

  const handleUpdateBot = (botId: string, code: string) => {
    engineRef.current.updateBotCode(botId, code);
    engineRef.current['log']('System', `Bot code updated.`);
    setBots([...engineRef.current.state.bots]);
  };

  const handleRenameBot = (botId: string, newName: string) => {
    engineRef.current.renameBot(botId, newName);
    setBots([...engineRef.current.state.bots]);
  }

  const handleRunSelectedBot = (botId: string, code: string) => {
     engineRef.current.runBotWithOverrides(botId, code);
  };

  const handleUpgradeManipulator = (type: 'RANGE' | 'SPEED') => {
      engineRef.current.upgradeManipulator(type);
      setManipulator({...engineRef.current.state.manipulator}); 
  };

  const handleUpgradeBuffer = (type: 'STACK') => {
      engineRef.current.upgradeBuffer(type);
      setBufferStackLevel(engineRef.current.state.bufferStackLevel);
  };

  const handleWheel = (e: React.WheelEvent) => {
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom(z => Math.max(0.5, Math.min(3.0, z + delta)));
  };

  const togglePause = () => {
    if (paused) {
        setPaused(false);
        engineRef.current.setPaused(false);
    } else {
        setPauseRequested(true);
        engineRef.current.setPaused(true);
    }
  };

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
      
      if (newWidth > minW && newWidth < maxW) {
        setEditorWidth(newWidth);
      }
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

  // --- Main Menu Logic ---
  
  const handleNewGame = () => {
      engineRef.current.resetState();
      
      // Force sync local state
      const s = engineRef.current.state;
      setCredits(s.credits);
      setFuel(s.fuel);
      setBots([...s.bots]);
      setManipulator({...s.manipulator});
      setManipulatorCode(s.manipulatorCode);
      setGlobalCode(s.globalCode);
      setBufferStackLevel(s.bufferStackLevel);
      setFirstBotFound(s.flags.firstBotFound);
      
      setGameState('PLAYING');
      setModalType('WELCOME');
      engineRef.current.setPaused(true); // Always start paused as requested
  };

  const handleContinue = () => {
      setGameState('PLAYING');
      
      // If tutorial incomplete, show welcome modal
      if (!engineRef.current.state.flags.tutorialComplete) {
          setModalType('WELCOME');
      } else {
          engineRef.current.setPaused(true); // Also pause on continue for consistency
      }
  };

  if (gameState === 'MENU') {
      return (
          <>
            <MainMenu 
               onNewGame={handleNewGame} 
               onContinue={handleContinue}
               onSettings={() => setModalType('SETTINGS')}
               hasSave={engineRef.current.hasSave()}
            />
            {modalType === 'SETTINGS' && (
                <GameModals 
                    modalType='SETTINGS'
                    engine={engineRef.current}
                    selectedStorageIndex={null}
                    onClose={() => setModalType('NONE')}
                    onOpenModal={() => {}}
                    volumeSettings={volumeSettings}
                    onVolumeChange={(type, val) => setVolumeSettings(prev => ({...prev, [type]: val}))}
                />
            )}
          </>
      );
  }

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans relative">
      
      {/* TOAST NOTIFICATION OVERLAY */}
      {activeToast && (
          <div className="absolute top-20 right-8 z-[60] animate-slide-in pointer-events-none">
              <div className={`
                  max-w-sm w-full p-4 rounded-lg shadow-2xl border backdrop-blur-md pointer-events-auto flex items-start gap-4
                  ${activeToast.type === 'error' ? 'bg-red-900/80 border-red-500/50' : 
                    activeToast.type === 'mission' ? 'bg-blue-900/80 border-blue-500/50' : 
                    'bg-slate-800/90 border-slate-600'}
              `}>
                  <div className={`text-2xl ${activeToast.type === 'error' ? 'animate-pulse' : ''}`}>
                      {activeToast.type === 'error' ? '⚠️' : activeToast.type === 'mission' ? '🎯' : 'ℹ️'}
                  </div>
                  <div className="flex-1">
                      <h4 className={`font-bold text-sm uppercase tracking-wider mb-1 ${activeToast.type === 'error' ? 'text-red-200' : 'text-blue-200'}`}>
                          {activeToast.title}
                      </h4>
                      <p className="text-sm text-slate-200 leading-snug">
                          {activeToast.message}
                      </p>
                  </div>
                  <button onClick={() => setActiveToast(null)} className="text-slate-400 hover:text-white">✕</button>
              </div>
          </div>
      )}

      {/* LEFT SIDE: GAME CANVAS */}
      <div className="flex-1 relative h-full min-w-0 flex flex-col">
          <div className="flex-1 relative overflow-hidden" onWheel={handleWheel}>
              <GameCanvas 
                 engine={engineRef.current} 
                 manipulatorCode={manipulatorCode} 
                 onToggleSensor={() => setShowSensor(!showSensor)}
                 onSelectBuffer={(idx) => {
                   setSelectedStorageIndex(idx);
                   setSelectedGridType('buffer');
                   setModalType('BUFFER_MANAGE'); 
                 }}
                 onSelectEngine={(idx) => {
                   setSelectedStorageIndex(idx);
                   setSelectedGridType('engine');
                   setModalType('ENGINE_MANAGE');
                 }}
                 onSelectTile={(type, idx) => {
                     setSelectedStorageIndex(idx);
                     setSelectedGridType(type);
                     if (type === 'engine') setModalType('ENGINE_MANAGE');
                     else setModalType('BUFFER_MANAGE'); 
                 }}
                 onSelectBot={(id) => {
                   setSelectedBotId(id);
                   setModalType('BOT_INSPECT');
                 }}
                 showSensor={showSensor}
                 zoom={zoom}
                 paused={paused}
                 panOffset={panOffset}
                 onPanChange={setPanOffset}
               />

               {/* UI OVERLAY ON GAME CANVAS */}
               <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none z-10">
                  <div className="pointer-events-auto">
                    <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 tracking-tighter shadow-cyan-500/50 drop-shadow-lg select-none">
                      NO CREW FOUND
                    </h1>
                    <p className="text-xs text-slate-400 select-none">Modular Automation Ship</p>
                  </div>
                  
                  <div className="flex gap-4 items-start pointer-events-auto transition-all duration-75">
                     <div className="bg-slate-900/90 border border-slate-700 p-1 rounded flex gap-1 h-fit">
                        <button onClick={() => setZoom(Math.max(0.5, zoom - 0.1))} className="px-2 hover:bg-slate-700 text-slate-300">-</button>
                        <span className="text-xs text-slate-400 flex items-center select-none">{Math.round(zoom * 100)}%</span>
                        <button onClick={() => setZoom(Math.min(3.0, zoom + 0.1))} className="px-2 hover:bg-slate-700 text-slate-300">+</button>
                     </div>

                     <div className="bg-slate-900/90 border border-slate-700 p-1 rounded flex gap-1 h-fit items-center">
                         <button 
                           onClick={togglePause} 
                           className={`px-3 py-1 text-xs rounded font-bold min-w-[80px] ${
                              paused 
                                ? 'bg-yellow-600 text-white' 
                                : pauseRequested 
                                   ? 'bg-yellow-900 text-yellow-200 animate-pulse' 
                                   : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                           }`}
                         >
                           {paused ? 'RESUME' : pauseRequested ? 'PAUSING...' : 'PAUSE'}
                         </button>
                     </div>

                     <div className="bg-slate-900/95 backdrop-blur border border-slate-700 rounded-lg shadow-lg shadow-purple-900/20 w-64 overflow-hidden">
                        <div className="flex border-b border-slate-700">
                          <div className="flex-1 py-2 text-xs font-bold bg-slate-800 text-cyan-400 text-center select-none">
                            SYSTEMS
                          </div>
                        </div>
                        
                        <div className="p-3">
                             <div className="space-y-3">
                                <div className="flex justify-between items-center">
                                   <span className="text-xs text-slate-400 uppercase select-none">Credits</span>
                                   <span className="text-xl font-mono text-yellow-400">{credits.toLocaleString()} ₡</span>
                                </div>
                                
                                <div>
                                   <div className="flex justify-between text-xs mb-1">
                                     <span className="text-slate-400 uppercase select-none">Engine Fuel</span>
                                     <span className={fuel < 500 ? 'text-red-500 animate-pulse' : 'text-slate-300'}>
                                       {Math.round(fuel)} / {MAX_FUEL_CAPACITY}
                                     </span>
                                   </div>
                                   <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full transition-all duration-500 ${fuel < 500 ? 'bg-red-500' : 'bg-orange-500'}`} 
                                        style={{ width: `${(fuel / MAX_FUEL_CAPACITY) * 100}%` }}
                                      />
                                   </div>
                                   <p className="text-[10px] text-slate-500 mt-1 select-none">
                                     Drift Speed: {fuel > 0 ? '100%' : '10% (CRITICAL)'}
                                   </p>
                                </div>
                             </div>
                        </div>
                     </div>
                  </div>
              </div>
          </div>
      </div>

      {/* RESIZER */}
      <div 
        className="w-1 h-full cursor-col-resize bg-slate-800 hover:bg-space-accent hover:w-1 transition-colors flex flex-col justify-center items-center z-40"
        onMouseDown={startResizing}
      />

      {/* RIGHT SIDE: EDITOR PANEL */}
      <div 
        className="flex flex-col h-full bg-slate-900 border-l border-slate-700"
        style={{ width: editorWidth }}
      >
           <div className="flex-1 overflow-hidden relative">
              <CodeEditor 
                bots={bots}
                manipulator={manipulator}
                credits={credits}
                bufferStackLevel={bufferStackLevel}
                manipulatorCode={manipulatorCode}
                globalCode={globalCode}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onUpdateManipulator={handleUpdateManipulator}
                onUpdateGlobal={handleUpdateGlobal}
                onUpdateBot={handleUpdateBot}
                onRenameBot={handleRenameBot}
                onBuyBot={() => {
                   engineRef.current.buyBot();
                   setBots([...engineRef.current.state.bots]);
                }}
                onUpgradeManipulator={handleUpgradeManipulator}
                onUpgradeBuffer={handleUpgradeBuffer}
                onToggleBotActive={(id) => {
                   engineRef.current.toggleBotActive(id);
                   setBots([...engineRef.current.state.bots]);
                }}
                onRunSelectedBot={handleRunSelectedBot}
                onOpenAcademy={() => {
                    window.dispatchEvent(new CustomEvent('open-docs', { detail: { category: showTutorialBasics ? 'ACADEMY' : undefined } }));
                }}
                showTutorialBasics={showTutorialBasics}
                firstBotFound={firstBotFound}
                editorWidth={editorWidth}
              />
           </div>
           
           <div className="flex-shrink-0">
             <Console logs={logs} onClear={() => engineRef.current.clearLogs()} />
           </div>
      </div>

      {/* GLOBAL MODALS (Overlay Everything) */}
      <GameModals 
        modalType={modalType}
        engine={engineRef.current}
        selectedStorageIndex={selectedStorageIndex}
        selectedGridType={selectedGridType}
        selectedBotId={selectedBotId}
        onClose={() => setModalType('NONE')}
        onOpenModal={(type) => setModalType(type)}
        onResume={closePauseMenu}
        volumeSettings={volumeSettings}
        onVolumeChange={(type, val) => setVolumeSettings(prev => ({...prev, [type]: val}))}
      />

    </div>
  );
};

export default App;
