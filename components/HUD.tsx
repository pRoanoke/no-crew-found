
import React from 'react';
import { MAX_FUEL_CAPACITY } from '../constants';

export interface StoryTask {
    id: string;
    text: string;
    complete: boolean;
}

interface HUDProps {
    credits: number;
    fuel: number;
    zoom: number;
    setZoom: (z: number) => void;
    paused: boolean;
    pauseRequested: boolean;
    togglePause: () => void;
    tasks: StoryTask[]; // Updated prop
    isTaskComplete: boolean;
}

const HUD: React.FC<HUDProps> = ({ 
    credits, 
    fuel, 
    zoom, 
    setZoom, 
    paused, 
    pauseRequested, 
    togglePause,
    tasks,
    isTaskComplete
}) => {
    
    // Drift Calc
    const driftPercent = Math.round(10 + (fuel / MAX_FUEL_CAPACITY) * 90);

    return (
        <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none z-10">
            <div className="pointer-events-auto">
                <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 tracking-tighter shadow-cyan-500/50 drop-shadow-lg select-none">
                    NO CREW FOUND
                </h1>
                <p className="text-xs text-slate-400 select-none">Modular Automation Ship</p>
            </div>
            
            <div className="flex gap-4 items-start transition-all duration-75">
                {/* ZOOM CONTROLS */}
                <div className="bg-slate-900/90 border border-slate-700 p-1 rounded flex gap-1 h-fit pointer-events-auto">
                    <button onClick={() => setZoom(Math.max(0.5, zoom - 0.1))} className="px-2 hover:bg-slate-700 text-slate-300">-</button>
                    <span className="text-xs text-slate-400 flex items-center select-none w-10 justify-center">{Math.round(zoom * 100)}%</span>
                    <button onClick={() => setZoom(Math.min(3.0, zoom + 0.1))} className="px-2 hover:bg-slate-700 text-slate-300">+</button>
                </div>

                {/* PAUSE BUTTON */}
                <div className="bg-slate-900/90 border border-slate-700 p-1 rounded flex gap-1 h-fit items-center pointer-events-auto">
                    <button 
                        onClick={togglePause} 
                        className={`px-3 py-1 text-xs rounded font-bold min-w-[80px] ${
                            paused 
                            ? 'bg-yellow-600 text-white' 
                            : pauseRequested 
                                ? 'bg-yellow-900 text-yellow-200 animate-pulse' 
                                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                        }`}
                    >
                        {paused ? 'RESUME' : pauseRequested ? 'PAUSING...' : 'PAUSE'}
                    </button>
                </div>

                {/* SYSTEM WIDGET */}
                <div className="bg-slate-900/95 backdrop-blur border border-slate-700 rounded-lg shadow-lg shadow-purple-900/20 w-64 overflow-hidden pointer-events-auto">
                    <div className="flex border-b border-slate-700">
                        <div className="flex-1 py-2 text-xs font-bold bg-slate-800 text-cyan-400 text-center select-none">
                        SYSTEMS
                        </div>
                    </div>
                    
                    <div className="p-3">
                        <div className="space-y-3">
                            {/* Credits Hidden per user request */}
                            {/* 
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-slate-400 uppercase select-none">Credits</span>
                                <span className="text-xl font-mono text-yellow-400">{credits.toLocaleString()} ₡</span>
                            </div> 
                            */}
                            
                            <div>
                                <div className="flex justify-between text-xs mb-1">
                                    <span className="text-slate-400 uppercase select-none">Engine Fuel</span>
                                    <span className={fuel < 500 ? 'text-red-500 animate-pulse' : 'text-slate-300'}>
                                    {Math.round(fuel)} / {MAX_FUEL_CAPACITY}
                                    </span>
                                </div>
                                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                    <div 
                                    className={`h-full transition-all duration-500 ${fuel < 500 ? 'bg-red-500' : 'bg-orange-500'}`} 
                                    style={{ width: `${(fuel / MAX_FUEL_CAPACITY) * 100}%` }}
                                    />
                                </div>
                                <p className="text-[0.625rem] text-slate-500 mt-1 select-none">
                                    Drift Speed: {fuel > 0 ? `${driftPercent}%` : '10% (CRITICAL)'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* CURRENT TASKS */}
                    <div className="border-t border-slate-700">
                        <div className="flex border-b border-slate-800">
                            <div className="flex-1 py-1 text-[0.625rem] font-bold bg-slate-800 text-yellow-500 text-center select-none tracking-widest">
                                CURRENT OBJECTIVES
                            </div>
                        </div>
                        <div className="p-3 bg-black/20 space-y-2">
                            {tasks.map((task) => (
                                <div 
                                    key={task.id} 
                                    className={`flex gap-2 items-start transition-all duration-1000 ${task.complete ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}`}
                                >
                                    <span className={`text-[10px] mt-0.5 ${task.complete ? 'text-emerald-500' : 'text-slate-600'}`}>
                                        {task.complete ? '☑' : '☐'}
                                    </span>
                                    <p className={`text-[0.625rem] font-mono leading-tight ${task.complete ? 'text-emerald-400 line-through opacity-60' : 'text-slate-300'}`}>
                                        {task.text}
                                    </p>
                                </div>
                            ))}
                            {tasks.every(t => t.complete) && (
                                <p className="text-[0.625rem] text-slate-500 italic text-center animate-pulse">Pending new orders...</p>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default HUD;
