
import React, { useState, useEffect, useRef } from 'react';
import { SHIP_CENTER_Y } from "../../constants";

interface TerminalBootProps { 
    onComplete: () => void 
}

const TerminalBoot: React.FC<TerminalBootProps> = ({ onComplete }) => {
    const [lines, setLines] = useState<{ text: string, status?: 'OK' | 'ERROR' | 'NOT FOUND' }[]>([]);
    const [currLineIdx, setCurrLineIdx] = useState(0);
    const [currText, setCurrText] = useState('');
    const [statusState, setStatusState] = useState<'TYPING' | 'SPINNING' | 'DONE'>('TYPING');
    const [showProceed, setShowProceed] = useState(false);
    
    // SEQUENCE DEFINITION
    const sequence = useRef([
        { text: "REMOTE CONNECTION ....................", status: "OK", delay: 800 },
        { text: "MANUAL CONTROL ESTABLISHMENT ..........", status: "ERROR", delay: 1000 },
        { text: "[FALLBACK] SWITCHING TO ASSISTED MODE .", status: null, delay: 300 },

        { text: "ASSISTED MODE ESTABLISHED .............", status: "OK", delay: 600 },
        { text: "LOADING SHIP SYSTEM DATA ..............", status: "OK", delay: 600 },
        { text: "SCANNING FOR AVAILABLE UNITS ..........", status: "OK", delay: 700 },

        { text: "SCANNING FOR CREW .....................", status: "NOT FOUND", delay: 1200 }
    ]);

    const skip = () => {
        if (showProceed) return;
        setLines(sequence.current.map(l => ({ text: l.text, status: l.status as any })));
        setCurrLineIdx(sequence.current.length);
        setShowProceed(true);
    };

    useEffect(() => {
        if (currLineIdx >= sequence.current.length) {
            setShowProceed(true);
            return;
        }

        const target = sequence.current[currLineIdx];
        let timer: ReturnType<typeof setTimeout>;

        if (statusState === 'TYPING') {
            window.dispatchEvent(new CustomEvent('sfx-trigger', { detail: { id: 'type-ui', cooldown: 50 } }));
            if (currText.length < target.text.length) {
                // Typing
                timer = setTimeout(() => {
                    setCurrText(target.text.substring(0, currText.length + 1));
                }, 15); // Fast typing speed
            } else {
                window.dispatchEvent(new CustomEvent('sfx-stop', { detail: { id: 'type-ui' } }));
                // Done Typing, start spinner or move next
                if (target.status) {
                    setStatusState('SPINNING');
                } else {
                    // Immediate next line (for fallback)
                    setLines(prev => [...prev, { text: target.text }]);
                    setCurrText('');
                    setCurrLineIdx(i => i + 1);
                }
            }
        } else if (statusState === 'SPINNING') {
            // Wait based on delay then finish
            timer = setTimeout(() => {
                setStatusState('DONE');
            }, target.delay);
        } else if (statusState === 'DONE') {
             // Commit line with status
             setLines(prev => [...prev, { text: target.text, status: target.status as any }]);
             setCurrText('');
             setStatusState('TYPING');
             setCurrLineIdx(i => i + 1);
        }

        return () => clearTimeout(timer);
    }, [currText, currLineIdx, statusState]);

    const spinnerFrames = ['|', '/', '-', '\\'];
    const [spinFrame, setSpinFrame] = useState(0);
    useEffect(() => {
        const i = setInterval(() => setSpinFrame(f => (f + 1) % 4), 100);
        return () => clearInterval(i);
    }, []);

    return (
        <div className="font-mono text-sm sm:text-base leading-relaxed p-4 w-full h-full cursor-pointer relative" onClick={skip}>
            {lines.map((l, i) => (
                <div key={i} className="flex justify-between items-center mb-1">
                    <span className="text-emerald-500">{l.text}</span>
                    {l.status && (
                        <span className={`font-bold ml-4 ${
                            l.status === 'OK' ? 'text-emerald-400' : 
                            l.status === 'ERROR' ? 'text-red-500' : 
                            'text-red-600 animate-pulse'
                        }`}>
                            {l.status}
                        </span>
                    )}
                </div>
            ))}
            
            {!showProceed && (
                <div className="flex justify-between items-center mb-1">
                    <span className="text-emerald-500">
                        {currText}
                        <span className="animate-pulse">_</span>
                    </span>
                    {statusState === 'SPINNING' && (
                        <span className="text-emerald-300 ml-4">{spinnerFrames[spinFrame]}</span>
                    )}
                </div>
            )}

            {showProceed && (
                <div className="mt-8 flex justify-center animate-fade-in">
                    <button 
                        onClick={(e) => { e.stopPropagation(); onComplete(); }}
                        className="
                        px-8 py-3
                        bg-emerald-900/40 hover:bg-emerald-800/60
                        border border-emerald-500/50
                        text-emerald-300 font-bold tracking-widest uppercase
                        transition-all
                        animate-blink"
                    >
                        Proceed
                    </button>
                </div>
            )}
            {!showProceed && (
                <div className="absolute bottom-4 right-4 text-xs font-bold text-slate-500 animate-pulse uppercase tracking-wider hover:text-white transition-colors">
                    Click to Skip Initialization
                </div>
            )}
        </div>
    );
};

export default TerminalBoot;
