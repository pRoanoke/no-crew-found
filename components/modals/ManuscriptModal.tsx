
import React from 'react';
import { BUILDINGS } from '../../constants/buildings';

interface ManuscriptModalProps {
    onClose: () => void;
}

const ManuscriptModal: React.FC<ManuscriptModalProps> = ({ onClose }) => {
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-slate-900 border-2 border-emerald-600/50 rounded-xl p-8 w-[600px] shadow-[0_0_50px_rgba(16,185,129,0.2)] animate-bounce-in relative overflow-hidden" onClick={e => e.stopPropagation()}>
                
                {/* Background Element */}
                <div className="absolute top-0 right-0 p-8 opacity-10 text-9xl">📜</div>

                <div className="flex items-start gap-6 relative z-10">
                    <div className="bg-emerald-900/30 p-4 rounded-lg border border-emerald-700/50 flex-shrink-0">
                        <div className="text-4xl">💾</div>
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-emerald-400 mb-2 tracking-widest uppercase">Encrypted Data Recovered</h2>
                        <h3 className="text-white font-serif italic text-lg mb-4">"Standard Construction Protocols: Vol. 1"</h3>
                        
                        <div className="text-slate-300 space-y-4 text-sm leading-relaxed">
                            <p>
                                Analysis of the recovered cache reveals blueprints for advanced station modules.
                                The construction of specialized machinery is now authorized.
                            </p>
                            
                            <div className="bg-black/40 p-4 rounded border border-slate-700/50 grid grid-cols-2 gap-4 max-h-[200px] overflow-y-auto custom-scrollbar">
                                {Object.values(BUILDINGS).map(b => (
                                    <div key={b.id}>
                                        <div className={`${b.color} font-bold mb-1 flex items-center gap-2`}>
                                            <span>{b.icon}</span> {b.name.toUpperCase()}
                                        </div>
                                        <div className="text-xs text-slate-400">{b.desc}</div>
                                    </div>
                                ))}
                            </div>

                            <p className="text-emerald-200/80 text-xs mt-2 bg-emerald-900/20 p-2 rounded">
                                ℹ️ <b>HOW TO BUILD:</b> Inspect any empty tile in the station sectors (Quarters, Lab, etc). If enough resources are present on the tile, the construction option will appear.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="mt-8 flex justify-end">
                    <button onClick={onClose} className="px-8 py-3 bg-emerald-700 hover:bg-emerald-600 rounded text-white font-bold shadow-lg transform hover:scale-105 transition-all border border-emerald-500">
                        Download Blueprints
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ManuscriptModal;
