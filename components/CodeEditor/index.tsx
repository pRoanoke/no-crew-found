
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Bot, Manipulator } from '../../types';
import DocsOverlay from '../DocsOverlay';
import { COMMON_DTS, getBotDts, getManipulatorDts, getGlobalDts } from '../../constants/dts';

import { EditorTabs } from './EditorTabs';
import { EditorStatusBar } from './EditorStatusBar';
import { EditorActionBar } from './EditorActionBar';
import { MonacoWrapper } from './MonacoWrapper';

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
  onRunSelectedBot: (id: string, code: string, lineOffset: number) => void;
  onForceHaltBot?: (id: string) => void; // New prop
  onOpenAcademy: () => void;
  onReplayTutorial?: () => void;
  credits: number;
  bufferStackLevel: number;
  showTutorialBasics: boolean;
  firstBotFound: boolean;
  manuscriptFound?: boolean;
  editorWidth: number;
  onToggleBotRollback: (id: string) => void;
  onReady?: () => void;
  
  // Draft props
  onUpdateManipulatorDraft?: (code: string) => void;
  onUpdateGlobalDraft?: (code: string) => void;
  onUpdateBotDraft?: (id: string, code: string) => void;
  manipulatorDraftCode?: string;
  globalDraftCode?: string;
  
  // Insertion
  codeInsertion?: string | null;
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
  onForceHaltBot,
  onOpenAcademy,
  onReplayTutorial,
  credits,
  bufferStackLevel,
  showTutorialBasics,
  firstBotFound,
  manuscriptFound,
  editorWidth,
  onToggleBotRollback,
  onReady,
  onUpdateManipulatorDraft,
  onUpdateGlobalDraft,
  onUpdateBotDraft,
  manipulatorDraftCode,
  globalDraftCode,
  codeInsertion
}) => {
  const [tempCode, setTempCode] = useState('');
  const [showDocs, setShowDocs] = useState(false);
  const [docsCategory, setDocsCategory] = useState<string | undefined>(undefined);
  const [selectedText, setSelectedText] = useState<string>('');
  const [executionLine, setExecutionLine] = useState<number | undefined>(undefined);
  
  const [tabErrorMap, setTabErrorMap] = useState<Record<string, boolean>>(() => ({
      'manipulator': showTutorialBasics 
  }));
  
  const hasErrors = !!tabErrorMap[activeTab];
  
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const draftsRef = useRef<{ [key: string]: string }>({});

  // DERIVED STATE PATTERN
  // Sync tempCode immediately when activeTab changes during render to prevent stale prop flash
  const [prevActiveTab, setPrevActiveTab] = useState(activeTab);
  
  const getInitialCode = (tabId: string) => {
     if (tabId === 'manipulator') return manipulatorDraftCode || manipulatorCode;
     if (tabId === 'global') return globalDraftCode || globalCode;
     const bot = bots.find(b => b.id === tabId);
     return bot ? (bot.draftCode || bot.code) : '';
  };
  
  const getDeployedCode = (tabId: string) => {
     if (tabId === 'manipulator') return manipulatorCode;
     if (tabId === 'global') return globalCode;
     const bot = bots.find(b => b.id === tabId);
     return bot ? bot.code : '';
  };

  if (activeTab !== prevActiveTab) {
      setPrevActiveTab(activeTab);
      // Synchronous update of tempCode
      const draft = draftsRef.current[activeTab];
      // Use draft from ref if exists, else fall back to saved draft or deployed code
      const code = draft !== undefined ? draft : getInitialCode(activeTab);
      setTempCode(code);
      setExecutionLine(undefined); // Explicitly clear line on tab change
      setEditingTabId(null);
  }

  const isManipulator = activeTab === 'manipulator';
  const isGlobal = activeTab === 'global';
  const activeBot = bots.find(b => b.id === activeTab);
  const isCompact = editorWidth < 650;
  
  // CALCULATE EXTRA LIBS
  // This computes the exact d.ts needed for the current view and passes it down
  const typeDefinitions = useMemo(() => {
      const libs: { content: string; filePath: string }[] = [];
      let apiSource = COMMON_DTS;
      let apiUri = 'ts:runtime/common.d.ts';

      if (activeTab === 'manipulator') {
          apiSource = getManipulatorDts();
          apiUri = 'ts:runtime/manipulator.d.ts';
      } else if (activeTab === 'global') {
          apiSource = getGlobalDts(showTutorialBasics); 
          apiUri = 'ts:runtime/global.d.ts';
      } else {
          apiSource = getBotDts(showTutorialBasics);
          apiUri = 'ts:runtime/bot.d.ts';
      }

      libs.push({ content: apiSource, filePath: apiUri });

      if (activeTab !== 'global' && globalCode) {
          libs.push({
              content: globalCode,
              filePath: 'ts:runtime/global_user_lib.js' 
          });
      }
      return libs;
  }, [activeTab, globalCode, showTutorialBasics]);

  // ANALYZE GLOBAL CODE FOR CUSTOM ASYNC FUNCTIONS
  const customAsyncKeywords = useMemo(() => {
      const regex = /async\s+function\s+([a-zA-Z0-9_$]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*async/g;
      const matches = [];
      let match;
      while ((match = regex.exec(globalCode)) !== null) {
          matches.push(match[1] || match[2]);
      }
      return matches;
  }, [globalCode]);

  // Reset highlight if bot stops running
  useEffect(() => {
      if (activeBot && !activeBot.isRunning) {
          setExecutionLine(undefined);
      } else if (isManipulator && !manipulator.isRunning) {
          setExecutionLine(undefined);
      }
  }, [activeBot?.isRunning, manipulator.isRunning, isManipulator]);

  useEffect(() => {
      const handler = (e: any) => {
          // STRICT MATCHING: Only update highlight if the event ID matches current active tab
          if (e.detail.botId === activeTab) {
              setExecutionLine(e.detail.line);
          } else if (activeTab === 'manipulator' && e.detail.botId === 'manipulator') {
              setExecutionLine(e.detail.line);
          }
      };
      window.addEventListener('bot-line-change', handler);
      return () => window.removeEventListener('bot-line-change', handler);
  }, [activeTab]);

  useEffect(() => {
      // Sync from outside changes (e.g. upgrades/tutorials/resets)
      if (activeTab === 'manipulator' && !draftsRef.current['manipulator_dirty']) {
          // If manipulator code changed externally and we haven't typed yet, sync up
          // Note: This logic is tricky with drafts. We rely on the parent sending new draftCode/code.
          const fresh = getInitialCode('manipulator');
          if (fresh !== tempCode) setTempCode(fresh);
      }
  }, [manipulatorCode, manipulatorDraftCode]);

  useEffect(() => {
      const handleOpenDocs = (e: any) => {
          if (e.detail?.category) setDocsCategory(e.detail.category);
          else setDocsCategory(undefined);
          setShowDocs(true);
      };
      window.addEventListener('open-docs', handleOpenDocs);
      return () => window.removeEventListener('open-docs', handleOpenDocs);
  }, []);

  const handleEditorChange = (value: string | undefined) => {
    const val = value || '';
    setTempCode(val);
    draftsRef.current[activeTab] = val;
    if (activeTab === 'manipulator') draftsRef.current['manipulator_dirty'] = 'true';
    
    // Save draft to Engine
    if (isManipulator) onUpdateManipulatorDraft?.(val);
    else if (isGlobal) onUpdateGlobalDraft?.(val);
    else onUpdateBotDraft?.(activeTab, val);
  };

  const handleSave = () => {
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

  const handleRun = () => {
      // Allow saving even with errors, but block execution if critical
      if (selectedText) {
          if (!isManipulator && !isGlobal && !hasErrors) {
              // Calculate start line of selection for execution offset
              let offset = 0;
              if (editorRef.current) {
                  const selection = editorRef.current.getSelection();
                  if (selection) {
                      offset = selection.startLineNumber - 1; // 0-based offset
                  }
              }
              onRunSelectedBot(activeTab, selectedText, offset);
          } else {
              handleSave();
          }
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
                   if (!activeBot.active && !hasErrors) onToggleBotActive(activeBot.id);
              } else {
                   if (!hasErrors) onTriggerBot(activeBot.id);
              }
          }
      }
  };

  const handleHalt = () => {
      if (activeBot && onForceHaltBot) {
          onForceHaltBot(activeBot.id);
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

  // Compare draft vs deployed
  const deployedCode = getDeployedCode(activeTab);
  const hasUnsavedChanges = tempCode !== deployedCode;
  
  const editorPath = activeTab.endsWith('.js') ? activeTab : `${activeTab}.js`;

  return (
    <div className="flex flex-col h-full bg-slate-900">
        {showDocs && <DocsOverlay onClose={() => setShowDocs(false)} activeTab={activeTab} startCategory={docsCategory} showTutorialBasics={showTutorialBasics} firstBotFound={firstBotFound} manuscriptFound={manuscriptFound} />}

        <EditorTabs 
            bots={bots}
            activeTab={activeTab}
            firstBotFound={firstBotFound}
            isManipulator={isManipulator}
            isGlobal={isGlobal}
            editingTabId={editingTabId}
            editName={editName}
            onTabChange={onTabChange}
            onBuyBot={onBuyBot}
            setEditingTabId={setEditingTabId}
            setEditName={setEditName}
            finishRenaming={finishRenaming}
        />

        <EditorStatusBar 
            hasErrors={hasErrors} 
            onOpenAcademy={onOpenAcademy}
            onReplayTutorial={onReplayTutorial}
        />

        <div className="flex-1 relative bg-slate-900 overflow-hidden" id="tutorial-code-editor">
             <MonacoWrapper 
                activeTab={activeTab}
                value={tempCode}
                defaultValue={getInitialCode(activeTab)}
                editorPath={editorPath}
                typeDefinitions={typeDefinitions}
                executionLine={executionLine}
                customAsyncKeywords={customAsyncKeywords}
                onChange={handleEditorChange}
                onSelectionChange={setSelectedText}
                onValidate={(isError) => {
                    setTabErrorMap(prev => {
                        if (prev[activeTab] === isError) return prev;
                        return { ...prev, [activeTab]: isError };
                    });
                }}
                onMount={(editor, monaco) => {
                    editorRef.current = editor;
                    monacoRef.current = monaco;
                    if(onReady) onReady();
                }}
                codeInsertion={codeInsertion}
             />
        </div>

        <EditorActionBar 
            executionLine={executionLine}
            hasUnsavedChanges={hasUnsavedChanges}
            isCompact={isCompact}
            activeBot={activeBot}
            manipulator={manipulator}
            isManipulator={isManipulator}
            isGlobal={isGlobal}
            hasErrors={hasErrors}
            selectedText={selectedText}
            onRun={handleRun}
            onToggleLoop={handleToggleLoop}
            onToggleRollback={handleToggleRollback}
            onHalt={handleHalt}
        />
    </div>
  );
};
