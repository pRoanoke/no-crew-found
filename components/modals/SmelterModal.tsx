
import React from 'react';
import { Building, ResourceType } from '../../types';

interface SmelterModalProps {
    building: Building;
    onClose: () => void;
    onDemolish?: () => void;
    // onSetRecipe no longer needed for Smelter
    onSave?: () => void;
}

export const ItemIcon: React.FC<{ type: ResourceType }> = ({ type }) => {
    let inner: React.ReactNode = null;
    let className = "w-6 h-6 flex items-center justify-center relative";
    
    switch(type) {
        case ResourceType.IRON_INGOT:
            inner = <div className="w-4 h-3 bg-slate-300 border border-slate-400 rounded-sm" title="Iron Ingot"></div>;
            break;
        case ResourceType.COPPER_INGOT:
            inner = <div className="w-4 h-3 bg-orange-500 border border-orange-400 rounded-sm" title="Copper Ingot"></div>;
            break;
        case ResourceType.GEAR:
            inner = (
                <div className="w-4 h-4 rounded-full border-2 border-dashed border-blue-400 bg-blue-900 animate-spin-slow" title="Gear">
                    <div className="w-1.5 h-1.5 bg-blue-300 rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                </div>
            );
            break;
        case ResourceType.WIRE:
            inner = (
                <svg viewBox="0 0 10 10" className="w-5 h-5 overflow-visible">
                    <circle cx="2" cy="5" r="2" fill="none" stroke="#fdba74" strokeWidth="1.5" />
                    <circle cx="8" cy="5" r="2" fill="none" stroke="#fdba74" strokeWidth="1.5" />
                </svg>
            );
            break;
        case ResourceType.MICRO_SCHEME:
            inner = (
                <div className="w-4 h-4 bg-green-500 rounded-sm relative" title="Micro Scheme">
                    <div className="absolute top-0 left-0 w-1 h-1 bg-yellow-400"></div>
                    <div className="absolute bottom-0 right-0 w-1 h-1 bg-yellow-400"></div>
                </div>
            );
            break;
        case ResourceType.IRON:
            inner = <div className="w-3 h-3 bg-slate-400 rounded-sm rotate-45" title="Iron Ore"></div>;
            break;
        case ResourceType.COPPER:
            inner = <div className="w-3 h-3 bg-orange-600 rounded-sm rotate-45" title="Copper Ore"></div>;
            break;
        case ResourceType.CARBONITE:
            inner = <div className="w-3 h-3 bg-black border border-slate-700 rounded-full" title="Carbonite"></div>;
            break;
        default:
            inner = <div className="w-3 h-3 bg-gray-500 rounded-full"></div>;
    }

    return <div className={className}>{inner}</div>;
};

const SmelterModal: React.FC<SmelterModalProps> = ({ building, onClose, onDemolish, onSave }) => {
    const title = 'ORE SMELTERY';
    const color = 'text-orange-400';
    const borderColor = 'border-orange-700';
    
    // Smelter doesn't support drag-drop logic from output currently based on previous rules, 
    // but we'll keep the structure simple.

    const renderInputSection = () => {
        const inv = building.inventory;
        return (
            <div 
                className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col min-h-[100px]"
            >
                <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 flex justify-between">
                    <span>Input Buffer</span>
                    <span>{inv.length} / 5</span>
                </div>
                {inv.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                        {inv.map((item, i) => <ItemIcon key={i} type={item.type} />)}
                    </div>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-slate-600 text-xs italic">Drop Ores Here</div>
                )}
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className={`bg-slate-900 border-2 ${borderColor} rounded-lg p-6 w-[450px] shadow-2xl animate-fade-in`} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-4">
                    <div className="w-full">
                        <div className="flex justify-between items-center w-full">
                            <h2 className={`text-2xl font-bold ${color} tracking-widest uppercase mb-1`}>{title}</h2>
                            <div className="text-4xl">🔥</div>
                        </div>
                        <div className="flex justify-between items-end mt-2">
                            <div className="text-xs text-slate-500 font-mono">STATUS: <span className={building.status === 'PROCESSING' ? 'text-green-400 animate-pulse' : 'text-slate-400'}>{building.status}</span></div>
                            {building.status === 'PROCESSING' && (
                                <span className="text-[10px] text-orange-400 font-mono animate-pulse">SMELTING...</span>
                            )}
                        </div>
                        {/* PROGRESS BAR */}
                        <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden border border-slate-700/50">
                            <div 
                                className="h-full bg-gradient-to-r from-orange-600 to-orange-400 transition-all duration-200 ease-out" 
                                style={{ width: `${(building.progress || 0) * 100}%` }}
                            />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                    {renderInputSection()}

                    <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col min-h-[100px]">
                        <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 flex justify-between">
                            <span>Output Buffer</span>
                            <span>{building.output.length} / 5</span>
                        </div>
                        {building.output.length > 0 ? (
                            <div className="flex flex-wrap justify-center gap-1">
                                {building.output.map((item, i) => (
                                    <div 
                                        key={i} 
                                        className="cursor-default"
                                    >
                                        <ItemIcon type={item.type} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-slate-600 text-xs italic">Empty</div>
                        )}
                    </div>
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

export default SmelterModal;
