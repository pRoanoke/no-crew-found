
import React from 'react';
import { Building } from '../../types';

interface SmelterModalProps {
    building: Building;
    onClose: () => void;
    onDemolish?: () => void;
}

const SmelterModal: React.FC<SmelterModalProps> = ({ building, onClose, onDemolish }) => {
    const isSmelter = building.type === 'SMELTERY';
    const title = isSmelter ? 'ORE SMELTERY' : 'ASSEMBLER UNIT';
    const color = isSmelter ? 'text-orange-400' : 'text-blue-400';
    const borderColor = isSmelter ? 'border-orange-700' : 'border-blue-700';
    
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className={`bg-slate-900 border-2 ${borderColor} rounded-lg p-6 w-[450px] shadow-2xl animate-fade-in`} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-4">
                    <div>
                        <h2 className={`text-2xl font-bold ${color} tracking-widest uppercase mb-1`}>{title}</h2>
                        <div className="text-xs text-slate-500 font-mono">STATUS: <span className={building.status === 'PROCESSING' ? 'text-green-400 animate-pulse' : 'text-slate-400'}>{building.status}</span></div>
                    </div>
                    <div className="text-4xl">{isSmelter ? '🔥' : '⚙️'}</div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                    {/* INPUT SLOT */}
                    <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col items-center justify-center min-h-[100px]">
                        <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Input Buffer</div>
                        {building.inventory.length > 0 ? (
                            <div className="text-lg font-mono text-white">
                                {building.inventory.length} <span className="text-xs text-slate-400">Items</span>
                            </div>
                        ) : (
                            <div className="text-slate-600 text-xs italic">Empty</div>
                        )}
                    </div>

                    {/* OUTPUT SLOT */}
                    <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col items-center justify-center min-h-[100px]">
                        <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Output Buffer</div>
                        {building.output.length > 0 ? (
                            <div className="text-lg font-mono text-white">
                                {building.output.length} <span className="text-xs text-slate-400">Items</span>
                            </div>
                        ) : (
                            <div className="text-slate-600 text-xs italic">Empty</div>
                        )}
                    </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-6">
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1 uppercase font-bold">
                        <span>Processing Cycle</span>
                        <span>{Math.round(building.progress * 100)}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                            className={`h-full transition-all duration-300 ${isSmelter ? 'bg-orange-500' : 'bg-blue-500'}`} 
                            style={{ width: `${building.progress * 100}%` }}
                        />
                    </div>
                </div>

                <div className="bg-slate-800/50 p-3 rounded text-[10px] text-slate-400 leading-relaxed border border-slate-700/50">
                    <span className="text-white font-bold">System Note:</span> Use <code className="bg-black/30 px-1 rounded text-emerald-400">bot.drop()</code> to feed items into the Input Buffer. The machine will automatically process valid recipes. Use <code className="bg-black/30 px-1 rounded text-emerald-400">bot.take()</code> to retrieve finished goods from the Output Buffer.
                </div>

                <div className="flex gap-2 mt-6">
                    {onDemolish && (
                        <button onClick={() => { onDemolish(); onClose(); }} className="flex-1 py-3 bg-red-900/50 hover:bg-red-700 text-red-200 hover:text-white font-bold rounded transition-colors border border-red-800 text-xs">
                            DEMOLISH
                        </button>
                    )}
                    <button onClick={onClose} className="flex-[2] py-3 bg-slate-800 hover:bg-slate-700 rounded text-white font-bold transition-colors border border-slate-600">
                        CLOSE TERMINAL
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SmelterModal;
