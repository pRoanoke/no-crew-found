
import React, { useState, useEffect } from 'react';
import { Bot, Manipulator } from '../../types';

interface EditorActionBarProps {
    executionLine?: number;
    hasUnsavedChanges: boolean;
    isCompact: boolean;
    activeBot?: Bot;
    manipulator: Manipulator;
    isManipulator: boolean;
    isGlobal: boolean;
    hasErrors: boolean;
    selectedText: string;
    onRun: () => void;
    onToggleLoop: () => void;
    onToggleRollback: () => void;
    onHalt?: () => void; 
}

export const EditorActionBar: React.FC<EditorActionBarProps> = ({
    executionLine,
    hasUnsavedChanges,
    isCompact,
    activeBot,
    manipulator,
    isManipulator,
    isGlobal,
    hasErrors,
    selectedText,
    onRun,
    onToggleLoop,
    onToggleRollback,
    onHalt
}) => {
    const [confirmHalt, setConfirmHalt] = useState(false);
    const [isHovering, setIsHovering] = useState(false);

    const botIsLooping = activeBot?.loop || false;
    const botIsActive = activeBot?.active || false; 
    const botIsRollback = activeBot?.rollback || false;
    const botIsRunning = activeBot?.isRunning || false;
    const botHasActions = (activeBot?.actionQueue.length || 0) > 0 || !!activeBot?.currentAction;
    
    // Busy means the bot is doing something (Running code, animating, or rolling back)
    const botIsBusy = botIsRunning || botHasActions || activeBot?.rollbackActive;
    
    // Reset confirm state when execution state changes
    useEffect(() => {
        if (!botIsActive && !botIsBusy) {
            setConfirmHalt(false);
            setIsHovering(false);
        }
    }, [botIsActive, botIsBusy]);

    let mainButtonText = "RUN";
    let mainButtonColor = "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20";
    let isButtonDisabled = hasErrors;
    
    const isConfigDisabled = botIsActive || botIsBusy;

    const handleMainClick = () => {
        if (activeBot) {
            // Priority 1: Rollback is happening -> Allow Halt
            if (activeBot.rollbackActive) {
                if (!confirmHalt) setConfirmHalt(true);
                else { onHalt?.(); setConfirmHalt(false); }
                return;
            }

            // Priority 2: Looping Active -> Stop Loop (Graceful)
            if (botIsActive && botIsLooping) {
                onRun(); // Toggles loop off, transitions to "FINISHING..."
                return;
            }

            // Priority 3: Busy (Running Once OR Finishing a loop) -> Allow Halt
            if (botIsActive && !botIsLooping && botIsBusy) {
                if (!confirmHalt) setConfirmHalt(true);
                else { onHalt?.(); setConfirmHalt(false); }
                return;
            }
        }
        // Standard Run
        onRun();
    };

    if (hasErrors) {
        mainButtonText = "FIX ERRORS";
        mainButtonColor = "bg-red-900/50 text-red-300 border border-red-800 cursor-not-allowed";
    } else if (selectedText) {
        mainButtonText = "RUN SELECTION";
        mainButtonColor = "bg-blue-600 hover:bg-blue-500 text-white";
    } else if (isManipulator) {
        mainButtonText = "DEPLOY PATCH";
        if (manipulator.crashed) {
            mainButtonText = "REBOOT SYSTEM";
            mainButtonColor = "bg-red-500 hover:bg-red-400 text-white";
        }
    } else if (isGlobal) {
        mainButtonText = "UPDATE LIB";
        mainButtonColor = "bg-purple-600 hover:bg-purple-500 text-white";
    } else if (activeBot) {
        if (activeBot.rollbackActive) {
            // ROLLBACK STATE
            if (confirmHalt) mainButtonText = "CONFIRM HALT";
            else if (isHovering) mainButtonText = "HALT ?";
            else mainButtonText = "ROLLING BACK...";
            
            isButtonDisabled = false;
            mainButtonColor = confirmHalt ? "bg-red-600 hover:bg-red-500 text-white animate-pulse" : (isHovering ? "bg-red-700 text-white" : "bg-orange-800 text-orange-200 border border-orange-700 cursor-wait");
        
        } else if (botIsActive && botIsLooping) {
            // LOOPING STATE (Graceful Stop Only)
            mainButtonText = "STOP LOOP";
            mainButtonColor = "bg-orange-600 hover:bg-orange-500 text-white";
        
        } else if (botIsActive && !botIsLooping && botIsBusy) {
            // RUNNING / FINISHING STATE (Force Halt Available)
            if (confirmHalt) mainButtonText = "CONFIRM HALT";
            else if (isHovering) mainButtonText = "HALT ?";
            else mainButtonText = activeBot.triggerOnce ? "RUNNING..." : "FINISHING...";
            
            isButtonDisabled = false;
            mainButtonColor = confirmHalt ? "bg-red-600 hover:bg-red-500 text-white animate-pulse" : (isHovering ? "bg-red-700 text-white" : "bg-slate-700 text-slate-400 cursor-not-allowed");
        
        } else {
            mainButtonText = botIsLooping ? "START LOOP" : "RUN ONCE";
        }
    }

    const btnPadding = isCompact ? 'px-4 py-2 text-xs' : 'px-10 py-3 text-base';

    return (
        <div className="h-16 bg-slate-950 border-t border-slate-800 flex items-center justify-between px-6 shrink-0 z-20 shadow-[0_-5px_15px_rgba(0,0,0,0.3)]">
             <div className={`flex items-center gap-4 ${isCompact ? 'hidden' : ''}`}>
                 <div className="text-xs text-slate-500 font-mono">Ln {executionLine !== undefined ? executionLine + 1 : '-'}</div>
                 <div className="h-4 w-px bg-slate-800"></div>
                 <span className={`text-xs font-bold flex items-center gap-2 ${hasUnsavedChanges ? 'text-yellow-500' : 'text-emerald-500'}`}>
                     <div className={`w-2 h-2 rounded-full ${hasUnsavedChanges ? 'bg-yellow-500 animate-pulse' : 'bg-emerald-500'}`}></div>
                     {hasUnsavedChanges ? 'UNSAVED' : 'READY'}
                 </span>
             </div>

             <div className={`flex items-center flex-1 justify-end ${isCompact ? 'gap-2' : 'gap-4'}`}>
                 {!isManipulator && !isGlobal && activeBot && (
                     <>
                        <div 
                            onClick={() => !isConfigDisabled && onToggleRollback()}
                            id="tutorial-rollback-btn"
                            className={`group relative flex items-center gap-3 px-3 py-1.5 rounded-lg border transition-all select-none 
                                ${isConfigDisabled 
                                    ? 'opacity-50 cursor-not-allowed bg-slate-900 border-slate-800' 
                                    : (botIsRollback ? 'bg-teal-900/30 border-teal-500/50 cursor-pointer' : 'bg-slate-900 border-slate-700 hover:border-slate-600 cursor-pointer')
                                }`
                            }
                        >
                            <div className="text-[0.625rem] font-bold text-slate-400 uppercase tracking-wider hidden sm:block">Rollback</div>
                            <div className={`w-8 h-4 rounded-full relative transition-colors shadow-inner ${botIsRollback ? 'bg-teal-500' : 'bg-slate-700'}`}>
                                <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow-sm transition-transform duration-200 ${botIsRollback ? 'translate-x-4' : 'translate-x-0'}`}></div>
                            </div>
                        </div>

                        <div 
                            onClick={() => !isConfigDisabled && onToggleLoop()} 
                            id="tutorial-loop-btn"
                            className={`group relative flex items-center gap-3 px-3 py-1.5 rounded-lg border transition-all select-none
                                ${isConfigDisabled
                                    ? 'opacity-50 cursor-not-allowed bg-slate-900 border-slate-800' 
                                    : (botIsLooping ? 'bg-indigo-900/30 border-indigo-500/50 cursor-pointer' : 'bg-slate-900 border-slate-700 hover:border-slate-600 cursor-pointer')
                                }`
                            }
                        >
                            <div className="text-[0.625rem] font-bold text-slate-400 uppercase tracking-wider hidden sm:block">Loop</div>
                            <div className={`w-8 h-4 rounded-full relative transition-colors shadow-inner ${botIsLooping ? 'bg-indigo-500' : 'bg-slate-700'}`}>
                                <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow-sm transition-transform duration-200 ${botIsLooping ? 'translate-x-4' : 'translate-x-0'}`}></div>
                            </div>
                        </div>
                     </>
                 )}
                 <button 
                    id="tutorial-deploy-btn" 
                    onClick={handleMainClick}
                    onMouseEnter={() => setIsHovering(true)}
                    onMouseLeave={() => setIsHovering(false)}
                    disabled={isButtonDisabled} 
                    className={`relative overflow-hidden group rounded-md font-bold tracking-widest shadow-lg transition-all duration-200 transform flex items-center gap-2 whitespace-nowrap ${btnPadding} ${isButtonDisabled ? 'opacity-70 cursor-not-allowed' : 'hover:scale-105 active:scale-95'} ${mainButtonColor}`}
                >
                    <span>{mainButtonText}</span>
                    {!isButtonDisabled && <div className="absolute inset-0 -translate-x-full group-hover:animate-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent z-10"></div>}
                </button>
             </div>
        </div>
    );
};
