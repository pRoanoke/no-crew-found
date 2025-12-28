
import React, { useState, useEffect } from 'react';

interface SettingsModalProps {
    onClose: () => void;
    settings?: { music: number; sfx: number; interfaceSize: number };
    onSettingChange?: (type: 'music'|'sfx'|'interfaceSize', val: number) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, settings, onSettingChange }) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [maxSafeScale, setMaxSafeScale] = useState(1.5);

    useEffect(() => {
        if ((window as any).electronAPI) {
            (window as any).electronAPI.isFullscreen().then(setIsFullscreen);
        }

        // Calculate max safe scale based on resolution
        const checkSafeScale = () => {
             // 720px is the baseline height for 1.0x scale
             const calculated = Math.max(0.75, window.innerHeight / 750);
            setMaxSafeScale(Math.round(calculated*20)/20 - 0.05);
        };
        checkSafeScale();
        window.addEventListener('resize', checkSafeScale);
        return () => window.removeEventListener('resize', checkSafeScale);
    }, []);

    const toggleFullscreen = () => {
        if ((window as any).electronAPI) {
            (window as any).electronAPI.setFullscreen(!isFullscreen);
            setIsFullscreen(!isFullscreen);
        }
    };

    const currentSize = settings?.interfaceSize ?? 1.0;
    const isClamped = currentSize >= maxSafeScale;
    const effectiveRate = isClamped ? maxSafeScale : currentSize;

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
                            value={settings?.music ?? 0.5} 
                            onChange={(e) => onSettingChange?.('music', parseFloat(e.target.value))}
                            className="w-full accent-emerald-500"
                         />
                     </div>
                     <div>
                         <label className="text-xs text-slate-400 uppercase font-bold block mb-2">SFX Volume</label>
                         <input 
                            type="range" 
                            min="0" max="1" step="0.1" 
                            value={settings?.sfx ?? 0.5} 
                            onChange={(e) => onSettingChange?.('sfx', parseFloat(e.target.value))}
                            className="w-full accent-blue-500"
                         />
                     </div>
                     
                     <div className="border-t border-slate-800 pt-4">
                         <div className="flex justify-between items-center mb-2">
                             <label className="text-xs text-slate-400 uppercase font-bold">Interface Size</label>
                             <div className="text-right">
                                <span className="text-xs text-slate-500 font-mono">{Math.round(effectiveRate * 100)}%</span>
                                {isClamped && <span className="block text-[0.625rem] text-yellow-500">(Capped by resolution)</span>}
                             </div>
                         </div>
                         <input 
                            type="range" 
                            min="0.75" max={Math.round(maxSafeScale*20)/20} step="0.05"
                            value={currentSize} 
                            onChange={(e) => onSettingChange?.('interfaceSize', parseFloat(e.target.value))}
                            className="w-full accent-purple-500"
                         />
                         <p className="text-[10px] text-slate-600 mt-1">Adjusts UI font size (0.75x to 1.5x)</p>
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
