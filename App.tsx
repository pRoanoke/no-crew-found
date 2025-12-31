
import React, { useState, useEffect, useRef } from 'react';
import MainMenu from './components/MainMenu';
import GameModals from './components/GameModals';
import GameInterface from './components/GameInterface';
import { useGameEngine } from './hooks/useGameEngine';
import { audioManager } from './services/AudioManager';
import { Toast } from './types';

// Lightweight Loading Screen to mask initialization lag
const LoadingScreen = () => {
    const [msg, setMsg] = useState("Initializing Core Systems...");
    
    useEffect(() => {
        const messages = [
            "Caching Audio Assets...",
            "Loading Physics Engine...",
            "Preparing Code Editor...",
            "Compiling TypeScript Definitions...",
            "Locating Active Units...",
            "Synchronizing Game State...",
            "Establishing Remote Connection..."
        ];
        let i = 0;
        // Cycle messages quickly to show activity
        const interval = setInterval(() => {
            setMsg(messages[i]);
            i = (i + 1) % messages.length;
        }, 600);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col items-center justify-center cursor-wait">
            <div className="text-emerald-500 font-mono text-2xl tracking-widest animate-pulse mb-4">INITIALIZING SYSTEM...</div>
            <div className="w-64 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 animate-[loading_1.5s_ease-in-out_infinite] w-1/2 origin-left"></div>
            </div>
            <div className="mt-2 text-xs text-slate-500 font-mono min-h-[20px] text-center w-full">{msg}</div>
            <style>{`
                @keyframes loading {
                    0% { transform: translateX(-150%); }
                    100% { transform: translateX(250%); }
                }
            `}</style>
        </div>
    );
};

const App: React.FC = () => {
  const { engine, state, ui, actions } = useGameEngine();
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING'>('MENU');
  const [isLoading, setIsLoading] = useState(false);
  
  // Local UI State
  const [selectedStorageIndex, setSelectedStorageIndex] = useState<number | null>(null);
  const [selectedGridType, setSelectedGridType] = useState<'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining'>('buffer');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  
  // Settings Logic (Audio)
  const [settings, setSettings] = useState({ 
      music: engine.state.settings?.musicVolume ?? 0.5, 
      sfx: engine.state.settings?.sfxVolume ?? 0.5,
      interfaceSize: engine.state.settings?.interfaceSize ?? 1.0
  });

  // Apply Settings: Audio
  useEffect(() => {
      audioManager.setMusicVolume(settings.music);
      audioManager.setSfxVolume(settings.sfx);
      audioManager.playMusic(); 
  }, [settings.music, settings.sfx]);

  // Apply Settings: Interface Size (Safe Scaling)
  useEffect(() => {
      const applyScale = () => {
          const safeMax = Math.max(0.75, window.innerHeight / 720);
          const effectiveScale = Math.min(settings.interfaceSize, safeMax);
          document.documentElement.style.fontSize = `${16 * effectiveScale}px`;
      };
      
      applyScale();
      window.addEventListener('resize', applyScale);
      return () => window.removeEventListener('resize', applyScale);
  }, [settings.interfaceSize]);

  // Handle Global Clicks (SFX)
  useEffect(() => {
      const handleGlobalClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement;
          if (!target.className.includes('no-sfx') &&
              (target.closest('button') || target.closest('a') || target.closest('[role="button"]'))
          ) {
              audioManager.playSfx('ui-click', 1.0);
          }
      };
      window.addEventListener('click', handleGlobalClick);
      return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Handle Toast SFX
  useEffect(() => {
      if (ui.activeToast) {
          const t = ui.activeToast;
          if (t.type === 'error') audioManager.playSfx('error-toast');
          else if (t.type === 'mission') audioManager.playSfx('success-toast');
          else audioManager.playSfx('toast-alert');
      }
  }, [ui.activeToast]);

  // Handle SFX for Menu/Boot sequence (When GameInterface is NOT mounted)
  useEffect(() => {
      // If playing, GameInterface handles spatial audio. We only handle Menu/Boot SFX here.
      if (gameState === 'PLAYING') return;

      const lastPlayMap = new Map<string, number>();

      const handleSfx = (e: any) => {
          const { id, cooldown = 0, volume = 1.0 } = e.detail;
          const now = Date.now();
          const lastPlay = lastPlayMap.get(id) || 0;
          if (now - lastPlay < cooldown) return;
          lastPlayMap.set(id, now);

          audioManager.playSfx(id, volume);
      };

      const handleSfxStop = (e: any) => {
          audioManager.stopSfx(e.detail.id);
      };

      window.addEventListener('sfx-trigger', handleSfx);
      window.addEventListener('sfx-stop', handleSfxStop);
      
      return () => {
          window.removeEventListener('sfx-trigger', handleSfx);
          window.removeEventListener('sfx-stop', handleSfxStop);
      };
  }, [gameState]);

  // --- TRANSITION LOGIC ---
  const transitionToGame = () => {
      setIsLoading(true);
      
      // Use setTimeout to release the thread and allow React to render the LoadingScreen
      setTimeout(async () => {
          // Preload all audio assets while loading screen is visible
          await audioManager.preloadAll();

          // Set state to PLAYING to trigger GameInterface mount behind the loader
          setGameState('PLAYING');
          engine.setPaused(false);
          
          // COORDINATED LOADING
          // If editor is unlocked, we wait for Monaco to signal readiness via onEditorReady.
          // If locked (Phase 1), we can dismiss immediately after audio load.
          if (!engine.state.flags.editorUnlocked) {
              setTimeout(() => {
                  setIsLoading(false);
              }, 100); 
          }
          
          // Safety Timeout: In case Monaco hangs or callback is missed, eventually dismiss loader
          setTimeout(() => {
              setIsLoading(false);
          }, 8000); 
      }, 50);
  };

  // Handlers
  const handleNewGame = () => {
      engine.resetState();
      
      // IMMEDIATE SYNC
      actions.setBots([...engine.state.bots]);
      actions.setManipulator({...engine.state.manipulator});
      actions.setCredits(engine.state.credits);
      actions.setManipulatorCode(engine.state.manipulatorCode);
      actions.setFlags({...engine.state.flags}); 
      
      setSelectedBotId(null);
      
      // Don't set PLAYING yet. Wait for boot sequence.
      ui.setModalType('DIFFICULTY_SELECT');
      engine.setPaused(true);
  };

  const handleContinue = () => {
      const s = engine.state;
      
      // Pre-select bot to ensure HUD logic works
      if (s.bots.length > 0 && !selectedBotId) {
          setSelectedBotId(s.bots[0].id);
      }

      if (!s.flags.tutorialComplete) {
          // If tutorial isn't done, force difficulty select logic which leads to Boot
          ui.setModalType('DIFFICULTY_SELECT');
      } else {
          engine.setPaused(true);
          transitionToGame();
      }
  };

  // Listen for bot discovery to auto-select
  useEffect(() => {
      const handleDiscovered = (e: any) => {
          if (e.detail?.id) setSelectedBotId(e.detail.id);
      }
      window.addEventListener('bot-discovered', handleDiscovered);
      return () => window.removeEventListener('bot-discovered', handleDiscovered);
  }, []);

  // GLOBAL AUTO-SELECT
  useEffect(() => {
      if (gameState === 'PLAYING' && state.bots.length > 0 && !selectedBotId) {
          setSelectedBotId(state.bots[0].id);
      }
  }, [gameState, state.bots, selectedBotId]);

  // Keyboard Shortcuts
  const wasPausedBeforeMenuRef = useRef(false);
  const openPauseMenu = () => {
      wasPausedBeforeMenuRef.current = state.paused;
      engine.setPaused(true);
      ui.setModalType('PAUSE_MENU');
  };
  const closePauseMenu = () => {
      engine.setPaused(wasPausedBeforeMenuRef.current);
      ui.setModalType('NONE');
  };

  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (gameState !== 'PLAYING') return;
          if (ui.modalType === 'DIFFICULTY_SELECT' || ui.modalType === 'SYSTEM_BOOT') return;
          
          const tag = (e.target as HTMLElement).tagName;
          if (tag === 'TEXTAREA' || tag === 'INPUT') return;

          if (e.code === 'Escape') {
              if (ui.modalType === 'NONE') openPauseMenu();
              else if (ui.modalType === 'PAUSE_MENU' || ui.modalType === 'SETTINGS') closePauseMenu();
              else ui.setModalType('NONE');
          }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, ui.modalType, state.paused]);

  // RENDER
  // We allow GameInterface to render behind LoadingScreen to ensure Monaco initializes correctly.
  return (
    <>
        {isLoading && <LoadingScreen />}

        {gameState === 'MENU' && !isLoading && (
            <>
                <MainMenu 
                    onNewGame={handleNewGame} 
                    onContinue={handleContinue}
                    onSettings={() => ui.setModalType('SETTINGS')}
                    hasSave={engine.hasSave()}
                />
                
                {ui.modalType !== 'NONE' && (
                    <GameModals 
                        modalType={ui.modalType}
                        engine={engine}
                        selectedStorageIndex={null}
                        onClose={() => {
                            if (ui.modalType === 'SYSTEM_BOOT') {
                                transitionToGame();
                            }
                            ui.setModalType('NONE');
                        }}
                        onOpenModal={ui.setModalType}
                        settings={settings}
                        onSettingChange={(type, val) => {
                            const newSettings = {...settings, [type]: val};
                            setSettings(newSettings);
                            engine.state.settings = { ...engine.state.settings, [type === 'music' ? 'musicVolume' : type === 'sfx' ? 'sfxVolume' : 'interfaceSize']: val } as any;
                            engine.saveSettings();
                        }}
                    />
                )}
            </>
        )}

        {gameState === 'PLAYING' && (
            // Opacity control allows mouse interaction blocking while loading, 
            // but keeps component mounted for readyState events
            <div className="w-full h-full" style={{ opacity: isLoading ? 0 : 1, pointerEvents: isLoading ? 'none' : 'auto' }}>
                
                {/* TOAST OVERLAY */}
                {ui.activeToast && (
                    <div className="absolute top-20 right-8 z-[60] animate-slide-in pointer-events-none">
                        <div className={`
                            max-w-sm w-full p-4 rounded-lg shadow-2xl border backdrop-blur-md pointer-events-auto flex items-start gap-4
                            ${ui.activeToast.type === 'error' ? 'bg-red-900/80 border-red-500/50' : 
                                ui.activeToast.type === 'mission' ? 'bg-blue-900/80 border-blue-500/50' : 
                                'bg-slate-800/90 border-slate-600'}
                        `}>
                            <div className={`text-2xl ${ui.activeToast.type === 'error' ? 'animate-pulse' : ''}`}>
                                {ui.activeToast.type === 'error' ? '⚠️' : ui.activeToast.type === 'mission' ? '🎯' : 'ℹ️'}
                            </div>
                            <div className="flex-1">
                                <h4 className={`font-bold text-sm uppercase tracking-wider mb-1 ${ui.activeToast.type === 'error' ? 'text-red-200' : 'text-blue-200'}`}>
                                    {ui.activeToast.title}
                                </h4>
                                <p className="text-sm text-slate-200 leading-snug">{ui.activeToast.message}</p>
                            </div>
                            <button onClick={() => ui.setActiveToast(null)} className="text-slate-400 hover:text-white">✕</button>
                        </div>
                    </div>
                )}

                <GameInterface 
                    engine={engine}
                    state={state}
                    actions={actions}
                    onOpenModal={ui.setModalType}
                    onSelectStorage={(type, idx) => {
                        setSelectedGridType(type);
                        setSelectedStorageIndex(idx);
                        ui.setModalType(type === 'engine' ? 'ENGINE_MANAGE' : 'BUFFER_MANAGE');
                    }}
                    onSelectBot={setSelectedBotId}
                    selectedBotId={selectedBotId}
                    onEditorReady={() => {
                        // Only dismiss if we are expecting the editor (unlocked)
                        // If locked, the transition logic already dismissed it.
                        if (engine.state.flags.editorUnlocked) {
                            setIsLoading(false);
                        }
                    }}
                />

                <GameModals 
                    modalType={ui.modalType}
                    engine={engine}
                    selectedStorageIndex={selectedStorageIndex}
                    selectedGridType={selectedGridType}
                    selectedBotId={selectedBotId}
                    onClose={() => {
                        if (ui.modalType === 'SETTINGS') closePauseMenu();
                        else ui.setModalType('NONE');
                    }}
                    onOpenModal={ui.setModalType}
                    onResume={closePauseMenu}
                    settings={settings}
                    onSettingChange={(type, val) => {
                        const newSettings = {...settings, [type]: val};
                        setSettings(newSettings);
                        engine.state.settings = { 
                            musicVolume: newSettings.music, 
                            sfxVolume: newSettings.sfx,
                            interfaceSize: newSettings.interfaceSize
                        };
                        engine.saveSettings();
                    }}
                />
            </div>
        )}
    </>
  );
};

export default App;
