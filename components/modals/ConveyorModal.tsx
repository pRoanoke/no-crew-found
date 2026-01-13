
import React, { useState } from 'react';
import { Building } from '../../types';

interface ConveyorModalProps {
    building: Building;
    onClose: () => void;
    onRotate: (dir: 'up' | 'down' | 'left' | 'right') => void;
    onDemolish?: () => void;
    onTogglePower?: () => void;
}

const ConveyorModal: React.FC<ConveyorModalProps> = ({ building, onClose, onRotate, onDemolish, onTogglePower }) => {
    const dir = building.direction || 'right';
    const [isDisabled, setIsDisabled] = useState(!!building.disabled);

    const handleToggle = () => {
        setIsDisabled(!isDisabled);
        if (onTogglePower) onTogglePower();
    };
    
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-slate-900 border-2 border-slate-600 rounded-lg p-6 w-[350px] shadow-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-4">
                    <div>
                        <h2 className="text-xl font-bold text-slate-300 tracking-widest uppercase mb-1">CONVEYOR BELT</h2>
                        <div className="text-xs text-slate-500 font-mono">FLOW DIRECTION: <span className="text-white">{dir.toUpperCase()}</span></div>
                    </div>
                    <div className="text-4xl">⟳</div>
                </div>

                <div className={`bg-black/30 p-4 rounded border ${isDisabled ? 'border-red-900/50' : 'border-slate-700'} mb-6 flex flex-col items-center justify-center min-h-[80px] relative overflow-hidden transition-colors`}>
                    {isDisabled && (
                        <div className="absolute inset-0 bg-red-900/20 flex items-center justify-center pointer-events-none">
                            <span className="text-red-500 font-bold text-xs uppercase tracking-widest border border-red-500 px-2 py-1 rounded rotate-[-10deg]">STOPPED</span>
                        </div>
                    )}
                    
                    {building.holding ? (
                        <div className="text-center z-10">
                            <div className="text-[10px] text-slate-500 uppercase font-bold mb-1">Current Load</div>
                            <div className="text-lg font-mono text-white">{building.holding.type}</div>
                        </div>
                    ) : (
                        <span className="text-slate-600 text-xs italic z-10">Belt Empty</span>
                    )}
                </div>

                <div className="grid grid-cols-3 gap-2 mb-6 max-w-[200px] mx-auto relative">
                    <div></div>
                    <button 
                        onClick={() => onRotate('up')} 
                        className={`w-12 h-12 rounded border-2 flex items-center justify-center font-bold text-xl transition-all ${dir === 'up' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-700 hover:text-white'}`}
                    >
                        ↑
                    </button>
                    <div></div>
                    
                    <button 
                        onClick={() => onRotate('left')} 
                        className={`w-12 h-12 rounded border-2 flex items-center justify-center font-bold text-xl transition-all ${dir === 'left' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-700 hover:text-white'}`}
                    >
                        ←
                    </button>
                    
                    {/* CENTER TOGGLE BUTTON */}
                    <div className="flex items-center justify-center">
                        <button 
                            onClick={handleToggle}
                            className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all shadow-lg ${isDisabled ? 'bg-red-600 border-red-400 text-white animate-pulse' : 'bg-green-600 border-green-400 text-white'}`}
                            title={isDisabled ? "Resume Belt" : "Stop Belt"}
                        >
                            {isDisabled ? '❚❚' : '▶'}
                        </button>
                    </div>

                    <button 
                        onClick={() => onRotate('right')} 
                        className={`w-12 h-12 rounded border-2 flex items-center justify-center font-bold text-xl transition-all ${dir === 'right' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-700 hover:text-white'}`}
                    >
                        →
                    </button>

                    <div></div>
                    <button 
                        onClick={() => onRotate('down')} 
                        className={`w-12 h-12 rounded border-2 flex items-center justify-center font-bold text-xl transition-all ${dir === 'down' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-700 hover:text-white'}`}
                    >
                        ↓
                    </button>
                    <div></div>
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

export default ConveyorModal;
