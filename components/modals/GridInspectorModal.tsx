
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ModalType } from '../../types';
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
                 
                 <button onClick={onClose} className="w-full py-2 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 mt-4">Close</button>
             </div>
        </div>
    );
};

export default GridInspectorModal;
