
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { ModalType } from '../../types';

interface DifficultySelectModalProps {
    engine: GameEngine;
    onOpenModal: (type: ModalType) => void;
}

const DifficultySelectModal: React.FC<DifficultySelectModalProps> = ({ engine, onOpenModal }) => {
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl">
            <div className="bg-slate-900 border-2 border-slate-700 p-8 w-[600px] shadow-2xl relative animate-fade-in">
                <h1 className="text-3xl font-bold text-center mb-2 text-white tracking-widest uppercase">Select Operator Mode</h1>
                <p className="text-slate-400 text-center mb-8 text-sm">This choice establishes your interface protocols.</p>
                
                <div className="grid grid-cols-2 gap-6 text-left">
                    <button 
                      onClick={() => { 
                          engine.chooseTutorial(false); 
                          onOpenModal('SYSTEM_BOOT');
                      }} 
                      className="p-6 bg-slate-800/50 hover:bg-emerald-900/20 border border-slate-600 hover:border-emerald-500 rounded-lg transition-all group"
                    >
                        <div className="text-xl font-bold text-emerald-400 mb-2 group-hover:text-emerald-300">New Recruit</div>
                        <p className="text-sm text-slate-400 group-hover:text-slate-300 leading-relaxed">
                            <span className="text-emerald-500 block mb-2 font-mono text-xs">"I am new to JavaScript."</span>
                            Initialize training. Enable syntax guides, educational hints, and step-by-step tutorials.
                        </p>
                    </button>
                    
                    <button 
                      onClick={() => { 
                          engine.chooseTutorial(true); 
                          onOpenModal('SYSTEM_BOOT');
                      }} 
                      className="p-6 bg-slate-800/50 hover:bg-purple-900/20 border border-slate-600 hover:border-purple-500 rounded-lg transition-all group"
                    >
                        <div className="text-xl font-bold text-purple-400 mb-2 group-hover:text-purple-300">Experienced Operator</div>
                        <p className="text-sm text-slate-400 group-hover:text-slate-300 leading-relaxed">
                            <span className="text-purple-500 block mb-2 font-mono text-xs">"I know how to code."</span>
                            Skip the onboarding. Disable hand-holding. Give me a raw terminal and full manual control.
                        </p>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DifficultySelectModal;
