
import React, { useState, useEffect } from 'react';
import { DOCS_CONTENT } from '../constants/documentation.content';

const TYPE_DEFINITIONS: Record<string, string> = {
  'InspectResult': `interface InspectResult {\n  up: TileInfo;\n  down: TileInfo;\n  left: TileInfo;\n  right: TileInfo;\n}`,
  'TileInfo': `interface TileInfo {\n  type: RoomType;\n  items: Item[];\n}`,
  'Item': `interface Item {\n  type: ItemType;\n}`,
  'RoomType': `type RoomType = 'buffer' | 'engine' | 'hallway' | 'void' | 'wall' | 'storage';`,
  'Direction': `type Direction = 'up' | 'down' | 'left' | 'right';`,
  'Resource': `interface Resource {\n  type: ResourceType;\n  value: number;\n  id: string;\n}`,
  'BuildingType': `type BuildingType = 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB';`
};

const TypeTooltip: React.FC<{ type: string; children: React.ReactNode }> = ({ type, children }) => {
    const code = TYPE_DEFINITIONS[type];
    if (!code) return <>{children}</>;

    return (
        <span className="group relative inline-block cursor-help border-b border-dashed border-slate-500">
            {children}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-slate-950 border border-slate-700 rounded shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                <pre className="text-[0.625rem] text-slate-300 font-mono whitespace-pre-wrap">{code}</pre>
            </div>
        </span>
    );
};

const SignatureParser = ({ signature }: { signature: string }) => {
    const parts = signature.split(/(\b(?:InspectResult|TileInfo|Item|RoomType|Direction|Resource|BuildingType)\b)/g);
    return (
        <div className="text-xs text-slate-500 font-mono mb-2 bg-black/20 p-1 rounded inline-block px-2">
            {parts.map((part, i) => {
                if (TYPE_DEFINITIONS[part]) {
                    return <TypeTooltip key={i} type={part}><span className="text-blue-400 font-bold">{part}</span></TypeTooltip>;
                }
                return <span key={i}>{part}</span>;
            })}
        </div>
    );
};

const DescriptionParser = ({ text }: { text: string }) => {
    if (!text) return null;
    const parts = text.split(/`([^`]+)`/g);
    return (
        <span>
            {parts.map((part, i) => {
                if (i % 2 === 1) { // Inside backticks
                    return <span key={i} className="font-mono text-space-accent bg-slate-900 px-1 py-0.5 rounded text-sm border border-slate-700">{part}</span>;
                }
                return <span key={i}>{part}</span>;
            })}
        </span>
    );
};

const DocCodeBlock = ({ code }: { code: string }) => (
  <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 my-3 font-mono text-sm text-blue-300 relative group overflow-x-auto shadow-inner">
    <pre>{code}</pre>
    <button 
      onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(code); }}
      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-slate-800 text-slate-400 hover:text-white text-[0.625rem] px-2 py-1 rounded transition-opacity"
    >
      Copy
    </button>
  </div>
);

// Expanded Card (No Accordion)
const StaticDocCard: React.FC<{ item: any }> = ({ item }) => {
    return (
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-xl mb-6 shadow-md overflow-hidden">
          <div className="p-6 border-b border-slate-700/50 flex items-center gap-3">
               <span className="w-1 h-6 bg-space-accent rounded-full shadow-[0_0_10px_rgba(56,189,248,0.5)]"></span>
               <h3 className="text-lg font-bold text-white">{item.title}</h3>
          </div>
          
          <div className="p-6">
            {item.desc && <p className="text-slate-300 mb-6 text-base leading-relaxed whitespace-pre-wrap"><DescriptionParser text={item.desc} /></p>}
            {item.items && (
                <div className="grid gap-4 mb-4">
                    {item.items.map((sub: any, sIdx: number) => (
                        <div key={sIdx} className="bg-slate-950/50 p-4 rounded border border-slate-800">
                            <div className="font-bold text-space-accent mb-1">{sub.label}</div>
                            <div className="text-sm text-slate-400"><DescriptionParser text={sub.desc} /></div>
                        </div>
                    ))}
                </div>
            )}
            {item.highlight && (
                <div className="bg-yellow-900/20 p-4 rounded border border-yellow-700/30 mb-4">
                    <h4 className="text-yellow-500 font-bold mb-1 text-xs uppercase tracking-wider">Important</h4>
                    <p className="text-slate-300 text-sm"><DescriptionParser text={item.highlight} /></p>
                </div>
            )}
            {item.code && <DocCodeBlock code={item.code} />}
          </div>
      </div>
    );
};

const DocCard = ({ title, signature, desc, params, returns, example, isAsync }: any) => (
  <div className="mb-8 group">
    <div className="flex justify-between items-baseline mb-2 border-b border-slate-700 pb-2">
       <h4 className="text-lg font-bold text-space-accent font-mono flex items-center gap-2">
         <span className="w-2 h-2 bg-space-accent rounded-full opacity-50 group-hover:opacity-100 transition-opacity"></span>
         {title}
       </h4>
       <div className="flex gap-2">
         {isAsync && <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-purple-900/50 text-purple-300 border border-purple-700 tracking-wider">ASYNC</span>}
         {!isAsync && <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-blue-900/50 text-blue-300 border border-blue-700 tracking-wider">SYNC</span>}
       </div>
    </div>
    
    <div className="pl-4 border-l-2 border-slate-800">
        {signature && <SignatureParser signature={signature} />}
        <p className="text-slate-300 mb-4 text-sm leading-relaxed"><DescriptionParser text={desc} /></p>
        
        {example && <DocCodeBlock code={example} />}
    </div>
  </div>
);

interface DocsOverlayProps {
  onClose: () => void;
  activeTab: string;
  startCategory?: string;
  showTutorialBasics: boolean;
  firstBotFound: boolean;
  manuscriptFound?: boolean;
}

const DocsOverlay: React.FC<DocsOverlayProps> = ({ onClose, activeTab, startCategory, showTutorialBasics, firstBotFound, manuscriptFound }) => {
    const getDefaultCategory = () => {
        if (startCategory) return startCategory;
        if (showTutorialBasics) return 'ACADEMY';
        if (activeTab === 'manipulator') return 'MANIPULATOR';
        if (activeTab === 'global') return 'GLOBAL_LIB'; // Default to user lib
        return 'ESSENTIALS'; // Default to ESSENTIALS if bot found and not in tutorial mode
    };

    const [category, setCategory] = useState(getDefaultCategory());

    useEffect(() => {
        if (startCategory) setCategory(startCategory);
    }, [startCategory]);

    const renderContent = () => {
        const content = DOCS_CONTENT[category as keyof typeof DOCS_CONTENT];
        if (!content) return <div className="text-slate-500 italic p-8">No documentation available for this section.</div>;

        return content.filter((item: any) => {
            // Filter beginner commands if not in tutorial mode
            if (item.beginnerOnly && !showTutorialBasics) return false;
            return true;
        }).map((item: any, idx: number) => {
            if (item.type === 'intro') {
                return (
                    <div key={idx} className="mb-8 bg-gradient-to-r from-slate-800/50 to-transparent p-6 rounded-lg border-l-4 border-space-accent">
                        <h2 className="text-2xl font-bold text-white mb-2">{item.title}</h2>
                        <p className="text-slate-300 leading-relaxed text-lg">{item.content}</p>
                    </div>
                );
            }
            if (item.type === 'lesson' || item.type === 'guide') {
                return <StaticDocCard key={idx} item={item} />;
            }
            if (item.type === 'code') {
                return (
                    <div key={idx} className="mb-8">
                        <h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
                        <p className="text-slate-400 mb-2 text-sm">{item.desc}</p>
                        <DocCodeBlock code={item.code} />
                    </div>
                );
            }
            
            // Standard API item
            return <DocCard key={idx} {...item} />;
        });
    };

    const navItem = (id: string, label: string, icon: string) => (
        <button 
            onClick={() => setCategory(id)}
            className={`w-full text-left px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-3 transition-all ${category === id ? 'bg-space-accent text-slate-900 shadow-lg shadow-space-accent/20 translate-x-1' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
        >
            <span className="text-lg">{icon}</span>
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="w-[80vw] h-[85vh] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl flex overflow-hidden relative">
                
                {/* Sidebar */}
                <div className="w-64 bg-slate-925 border-r border-slate-800 flex flex-col shrink-0">
                    <div className="p-6 border-b border-slate-800 bg-slate-950">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2 tracking-wide uppercase">
                            <span className="text-2xl">📚</span> Manual
                        </h2>
                        <div className="text-xs text-slate-500 mt-1 uppercase tracking-widest">System Documentation</div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar bg-slate-925">
                        
                        <div>
                            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-4 mb-2">Getting Started</div>
                            <div className="space-y-1">
                                {(showTutorialBasics || startCategory === 'ACADEMY') && navItem('ACADEMY', 'Flight Academy', '🎓')}
                                {navItem('ESSENTIALS', 'Core Concepts', '🧠')}
                                {navItem('WORKFLOW', 'Workflow & Tips', '⚡')}
                                {navItem('SHORTCUTS', 'Editor Shortcuts', '⌨️')}
                            </div>
                        </div>

                        {firstBotFound && (
                            <div className="animate-fade-in">
                                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-4 mb-2">Bot API</div>
                                <div className="space-y-1">
                                    {navItem('ACTIONS', 'Actions', '🏃')}
                                    {manuscriptFound && navItem('CONSTRUCTION', 'Construction', '🏗️')}
                                    {navItem('SENSORS', 'Sensors', '👀')}
                                    {navItem('PROPERTIES', 'Properties', '📊')}
                                    {navItem('TYPES', 'Types & Enums', '📝')}
                                </div>
                            </div>
                        )}

                        <div>
                            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-4 mb-2">System</div>
                            <div className="space-y-1">
                                {navItem('MANIPULATOR', 'Manipulator', '🏗️')}
                                {navItem('GAME_API', 'Global API', '🌐')}
                                {navItem('GLOBAL_LIB', 'Global Lib Tab', '📂')}
                            </div>
                        </div>

                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div className="max-w-3xl mx-auto pb-20">
                            {renderContent()}
                        </div>
                    </div>
                    <div className="p-4 border-t border-slate-800 bg-slate-900 flex justify-end">
                         <button onClick={onClose} className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg transition-colors border border-slate-700 flex items-center justify-center gap-2">
                            <span>✕</span> Close Manual
                         </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DocsOverlay;
