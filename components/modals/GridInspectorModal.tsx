
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ModalType, ResourceType } from '../../types';
import { BUFFER_UPGRADE_COSTS } from '../../constants';

interface GridInspectorModalProps {
    engine: GameEngine;
    modalType: ModalType;
    selectedGridType?: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining';
    selectedStorageIndex: number | null;
    onClose: () => void;
}

const GridInspectorModal: React.FC<GridInspectorModalProps> = ({ engine, modalType, selectedGridType, selectedStorageIndex, onClose }) => {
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
    const items = cell ? cell.items : [];
    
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

    const getStackSummary = (items: any[]) => {
        if (!items || items.length === 0) return null;
        const summary: Record<string, number> = {};
        
        items.forEach(item => {
          summary[item.type] = (summary[item.type] || 0) + 1;
        });
        return { counts: Object.entries(summary).map(([type, count]) => `${count}x ${type}`) };
    };

    // Manuscript Logic
    const isConstructibleZone = ['quarters', 'lab', 'mining', 'hallway'].includes(selectedGridType || '');
    const hasManuscript = engine.state.flags.manuscriptFound;

    // Construction Logic
    const ironCount = items.filter(i => i.type === ResourceType.IRON).length;
    const carbCount = items.filter(i => i.type === ResourceType.CARBONITE).length;
    const ingotCount = items.filter(i => i.type === ResourceType.IRON_INGOT).length;

    const canBuildSmelter = ironCount >= 5 && carbCount >= 2;
    const canBuildAssembler = ingotCount >= 5;
    const canBuildConveyor = ironCount >= 1;

    const handleConstruct = (type: 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR', dir?: any) => {
        if (selectedStorageIndex !== null && selectedGridType) {
            engine.constructBuilding(selectedGridType, selectedStorageIndex, type, dir);
            onClose(); 
        }
    };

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
                         <p className="text-[0.625rem] text-orange-200/80 leading-tight">
                             Engine burns ALL organic and inorganic matter for fuel.
                         </p>
                         <ul className="text-[0.625rem] mt-2 space-y-1 text-slate-400">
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
                                className="px-3 py-1 bg-red-900/50 hover:bg-red-600 border border-red-800 rounded text-red-200 text-[0.625rem]"
                            >
                                Incinerate All
                            </button>
                         </div>
                     </div>
                 ) : (
                     <div className="text-slate-500 italic p-4 text-center">Empty</div>
                 )}
                 
                 {upgradeButton}
                 
                 {/* Construction Section */}
                 {isConstructibleZone && !cell?.building && (
                     <div className={`mt-4 pt-4 border-t border-slate-700 ${!hasManuscript ? 'opacity-50' : ''}`}>
                         <div className="flex justify-between items-center mb-2">
                            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Construction Protocols</span>
                            {!hasManuscript && <span className="text-[10px] text-red-500 font-mono">ENCRYPTED</span>}
                         </div>
                         
                         {hasManuscript ? (
                             <div className="space-y-3">
                                 {/* Smelter */}
                                 <button 
                                    onClick={() => handleConstruct('SMELTERY')}
                                    disabled={!canBuildSmelter}
                                    className={`w-full p-3 rounded border text-left group transition-all relative overflow-hidden ${canBuildSmelter ? 'bg-orange-900/30 border-orange-600/50 hover:bg-orange-900/50 hover:border-orange-500' : 'bg-slate-800/50 border-slate-700 opacity-70 cursor-not-allowed'}`}
                                 >
                                     <div className="flex justify-between items-start mb-1">
                                         <span className={`font-bold text-sm ${canBuildSmelter ? 'text-orange-400' : 'text-slate-500'}`}>SMELTERY</span>
                                         {canBuildSmelter && <span className="text-[10px] bg-orange-600 text-white px-1.5 py-0.5 rounded font-bold">READY</span>}
                                     </div>
                                     <div className="text-[10px] text-slate-400 mb-1">Costs: 5 Iron, 2 Carbonite</div>
                                     <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden flex">
                                         <div className="bg-slate-400 h-full" style={{width: `${Math.min(100, (ironCount/5)*100)}%`}}></div>
                                         <div className="bg-black h-full w-px"></div>
                                         <div className="bg-slate-900 h-full" style={{width: `${Math.min(100, (carbCount/2)*100)}%`}}></div>
                                     </div>
                                 </button>

                                 {/* Assembler */}
                                 <button 
                                    onClick={() => handleConstruct('ASSEMBLER')}
                                    disabled={!canBuildAssembler}
                                    className={`w-full p-3 rounded border text-left group transition-all relative overflow-hidden ${canBuildAssembler ? 'bg-blue-900/30 border-blue-600/50 hover:bg-blue-900/50 hover:border-blue-500' : 'bg-slate-800/50 border-slate-700 opacity-70 cursor-not-allowed'}`}
                                 >
                                     <div className="flex justify-between items-start mb-1">
                                         <span className={`font-bold text-sm ${canBuildAssembler ? 'text-blue-400' : 'text-slate-500'}`}>ASSEMBLER</span>
                                         {canBuildAssembler && <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold">READY</span>}
                                     </div>
                                     <div className="text-[10px] text-slate-400 mb-1">Costs: 5 Iron Ingots</div>
                                     <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                                         <div className="bg-slate-300 h-full" style={{width: `${Math.min(100, (ingotCount/5)*100)}%`}}></div>
                                     </div>
                                 </button>

                                 {/* Conveyor */}
                                 <div className={`p-3 rounded border ${canBuildConveyor ? 'bg-slate-800/50 border-slate-600' : 'bg-slate-800/50 border-slate-700 opacity-70'}`}>
                                     <div className="flex justify-between items-start mb-2">
                                         <span className="font-bold text-sm text-slate-400">CONVEYOR</span>
                                         <span className="text-[10px] text-slate-500">1 Iron</span>
                                     </div>
                                     <div className="grid grid-cols-4 gap-2">
                                         <button onClick={() => handleConstruct('CONVEYOR', 'left')} disabled={!canBuildConveyor} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-xs font-bold text-white">←</button>
                                         <button onClick={() => handleConstruct('CONVEYOR', 'down')} disabled={!canBuildConveyor} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-xs font-bold text-white">↓</button>
                                         <button onClick={() => handleConstruct('CONVEYOR', 'up')} disabled={!canBuildConveyor} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-xs font-bold text-white">↑</button>
                                         <button onClick={() => handleConstruct('CONVEYOR', 'right')} disabled={!canBuildConveyor} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-xs font-bold text-white">→</button>
                                     </div>
                                 </div>
                             </div>
                         ) : (
                             <div className="bg-slate-800/50 p-2 rounded text-[10px] text-slate-600 text-center border border-slate-800 border-dashed">
                                 Requires Manuscript
                             </div>
                         )}
                     </div>
                 )}
                 
                 {cell?.building && selectedStorageIndex !== null && selectedGridType && (
                     <div className="mt-4 pt-4 border-t border-slate-700">
                         <button 
                            onClick={() => { engine.demolishBuilding(selectedGridType, selectedStorageIndex); onClose(); }} 
                            className="w-full py-2 bg-red-900/30 hover:bg-red-800 border border-red-800 rounded text-red-300 text-xs font-bold uppercase tracking-wider"
                         >
                             DEMOLISH BUILDING
                         </button>
                     </div>
                 )}
                 
                 <button onClick={onClose} className="w-full py-2 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 mt-4">Close</button>
             </div>
        </div>
    );
};

export default GridInspectorModal;
