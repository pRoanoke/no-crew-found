
import React from 'react';
import { GameEngine } from '../../services/GameEngine';

interface GeneratorDiagnosticModalProps {
    engine: GameEngine;
    onClose: () => void;
}

const GeneratorDiagnosticModal: React.FC<GeneratorDiagnosticModalProps> = ({ engine, onClose }) => {
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md">
             <div className="bg-black border-2 border-red-900 w-[500px] p-8 shadow-[0_0_50px_rgba(220,38,38,0.3)] relative overflow-hidden flex flex-col items-center justify-center animate-fade-in">
                
                {/* Scanlines */}
                <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMDAwIiAvPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSIxIiBmaWxsPSJyZ2JhKDUwLCAyNTUsIDUwLCAwLjAzKSIgLz4KPC9zdmc+')] opacity-50 z-10"></div>
                
                <div className="text-red-600 font-mono text-sm mb-6 border-b border-red-900/50 w-full text-center pb-2 tracking-widest">
                    SYSTEM DIAGNOSTIC // ENGINE_CORE
                </div>

                <div className="font-mono text-red-500 text-lg space-y-2 mb-8 text-center leading-relaxed">
                    <p className="animate-pulse">ERROR STATE: OUT OF FUEL</p>
                    <p>LAST REFUELING: LONG TIME AGO</p>
                    <p>REQUIRED: CARBONITE</p>
                    <p>CARBONITE IS DETECTED ACROSS SPACE JUNK</p>
                </div>

                <button 
                    onClick={() => {
                        engine.inspectGenerator();
                        onClose();
                    }}
                    className="px-6 py-2 bg-green-900/20 hover:bg-green-900/40 border border-green-800 text-green-500 font-mono font-bold tracking-widest hover:text-green-400 transition-colors z-20"
                >
                    &gt; ENABLE MANIPULATOR INTERFACE
                </button>
             </div>
        </div>
    );
};

export default GeneratorDiagnosticModal;
