
import React, { useRef, useEffect, useState, useCallback } from 'react';
import Editor, {useMonaco} from '@monaco-editor/react';
import { resolveDocsCategory } from '../../constants/documentation.content';

const THEME_NAME = 'void-dark';

interface MonacoWrapperProps {
    activeTab: string;
    value: string;
    defaultValue: string;
    executionLine?: number;
    editorPath: string;
    typeDefinitions: { content: string; filePath: string }[];
    customAsyncKeywords?: string[];
    onChange: (val: string | undefined) => void;
    onMount: (editor: any, monaco: any) => void;
    onSelectionChange: (text: string) => void;
    onValidate: (hasError: boolean) => void;
    onReady?: () => void;
    codeInsertion?: string | null;
}

export const MonacoWrapper: React.FC<MonacoWrapperProps> = ({
                                                                activeTab,
                                                                value,
                                                                defaultValue,
                                                                executionLine,
                                                                editorPath,
                                                                typeDefinitions,
                                                                customAsyncKeywords = [],
                                                                onChange,
                                                                onMount,
                                                                onSelectionChange,
                                                                onValidate,
                                                                onReady,
                                                                codeInsertion
                                                            }) => {
    const editorRef = useRef<any>(null);
    const monaco = useMonaco();
    const lintDisposerRef = useRef<null | (() => void)>(null);

    // --- HELPER: FORCE LAYOUT & TOKENS ---
    const forceLayoutRefresh = useCallback(() => {
        const editor = editorRef.current;
        if (!editor || !monaco) return;

        // 1. Force Theme re-apply
        monaco.editor.setTheme(THEME_NAME);
        
        // 2. Force measure
        editor.layout();

        // 3. Hack: Insert and remove a space to force tokenization/render refresh
        // This fixes the issue where switching tabs sometimes renders a blank or misaligned editor
        // until the user types or clicks.
        const model = editor.getModel();
        if (model) {
            const isReadOnly = editor.getOption(monaco.editor.EditorOption.readOnly);
            if (!isReadOnly) {
                editor.executeEdits('hack', [{ 
                    range: new monaco.Range(1, 1, 1, 1), 
                    text: ' ' 
                }]);
                // Undo immediately so the file isn't marked as dirty/changed if it wasn't
                editor.trigger('keyboard', 'undo');
            }
        }
    }, [monaco]);

    // --- HANDLE EXTERNAL INSERTION ---
    useEffect(() => {
        if (codeInsertion && editorRef.current && monaco) {
            const editor = editorRef.current;
            const position = editor.getPosition();
            
            // Insert text at cursor
            editor.executeEdits('insertion', [{
                range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column),
                text: codeInsertion,
                forceMoveMarkers: true
            }]);
            
            // Focus editor
            editor.focus();
        }
    }, [codeInsertion, monaco]);

    // --- BEFORE MOUNT: GLOBAL CONFIGURATION ---
    const handleBeforeMount = () => {
        if (!monaco) return;

        // 1. Define Theme (Ensures it exists)
        monaco.editor.defineTheme(THEME_NAME, {
            base: 'vs-dark',
            inherit: true,
            rules: [
                { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
                { token: 'keyword', foreground: 'c084fc', fontStyle: 'bold' }, // Purple-400
                { token: 'string', foreground: '38bdf8' }, // Sky-400
                { token: 'number', foreground: 'facc15' }, // Yellow-400
                { token: 'identifier', foreground: 'e2e8f0' }, // Slate-200
                { token: 'type', foreground: '2dd4bf' }, // Teal-400
                { token: 'delimiter', foreground: '94a3b8' }, // Slate-400
            ],
            colors: {
                'editor.background': '#0f172a', // Slate-950
                'editor.foreground': '#e2e8f0', // Slate-200
                'editor.lineHighlightBackground': '#1e293b', // Slate-800
                'editorCursor.foreground': '#38bdf8',
                'editor.selectionBackground': '#2563eb66', // Blue-600 with opacity (High Visibility)
                'editor.inactiveSelectionBackground': '#2563eb33',
                'editorLineNumber.foreground': '#475569',
                'editorLineNumber.activeForeground': '#94a3b8'
            }
        });

        // 2. Configure Compiler Options
        monaco.typescript.javascriptDefaults.setCompilerOptions({
            target: monaco.typescript.ScriptTarget.ESNext,
            allowNonTsExtensions: true,
            checkJs: true,
            allowSyntheticDefaultImports: true,
            lib: ['esnext'],
            module: monaco.typescript.ModuleKind.ESNext
        });

        monaco.typescript.javascriptDefaults.setDiagnosticsOptions({
            noSemanticValidation: false,
            noSyntaxValidation: false,
            diagnosticCodesToIgnore: [1108, 1375, 1378]
        });
    };

    // --- UPDATES: TYPE DEFINITIONS SYNC ---
    useEffect(() => {
        if (!monaco) return;
        // console.log("Injecting Type Definitions", typeDefinitions.length);
        monaco.typescript.javascriptDefaults.setExtraLibs(typeDefinitions);
    }, [typeDefinitions, monaco]);

    // --- TAB SWITCH: FORCE REFRESH ---
    useEffect(() => {
        if (monaco && editorRef.current) {
            const editor = editorRef.current;
            
            // Clear any lingering decorations from previous tab immediately
            const model = editor.getModel();
            if (model) {
                const currentDecorations = model.getAllDecorations();
                const executionDecorations = currentDecorations
                    .filter((d: any) => d.options.className === 'line-execution-highlight')
                    .map((d: any) => d.id);
                editor.deltaDecorations(executionDecorations, []);
            }

            // Perform Layout Hack
            // Small timeout to allow Monaco to swap the model first
            setTimeout(() => {
                forceLayoutRefresh();
            }, 10);
        }
    }, [activeTab, monaco, forceLayoutRefresh]);

    // --- LINTING SETUP ---
    const setupLinting = useCallback(() => {
        if (!monaco || !editorRef.current) return null;

        const editor = editorRef.current;
        const model = editor.getModel();
        if (!model) return null;

        const validateCustomRules = () => {
            if (model.isDisposed()) return;
            const code = model.getValue();
            const customMarkers: any[] = [];

            // Standard Async APIs
            const STANDARD_ASYNC = [
                'bot.move', 'bot.take', 'bot.drop', 'bot.takeOne', 
                'bot.dropOne', 'bot.wait', 'bot.waitFor', 'bot.build', 
                'manipulator.grab', 'bot.pick', 'bot.search', 'bot.goTo', 'bot.bring'
            ];
            
            // Combine with user custom functions, removing duplicates
            const allAsyncKeywords = Array.from(new Set([...STANDARD_ASYNC, ...customAsyncKeywords]));
            
            // Escape for regex
            const keywordPattern = allAsyncKeywords.map(k => k.replace(/\./g, '\\.')).join('|');
            
            const actionRegex = new RegExp(`(?<!function\\s+)\\b(${keywordPattern})\\s*\\(`, 'g');

            let match;
            while ((match = actionRegex.exec(code)) !== null) {
                const idx = match.index;
                const pos = model.getPositionAt(idx);
                const lineContent = model.getLineContent(pos.lineNumber);
                
                // Ignore comments (Simple check)
                const textBeforeInLine = lineContent.substring(0, pos.column - 1);
                if (textBeforeInLine.includes('//')) continue;

                let cursor = idx - 1;
                let found = false;
                let charsScanned = 0;

                while (cursor >= 0 && charsScanned < 500) {
                    const char = code[cursor];
                    if (!/\s/.test(char)) {
                        if (cursor >= 4 && code.substring(cursor - 4, cursor + 1) === 'await') {
                            const beforeAwait = cursor - 5;
                            if (beforeAwait < 0 || /[^a-zA-Z0-9_$]/.test(code[beforeAwait])) {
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
                        message: `Missing 'await'! '${match[1]}' is a physical action/async function and returns a Promise.`,
                        source: 'Linter'
                    });
                }
            }

            monaco.editor.setModelMarkers(model, 'lint', customMarkers);
        };

        const updateErrorState = () => {
            if (!model || model.isDisposed()) return;

            const allMarkers = monaco.editor.getModelMarkers({ resource: model.uri });
            const realErrors = allMarkers.filter((m: any) => {
                if (m.severity !== 8) return false;
                if (m.code == 1375 || m.code == '1375') return false;
                if (m.code == 1378 || m.code == '1378') return false;
                if (m.code == 1108 || m.code == '1108') return false;
                return true;
            });
            onValidate(realErrors.length > 0);
        };

        validateCustomRules();
        setTimeout(updateErrorState, 50);

        const changeDisposable = model.onDidChangeContent(() => { validateCustomRules(); });
        const markerDisposable = monaco.editor.onDidChangeMarkers(() => { updateErrorState(); });

        return () => {
            changeDisposable.dispose();
            markerDisposable.dispose();
        };
    }, [onValidate, monaco, customAsyncKeywords]);

    // --- TAB SWITCH HANDLER ---
    useEffect(() => {
        lintDisposerRef.current?.();
        lintDisposerRef.current = setupLinting();

        return () => {
            lintDisposerRef.current?.();
            lintDisposerRef.current = null;
        };
    }, [activeTab, setupLinting]);

    // --- EXECUTION LINE HIGHLIGHT ---
    useEffect(() => {
        if (!editorRef.current || !monaco) return;
        const editor = editorRef.current;
        const model = editor.getModel();
        if (!model) return;

        const currentDecorations = model.getAllDecorations();
        const executionDecorations = currentDecorations
            .filter((d: any) => d.options.className === 'line-execution-highlight')
            .map((d: any) => d.id);

        const newDecorations = [];
        if (executionLine !== undefined && executionLine >= 0) {
            const line = executionLine + 1;
            if (line <= model.getLineCount()) {
                newDecorations.push({
                    range: new monaco.Range(line, 1, line, 1),
                    options: {
                        isWholeLine: true,
                        className: 'line-execution-highlight',
                        glyphMarginClassName: 'bg-yellow-500 w-2 h-2 rounded-full'
                    }
                });
            }
        }
        editor.deltaDecorations(executionDecorations, newDecorations);

    }, [executionLine, monaco, activeTab]); 

    const handleEditorDidMount = (editor: any, monaco: any) => {
        editorRef.current = editor;
        monaco.editor.setTheme(THEME_NAME);

        // --- LAYOUT FORCE HACK & LIB LOAD ---
        // 1. Force load types immediately
        monaco.typescript.javascriptDefaults.setExtraLibs(typeDefinitions);
        
        // 2. Force layout refresh
        forceLayoutRefresh();
        // ------------------------------------

        editor.onDidChangeCursorSelection((e: any) => {
            const selection = editor.getModel()?.getValueInRange(e.selection);
            onSelectionChange(selection || '');
        });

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

        onMount(editor, monaco);
        if (onReady) onReady();
    };

    if (!monaco) return null;

    return (
        <Editor
            height="100%"
            defaultLanguage="javascript"
            theme={THEME_NAME}
            path={editorPath}
            defaultValue={defaultValue}
            value={value}
            onChange={onChange}
            beforeMount={handleBeforeMount}
            onMount={handleEditorDidMount}
            loading={<div className="h-full w-full bg-slate-900 flex items-center justify-center text-slate-500 font-mono text-xs">LOADING EDITOR...</div>}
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
                    showWords: false,
                    showClasses: false,
                    showModules: false,
                }
            }}
        />
    );
};
