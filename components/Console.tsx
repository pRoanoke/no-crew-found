
import React, { useRef, useEffect } from 'react';
import { LogEntry } from '../types';

interface ConsoleProps {
  logs: LogEntry[];
  onClear: () => void;
}

const Console: React.FC<ConsoleProps> = ({ logs, onClear }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  // Check if we should auto-scroll before update
  const handleScroll = () => {
    if (containerRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
        const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
        shouldAutoScrollRef.current = distanceFromBottom < 30; // 30px tolerance
    }
  };

  useEffect(() => {
    if (shouldAutoScrollRef.current && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-48 bg-black border-t border-slate-700">
        <div className="flex justify-between items-center px-2 py-1 bg-slate-900 border-b border-slate-800">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">System Log</span>
            <button 
                onClick={onClear} 
                className="text-[10px] text-slate-400 hover:text-white hover:bg-slate-700 px-2 py-0.5 rounded transition-colors"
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
            <div key={log.id} className="mb-1 hover:bg-slate-900 rounded px-1 break-words">
              <span className="text-slate-500 select-none">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
              <span className={`ml-2 font-bold ${log.type === 'error' ? 'text-red-500' : 'text-blue-400'}`}>
                {log.source}:
              </span>
              <span className={`ml-2 ${log.type === 'error' ? 'text-red-400' : 'text-slate-300'}`}>
                {log.message}
              </span>
              {log.count > 1 && (
                 <span className="ml-2 bg-slate-700 text-slate-300 px-1 rounded text-[10px] font-bold select-none">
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
