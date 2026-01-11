
import React from 'react';
import { Building, ResourceType } from '../../types';
import { ItemIcon } from './SmelterModal';

interface ChestModalProps {
    building: Building;
    onClose: () => void;
    onDemolish?: () => void;
}

const ChestModal: React.FC<ChestModalProps> = ({ building, onClose, onDemolish }) => {
    const title = 'STORAGE CHEST';
    const color = 'text-amber-400';
    const borderColor = 'border-amber-700';
    const capacity = 20;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className={`bg-slate-900 border-2 ${borderColor} rounded-lg p-6 w-[450px] shadow-2xl animate-fade-in`} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-4">
                    <div>
                        <h2 className={`text-2xl font-bold ${color} tracking-widest uppercase mb-1`}>{title}</h2>
                        <div className="text-xs text-slate-500 font-mono">CAPACITY: <span className={building.inventory.length >= capacity ? "text-red-400" : "text-white"}>{building.inventory.length} / {capacity}</span></div>
                    </div>
                    <div className="text-4xl">📦</div>
                </div>

                <div className="bg-black/30 p-4 rounded border border-slate-700 mb-6">
                    <div className="grid grid-cols-5 gap-2">
                        {building.inventory.map((item, i) => (
                            <div key={i} className="aspect-square bg-slate-800/50 p-2 rounded border border-slate-600 flex items-center justify-center relative group">
                                <ItemIcon type={item.type} />
                                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[0.625rem] bg-black/90 text-white px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-20 pointer-events-none border border-slate-700 shadow-xl">
                                    {item.type}
                                </div>
                            </div>
                        ))}
                        {/* Fill empty slots visually */}
                        {Array.from({ length: Math.max(0, capacity - building.inventory.length) }).map((_, i) => (
                            <div key={`empty-${i}`} className="aspect-square bg-slate-900/30 rounded border border-slate-800/50 flex items-center justify-center">
                                <div className="w-1 h-1 bg-slate-800 rounded-full"></div>
                            </div>
                        ))}
                    </div>
                    {building.inventory.length === 0 && (
                        <div className="mt-2 text-center text-slate-600 text-xs italic">Container Empty</div>
                    )}
                </div>

                <div className="flex gap-2">
                    {onDemolish && (
                        <button onClick={() => { onDemolish(); onClose(); }} className="flex-1 py-3 bg-red-900/50 hover:bg-red-700 text-red-200 hover:text-white font-bold rounded transition-colors border border-red-800 text-xs">
                            DEMOLISH
                        </button>
                    )}
                    <button onClick={onClose} className="flex-[2] py-3 bg-slate-800 hover:bg-slate-700 rounded text-white font-bold transition-colors border border-slate-600">
                        CLOSE
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChestModal;
