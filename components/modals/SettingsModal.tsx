
import React, { useState, useEffect } from 'react';

interface SettingsModalProps {
    onClose: () => void;
    volumeSettings?: { music: number; sfx: number };
    onVolumeChange?: (type: 'music'|'sfx', val: number) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, volumeSettings, onVolumeChange }) => {
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        if ((window as any).electronAPI) {
            (window as any).electronAPI.isFullscreen().then(setIsFullscreen);
        }
    }, []);

    const toggleFullscreen = () => {
        if ((window as any).electronAPI) {
            (window as any).electronAPI.setFullscreen(!isFullscreen);
            setIsFullscreen(!isFullscreen);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
             <div className="bg-slate-900 border border-slate-700 rounded-lg p-8 w-[400px] shadow-2xl flex flex-col gap-6 animate-fade-in">
                 <h2 className="text-2xl font-bold text-center text-white uppercase tracking-widest mb-2">Settings</h2>
                 
                 <div className="space-y-4">
                     <div>
                         <label className="text-xs text-slate-400 uppercase font-bold block mb-2">Music Volume</label>
                         <input 
                            type="range" 
                            min="0" max="1" step="0.1" 
                            value={volumeSettings?.music || 0} 
                            onChange={(e) => onVolumeChange?.('music', parseFloat(e.target.value))}
                            className="w-full accent-emerald-500"
                         />
                     </div>
                     <div>
                         <label className="text-xs text-slate-400 uppercase font-bold block mb-2">SFX Volume</label>
                         <input 
                            type="range" 
                            min="0" max="1" step="0.1" 
                            value={volumeSettings?.sfx || 0} 
                            onChange={(e) => onVolumeChange?.('sfx', parseFloat(e.target.value))}
                            className="w-full accent-blue-500"
                         />
                     </div>

                     <div className="flex justify-between items-center pt-2">
                        <label className="text-xs text-slate-400 uppercase font-bold">Window Mode</label>
                        <button 
                            onClick={toggleFullscreen}
                            className={`px-3 py-1 text-xs font-bold rounded border ${isFullscreen ? 'bg-slate-800 text-slate-300 border-slate-600' : 'bg-slate-700 text-white border-slate-500'}`}
                        >
                            {isFullscreen ? 'FULLSCREEN' : 'WINDOWED'}
                        </button>
                     </div>
                 </div>

                 <button 
                   onClick={onClose} 
                   className="py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded transition-colors border border-slate-600"
                 >
                   CLOSE
                 </button>
             </div>
         </div>
    );
};

export default SettingsModal;
