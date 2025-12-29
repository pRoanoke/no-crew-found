
import React from 'react';

interface EditorStatusBarProps {
    hasErrors: boolean;
    onOpenAcademy: () => void;
}

export const EditorStatusBar: React.FC<EditorStatusBarProps> = ({ hasErrors, onOpenAcademy }) => {
    return (
        <div className="h-10 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 shrink-0">
             <div className="flex items-center gap-2">
                 {hasErrors && (
                    <span className="text-red-400 text-xs font-bold flex items-center gap-2 px-2">
                        <span className="animate-pulse">●</span> SYNTAX ERRORS DETECTED
                    </span>
                 )}
             </div>
             <div className="flex items-center gap-2">
                 <button 
                    id="manual-open-btn" 
                    onClick={onOpenAcademy} 
                    className="px-3 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded flex items-center gap-2"
                >
                    <span>📚</span> MANUAL
                </button>
             </div>
        </div>
    );
};
