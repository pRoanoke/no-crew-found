
import React, { useState, useRef, useEffect } from 'react';

interface BotTerminalProps {
    logs: string[];
    onStep: (step: number) => void;
    onMount: () => void;
    instant: boolean;
    corrupted: boolean;
    onCorruptionComplete?: () => void;
}

interface SequenceStep {
    text: string;
    stepId?: number;
    processTime: number;
    status?: string;
}

const SPINNERS = ['|', '/', '-', '\\'];

const BotTerminalDisplay: React.FC<BotTerminalProps> = ({ logs, onStep, onMount, instant, corrupted, onCorruptionComplete }) => {
    const [lines, setLines] = useState<string[]>([]);
    const [currentLine, setCurrentLine] = useState('');
    const [processingState, setProcessingState] = useState<{ active: boolean, frame: number, dots: string }>({ active: false, frame: 0, dots: '' });
    
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    // STATE MACHINE REFS
    const stateRef = useRef({
        lineIdx: 0,
        charIdx: 0,
        mode: 'IDLE' as 'IDLE' | 'TYPING' | 'PROCESSING',
        sequence: [] as SequenceStep[]
    });

    // DEFINITIONS
    const STANDARD_SEQUENCE: SequenceStep[] = [
        { text: "> LOCATE THE UNIT", stepId: 0, processTime: 400, status: 'OK' },
        { text: "> CONNECT TO THE UNIT", stepId: 0, processTime: 400, status: 'OK' },
        { text: "> SETUP INITIAL LIGHTS", stepId: 1, processTime: 1200, status: 'OK' },
        { text: "> TAKING MANUAL CONTROL", stepId: 2, processTime: 500, status: 'OK' }
    ];

    const CORRUPTED_SEQUENCE: SequenceStep[] = [
        { text: "> RADIO INTERFERENCE DETECTED", processTime: 500 },
        { text: "> MANUAL CONTROL", processTime: 2000, status: 'FAILED' },
        { text: "> FORCED AUTOMATION PROTOCOL", processTime: 1000, status: 'OK' },
    ];

    // ANIMATION LOOP
    useEffect(() => {
        if (instant && !corrupted) {
            setLines(STANDARD_SEQUENCE.map(s => s.text + "... OK"));
            onStep(2);
            return;
        }

        onMount();
        
        stateRef.current.sequence = corrupted ? CORRUPTED_SEQUENCE : STANDARD_SEQUENCE;
        stateRef.current.lineIdx = 0;
        stateRef.current.charIdx = 0;
        stateRef.current.mode = 'TYPING';
        
        setLines([]);
        setCurrentLine('');

        let timer: any = null;
        let spinnerInterval: any = null;

        const tick = () => {
            const { mode, lineIdx, charIdx, sequence } = stateRef.current;

            if (lineIdx >= sequence.length) {
                if (corrupted && onCorruptionComplete) {
                     setTimeout(onCorruptionComplete, 500);
                }
                return;
            }

            const step = sequence[lineIdx];

            if (mode === 'TYPING') {
                window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'type-ui', cooldown: 50 } }));
                if (charIdx < step.text.length) {
                    setCurrentLine(step.text.substring(0, charIdx + 1));
                    stateRef.current.charIdx++;
                    timer = setTimeout(tick, 30); // Typing Speed
                } else {
                    window.dispatchEvent(new CustomEvent('sfx-stop', { detail: { id: 'type-ui' } }));
                    stateRef.current.mode = 'PROCESSING';
                    setProcessingState({ active: true, frame: 0, dots: '' });
                    
                    // Start Spinner Loop
                    let frames = 0;
                    spinnerInterval = setInterval(() => {
                        frames++;
                        setProcessingState(prev => ({
                            active: true,
                            frame: frames % 4,
                            dots: '.'.repeat((Math.floor(frames / 3) % 4)) // Cycle dots 0-3
                        }));
                    }, 100);

                    // Schedule End of Processing
                    timer = setTimeout(tick, step.processTime);
                }
            } else if (mode === 'PROCESSING') {
                clearInterval(spinnerInterval);
                setProcessingState({ active: false, frame: 0, dots: '' });
                
                // Commit line
                setLines(prev => [...prev, step.text + `... ${step.status ?? ''}`]);
                setCurrentLine('');
                
                // Trigger callback
                if (step.stepId !== undefined) onStep(step.stepId);

                // Next Line
                stateRef.current.lineIdx++;
                stateRef.current.charIdx = 0;
                stateRef.current.mode = 'TYPING';
                
                timer = setTimeout(tick, 200); // Pause between lines
            }
        };

        tick();

        return () => {
            clearTimeout(timer);
            clearInterval(spinnerInterval);
        };
    }, [instant, corrupted]);

    // AUTO SCROLL
    // Using length dependencies ensures effect fires even if array reference is unchanged (mutation)
    useEffect(() => {
        if (bottomRef.current) {
            bottomRef.current.scrollIntoView({ block: 'end', behavior: 'smooth' });
        }
    }, [lines.length, currentLine, processingState.active, logs.length]);

    return (
        <div className={`font-mono text-[0.625rem] bg-black/80 rounded p-2 h-24 w-64 overflow-hidden flex flex-col border shadow-inner ${corrupted ? 'border-red-500 text-red-400' : 'border-slate-800 text-green-400'}`}>
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto custom-scrollbar">
                {lines.map((l, i) => <div key={`prev-${i}`} className="whitespace-nowrap opacity-60">{l}</div>)}
                
                {currentLine && (
                    <div className="whitespace-nowrap">
                        {currentLine}
                        {processingState.active && (
                            <span className="ml-1 text-emerald-200">
                                {processingState.dots}
                                <span className="ml-2 inline-block w-2">{SPINNERS[processingState.frame]}</span>
                            </span>
                        )}
                        {!processingState.active && <span className="animate-pulse">_</span>}
                    </div>
                )}

                {!corrupted && logs.length > 0 && <div className="my-1 border-t border-green-900/50"></div>}
                {!corrupted && logs.map((l, i) => (
                    <div key={`log-${i}`} className="whitespace-nowrap animate-fade-in break-all">
                        {l}
                    </div>
                ))}
                
                <div ref={bottomRef}></div>
            </div>
        </div>
    );
};

export default BotTerminalDisplay;
