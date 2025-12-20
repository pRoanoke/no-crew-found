
import React, { useEffect, useState } from 'react';
import { GameEngine } from '../services/GameEngine';
import { ModalType } from '../types';
import { BASE_BOT_CAPACITY, BOT_CAPACITY_INC, BUFFER_UPGRADE_COSTS } from '../constants';

interface GameModalsProps {
  modalType: ModalType;
  engine: GameEngine;
  selectedStorageIndex: number | null;
  selectedGridType?: 'buffer'|'engine'|'hallway'|'storage';
  selectedBotId?: string | null;
  onClose: () => void;
  onOpenModal: (type: ModalType) => void;
  onResume?: () => void;
  volumeSettings?: { music: number; sfx: number };
  onVolumeChange?: (type: 'music'|'sfx', val: number) => void;
}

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
      // If it was Discovery modal, show toast about manual update
      if (modalType === 'DISCOVERY') {
          engine.showToast("Manual Update", "Manual updated with Bot API information.", 'info');
      }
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

  if (modalType === 'WELCOME') {
      return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md">
            <div className="bg-slate-900 border border-slate-700 rounded-lg p-8 w-[600px] shadow-2xl animate-fade-in relative">
                <h1 className="text-4xl font-bold text-center mb-6 text-white tracking-widest uppercase">NO CREW FOUND</h1>
                <div className="bg-slate-800/80 p-6 rounded-lg mb-8 border border-cyan-900/50 text-slate-300">
                    <p className="text-cyan-400 font-mono text-sm mb-4 animate-pulse">&gt; SIGNAL ESTABLISHED... AUTO-DOCK COMPLETE.</p>
                    <p className="text-lg leading-relaxed">Automation Vessel 01 linked. Fuel is <span className="text-red-400 font-bold">CRITICAL (42%)</span>.</p>
                </div>
                <div className="grid grid-cols-2 gap-6 text-left">
                    <button 
                      onClick={() => { 
                          engine.chooseTutorial(false); 
                          onClose();
                          // Open Academy Docs via Event
                          window.dispatchEvent(new CustomEvent('open-docs', { detail: { category: 'ACADEMY' } }));
                      }} 
                      className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg transition-all"
                    >
                        <div className="text-xl font-bold text-green-400 mb-2">New Recruit</div>
                        <p className="text-sm text-slate-400">Guide me through fixing the ship.</p>
                    </button>
                    <button onClick={() => { engine.chooseTutorial(true); onClose(); }} className="p-6 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg transition-all"><div className="text-xl font-bold text-purple-400 mb-2">Experienced</div><p className="text-sm text-slate-400">Initialize full systems control.</p></button>
                </div>
            </div>
        </div>
      );
  }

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
             <div className="bg-slate-900 border-2 border-slate-600 rounded-lg w-[600px] shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                 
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
                 <div className="p-6 grid grid-cols-2 gap-6 bg-slate-900/50">
                     
                     {/* Left Col: Diagnostics */}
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
                            <div className="font-mono text-[10px] text-slate-300 h-16 overflow-y-auto">
                                {bot.crashed ? <span className="text-red-500">&gt;&gt; CRITICAL FAILURE<br/>&gt;&gt; {bot.errorMessage}</span> : 
                                 bot.active ? <span className="text-green-500 animate-pulse">&gt;&gt; RUNNING SCRIPT...<br/>&gt;&gt; ACTION: {bot.currentAction?.type || "THINKING"}</span> :
                                 <span className="text-slate-500">&gt;&gt; STANDBY MODE<br/>&gt;&gt; AWAITING INPUT</span>}
                            </div>
                         </div>

                     </div>

                     {/* Right Col: Manual Override */}
                     <div className="bg-slate-800 p-4 rounded border border-slate-700 flex flex-col items-center">
                         <div className="text-xs text-slate-400 uppercase tracking-widest mb-4">Manual Override</div>
                         
                         {/* D-Pad */}
                         <div className="grid grid-cols-3 gap-2 mb-6">
                             <div></div>
                             <button onMouseDown={() => engine.manualBotMove(bot.id, 'up')} className="w-10 h-10 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-4 border-slate-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center text-white font-bold">▲</button>
                             <div></div>
                             <button onMouseDown={() => engine.manualBotMove(bot.id, 'left')} className="w-10 h-10 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-4 border-slate-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center text-white font-bold">◀</button>
                             <button onMouseDown={() => engine.manualBotMove(bot.id, 'down')} className="w-10 h-10 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-4 border-slate-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center text-white font-bold">▼</button>
                             <button onMouseDown={() => engine.manualBotMove(bot.id, 'right')} className="w-10 h-10 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-4 border-slate-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center text-white font-bold">▶</button>
                         </div>

                         <div className="grid grid-cols-2 gap-3 w-full">
                            <button onClick={() => engine.manualBotAction(bot.id, 'TAKE')} className="py-2 bg-green-900/50 hover:bg-green-600 border border-green-800 text-green-200 text-xs font-bold rounded uppercase">Grab All</button>
                            <button onClick={() => engine.manualBotAction(bot.id, 'DROP')} className="py-2 bg-yellow-900/50 hover:bg-yellow-600 border border-yellow-800 text-yellow-200 text-xs font-bold rounded uppercase">Drop All</button>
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
  if (modalType === 'DISCOVERY' || modalType === 'CORRIDOR_REACHED' || modalType === 'STORAGE_UNLOCKED') {
      let title = "";
      let msg: React.ReactNode = "";
      let color = "text-white";
      let icon = "🤖";

      if (modalType === 'DISCOVERY') {
          title = "ANOMALY DETECTED";
          msg = "SYSTEM ALERT: Scanners have identified a dormant logic unit within the debris field. Its nuclear cell is active. Link established... Unit is awaiting your command protocols, Commander.";
          color = "text-purple-400";
          icon = "⚛️";
      } else if (modalType === 'CORRIDOR_REACHED') {
          title = "SECTOR SCAN COMPLETE";
          msg = "Fog of war clearing. Hydraulic systems for Hallway and Engine Room are now responsive. ADVISORY: Main Engines require fuel (Carbonite) to restore full power.";
          color = "text-green-400";
          icon = "🔓";
      } else if (modalType === 'STORAGE_UNLOCKED') {
          title = "POWER FLUX STABILIZED";
          msg = (
            <div className="space-y-4">
                <p>Main Generators operating at 50% capacity. Magnetic locks on the Storage Bay have disengaged. The expansion of our automated empire begins now.</p>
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
                 
                 {modalType === 'CORRIDOR_REACHED' && (
                     <div className="bg-slate-800 p-4 rounded mb-6 border border-slate-700">
                         <div className="text-xs text-slate-400 uppercase tracking-widest mb-2">Current Objective</div>
                         <div className="text-white font-bold">Refuel Engine to 50% (1000 Units)</div>
                     </div>
                 )}

                 <button onClick={handleStoryClose} className="px-8 py-3 bg-slate-700 hover:bg-slate-600 rounded text-white font-bold text-lg shadow-lg transform hover:scale-105 transition-all">
                     {modalType === 'DISCOVERY' ? 'Establish Link' : 'Acknowledge'}
                 </button>
             </div>
          </div>
      );
  }

  return null;
};

export default GameModals;
