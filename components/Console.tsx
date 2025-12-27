
import React, { useRef, useEffect, memo } from 'react';
import { LogEntry } from '../types';
import { resolveDocsCategory } from '../constants/documentation.content';

interface ConsoleProps {
  logs: LogEntry[];
  onClear: () => void;
}

// Memoized Renderer for single log lines to improve performance with large logs
const LogMessageRenderer = memo(({ message, type }: { message: string, type: 'info'|'error'|'system'|'user' }) => {
    // Regex to split by potential identifiers (word boundaries), ensuring we capture separators
    const parts = message.split(/(\b[a-zA-Z_$][a-zA-Z0-9_$]*\b)/g);
    
    return (
        <span className={`ml-2 whitespace-pre-wrap break-all ${type === 'error' ? 'text-red-400' : 'text-slate-300'}`}>
            {parts.map((part, i) => {
                const category = resolveDocsCategory(part);
                if (category) {
                    return (
                        <span 
                            key={i}
                            className="underline decoration-slate-600 hover:decoration-blue-400 hover:text-blue-300 cursor-help transition-colors"
                            onClick={(e) => {
                                if (e.ctrlKey || e.metaKey) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    window.dispatchEvent(new CustomEvent('open-docs', { detail: { category } }));
                                }
                            }}
                            title={`Ctrl+Click to open ${part} docs`}
                        >
                            {part}
                        </span>
                    );
                }
                return <span key={i}>{part}</span>;
            })}
        </span>
    );
});

const Console: React.FC<ConsoleProps> = ({ logs, onClear }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  // Check if we should auto-scroll on scroll events
  const handleScroll = () => {
    if (containerRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
        // Tolerance increased to 50px to make it stickier
        const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
        shouldAutoScrollRef.current = distanceFromBottom < 50; 
    }
  };

  // Scroll effect on logs change
  useEffect(() => {
    if (shouldAutoScrollRef.current && containerRef.current) {
        // Use timeout to allow layout to settle before scrolling
        setTimeout(() => {
            if (containerRef.current) {
                containerRef.current.scrollTop = containerRef.current.scrollHeight;
            }
        }, 0);
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-48 bg-black border-t border-slate-700" id="tutorial-console">
        <div className="flex justify-between items-center px-2 py-1 bg-slate-900 border-b border-slate-800">
            <span className="text-[0.625rem] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-2">
                System Log 
                <span className="text-slate-600 font-normal normal-case tracking-normal">(Ctrl+Click keywords for docs)</span>
            </span>
            <button 
                onClick={onClear} 
                className="text-[0.625rem] text-slate-400 hover:text-white hover:bg-slate-700 px-2 py-0.5 rounded transition-colors"
            >
                Clear
            </button>
        </div>
        <div 
            ref={containerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-2 text-xs font-mono"
        >
          {logs.map((log) => (
            <div 
                key={log.id} 
                className="mb-1 hover:bg-slate-900 rounded px-1 break-words cursor-text group"
            >
              <span className="text-slate-500 select-none">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
              <span className={`ml-2 font-bold ${log.type === 'error' ? 'text-red-500' : 'text-blue-400'}`}>
                {log.source}:
              </span>
              <LogMessageRenderer message={log.message} type={log.type} />
              {log.count > 1 && (
                 <span className="ml-2 bg-slate-700 text-slate-300 px-1 rounded text-[0.625rem] font-bold select-none">
                   x{log.count}
                 </span>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
    </div>
  );
};

export default Console;
