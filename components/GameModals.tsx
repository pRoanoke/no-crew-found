
import React, { useEffect, useState, useRef } from 'react';
import { GameEngine } from '../services/GameEngine';
import { ModalType } from '../types';
import { BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BUFFER_UPGRADE_COSTS } from '../constants';

interface GameModalsProps {
  modalType: ModalType;
  engine: GameEngine;
  selectedStorageIndex: number | null;
  selectedGridType?: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining';
  selectedBotId?: string | null;
  onClose: () => void;
  onOpenModal: (type: ModalType) => void;
  onResume?: () => void;
  volumeSettings?: { music: number; sfx: number };
  onVolumeChange?: (type: 'music'|'sfx', val: number) => void;
}

// TERMINAL BOOT COMPONENT
const TerminalBoot: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
    const [lines, setLines] = useState<{ text: string, status?: 'OK' | 'ERROR' | 'NOT FOUND' }[]>([]);
    const [currLineIdx, setCurrLineIdx] = useState(0);
    const [currText, setCurrText] = useState('');
    const [statusState, setStatusState] = useState<'TYPING' | 'SPINNING' | 'DONE'>('TYPING');
    const [showProceed, setShowProceed] = useState(false);
    
    // SEQUENCE DEFINITION
    const sequence = useRef([
        { text: "remote connection ....................", status: "OK", delay: 1000 },
        { text: "manual control establishing ..........", status: "ERROR", delay: 1500 },
        { text: "[fallback] switching to assisted control", status: null, delay: 0 }, // Instant
        { text: "assisted control established .........", status: "OK", delay: 800 },
        { text: "loading spaceship system data .........", status: "OK", delay: 1200 },
        { text: "crew .................................", status: "NOT FOUND", delay: 2000 }
    ]);

    const skip = () => {
        if (showProceed) return;
        setLines(sequence.current.map(l => ({ text: l.text, status: l.status as any })));
        setCurrLineIdx(sequence.current.length);
        setShowProceed(true);
    };

    useEffect(() => {
        if (currLineIdx >= sequence.current.length) {
            setShowProceed(true);
            return;
        }

        const target = sequence.current[currLineIdx];
        let timer: ReturnType<typeof setTimeout>;

        if (statusState === 'TYPING') {
            if (currText.length < target.text.length) {
                // Typing
                timer = setTimeout(() => {
                    setCurrText(target.text.substring(0, currText.length + 1));
                }, 15); // Fast typing speed
            } else {
                // Done Typing, start spinner or move next
                if (target.status) {
                    setStatusState('SPINNING');
                } else {
                    // Immediate next line (for fallback)
                    setLines(prev => [...prev, { text: target.text }]);
                    setCurrText('');
                    setCurrLineIdx(i => i + 1);
                }
            }
        } else if (statusState === 'SPINNING') {
            // Wait based on delay then finish
            timer = setTimeout(() => {
                setStatusState('DONE');
            }, target.delay);
        } else if (statusState === 'DONE') {
             // Commit line with status
             setLines(prev => [...prev, { text: target.text, status: target.status as any }]);
             setCurrText('');
             setStatusState('TYPING');
             setCurrLineIdx(i => i + 1);
        }

        return () => clearTimeout(timer);
    }, [currText, currLineIdx, statusState]);

    const spinnerFrames = ['|', '/', '-', '\\'];
    const [spinFrame, setSpinFrame] = useState(0);
    useEffect(() => {
        const i = setInterval(() => setSpinFrame(f => (f + 1) % 4), 100);
        return () => clearInterval(i);
    }, []);

    return (
        <div className="font-mono text-sm sm:text-base leading-relaxed p-4 w-full h-full cursor-pointer relative" onClick={skip}>
            {lines.map((l, i) => (
                <div key={i} className="flex justify-between items-center mb-1">
                    <span className="text-emerald-500">{l.text}</span>
                    {l.status && (
                        <span className={`font-bold ml-4 ${
                            l.status === 'OK' ? 'text-emerald-400' : 
                            l.status === 'ERROR' ? 'text-red-500' : 
                            'text-red-600 animate-pulse'
                        }`}>
                            {l.status}
                        </span>
                    )}
                </div>
            ))}
            
            {!showProceed && (
                <div className="flex justify-between items-center mb-1">
                    <span className="text-emerald-500">
                        {currText}
                        <span className="animate-pulse">_</span>
                    </span>
                    {statusState === 'SPINNING' && (
                        <span className="text-emerald-300 ml-4">{spinnerFrames[spinFrame]}</span>
                    )}
                </div>
            )}

            {showProceed && (
                <div className="mt-8 flex justify-center animate-fade-in">
                    <button 
                        onClick={(e) => { e.stopPropagation(); onComplete(); }}
                        className="px-8 py-3 bg-emerald-900/40 hover:bg-emerald-800/60 border border-emerald-500/50 text-emerald-300 font-bold tracking-widest uppercase transition-all"
                    >
                        Proceed
                    </button>
                </div>
            )}
            {!showProceed && (
                <div className="absolute bottom-4 right-4 text-xs font-bold text-slate-500 animate-pulse uppercase tracking-wider hover:text-white transition-colors">
                    Click to Skip Initialization
                </div>
            )}
        </div>
    );
};

const GameModals: React.FC<GameModalsProps> = ({ 
    modalType, 
    engine, 
    selectedStorageIndex, 
    selectedGridType, 
    selectedBotId, 
    onClose, 
    onOpenModal, 
    onResume, 
    volumeSettings, 
    onVolumeChange 
}) => {
  const [, setTick] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (modalType !== 'NONE') {
      const interval = setInterval(() => setTick(t => t + 1), 500);
      return () => clearInterval(interval);
    }
  }, [modalType]);

  useEffect(() => {
      // Check fullscreen state when opening settings
      if (modalType === 'SETTINGS' && (window as any).electronAPI) {
          (window as any).electronAPI.isFullscreen().then(setIsFullscreen);
      }
  }, [modalType]);

  const toggleFullscreen = () => {
      if ((window as any).electronAPI) {
          (window as any).electronAPI.setFullscreen(!isFullscreen);
          setIsFullscreen(!isFullscreen);
      }
  };

  if (modalType === 'NONE') return null;

  // Helper to resume game when closing story modals
  const handleStoryClose = () => {
      engine.setPaused(false);
      onClose();
  };

  const getStackSummary = (items: any[]) => {
    if (!items || items.length === 0) return null;
    const summary: Record<string, number> = {};
    let totalValue = 0;
    
    // Iterate array of items
    items.forEach(item => {
      summary[item.type] = (summary[item.type] || 0) + 1;
      totalValue += item.value;
    });
    return { counts: Object.entries(summary).map(([type, count]) => `${count}x ${type}`), totalValue };
  };

  // --- NEW MODALS ---

  if (modalType === 'DIFFICULTY_SELECT') {
      return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl">
            <div className="bg-slate-900 border-2 border-slate-700 p-8 w-[600px] shadow-2xl relative animate-fade-in">
                <h1 className="text-3xl font-bold text-center mb-2 text-white tracking-widest uppercase">Select Operator Mode</h1>
                <p className="text-slate-400 text-center mb-8 text-sm">This choice establishes your interface protocols.</p>
                
                <div className="grid grid-cols-2 gap-6 text-left">
                    <button 
                      onClick={() => { 
                          engine.chooseTutorial(false); 
                          onOpenModal('SYSTEM_BOOT');
                      }} 
                      className="p-6 bg-slate-800/50 hover:bg-emerald-900/20 border border-slate-600 hover:border-emerald-500 rounded-lg transition-all group"
                    >
                        <div className="text-xl font-bold text-emerald-400 mb-2 group-hover:text-emerald-300">New Recruit</div>
                        <p className="text-sm text-slate-400 group-hover:text-slate-300 leading-relaxed">
                            <span className="text-emerald-500 block mb-2 font-mono text-xs">"I am new to JavaScript."</span>
                            Initialize training. Enable syntax guides, educational hints, and step-by-step tutorials.
                        </p>
                    </button>
                    
                    <button 
                      onClick={() => { 
                          engine.chooseTutorial(true); 
                          onOpenModal('SYSTEM_BOOT');
                      }} 
                      className="p-6 bg-slate-800/50 hover:bg-purple-900/20 border border-slate-600 hover:border-purple-500 rounded-lg transition-all group"
                    >
                        <div className="text-xl font-bold text-purple-400 mb-2 group-hover:text-purple-300">Experienced Operator</div>
                        <p className="text-sm text-slate-400 group-hover:text-slate-300 leading-relaxed">
                            <span className="text-purple-500 block mb-2 font-mono text-xs">"I know how to code."</span>
                            Skip the onboarding. Disable hand-holding. Give me a raw terminal and full manual control.
                        </p>
                    </button>
                </div>
            </div>
        </div>
      );
  }

  if (modalType === 'SYSTEM_BOOT') {
      return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black cursor-wait">
            <div className="w-[700px] h-[500px] bg-black p-8 border border-slate-800 shadow-[0_0_30px_rgba(0,0,0,0.8)] flex flex-col items-center justify-center relative">
                {/* Scanlines Effect */}
                <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMDAwIiAvPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSIxIiBmaWxsPSJyZ2JhKDUwLCAyNTUsIDUwLCAwLjAzKSIgLz4KPC9zdmc+')] opacity-50 z-10"></div>
                
                <h2 className="text-xs text-slate-600 font-mono absolute top-4 left-4">BOOT_SEQ_V0.9</h2>
                
                <TerminalBoot onComplete={() => {
                    engine.completeTutorial(); 
                    engine.setPaused(false);
                    onClose();
                }} />
            </div>
        </div>
      );
  }

  if (modalType === 'GENERATOR_DIAGNOSTIC') {
      return (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md">
               <div className="bg-black border-2 border-red-900 w-[500px] p-8 shadow-[0_0_50px_rgba(220,38,38,0.3)] relative overflow-hidden flex flex-col items-center justify-center animate-fade-in">
                  
                  {/* Scanlines */}
                  <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMDAwIiAvPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSIxIiBmaWxsPSJyZ2JhKDUwLCAyNTUsIDUwLCAwLjAzKSIgLz4KPC9zdmc+')] opacity-50 z-10"></div>
                  
                  <div className="text-red-600 font-mono text-sm mb-6 border-b border-red-900/50 w-full text-center pb-2 tracking-widest">
                      SYSTEM DIAGNOSTIC // ENGINE_CORE
                  </div>

                  <div className="font-mono text-red-500 text-lg space-y-2 mb-8 text-center leading-relaxed">
                      <p className="animate-pulse">ERROR STATE..... OUT OF FUEL</p>
                      <p>LAST REFUELING ... LONG TIME AGO</p>
                      <p>REQUIRED ... CARBONITE</p>
                      <p>CARBONITE IS DETECTED ACROSS SPACE JUNK</p>
                  </div>

                  <button 
                      onClick={() => {
                          engine.inspectGenerator();
                          onClose();
                      }}
                      className="px-6 py-2 bg-red-900/20 hover:bg-red-900/40 border border-red-800 text-red-500 font-mono font-bold tracking-widest hover:text-red-400 transition-colors z-20"
                  >
                      CLOSE TERMINAL
                  </button>
               </div>
          </div>
      );
  }

  // --- END NEW MODALS ---

  if (modalType === 'SETTINGS') {
      return (
         <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
             <div className="bg-slate-900 border border-slate-700 rounded-lg p-8 w-[400px] shadow-2xl flex flex-col gap-6 animate-fade-in">
                 <h2 className="text-2xl font-bold text-center text-white uppercase tracking-widest mb-2">Settings</h2>
                 
                 <div className="space-y-4">
                     <div>
                         <label className="text-xs text-slate-400 uppercase font-bold block mb-2">Music Volume</label>
                         <input 
                            type="range" 
                            min="0" max="1" step="0.1" 
                            value={volumeSettings?.music || 0} 
                            onChange={(e) => onVolumeChange?.('music', parseFloat(e.target.value))}
                            className="w-full accent-emerald-500"
                         />
                     </div>
                     <div>
                         <label className="text-xs text-slate-400 uppercase font-bold block mb-2">SFX Volume</label>
                         <input 
                            type="range" 
                            min="0" max="1" step="0.1" 
                            value={volumeSettings?.sfx || 0} 
                            onChange={(e) => onVolumeChange?.('sfx', parseFloat(e.target.value))}
                            className="w-full accent-blue-500"
                         />
                     </div>

                     <div className="flex justify-between items-center pt-2">
                        <label className="text-xs text-slate-400 uppercase font-bold">Window Mode</label>
                        <button 
                            onClick={toggleFullscreen}
                            className={`px-3 py-1 text-xs font-bold rounded border ${isFullscreen ? 'bg-slate-800 text-slate-300 border-slate-600' : 'bg-slate-700 text-white border-slate-500'}`}
                        >
                            {isFullscreen ? 'FULLSCREEN' : 'WINDOWED'}
                        </button>
                     </div>
                 </div>

                 <button 
                   onClick={onClose} 
                   className="py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded transition-colors border border-slate-600"
                 >
                   CLOSE
                 </button>
             </div>
         </div>
      );
  }

  if (modalType === 'PAUSE_MENU') {
      return (
         <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
             <div className="bg-slate-900 border border-slate-700 rounded-lg p-8 w-[400px] shadow-2xl flex flex-col gap-4 animate-fade-in">
                 <h2 className="text-2xl font-bold text-center text-white uppercase tracking-widest mb-4">System Paused</h2>
                 
                 <button 
                   onClick={() => { if (onResume) onResume(); else onClose(); }} 
                   className="py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded transition-colors"
                 >
                   RESUME
                 </button>

                 <button 
                   onClick={() => { engine.saveGame(); }} 
                   className="py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded transition-colors border border-slate-600"
                 >
                   SAVE GAME
                 </button>

                 <button 
                   onClick={() => onOpenModal('SETTINGS')} 
                   className="py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded transition-colors border border-slate-600"
                 >
                   SETTINGS
                 </button>

                 <div className="border-b border-slate-800 my-2"></div>

                 <button 
                   onClick={() => window.location.reload()} 
                   className="py-3 bg-red-900/50 hover:bg-red-800 text-red-200 font-bold rounded transition-colors border border-red-800/50"
                 >
                   EXIT TO MENU
                 </button>

                 <button 
                   onClick={() => window.close()} 
                   className="py-3 bg-slate-950 hover:bg-slate-800 text-slate-500 hover:text-white font-bold rounded transition-colors border border-slate-800"
                 >
                   EXIT TO DESKTOP
                 </button>
             </div>
         </div>
      );
  }

  // NOTE: WELCOME modal removed as it is replaced by DIFFICULTY_SELECT and SYSTEM_BOOT

  // Generic Storage/Cell Viewer (Buffer, Engine, Storage)
  if (modalType === 'BUFFER_MANAGE' || modalType === 'ENGINE_MANAGE' || modalType === 'STORAGE_MANAGE') {
      let grid = engine.state.bufferGrid;
      let title = "Buffer Module";
      
      if (modalType === 'ENGINE_MANAGE' || selectedGridType === 'engine') {
          grid = engine.state.engineGrid;
          title = "Engine Intake";
      } else if (modalType === 'STORAGE_MANAGE' || selectedGridType === 'storage') {
          grid = engine.state.storageGrid;
          title = "Storage Bay";
      } else if (selectedGridType === 'hallway') {
          grid = engine.state.hallwayGrid;
          title = "Hallway";
      } else if (selectedGridType === 'quarters') {
          grid = engine.state.quartersGrid;
          title = "Crew Quarters";
      } else if (selectedGridType === 'lab') {
          grid = engine.state.labGrid;
          title = "Research Lab";
      } else if (selectedGridType === 'mining') {
          grid = engine.state.miningGrid;
          title = "Mining Operations";
      }

      const cell = selectedStorageIndex !== null ? grid[selectedStorageIndex] : null;
      const hasItems = cell && cell.items.length > 0;
      
      const isBuffer = modalType === 'BUFFER_MANAGE' || selectedGridType === 'buffer';
      let upgradeButton = null;
      
      if (isBuffer && selectedStorageIndex !== null) {
          const nextLevel = engine.state.bufferStackLevel + 1;
          const cost = BUFFER_UPGRADE_COSTS.STACK[nextLevel];
          if (cost) {
              upgradeButton = (
                <div className="mt-4 pt-4 border-t border-slate-700">
                    <div className="flex justify-between items-center mb-2">
                         <span className="text-xs text-slate-400">Upgrade Stack Limit</span>
                         <span className="text-xs text-yellow-400 font-mono">{cost} ₡</span>
                    </div>
                    <button 
                       onClick={() => engine.upgradeBuffer('STACK')} 
                       className={`w-full py-2 rounded text-xs font-bold ${engine.state.credits >= cost ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}
                    >
                       Upgrade
                    </button>
                </div>
              );
          }
      }

      const isEngine = modalType === 'ENGINE_MANAGE' || selectedGridType === 'engine';

      return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
             <div className="bg-slate-900 border border-slate-600 rounded-lg p-6 w-[400px] shadow-2xl" onClick={e => e.stopPropagation()}>
                 <h2 className="text-xl font-bold text-white mb-4 border-b border-slate-700 pb-2">{title} <span className="text-slate-500 text-sm ml-2">[{cell?.x}, {cell?.y}]</span></h2>
                 
                 {isEngine && (
                     <div className="bg-orange-900/20 border border-orange-700/50 p-3 rounded mb-4">
                         <div className="flex items-center gap-2 mb-1">
                             <span className="text-lg">🔥</span>
                             <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">Incinerator Warning</span>
                         </div>
                         <p className="text-[10px] text-orange-200/80 leading-tight">
                             Engine burns ALL organic and inorganic matter for fuel.
                         </p>
                         <ul className="text-[10px] mt-2 space-y-1 text-slate-400">
                             <li><span className="text-green-400 font-bold">CARBONITE:</span> Optimized Fuel source.</li>
                             <li><span className="text-blue-400 font-bold">ICE:</span> Causes thermal shock. Drains fuel.</li>
                             <li><span className="text-yellow-400 font-bold">GOLD/ORES:</span> Destroyed instantly. Wasteful.</li>
                         </ul>
                     </div>
                 )}

                 {hasItems ? (
                     <div className="bg-slate-800 p-4 rounded mb-4">
                         <div className="text-sm text-slate-400 mb-2">Contents:</div>
                         {getStackSummary(cell.items)?.counts.map((s, i) => (
                             <div key={i} className="font-mono text-green-400 font-bold">{s}</div>
                         ))}
                         <div className="mt-4 pt-4 border-t border-slate-700 flex justify-between">
                            <button 
                                onClick={() => { if (selectedStorageIndex !== null) engine.sellResourcesInCell(selectedGridType || 'buffer', selectedStorageIndex); }}
                                className="px-3 py-1 bg-red-900/50 hover:bg-red-600 border border-red-800 rounded text-red-200 text-xs"
                            >
                                Incinerate All
                            </button>
                         </div>
                     </div>
                 ) : (
                     <div className="text-slate-500 italic p-4 text-center">Empty</div>
                 )}
                 
                 {upgradeButton}
                 
                 <button onClick={onClose} className="w-full py-2 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 mt-4">Close</button>
             </div>
        </div>
      );
  }

  // Bot Inspector
  if (modalType === 'BOT_INSPECT' && selectedBotId) {
      const bot = engine.state.bots.find(b => b.id === selectedBotId);
      if (!bot) return null;
      
      const cap = BASE_BOT_CAPACITY + (bot.carryLevel || 0) * BOT_CAPACITY_INC;
      // Using length because holding is now Item[]
      const curr = bot.holding.length; 

      // Create empty slots for visual inventory
      const slots = [];
      bot.holding.forEach(item => {
          slots.push(item.type);
      });
      while (slots.length < cap) { slots.push(null); }

      return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
             <div className="bg-slate-900 border-2 border-slate-600 rounded-lg w-[400px] shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                 
                 {/* Header */}
                 <div className="bg-slate-800 p-4 border-b border-slate-600 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full border-2 border-slate-500 flex items-center justify-center bg-slate-900">
                             <div className="w-4 h-4 rounded-full" style={{backgroundColor: bot.color}}></div>
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white tracking-wide uppercase font-mono">{bot.name}</h2>
                            <div className="text-[10px] text-slate-400">ID: {bot.id.toUpperCase()}</div>
                        </div>
                    </div>
                    <div className={`px-3 py-1 rounded text-xs font-bold font-mono border ${bot.active ? 'bg-green-900/50 border-green-500 text-green-400' : 'bg-red-900/50 border-red-500 text-red-400'}`}>
                        {bot.active ? '● ONLINE' : '○ OFFLINE'}
                    </div>
                 </div>

                 {/* Body */}
                 <div className="p-6 bg-slate-900/50">
                     
                     {/* Diagnostics - Full Width */}
                     <div className="space-y-4">
                         
                         <div className="bg-black/40 border border-slate-700 p-3 rounded">
                             <div className="flex justify-between items-center mb-2">
                                <span className="text-xs text-slate-500 font-bold uppercase">Cargo Hold</span>
                                <span className={`text-xs font-mono ${curr >= cap ? 'text-red-400' : 'text-green-400'}`}>{curr}/{cap} UNITS</span>
                             </div>
                             <div className="grid grid-cols-5 gap-1">
                                 {slots.map((type, idx) => (
                                     <div key={idx} className={`aspect-square rounded-sm border ${type ? 'border-slate-500' : 'border-slate-800 bg-slate-800/50'}`} title={type || 'Empty'}>
                                         {type && (
                                            <div className="w-full h-full flex items-center justify-center text-[10px]">
                                                {type === 'CARBONITE' && '⚫'}
                                                {type === 'IRON' && '⚪'}
                                                {type === 'GOLD' && '🟡'}
                                                {type === 'ICE' && '🔵'}
                                                {type === 'TRASH' && '🟤'}
                                                {type === 'COPPER' && '🟠'}
                                            </div>
                                         )}
                                     </div>
                                 ))}
                             </div>
                         </div>

                         <div className="bg-black/40 border border-slate-700 p-3 rounded">
                            <span className="text-xs text-slate-500 font-bold uppercase block mb-1">Status Log</span>
                            <div className="font-mono text-[10px] text-slate-300 h-16 overflow-y-auto whitespace-pre-wrap">
                                {bot.crashed ? <span className="text-red-500">&gt;&gt; CRITICAL FAILURE<br/>&gt;&gt; {bot.errorMessage}</span> : 
                                 bot.active ? <span className="text-green-500 animate-pulse">&gt;&gt; RUNNING SCRIPT...<br/>&gt;&gt; ACTION: {bot.currentAction?.type || "THINKING"}</span> :
                                 <span className="text-slate-500">&gt;&gt; STANDBY MODE<br/>&gt;&gt; AWAITING INPUT</span>}
                            </div>
                         </div>

                     </div>
                 </div>

                 {/* Footer */}
                 <div className="bg-slate-800 p-3 border-t border-slate-600">
                     <button onClick={onClose} className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded text-sm transition-colors">CLOSE TERMINAL</button>
                 </div>
             </div>
          </div>
      );
  }

  // Story / Alert Modals
  if (modalType === 'STORAGE_UNLOCKED') {
      let title = "";
      let msg: React.ReactNode = "";
      let color = "text-white";
      let icon = "⚡";

      if (modalType === 'STORAGE_UNLOCKED') {
          title = "POWER FLUX STABILIZED";
          msg = (
            <div className="space-y-4">
                <p>Main Generators operating at 50% capacity. Magnetic locks on the Station Wing (Storage, Quarters, Labs) have disengaged. The expansion of our automated empire begins now.</p>
                <div className="bg-yellow-900/30 p-4 rounded-lg border border-yellow-700/50 text-yellow-200 text-sm font-serif italic text-center shadow-inner">
                    <p className="font-bold not-italic mb-1 text-yellow-100">Demo Complete</p>
                    <p>Thank you for playing!</p>
                    <p className="text-xs opacity-75 mt-1">More content coming soon.</p>
                </div>
            </div>
          );
          color = "text-yellow-400";
          icon = "⚡";
      }

      return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={handleStoryClose}>
             <div className="bg-slate-900 border-2 border-slate-600 rounded-xl p-8 w-[500px] shadow-[0_0_50px_rgba(0,0,0,0.8)] animate-bounce-in text-center relative overflow-hidden" onClick={e => e.stopPropagation()}>
                 <div className="absolute -top-10 -right-10 text-9xl opacity-5 grayscale rotate-12">{icon}</div>
                 <div className="text-6xl mb-4">{icon}</div>
                 <h2 className={`text-3xl font-bold mb-4 ${color} tracking-widest`}>{title}</h2>
                 <div className="text-slate-300 mb-8 leading-relaxed text-lg font-light">{msg}</div>
                 
                 <button onClick={handleStoryClose} className="px-8 py-3 bg-slate-700 hover:bg-slate-600 rounded text-white font-bold text-lg shadow-lg transform hover:scale-105 transition-all">
                     Acknowledge
                 </button>
             </div>
          </div>
      );
  }

  return null;
};

export default GameModals;
