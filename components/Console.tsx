
import React, { useRef, useEffect } from 'react';
import { LogEntry } from '../types';

interface ConsoleProps {
  logs: LogEntry[];
}

const Console: React.FC<ConsoleProps> = ({ logs }) => {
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
    <div 
        ref={containerRef}
        onScroll={handleScroll}
        className="h-48 bg-black text-xs font-mono border-t border-slate-700 overflow-y-auto p-2"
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
  );
};

export default Console;
