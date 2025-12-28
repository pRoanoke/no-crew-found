
import React, { useState, useEffect, useRef } from 'react';
import { Bot, Manipulator } from '../types';
import Editor from '@monaco-editor/react';
import DocsOverlay from './DocsOverlay';
import { COMMON_DTS, BOT_DTS, MANIPULATOR_DTS } from '../constants/dts';
import { resolveDocsCategory } from '../constants/documentation.content';

interface CodeEditorProps {
  bots: Bot[];
  manipulator: Manipulator;
  manipulatorCode: string;
  globalCode: string;
  activeTab: string;
  onTabChange: (id: string) => void;
  onUpdateManipulator: (code: string) => void;
  onUpdateGlobal: (code: string) => void;
  onUpdateBot: (id: string, code: string) => void;
  onRenameBot: (id: string, name: string) => void;
  onBuyBot: () => void;
  onUpgradeManipulator: (type: 'RANGE' | 'SPEED') => void;
  onUpgradeBuffer: (type: 'STACK') => void;
  onToggleBotActive: (id: string) => void;
  onToggleBotLoop: (id: string, loop: boolean) => void;
  onTriggerBot: (id: string) => void;
  onRunSelectedBot: (id: string, code: string) => void;
  onOpenAcademy: () => void;
  credits: number;
  bufferStackLevel: number;
  showTutorialBasics: boolean;
  firstBotFound: boolean;
  editorWidth: number;
  onToggleBotRollback: (id: string) => void;
  onReady?: () => void; // Signal that Monaco is mounted and ready
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  bots,
  manipulator,
  manipulatorCode,
  globalCode,
  activeTab,
  onTabChange,
  onUpdateManipulator,
  onUpdateGlobal,
  onUpdateBot,
  onRenameBot,
  onBuyBot,
  onUpgradeManipulator,
  onUpgradeBuffer,
  onToggleBotActive,
  onToggleBotLoop,
  onTriggerBot,
  onRunSelectedBot,
  onOpenAcademy,
  credits,
  bufferStackLevel,
  showTutorialBasics,
  firstBotFound,
  editorWidth,
  onToggleBotRollback,
  onReady
}) => {
  const [tempCode, setTempCode] = useState('');
  const [showDocs, setShowDocs] = useState(false);
  const [docsCategory, setDocsCategory] = useState<string | undefined>(undefined);
  const [selectedText, setSelectedText] = useState<string>('');
  const [executionLine, setExecutionLine] = useState<number | undefined>(undefined);
  
  // Track errors per tab to prevent stale state when switching
  const [tabErrorMap, setTabErrorMap] = useState<Record<string, boolean>>(() => ({
      'manipulator': showTutorialBasics 
  }));
  
  const hasErrors = !!tabErrorMap[activeTab];
  
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  
  // Ref to track activeTab across async mount to prevent stale closure issues
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const decorationsRef = useRef<any[]>([]);
  const draftsRef = useRef<{ [key: string]: string }>({});
  const lintDisposerRef = useRef<null | (() => void)>(null);

  const isManipulator = activeTab === 'manipulator';
  const isGlobal = activeTab === 'global';
  const activeBot = bots.find(b => b.id === activeTab);

  // Responsive Layout Check
  const isCompact = editorWidth < 650;

  const getDeployedCode = (tabId: string) => {
     if (tabId === 'manipulator') return manipulatorCode;
     if (tabId === 'global') return globalCode;
     const bot = bots.find(b => b.id === tabId);
     return bot ? bot.code : '';
  };
  
  const registerTypes = (tab: string) => {
      if (!monacoRef.current) return;
      const monaco = monacoRef.current;
      
      const libs: { content: string; filePath?: string }[] = [];

      // 1. Context Specific API
      let apiSource = COMMON_DTS;
      let apiUri = 'ts:runtime/common.d.ts';

      if (tab === 'manipulator') {
          apiSource += MANIPULATOR_DTS;
          apiUri = 'ts:runtime/manipulator.d.ts';
      } else if (tab === 'global') {
          // Global tab just gets common types
          apiSource += COMMON_DTS; 
          apiUri = 'ts:runtime/global.d.ts';
      } else {
          // Bots get Bot API
          apiSource += BOT_DTS;
          apiUri = 'ts:runtime/bot.d.ts';
      }

      libs.push({ content: apiSource, filePath: apiUri });

      // 2. Global User Code (Shared Lib)
      // Inject global code as a virtual file so other tabs can see its functions.
      // We skip this if we are IN the global tab to avoid duplicate identifier errors.
      if (tab !== 'global' && globalCode) {
          libs.push({
              content: globalCode,
              filePath: 'ts:runtime/global_user_lib.js' // .js extension allows loose inference
          });
      }

      // Atomic update of extra libs
      monaco.languages.typescript.javascriptDefaults.setExtraLibs(libs);
  };

  // Re-register types if activeTab or globalCode changes
  // NOTE: This effect might run before monacoRef is set on initial mount, 
  // which is why we also call registerTypes in handleEditorDidMount using the Ref.
  useEffect(() => {
      if (monacoRef.current) {
          registerTypes(activeTab);
      }
  }, [activeTab, globalCode]);

  useEffect(() => {
      const draft = draftsRef.current[activeTab];
      if (draft !== undefined) setTempCode(draft);
      else setTempCode(getDeployedCode(activeTab));
      
      setExecutionLine(undefined);
      setEditingTabId(null);
  }, [activeTab]);

  // Validation Logic
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;

    // clean previous listeners
    lintDisposerRef.current?.();

    // re-bind linting for new tab/model
    lintDisposerRef.current = setupLinting();

    return () => {
        lintDisposerRef.current?.();
        lintDisposerRef.current = null;
    };
  }, [activeTab]);

  const setupLinting = () => {
  if (!monacoRef.current || !editorRef.current) return null;

  const monaco = monacoRef.current;
  const editor = editorRef.current;
  const model = editor.getModel();
  if (!model) return null;

  const validateCustomRules = () => {
    const code = model.getValue();
    const customMarkers: any[] = [];

    const actionRegex =
      /\b(bot\.(?:move|take|drop|takeOne|dropOne)|manipulator\.grab)\s*\(/g;

    let match;
    while ((match = actionRegex.exec(code)) !== null) {
      const idx = match.index;
      const pos = model.getPositionAt(idx);
      const lineContent = model.getLineContent(pos.lineNumber);
      const textBeforeInLine = lineContent.substring(0, pos.column - 1);
      if (textBeforeInLine.includes('//')) continue;

      let cursor = idx - 1;
      let found = false;
      let charsScanned = 0;

      while (cursor >= 0 && charsScanned < 500) {
        const char = code[cursor];
        if (!/\s/.test(char)) {
          if (
            cursor >= 4 &&
            code.substring(cursor - 4, cursor + 1) === 'await'
          ) {
            const beforeAwait = cursor - 5;
            if (
              beforeAwait < 0 ||
              /[^a-zA-Z0-9_$]/.test(code[beforeAwait])
            ) {
              found = true;
            }
          }
          break;
        }
        cursor--;
        charsScanned++;
      }

      if (!found) {
        customMarkers.push({
          severity: 8,
          startLineNumber: pos.lineNumber,
          startColumn: pos.column,
          endLineNumber: pos.lineNumber,
          endColumn: pos.column + match[1].length,
          message:
            "Missing 'await'! Physical actions return Promises and must be awaited.",
          source: 'Linter'
        });
      }
    }

    monaco.editor.setModelMarkers(model, 'lint', customMarkers);
  };

  const updateErrorState = () => {
    const allMarkers = monaco.editor.getModelMarkers({
      resource: model.uri
    });

    const realErrors = allMarkers.filter((m: any) => {
      if (m.severity !== 8) return false;
      if (m.code == 1375 || m.code == '1375') return false;
      if (m.code == 1378 || m.code == '1378') return false;
      if (m.code == 1108 || m.code == '1108') return false;
      return true;
    });

    const isError = realErrors.length > 0;

    setTabErrorMap(prev => {
      if (prev[activeTab] === isError) return prev;
      return { ...prev, [activeTab]: isError };
    });
  };

  // initial run
  validateCustomRules();
  updateErrorState();

  // disposables
  const changeDisposable = model.onDidChangeContent(() => {
    validateCustomRules();
  });

  const markerDisposable = monaco.editor.onDidChangeMarkers(() => {
    updateErrorState();
  });

  return () => {
    changeDisposable.dispose();
    markerDisposable.dispose();
  };
};


  // Helper to synchronously check for errors in event handlers
  const hasErrorsSync = () => {
      if (!monacoRef.current || !editorRef.current) return false;
      const model = editorRef.current.getModel();
      if (!model) return false;
      
      const allMarkers = monacoRef.current.editor.getModelMarkers({ resource: model.uri });
      const realErrors = allMarkers.filter((m: any) => {
          if (m.severity !== 8) return false;
          if (m.code == 1375 || m.code == '1375') return false;
          if (m.code == 1378 || m.code == '1378') return false;
          return true;
      });
      return realErrors.length > 0;
  };

  useEffect(() => {
      const handler = (e: any) => {
          if (e.detail.botId === activeTab) setExecutionLine(e.detail.line);
          else if (activeTab === 'manipulator' && e.detail.botId === 'manipulator') setExecutionLine(e.detail.line);
      };
      window.addEventListener('bot-line-change', handler);
      return () => window.removeEventListener('bot-line-change', handler);
  }, [activeTab]);

  useEffect(() => {
      if (activeTab === 'manipulator' && !draftsRef.current['manipulator_dirty']) {
          setTempCode(manipulatorCode);
      }
  }, [manipulatorCode]);

  useEffect(() => {
      const handleOpenDocs = (e: any) => {
          if (e.detail?.category) setDocsCategory(e.detail.category);
          else setDocsCategory(undefined);
          setShowDocs(true);
      };
      window.addEventListener('open-docs', handleOpenDocs);
      return () => window.removeEventListener('open-docs', handleOpenDocs);
  }, []);

  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // ===== THEME =====
    monaco.editor.defineTheme('void-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
        'editor.background': '#0f172a',
        'editor.lineHighlightBackground': '#1e293b'
        }
    });
    monaco.editor.setTheme('void-dark');

    // ===== JS CHECKING =====
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ESNext,
        allowNonTsExtensions: true,
        checkJs: true,
        allowSyntheticDefaultImports: true,
        // REMOVED 'dom' to prevent browser globals like fetch/HTMLElement from polluting autocomplete
        lib: ['esnext'], 
        module: monaco.languages.typescript.ModuleKind.ESNext
    });

    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
        noSemanticValidation: false,
        noSyntaxValidation: false,
        diagnosticCodesToIgnore: [1108, 1375, 1378]
    });

    // ===== SELECTION TRACKING =====
    editor.onDidChangeCursorSelection((e: any) => {
        const selection = editor.getModel()?.getValueInRange(e.selection);
        setSelectedText(selection || '');
    });

    // ===== CTRL+CLICK DOCS NAV =====
    editor.onMouseDown((e: any) => {
        if (e.event.ctrlKey || e.event.metaKey) {
            const position = e.target.position;
            if (!position) return;
            const model = editor.getModel();
            const wordInfo = model.getWordAtPosition(position);
            
            if (wordInfo) {
                const category = resolveDocsCategory(wordInfo.word);
                if (category) {
                     e.event.preventDefault();
                     window.dispatchEvent(new CustomEvent('open-docs', { detail: { category } }));
                }
            }
        }
    });

    // ===== YOUR EXISTING TYPES =====
    // CRITICAL FIX: Use activeTabRef.current to get the actual active tab at the moment of mounting.
    // The 'activeTab' closure variable might be stale if props changed during mount transition.
    registerTypes(activeTabRef.current);

    // ===== 🔥 SETUP LINTING (RUNS ON FIRST MOUNT) =====
    lintDisposerRef.current?.();
    lintDisposerRef.current = setupLinting();

    // SIGNAL READY
    if (onReady) onReady();
  };

  const handleEditorChange = (value: string | undefined) => {
    const val = value || '';
    setTempCode(val);
    draftsRef.current[activeTab] = val;
    if (activeTab === 'manipulator') draftsRef.current['manipulator_dirty'] = 'true';
  };

  const handleSave = () => {
      // Double-check real errors synchronously to avoid race conditions with state
      if (hasErrors || hasErrorsSync()) return; 
      
      if (isManipulator) {
          onUpdateManipulator(tempCode);
          draftsRef.current['manipulator_dirty'] = '';
      } else if (isGlobal) {
          onUpdateGlobal(tempCode);
      } else {
          onUpdateBot(activeTab, tempCode);
      }
  };
  
  const finishRenaming = () => {
      if (editingTabId && editName.trim()) onRenameBot(editingTabId, editName.trim());
      setEditingTabId(null);
  };

  let mainButtonText = "RUN";
  let mainButtonColor = "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20";
  let isButtonDisabled = hasErrors;
  
  const botIsLooping = activeBot?.loop || false;
  const botIsActive = activeBot?.active || false; 
  const botIsRollback = activeBot?.rollback || false;
  const botIsRunning = activeBot?.isRunning || false;
  const botHasActions = (activeBot?.actionQueue.length || 0) > 0 || !!activeBot?.currentAction;
  const botIsBusy = botIsRunning || botHasActions;
  
  // Prevent configuration changes while bot is operating
  const isConfigDisabled = botIsActive || botIsBusy;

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
          mainButtonText = "ROLLING BACK...";
          isButtonDisabled = true;
          mainButtonColor = "bg-orange-800 text-orange-200 border border-orange-700 cursor-wait animate-pulse";
      } else if (botIsActive && botIsLooping) {
          mainButtonText = "STOP LOOP";
          mainButtonColor = "bg-orange-600 hover:bg-orange-500 text-white";
      } else if (botIsActive && !botIsLooping && botIsBusy) {
          mainButtonText = activeBot.triggerOnce ? "RUNNING..." : "FINISHING...";
          isButtonDisabled = true;
          mainButtonColor = "bg-slate-700 text-slate-400 cursor-not-allowed";
      } else {
          mainButtonText = botIsLooping ? "START LOOP" : "RUN ONCE";
      }
  }

  const handleRun = () => {
      // Direct sync check to prevent any invalid execution
      if (isButtonDisabled || hasErrorsSync()) return;
      
      if (selectedText) {
          if (!isManipulator && !isGlobal) onRunSelectedBot(activeTab, selectedText);
          else handleSave();
          return;
      }
      if (isManipulator || isGlobal) {
          handleSave();
          return;
      }
      if (activeBot) {
          if (activeBot.loop && activeBot.active) {
              onToggleBotLoop(activeBot.id, false);
          } else {
              handleSave();
              if (activeBot.loop) {
                   if (!activeBot.active) onToggleBotActive(activeBot.id);
              } else {
                   onTriggerBot(activeBot.id);
              }
          }
      }
  };

  const handleToggleLoop = () => {
      if (activeBot) {
          onToggleBotLoop(activeTab, !activeBot.loop);
      }
  }

  const handleToggleRollback = () => {
      if (activeBot) {
          onToggleBotRollback(activeTab);
      }
  }

  useEffect(() => {
      if (!editorRef.current || !monacoRef.current) return;
      const editor = editorRef.current;
      const monaco = monacoRef.current;
      
      const decorations = [];
      if (executionLine !== undefined && executionLine >= 0) {
          const line = executionLine + 1;
          const model = editor.getModel();
          if (model && line <= model.getLineCount()) {
              decorations.push({ 
                  range: new monaco.Range(line, 1, line, 1), 
                  options: { 
                      isWholeLine: true, 
                      className: 'line-execution-highlight', 
                      glyphMarginClassName: 'bg-yellow-500 w-2 h-2 rounded-full' 
                  } 
              });
          }
      }
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decorations);
  }, [executionLine]);

  const hasUnsavedChanges = ((activeBot && activeBot.code !== tempCode) || (isManipulator && manipulatorCode !== tempCode));

  // Force .js extension to ensure Monaco treats files as JavaScript with full validation
  const editorPath = activeTab.endsWith('.js') ? activeTab : `${activeTab}.js`;

  const btnPadding = isCompact ? 'px-4 py-2 text-xs' : 'px-10 py-3 text-base';

  return (
    <div className="flex flex-col h-full bg-slate-900">
        {showDocs && <DocsOverlay onClose={() => setShowDocs(false)} activeTab={activeTab} startCategory={docsCategory} showTutorialBasics={showTutorialBasics} firstBotFound={firstBotFound} />}

        {/* Tabs */}
        <div className="flex bg-slate-950 border-b border-slate-800 scrollbar-none items-end shrink-0">
            <button onClick={() => onTabChange('manipulator')} className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-r border-slate-800 shrink-0 transition-colors ${isManipulator ? 'bg-slate-900 text-cyan-400 border-t-2 border-t-cyan-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}><span>🏗️</span> Manipulator</button>
            {firstBotFound && bots.map(bot => (
                <div key={bot.id} id={`tab-${bot.id}`} className={`flex items-center border-r border-slate-800 shrink-0 transition-colors group relative ${activeTab === bot.id ? 'bg-slate-900 text-white border-t-2 border-t-space-accent' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`} style={activeTab === bot.id ? { borderTopColor: bot.color } : {}}>
                    {editingTabId === bot.id ? (
                        <input autoFocus className="bg-slate-800 text-white text-xs px-2 py-2 m-1 w-24 rounded border border-slate-600 outline-none" value={editName} onChange={(e) => setEditName(e.target.value)} onBlur={finishRenaming} onKeyDown={(e) => e.key === 'Enter' && finishRenaming()} onClick={(e) => e.stopPropagation()}/>
                    ) : (
                        <button onClick={() => onTabChange(bot.id)} onDoubleClick={() => { setEditingTabId(bot.id); setEditName(bot.name); }} className="px-4 py-3 text-xs font-bold flex items-center gap-2 w-full h-full">
                            <span className="w-2 h-2 rounded-full" style={{backgroundColor: bot.color}}></span>{bot.name}{bot.crashed && <span className="text-red-500 ml-1 animate-pulse">!</span>}
                        </button>
                    )}
                </div>
            ))}
            {firstBotFound && (
                <button onClick={onBuyBot} className="px-4 py-3 text-xs font-bold text-slate-600 hover:text-white hover:bg-slate-800 transition-colors border-r border-slate-800" title="Found a new bot?">+</button>
            )}
            <div className="flex-1 border-b border-slate-800"></div>
            <button id="tab-global" onClick={() => onTabChange('global')} className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-l border-slate-800 shrink-0 transition-colors ${isGlobal ? 'bg-slate-900 text-purple-400 border-t-2 border-t-purple-400' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}><span>🌍</span> Global Lib</button>
        </div>

        {/* Status Bar */}
        <div className="h-10 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 shrink-0">
             <div className="flex items-center gap-2">
                 {hasErrors && <span className="text-red-400 text-xs font-bold flex items-center gap-2 px-2"><span className="animate-pulse">●</span> SYNTAX ERRORS DETECTED</span>}
             </div>
             <div className="flex items-center gap-2">
                 <button onClick={onOpenAcademy} className="px-3 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded flex items-center gap-2"><span>📚</span> MANUAL</button>
             </div>
        </div>

        <div className="flex-1 relative bg-slate-900 overflow-hidden" id="tutorial-code-editor">
             <Editor 
                height="100%" 
                defaultLanguage="javascript" 
                theme="void-dark" 
                path={editorPath} 
                defaultValue={getDeployedCode(activeTab)} 
                value={tempCode} 
                onChange={handleEditorChange} 
                onMount={handleEditorDidMount} 
                options={{ 
                    minimap: { enabled: false }, 
                    fontSize: 13, 
                    fontFamily: '"JetBrains Mono", monospace', 
                    lineNumbers: 'on', 
                    scrollBeyondLastLine: false, 
                    automaticLayout: true, 
                    padding: { top: 16 }, 
                    mouseWheelZoom: true,
                    suggest: {
                        showWords: false, // Disables simple text-based suggestions from the buffer
                        showClasses: false,
                        showModules: false,
                    }
                }} 
             />
        </div>

        {/* Bottom Action Bar (Restored) */}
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
                            onClick={() => !isConfigDisabled && handleToggleRollback()}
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
                            onClick={() => !isConfigDisabled && handleToggleLoop()} 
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
                 {hasUnsavedChanges && !isManipulator && !isGlobal && (
                     <button onClick={handleSave} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded border border-slate-700 transition-colors whitespace-nowrap">SAVE</button>
                 )}
                 <button id="tutorial-deploy-btn" onClick={handleRun} disabled={isButtonDisabled} className={`relative overflow-hidden group rounded-md font-bold tracking-widest shadow-lg transition-all duration-200 transform flex items-center gap-2 whitespace-nowrap ${btnPadding} ${isButtonDisabled ? 'opacity-70 cursor-not-allowed' : 'hover:scale-105 active:scale-95'} ${mainButtonColor}`}>
                    <span>{mainButtonText}</span>
                    {!isButtonDisabled && <div className="absolute inset-0 -translate-x-full group-hover:animate-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent z-10"></div>}
                 </button>
             </div>
        </div>
    </div>
  );
};
