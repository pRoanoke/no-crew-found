
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ModalType } from '../../types';

interface PauseMenuModalProps {
    engine: GameEngine;
    onClose: () => void;
    onResume?: () => void;
    onOpenModal: (type: ModalType) => void;
}

const PauseMenuModal: React.FC<PauseMenuModalProps> = ({ engine, onClose, onResume, onOpenModal }) => {
    const isElectron = !!(window as any).electronAPI;

    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-sm">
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

                 {isElectron && (
                     <button 
                       onClick={() => window.close()} 
                       className="py-3 bg-slate-950 hover:bg-slate-800 text-slate-500 hover:text-white font-bold rounded transition-colors border border-slate-800"
                     >
                       EXIT TO DESKTOP
                     </button>
                 )}
             </div>
         </div>
    );
};

export default PauseMenuModal;
