
import React, { useEffect, useState, useLayoutEffect } from 'react';

export interface TutorialStep {
    targetId: string;
    title: string;
    text: React.ReactNode;
    position?: 'top' | 'bottom' | 'left' | 'right';
}

interface TutorialOverlayProps {
    steps: TutorialStep[];
    onComplete: () => void;
    onClose: () => void;
}

const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ steps, onComplete, onClose }) => {
    const [currentStepIdx, setCurrentStepIdx] = useState(0);
    const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

    const currentStep = steps[currentStepIdx];
    const isLastStep = currentStepIdx === steps.length - 1;

    // Measure target element position
    useLayoutEffect(() => {
        if (!currentStep) return;

        const updateRect = () => {
            const el = document.getElementById(currentStep.targetId);
            if (el) {
                setTargetRect(el.getBoundingClientRect());
            } else {
                setTargetRect(null);
            }
        };

        // Initial check
        updateRect();

        // Listen for resizes
        window.addEventListener('resize', updateRect);
        
        // Also a small interval in case the UI is animating in
        const interval = setInterval(updateRect, 100);

        return () => {
            window.removeEventListener('resize', updateRect);
            clearInterval(interval);
        };
    }, [currentStep?.targetId]);

    const handleNext = () => {
        if (isLastStep) {
            onComplete();
        } else {
            setCurrentStepIdx(prev => prev + 1);
        }
    };

    if (!targetRect || !currentStep) return null;

    // Calculate Tooltip Position
    let tooltipStyle: React.CSSProperties = {};
    const gap = 20;

    // Simple positioning logic
    if (currentStep.position === 'top') {
        tooltipStyle = { bottom: window.innerHeight - targetRect.top + gap, left: targetRect.left };
    } else if (currentStep.position === 'right') {
        tooltipStyle = { top: targetRect.top, left: targetRect.right + gap };
    } else if (currentStep.position === 'left') {
        tooltipStyle = { top: targetRect.top, right: window.innerWidth - targetRect.left + gap };
    } else {
        // Default bottom
        tooltipStyle = { top: targetRect.bottom + gap, left: targetRect.left };
    }

    // Ensure tooltip stays on screen horizontally
    if (tooltipStyle.left && (Number(tooltipStyle.left) + 320 > window.innerWidth)) {
        tooltipStyle.left = undefined;
        tooltipStyle.right = 20;
    }

    return (
        <div className="fixed inset-0 z-[200] overflow-hidden pointer-events-none">
            {/* 
                INTERACTION STRATEGY:
                The container is pointer-events-none, allowing clicks to pass through.
                We render 4 invisible "Wall" divs around the targetRect that are pointer-events-auto.
                This effectively creates a "hole" where the user can click the underlying app (the target),
                but blocks clicks everywhere else.
            */}

            {/* Visual Spotlight (Purely cosmetic, ignores clicks) */}
            <div 
                className="absolute transition-all duration-300 ease-out"
                style={{
                    top: targetRect.top,
                    left: targetRect.left,
                    width: targetRect.width,
                    height: targetRect.height,
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.75), 0 0 0 4px rgba(56, 189, 248, 0.5)',
                    borderRadius: '4px',
                }}
            />

            {/* BLOCKER: TOP */}
            <div className="absolute top-0 left-0 right-0 pointer-events-auto cursor-default" style={{ height: targetRect.top }} />
            {/* BLOCKER: BOTTOM */}
            <div className="absolute bottom-0 left-0 right-0 pointer-events-auto cursor-default" style={{ top: targetRect.bottom }} />
            {/* BLOCKER: LEFT (between top/bottom) */}
            <div className="absolute left-0 pointer-events-auto cursor-default" style={{ top: targetRect.top, height: targetRect.height, width: targetRect.left }} />
            {/* BLOCKER: RIGHT (between top/bottom) */}
            <div className="absolute right-0 pointer-events-auto cursor-default" style={{ top: targetRect.top, height: targetRect.height, left: targetRect.right }} />

            {/* Tooltip (Interactive) */}
            <div 
                className="absolute w-80 bg-slate-900 border border-emerald-500/50 rounded-lg shadow-[0_0_30px_rgba(0,0,0,0.5)] p-6 animate-fade-in flex flex-col gap-3 transition-all duration-300 pointer-events-auto"
                style={tooltipStyle}
            >
                <div className="flex justify-between items-start">
                    <h3 className="text-emerald-400 font-bold uppercase tracking-wider text-sm">{currentStep.title}</h3>
                    <span className="text-[10px] text-slate-500 font-mono">{currentStepIdx + 1} / {steps.length}</span>
                </div>
                
                <div className="text-slate-300 text-sm leading-relaxed">
                    {currentStep.text}
                </div>

                <div className="flex justify-between items-center mt-2 pt-4 border-t border-slate-800">
                    <button onClick={onClose} className="text-xs text-slate-500 hover:text-white underline">Skip</button>
                    <button 
                        onClick={handleNext}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-lg transition-colors"
                    >
                        {isLastStep ? 'FINISH' : 'NEXT'}
                    </button>
                </div>

                {/* Arrow */}
                <div 
                    className="absolute w-3 h-3 bg-slate-900 border-l border-t border-emerald-500/50 transform rotate-45"
                    style={{
                        ...(currentStep.position === 'top' ? { bottom: -7, left: 20, borderTop: 0, borderLeft: 0, borderBottom: '1px solid rgb(16 185 129 / 0.5)', borderRight: '1px solid rgb(16 185 129 / 0.5)' } :
                          currentStep.position === 'right' ? { left: -7, top: 20, borderTop: 0, borderRight: 0, borderBottom: '1px solid rgb(16 185 129 / 0.5)', borderLeft: '1px solid rgb(16 185 129 / 0.5)' } :
                          currentStep.position === 'left' ? { right: -7, top: 20, borderBottom: 0, borderLeft: 0, borderTop: '1px solid rgb(16 185 129 / 0.5)', borderRight: '1px solid rgb(16 185 129 / 0.5)' } :
                          { top: -7, left: 20 }) // Bottom is default
                    }}
                />
            </div>
        </div>
    );
};

export default TutorialOverlay;
