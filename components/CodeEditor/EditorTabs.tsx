
import React from 'react';
import { Bot } from '../../types';

interface EditorTabsProps {
    bots: Bot[];
    activeTab: string;
    firstBotFound: boolean;
    isManipulator: boolean;
    isGlobal: boolean;
    editingTabId: string | null;
    editName: string;
    onTabChange: (id: string) => void;
    onBuyBot: () => void;
    setEditingTabId: (id: string | null) => void;
    setEditName: (name: string) => void;
    finishRenaming: () => void;
}

export const EditorTabs: React.FC<EditorTabsProps> = ({
    bots,
    activeTab,
    firstBotFound,
    isManipulator,
    isGlobal,
    editingTabId,
    editName,
    onTabChange,
    onBuyBot,
    setEditingTabId,
    setEditName,
    finishRenaming
}) => {
    return (
        <div className="flex bg-slate-950 border-b border-slate-800 scrollbar-none items-end shrink-0">
            <button 
                onClick={() => onTabChange('manipulator')} 
                className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-r border-slate-800 shrink-0 transition-colors ${isManipulator ? 'bg-slate-900 text-cyan-400 border-t-2 border-t-cyan-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
            >
                <span>🏗️</span> Manipulator
            </button>
            
            {firstBotFound && bots.map(bot => (
                <div 
                    key={bot.id} 
                    id={`tab-${bot.id}`} 
                    className={`flex items-center border-r border-slate-800 shrink-0 transition-colors group relative ${activeTab === bot.id ? 'bg-slate-900 text-white border-t-2 border-t-space-accent' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`} 
                    style={activeTab === bot.id ? { borderTopColor: bot.color } : {}}
                >
                    {editingTabId === bot.id ? (
                        <input 
                            autoFocus 
                            className="bg-slate-800 text-white text-xs px-2 py-2 m-1 w-24 rounded border border-slate-600 outline-none" 
                            value={editName} 
                            onChange={(e) => setEditName(e.target.value)} 
                            onBlur={finishRenaming} 
                            onKeyDown={(e) => e.key === 'Enter' && finishRenaming()} 
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <button 
                            onClick={() => onTabChange(bot.id)} 
                            onDoubleClick={() => { setEditingTabId(bot.id); setEditName(bot.name); }} 
                            className="px-4 py-3 text-xs font-bold flex items-center gap-2 w-full h-full"
                        >
                            <span className="w-2 h-2 rounded-full" style={{backgroundColor: bot.color}}></span>
                            {bot.name}
                            {bot.crashed && <span className="text-red-500 ml-1 animate-pulse">!</span>}
                        </button>
                    )}
                </div>
            ))}
            
            {firstBotFound && (
                <button 
                    onClick={onBuyBot} 
                    className="px-4 py-3 text-xs font-bold text-slate-600 hover:text-white hover:bg-slate-800 transition-colors border-r border-slate-800" 
                    title="Found a new bot?"
                >
                    +
                </button>
            )}
            
            <div className="flex-1 border-b border-slate-800"></div>
            
            <button 
                id="tab-global" 
                onClick={() => onTabChange('global')} 
                className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-l border-slate-800 shrink-0 transition-colors ${isGlobal ? 'bg-slate-900 text-purple-400 border-t-2 border-t-purple-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
            >
                <span>🌍</span> Global Lib
            </button>
        </div>
    );
};
