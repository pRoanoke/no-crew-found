
import React from 'react';
import { ModalType } from '../../types';

interface StoryModalProps {
    modalType: ModalType;
    onClose: () => void;
}

const StoryModal: React.FC<StoryModalProps> = ({ modalType, onClose }) => {
    let title = "";
    let msg: React.ReactNode = "";
    let color = "text-white";
    let icon = "⚡";

    if (modalType === 'STORAGE_UNLOCKED') {
        title = "POWER FLUX STABILIZED";
        msg = (
        <div className="space-y-4">
            <p>Main Generators operating at 50% capacity. Magnetic locks on the Station Wing (Storage, Quarters, Labs) have disengaged. The expansion of our automated empire begins now.</p>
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-slate-900 border-2 border-slate-600 rounded-xl p-8 w-[500px] shadow-[0_0_50px_rgba(0,0,0,0.8)] animate-bounce-in text-center relative overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="absolute -top-10 -right-10 text-9xl opacity-5 grayscale rotate-12">{icon}</div>
                <div className="text-6xl mb-4">{icon}</div>
                <h2 className={`text-3xl font-bold mb-4 ${color} tracking-widest`}>{title}</h2>
                <div className="text-slate-300 mb-8 leading-relaxed text-lg font-light">{msg}</div>
                
                <button onClick={onClose} className="px-8 py-3 bg-slate-700 hover:bg-slate-600 rounded text-white font-bold text-lg shadow-lg transform hover:scale-105 transition-all">
                    Acknowledge
                </button>
            </div>
        </div>
    );
};

export default StoryModal;
