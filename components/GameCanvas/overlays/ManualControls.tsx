
import React from 'react';
import { GameEngine } from '../../../services/GameEngine';

interface ManualControlsProps {
    engine: GameEngine;
    selectedBotId: string;
}

const ManualControls: React.FC<ManualControlsProps> = ({ engine, selectedBotId }) => {
    return (
        <div className="flex gap-6 animate-fade-in">
            {/* D-Pad */}
            <div className="grid grid-cols-3 gap-1">
                <div></div>
                <button onMouseDown={() => engine.manualBotMove(selectedBotId, 'up')} className="no-sfx w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">↑</button>
                <div></div>
                <button onMouseDown={() => engine.manualBotMove(selectedBotId, 'left')} className="no-sfx w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">←</button>
                <button onMouseDown={() => engine.manualBotMove(selectedBotId, 'down')} className="no-sfx w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">↓</button>
                <button onMouseDown={() => engine.manualBotMove(selectedBotId, 'right')} className="no-sfx w-8 h-8 bg-slate-700 hover:bg-space-accent hover:text-black rounded border-b-2 border-slate-900 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center text-white font-bold text-xs">→</button>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 justify-center">
                <button onClick={() => engine.manualBotAction(selectedBotId, 'TAKE')} className="no-sfx px-3 py-1 bg-green-900/50 hover:bg-green-600 border border-green-800 text-green-200 text-[0.625rem] font-bold rounded uppercase transition-colors">INTERACT</button>
                <button onClick={() => engine.manualBotAction(selectedBotId, 'DROP')} className="no-sfx px-3 py-1 bg-yellow-900/50 hover:bg-yellow-600 border border-yellow-800 text-yellow-200 text-[0.625rem] font-bold rounded uppercase transition-colors">DROP</button>
            </div>
        </div>
    );
};

export default ManualControls;
