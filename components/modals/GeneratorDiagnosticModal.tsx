
import React from 'react';
import { GameEngine } from '../../services/GameEngine';

interface GeneratorDiagnosticModalProps {
    engine: GameEngine;
    onClose: () => void;
}

const GeneratorDiagnosticModal: React.FC<GeneratorDiagnosticModalProps> = ({ engine, onClose }) => {
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md">
             <div className="bg-slate-950 border border-slate-700 w-[600px] p-8 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center animate-fade-in rounded-lg">
                
                {/* Scanlines */}
                <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMDAwIiAvPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSIxIiBmaWxsPSJyZ2JhKDUwLCAyNTUsIDUwLCAwLjAzKSIgLz4KPC9zdmc+')] opacity-30 z-10"></div>
                
                <div className="text-slate-500 font-mono text-sm mb-8 border-b border-slate-800 w-full text-center pb-2 tracking-[0.2em] z-20">
                    SYSTEM DIAGNOSTIC // ENGINE_CORE
                </div>

                <div className="font-mono text-sm w-full space-y-4 mb-8 z-20">
                    <div className="flex justify-between items-center border-b border-slate-800/50 pb-2">
                        <span className="text-slate-400">OPERATIONAL STATUS</span>
                        <span className="text-red-500 font-bold animate-pulse">OFFLINE</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-800/50 pb-2">
                        <span className="text-slate-400">FUEL CELL CAPACITY</span>
                        <span className="text-red-400">CRITICAL (0%)</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-800/50 pb-2">
                        <span className="text-slate-400">REQUIRED FUEL TYPE</span>
                        <span className="text-white font-bold">CARBONITE</span>
                    </div>
                    
                    <div className="mt-4 p-3 bg-emerald-900/10 border border-emerald-900/30 rounded text-center">
                        <span className="text-emerald-500 text-xs tracking-wider">${'>>'} SENSORS DETECT CARBONITE IN NEARBY DEBRIS {'<<'}</span>
                    </div>
                </div>

                <button 
                    onClick={() => {
                        engine.inspectGenerator();
                        onClose();
                    }}
                    className="px-8 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-slate-500 text-white font-mono text-sm font-bold tracking-widest transition-all z-20 rounded shadow-lg group w-full"
                >
                    <span className="group-hover:text-emerald-400 transition-colors">INITIATE RECOVERY SEQUENCE</span>
                </button>
             </div>
        </div>
    );
};

export default GeneratorDiagnosticModal;
