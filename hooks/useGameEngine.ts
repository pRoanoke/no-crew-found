
import { useRef, useState, useEffect } from 'react';
import { GameEngine } from '../services/GameEngine';
import { GameState, LogEntry, Toast, ModalType } from '../types';
import { MAX_FUEL_CAPACITY } from '../constants';

export const useGameEngine = () => {
    // FIX: Use lazy initialization pattern. 
    // Passing 'new GameEngine()' directly to useRef() causes the constructor to run 
    // on every render (attaching duplicate event listeners), even if the result is discarded.
    const engineRef = useRef<GameEngine | null>(null);
    if (!engineRef.current) {
        engineRef.current = new GameEngine();
    }
    const engine = engineRef.current;

    // React State Mirrors (for UI rendering)
    const [credits, setCredits] = useState(0);
    const [fuel, setFuel] = useState(MAX_FUEL_CAPACITY);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [bots, setBots] = useState(engine.state.bots);
    const [manipulator, setManipulator] = useState(engine.state.manipulator);
    const [manipulatorCode, setManipulatorCode] = useState(engine.state.manipulatorCode);
    const [globalCode, setGlobalCode] = useState(engine.state.globalCode);
    const [bufferStackLevel, setBufferStackLevel] = useState(0);
    
    // Flags
    const [flags, setFlags] = useState(engine.state.flags);
    const [paused, setPaused] = useState(engine.state.paused);
    const [pauseRequested, setPauseRequested] = useState(false);
    
    // Stats
    const [resourcesRefined, setResourcesRefined] = useState(0);

    // Events
    const [modalType, setModalType] = useState<ModalType>('NONE');
    const [activeToast, setActiveToast] = useState<Toast | null>(null);

    // Initial Sync & Callback Setup
    useEffect(() => {
        // Sync initial
        const syncState = () => {
            setCredits(engine.state.credits);
            setFuel(engine.state.fuel);
            setBots([...engine.state.bots]);
            setManipulator({...engine.state.manipulator});
            setManipulatorCode(engine.state.manipulatorCode);
            setGlobalCode(engine.state.globalCode);
            setBufferStackLevel(engine.state.bufferStackLevel);
            setFlags({...engine.state.flags});
            setPaused(engine.state.paused);
            setResourcesRefined(engine.state.resourcesRefined || 0);
        };
        syncState();

        // Register Callbacks
        engine.setLogCallback((newLogs) => setLogs([...newLogs]));
        engine.setCreditsCallback((newCredits) => {
            setCredits(newCredits);
            setManipulator({...engine.state.manipulator});
        });
        engine.setModalCallback(setModalType);
        engine.setPausedChangeCallback((isPaused) => {
            setPaused(isPaused);
            setPauseRequested(false);
        });
        engine.setToastCallback((toast) => {
            setActiveToast(toast);
            // Auto-dismiss logic handled in consumption component or here? 
            // Better to let UI handle dismissal timing, but state sets here.
            setTimeout(() => {
                setActiveToast(current => (current?.id === toast.id ? null : current));
            }, 8000);
        });

        // Polling Interval for high-frequency data (Fuel, Bots moving)
        const interval = setInterval(() => {
            setFuel(engine.state.fuel);
            setBots([...engine.state.bots]);
            setManipulator({...engine.state.manipulator});
            // Deep check flags to avoid unnecessary re-renders? 
            // For now, spread is cheap enough for these specific flags
            setFlags({...engine.state.flags}); 
            setResourcesRefined(engine.state.resourcesRefined || 0);
            
            // Code might change internally via upgrades or resets
            if (engine.state.manipulatorCode !== manipulatorCode) {
                setManipulatorCode(engine.state.manipulatorCode);
            }
        }, 500);

        return () => clearInterval(interval);
    }, []); // Run once on mount

    return {
        engine,
        state: {
            credits,
            fuel,
            logs,
            bots,
            manipulator,
            manipulatorCode,
            globalCode,
            bufferStackLevel,
            flags,
            paused,
            pauseRequested,
            resourcesRefined
        },
        ui: {
            modalType,
            setModalType,
            activeToast,
            setActiveToast
        },
        actions: {
            setPaused,
            setPauseRequested,
            setManipulatorCode,
            setGlobalCode,
            setBots,
            setManipulator,
            setBufferStackLevel,
            setCredits,
            setFlags // Exposed for immediate sync
        }
    };
};
