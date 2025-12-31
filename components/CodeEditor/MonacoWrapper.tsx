
import React, { useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { resolveDocsCategory } from '../../constants/documentation.content';

interface MonacoWrapperProps {
    activeTab: string;
    value: string;
    defaultValue: string;
    executionLine?: number;
    editorPath: string;
    onChange: (val: string | undefined) => void;
    onMount: (editor: any, monaco: any) => void;
    onSelectionChange: (text: string) => void;
    onValidate: (hasError: boolean) => void;
    onReady?: () => void;
}

export const MonacoWrapper: React.FC<MonacoWrapperProps> = ({
    activeTab,
    value,
    defaultValue,
    executionLine,
    editorPath,
    onChange,
    onMount,
    onSelectionChange,
    onValidate,
    onReady
}) => {
    const editorRef = useRef<any>(null);
    const monacoRef = useRef<any>(null);
    const decorationsRef = useRef<any[]>([]);
    const lintDisposerRef = useRef<null | (() => void)>(null);

    // Helper to ensure theme is applied
    const ensureTheme = () => {
        if (monacoRef.current && editorRef.current) {
            monacoRef.current.editor.setTheme('void-dark');
            editorRef.current.updateOptions({ theme: 'void-dark' }); // Force update options
        }
    };

    // Force theme re-application when value changes or component updates
    useEffect(() => {
        ensureTheme();
    });

    // Linting Setup
    const setupLinting = () => {
        if (!monacoRef.current || !editorRef.current) return null;

        const monaco = monacoRef.current;
        const editor = editorRef.current;
        const model = editor.getModel();
        if (!model) return null;

        const validateCustomRules = () => {
            const code = model.getValue();
            const customMarkers: any[] = [];

            const actionRegex = /\b(bot\.(?:move|take|drop|takeOne|dropOne)|manipulator\.grab)\s*\(/g;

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
                        message: "Missing 'await'! Physical actions return Promises and must be awaited.",
                        source: 'Linter'
                    });
                }
            }

            monaco.editor.setModelMarkers(model, 'lint', customMarkers);
        };

        const updateErrorState = () => {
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
        updateErrorState();

        const changeDisposable = model.onDidChangeContent(() => { validateCustomRules(); });
        const markerDisposable = monaco.editor.onDidChangeMarkers(() => { updateErrorState(); });

        return () => {
            changeDisposable.dispose();
            markerDisposable.dispose();
        };
    };

    // Re-bind linting & Theme when tab changes
    useEffect(() => {
        if (!editorRef.current || !monacoRef.current) return;
        
        ensureTheme();

        lintDisposerRef.current?.();
        lintDisposerRef.current = setupLinting();
        return () => {
            lintDisposerRef.current?.();
            lintDisposerRef.current = null;
        };
    }, [activeTab]);

    // Handle Execution Line Highlights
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

    const handleEditorDidMount = (editor: any, monaco: any) => {
        editorRef.current = editor;
        monacoRef.current = monaco;

        // Define Theme
        monaco.editor.defineTheme('void-dark', {
            base: 'vs-dark',
            inherit: true,
            rules: [],
            colors: {
                'editor.background': '#0f172a',
                'editor.lineHighlightBackground': '#1e293b'
            }
        });
        
        // Set Theme immediately and Force Options
        monaco.editor.setTheme('void-dark');
        editor.updateOptions({ theme: 'void-dark' });

        // JS Checking Config
        monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
            target: monaco.languages.typescript.ScriptTarget.ESNext,
            allowNonTsExtensions: true,
            checkJs: true,
            allowSyntheticDefaultImports: true,
            lib: ['esnext'], 
            module: monaco.languages.typescript.ModuleKind.ESNext
        });

        monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
            noSemanticValidation: false,
            noSyntaxValidation: false,
            diagnosticCodesToIgnore: [1108, 1375, 1378]
        });

        // Selection Tracking
        editor.onDidChangeCursorSelection((e: any) => {
            const selection = editor.getModel()?.getValueInRange(e.selection);
            onSelectionChange(selection || '');
        });

        // Ctrl+Click Docs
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

        // Initial Linting
        lintDisposerRef.current?.();
        lintDisposerRef.current = setupLinting();

        // Pass refs up
        onMount(editor, monaco);

        // DELAY READY SIGNAL
        // Wait a few frames to ensure theme applies and syntax highlighters catch up
        setTimeout(() => {
            ensureTheme(); // Force theme again
            editor.layout();
            if (onReady) onReady();
        }, 150);
    };

    return (
        <Editor 
            height="100%" 
            defaultLanguage="javascript" 
            theme="void-dark" 
            path={editorPath} 
            defaultValue={defaultValue} 
            value={value} 
            onChange={onChange} 
            onMount={handleEditorDidMount} 
            loading={<div className="h-full w-full bg-slate-900" />}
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
