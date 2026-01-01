
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ModalType, ResourceType } from '../../types';
import { BUFFER_UPGRADE_COSTS } from '../../constants';
import { BUILDINGS, BuildingConfig } from '../../constants/buildings';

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
    
    // Determine Grid and Title
    if (modalType === 'ENGINE_MANAGE' || selectedGridType === 'engine') {
        grid = engine.state.engineGrid;
        title = "Engine Intake";
    } else if (modalType === 'STORAGE_MANAGE' || selectedGridType === 'storage') {
        grid = engine.state.storageGrid;
        title = "Sector 1 (Storage)";
    } else if (selectedGridType === 'hallway') {
        grid = engine.state.hallwayGrid;
        title = "Sector 0 (Transit)";
    } else if (selectedGridType === 'quarters') {
        grid = engine.state.quartersGrid;
        title = "Sector 2 (Quarters)";
    } else if (selectedGridType === 'mining') {
        grid = engine.state.miningGrid;
        title = "Sector 3 (Mining)";
    } else if (selectedGridType === 'lab') {
        grid = engine.state.labGrid;
        title = "Sector 4 (Lab)";
    }

    const cell = selectedStorageIndex !== null ? grid[selectedStorageIndex] : null;
    const hasItems = cell && cell.items.length > 0;
    const items = cell ? cell.items : [];
    
    // Upgrade Button (Buffer Only)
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
        items.forEach(item => { summary[item.type] = (summary[item.type] || 0) + 1; });
        return { counts: Object.entries(summary).map(([type, count]) => `${count}x ${type}`) };
    };

    // Manuscript Logic
    // Construction is allowed in Hallway and all 4 Sectors (Storage, Quarters, Lab, Mining)
    const isConstructibleZone = ['storage', 'quarters', 'lab', 'mining', 'hallway'].includes(selectedGridType || '');
    const hasManuscript = engine.state.flags.manuscriptFound;

    const handleConstruct = (type: string, dir?: any) => {
        if (selectedStorageIndex !== null && selectedGridType) {
            engine.constructBuilding(selectedGridType, selectedStorageIndex, type as any, dir);
            onClose(); 
        }
    };

    // Helper to render building button
    const renderBuildingButton = (config: BuildingConfig) => {
        // Calculate affordability
        const costs = config.cost;
        let canAfford = true;
        
        // Count resources on floor
        const counts: Record<string, number> = {};
        items.forEach(i => counts[i.type] = (counts[i.type] || 0) + 1);

        for (const [type, amt] of Object.entries(costs)) {
            if ((counts[type] || 0) < amt) canAfford = false;
        }

        return (
            <div key={config.id} className={`w-full p-3 rounded border text-left group transition-all relative overflow-hidden ${canAfford ? 'bg-slate-800 border-slate-600 hover:bg-slate-700 hover:border-slate-500' : 'bg-slate-900 border-slate-800 opacity-60 cursor-not-allowed'}`}>
                <div className="flex justify-between items-start mb-1">
                    <div className="flex items-center gap-2">
                        <span className="text-lg">{config.icon}</span>
                        <span className={`font-bold text-sm ${canAfford ? 'text-white' : 'text-slate-500'}`}>{config.name.toUpperCase()}</span>
                    </div>
                    {canAfford && config.id !== 'CONVEYOR' && (
                        <button 
                            onClick={() => handleConstruct(config.id)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                        >
                            Build
                        </button>
                    )}
                </div>
                
                <div className="text-[10px] text-slate-400 mb-2 pl-7">{config.desc}</div>
                
                {/* Cost Bar */}
                <div className="flex gap-1 pl-7">
                    {Object.entries(costs).map(([resType, amt]) => {
                        const have = counts[resType] || 0;
                        const pct = Math.min(100, (have / amt) * 100);
                        return (
                            <div key={resType} className="flex-1">
                                <div className="flex justify-between text-[8px] text-slate-500 mb-0.5 uppercase">
                                    <span>{resType}</span>
                                    <span>{have}/{amt}</span>
                                </div>
                                <div className="h-1 bg-slate-950 rounded-full overflow-hidden">
                                    <div className={`h-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-slate-600'}`} style={{width: `${pct}%`}}></div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Special Logic for Conveyor Directions */}
                {config.id === 'CONVEYOR' && canAfford && (
                    <div className="grid grid-cols-4 gap-2 mt-2 pl-7">
                        <button onClick={() => handleConstruct('CONVEYOR', 'left')} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-[10px] font-bold text-white">←</button>
                        <button onClick={() => handleConstruct('CONVEYOR', 'down')} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-[10px] font-bold text-white">↓</button>
                        <button onClick={() => handleConstruct('CONVEYOR', 'up')} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-[10px] font-bold text-white">↑</button>
                        <button onClick={() => handleConstruct('CONVEYOR', 'right')} className="bg-slate-700 hover:bg-slate-600 rounded p-1 text-[10px] font-bold text-white">→</button>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
             <div className="bg-slate-900 border border-slate-600 rounded-lg p-6 w-[400px] max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl" onClick={e => e.stopPropagation()}>
                 <h2 className="text-xl font-bold text-white mb-4 border-b border-slate-700 pb-2 flex justify-between items-center">
                     {title} 
                     <span className="text-slate-500 text-sm font-mono">[{cell?.x}, {cell?.y}]</span>
                 </h2>
                 
                 {isEngine && (
                     <div className="bg-orange-900/20 border border-orange-700/50 p-3 rounded mb-4">
                         <div className="flex items-center gap-2 mb-1">
                             <span className="text-lg">🔥</span>
                             <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">Incinerator Warning</span>
                         </div>
                         <p className="text-[0.625rem] text-orange-200/80 leading-tight">
                             Engine burns ALL organic and inorganic matter for fuel.
                         </p>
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
                         <div className="flex justify-between items-center mb-4">
                            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Construction Protocols</span>
                            {!hasManuscript && <span className="text-[10px] text-red-500 font-mono">ENCRYPTED</span>}
                         </div>
                         
                         {hasManuscript ? (
                             <div className="space-y-3">
                                 {renderBuildingButton(BUILDINGS.SMELTERY)}
                                 {renderBuildingButton(BUILDINGS.ASSEMBLER)}
                                 {renderBuildingButton(BUILDINGS.CONVEYOR)}
                                 {renderBuildingButton(BUILDINGS.CHEST)}
                                 {renderBuildingButton(BUILDINGS.LAB)}
                             </div>
                         ) : (
                             <div className="bg-slate-800/50 p-4 rounded text-xs text-slate-600 text-center border border-slate-800 border-dashed">
                                 Blueprints required to build in this sector.<br/>
                                 <span className="text-[10px] block mt-1">Hint: Search Quarters</span>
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
