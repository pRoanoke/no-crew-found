
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import TerminalBoot from './TerminalBoot';

interface SystemBootModalProps {
    engine: GameEngine;
    onClose: () => void;
}

const SystemBootModal: React.FC<SystemBootModalProps> = ({ engine, onClose }) => {
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black cursor-wait">
            <div className="w-[700px] h-[500px] bg-black p-8 border border-slate-800 shadow-[0_0_30px_rgba(0,0,0,0.8)] flex flex-col items-center justify-center relative">
                {/* Scanlines Effect */}
                <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMDAwIiAvPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSIxIiBmaWxsPSJyZ2JhKDUwLCAyNTUsIDUwLCAwLjAzKSIgLz4KPC9zdmc+')] opacity-50 z-10"></div>
                
                <h2 className="text-xs text-slate-600 font-mono absolute top-4 left-4">BOOT_SEQ_V0.9</h2>
                
                <TerminalBoot onComplete={() => {
                    engine.completeTutorial(); 
                    engine.setPaused(false);
                    onClose();
                }} />
            </div>
        </div>
    );
};

export default SystemBootModal;
