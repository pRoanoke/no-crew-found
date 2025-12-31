
import React, { useState, useEffect, useRef } from 'react';
import { Bot, Manipulator } from '../../types';
import DocsOverlay from '../DocsOverlay';
import { COMMON_DTS, BOT_DTS, MANIPULATOR_DTS, GLOBAL_LIB_DTS } from '../../constants/dts';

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
  onRunSelectedBot: (id: string, code: string) => void;
  onOpenAcademy: () => void;
  credits: number;
  bufferStackLevel: number;
  showTutorialBasics: boolean;
  firstBotFound: boolean;
  editorWidth: number;
  onToggleBotRollback: (id: string) => void;
  onReady?: () => void; 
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
  
  const [tabErrorMap, setTabErrorMap] = useState<Record<string, boolean>>(() => ({
      'manipulator': showTutorialBasics 
  }));
  
  const hasErrors = !!tabErrorMap[activeTab];
  
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const draftsRef = useRef<{ [key: string]: string }>({});

  const isManipulator = activeTab === 'manipulator';
  const isGlobal = activeTab === 'global';
  const activeBot = bots.find(b => b.id === activeTab);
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
      let apiSource = COMMON_DTS;
      let apiUri = 'ts:runtime/common.d.ts';

      if (tab === 'manipulator') {
          apiSource += MANIPULATOR_DTS;
          apiUri = 'ts:runtime/manipulator.d.ts';
      } else if (tab === 'global') {
          // Use the combined DTS for Global Lib
          apiSource = GLOBAL_LIB_DTS; 
          apiUri = 'ts:runtime/global.d.ts';
      } else {
          apiSource += BOT_DTS;
          apiUri = 'ts:runtime/bot.d.ts';
      }

      libs.push({ content: apiSource, filePath: apiUri });

      if (tab !== 'global' && globalCode) {
          libs.push({
              content: globalCode,
              filePath: 'ts:runtime/global_user_lib.js' 
          });
      }
      monaco.languages.typescript.javascriptDefaults.setExtraLibs(libs);
  };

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

  // Handle Sync Error Check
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

  const handleEditorChange = (value: string | undefined) => {
    const val = value || '';
    setTempCode(val);
    draftsRef.current[activeTab] = val;
    if (activeTab === 'manipulator') draftsRef.current['manipulator_dirty'] = 'true';
  };

  const handleSave = () => {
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

  const handleRun = () => {
      // Direct sync check to prevent any invalid execution
      if (hasErrors || hasErrorsSync()) return;
      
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

  const hasUnsavedChanges = ((activeBot && activeBot.code !== tempCode) || (isManipulator && manipulatorCode !== tempCode));
  const editorPath = activeTab.endsWith('.js') ? activeTab : `${activeTab}.js`;

  return (
    <div className="flex flex-col h-full bg-slate-900">
        {showDocs && <DocsOverlay onClose={() => setShowDocs(false)} activeTab={activeTab} startCategory={docsCategory} showTutorialBasics={showTutorialBasics} firstBotFound={firstBotFound} />}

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
        />

        <div className="flex-1 relative bg-slate-900 overflow-hidden" id="tutorial-code-editor">
             <MonacoWrapper 
                activeTab={activeTab}
                value={tempCode}
                defaultValue={getDeployedCode(activeTab)}
                editorPath={editorPath}
                executionLine={executionLine}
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
                    registerTypes(activeTabRef.current);
                    if(onReady) onReady();
                }}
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
        />
    </div>
  );
};
