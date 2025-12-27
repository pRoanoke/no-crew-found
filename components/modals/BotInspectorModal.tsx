
import React from 'react';
import { GameEngine } from '../../services/GameEngine';
import { BASE_BOT_CAPACITY, BOT_CAPACITY_INC } from '../../constants';

interface BotInspectorModalProps {
    engine: GameEngine;
    selectedBotId: string;
    onClose: () => void;
}

const BotInspectorModal: React.FC<BotInspectorModalProps> = ({ engine, selectedBotId, onClose }) => {
    const bot = engine.state.bots.find(b => b.id === selectedBotId);
    if (!bot) return null;
    
    const cap = BASE_BOT_CAPACITY + (bot.carryLevel || 0) * BOT_CAPACITY_INC;
    const curr = bot.holding.length; 

    // Create empty slots for visual inventory
    const slots = [];
    bot.holding.forEach(item => {
        slots.push(item.type);
    });
    while (slots.length < cap) { slots.push(null); }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-slate-900 border-2 border-slate-600 rounded-lg w-[400px] shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                
                {/* Header */}
                <div className="bg-slate-800 p-4 border-b border-slate-600 flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full border-2 border-slate-500 flex items-center justify-center bg-slate-900">
                            <div className="w-4 h-4 rounded-full" style={{backgroundColor: bot.color}}></div>
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white tracking-wide uppercase font-mono">{bot.name}</h2>
                        <div className="text-[0.625rem] text-slate-400">ID: {bot.id.toUpperCase()}</div>
                    </div>
                </div>
                <div className={`px-3 py-1 rounded text-xs font-bold font-mono border ${bot.active ? 'bg-green-900/50 border-green-500 text-green-400' : 'bg-red-900/50 border-red-500 text-red-400'}`}>
                    {bot.active ? '● ONLINE' : '○ OFFLINE'}
                </div>
                </div>

                {/* Body */}
                <div className="p-6 bg-slate-900/50">
                    
                    {/* Diagnostics - Full Width */}
                    <div className="space-y-4">
                        
                        <div className="bg-black/40 border border-slate-700 p-3 rounded">
                            <div className="flex justify-between items-center mb-2">
                            <span className="text-xs text-slate-500 font-bold uppercase">Cargo Hold</span>
                            <span className={`text-xs font-mono ${curr >= cap ? 'text-red-400' : 'text-green-400'}`}>{curr}/{cap} UNITS</span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                                {slots.map((type, idx) => (
                                    <div key={idx} className={`aspect-square rounded-sm border ${type ? 'border-slate-500' : 'border-slate-800 bg-slate-800/50'}`} title={type || 'Empty'}>
                                        {type && (
                                        <div className="w-full h-full flex items-center justify-center text-[0.625rem]">
                                            {type === 'CARBONITE' && '⚫'}
                                            {type === 'IRON' && '⚪'}
                                            {type === 'GOLD' && '🟡'}
                                            {type === 'ICE' && '🔵'}
                                            {type === 'TRASH' && '🟤'}
                                            {type === 'COPPER' && '🟠'}
                                        </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-black/40 border border-slate-700 p-3 rounded">
                        <span className="text-xs text-slate-500 font-bold uppercase block mb-1">Status Log</span>
                        <div className="font-mono text-[0.625rem] text-slate-300 h-16 overflow-y-auto whitespace-pre-wrap">
                            {bot.crashed ? <span className="text-red-500">&gt;&gt; CRITICAL FAILURE<br/>&gt;&gt; {bot.errorMessage}</span> : 
                                bot.active ? <span className="text-green-500 animate-pulse">&gt;&gt; RUNNING SCRIPT...<br/>&gt;&gt; ACTION: {bot.currentAction?.type || "THINKING"}</span> :
                                <span className="text-slate-500">&gt;&gt; STANDBY MODE<br/>&gt;&gt; AWAITING INPUT</span>}
                        </div>
                        </div>

                    </div>
                </div>

                {/* Footer */}
                <div className="bg-slate-800 p-3 border-t border-slate-600">
                    <button onClick={onClose} className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded text-sm transition-colors">CLOSE TERMINAL</button>
                </div>
            </div>
        </div>
    );
};

export default BotInspectorModal;
