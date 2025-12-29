
import React, { useState, useEffect } from 'react';

interface MainMenuProps {
  onNewGame: () => void;
  onContinue: () => void;
  onSettings: () => void;
  hasSave: boolean;
}

const MainMenu: React.FC<MainMenuProps> = ({ onNewGame, onContinue, onSettings, hasSave }) => {
  const [showConfirm, setShowConfirm] = useState(false);
  const [isElectron, setIsElectron] = useState(false);
  
  useEffect(() => {
      // Check for Electron API exposed via preload
      if ((window as any).electronAPI) {
          setIsElectron(true);
      }
  }, []);
  
  // Animation State
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(true);
  const [styleClass, setStyleClass] = useState('');
  const [stage, setStage] = useState(0);

  // Sequence Strings
  const S_BOOT_1 = "Units ........... OK\nNavigation ...... OK\nCrew ............ —";
  const S_BOOT_BASE = "Units ........... OK\nNavigation ...... OK\nCrew ............ "; // Base for modification
  const S_BOOT_2 = "Units ........... OK\nNavigation ...... OK\nCrew ............ NOT FOUND";
  const S_TITLE = "NO CREW FOUND";

  // Styles
  const STYLE_BOOT = "font-mono text-emerald-500 text-lg sm:text-2xl leading-relaxed drop-shadow-[0_0_8px_rgba(16,185,129,0.5)] text-left";
  const STYLE_TITLE = "font-black text-5xl sm:text-6xl text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-500 to-cyan-400 drop-shadow-[0_0_15px_rgba(56,189,248,0.5)] tracking-wide font-mono";

  // Cursor Blinking
  useEffect(() => {
    const blink = setInterval(() => setCursor(c => !c), 500);
    return () => clearInterval(blink);
  }, []);

  // Animation Loop
  useEffect(() => {
      let timer: ReturnType<typeof setTimeout>;

      // Helper to type forward
      const typeForward = (target: string, speed: number, nextStage: number) => {
          if (text === target) {
              setStage(nextStage);
          } else {
              const nextChar = target[text.length];
              timer = setTimeout(() => setText(prev => prev + nextChar), speed);
          }
      };

      // Helper to backspace
      const backspace = (target: string, speed: number, nextStage: number) => {
          if (text === target) {
              setStage(nextStage);
          } else {
              timer = setTimeout(() => setText(prev => prev.slice(0, -1)), speed);
          }
      };

      switch (stage) {
          case 0: // Init Boot Sequence
              if (text === '') setStyleClass(STYLE_BOOT);
              typeForward(S_BOOT_1, 30, 1);
              break;

          case 1: // Wait at Dash
              timer = setTimeout(() => setStage(2), 1500);
              break;

          case 2: // Delete Dash
              backspace(S_BOOT_BASE, 50, 3);
              break;

          case 3: // Type NOT FOUND
              typeForward(S_BOOT_2, 50, 4);
              break;
          
          case 4: // Wait Reading NOT FOUND
              timer = setTimeout(() => setStage(5), 1500);
              break;

          case 5: // Wipe All
              backspace("", 15, 6);
              break;

          case 6: // Switch to Title and Type
              if (text === '') setStyleClass(STYLE_TITLE);
              typeForward(S_TITLE, 80, 7);
              break;

          case 7: // Hold Title
              timer = setTimeout(() => setStage(8), 5000);
              break;

          case 8: // Wipe Title
              backspace("", 30, 0); // Loop back to 0
              break;
      }

      return () => clearTimeout(timer);
  }, [text, stage]);

  const handleExit = () => {
     window.close();
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-white overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 opacity-30 pointer-events-none">
        {[...Array(50)].map((_, i) => (
          <div 
            key={i}
            className="absolute bg-white rounded-full"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              width: `${Math.random() * 3}px`,
              height: `${Math.random() * 3}px`,
              opacity: Math.random(),
              animation: `pulse ${2 + Math.random() * 3}s infinite`
            }}
          />
        ))}
      </div>

      <div className="z-10 text-center animate-fade-in relative w-full max-w-md flex flex-col items-center">
        {/* Fixed Height Container for Title */}
        <div className="h-40 flex items-center justify-center w-full mb-8 relative">
            <h1 className={`${styleClass} transition-all duration-300 whitespace-pre`}>
            {text}
            <span className={`${cursor ? 'opacity-100' : 'opacity-0'} ml-1 text-inherit`}>_</span>
            </h1>
        </div>

        <p className="text-slate-500 text-xs tracking-[0.8em] uppercase mb-12 animate-pulse">Modular Automation Ship</p>
        
        {showConfirm ? (
            <div className="bg-slate-900 border border-red-500/50 p-8 rounded-lg shadow-2xl animate-fade-in mx-4 w-full">
                <h3 className="text-red-400 font-bold text-xl mb-2 tracking-widest">OVERWRITE SAVE?</h3>
                <p className="text-slate-300 mb-6 text-sm">Current progress will be lost permanently.</p>
                <div className="flex gap-4 justify-center">
                    <button 
                        onClick={() => setShowConfirm(false)} 
                        className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded border border-slate-600 transition-colors"
                    >
                        CANCEL
                    </button>
                    <button 
                        onClick={onNewGame} 
                        className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded shadow-lg transition-transform hover:scale-105"
                    >
                        CONFIRM
                    </button>
                </div>
            </div>
        ) : (
            <div className="flex flex-col gap-4 w-64 mx-auto">
               {hasSave && (
                   <button 
                     onClick={onContinue}
                     className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-all transform hover:scale-105 border border-emerald-400 relative overflow-hidden group"
                   >
                     <span className="relative z-10">CONTINUE</span>
                     <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                   </button>
               )}

               <button 
                 onClick={() => {
                     if (hasSave) setShowConfirm(true);
                     else onNewGame();
                 }}
                 className="px-8 py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-lg transition-all border border-slate-600 hover:border-slate-500 relative overflow-hidden group"
               >
                 <span className="relative z-10">NEW GAME</span>
                 <div className="absolute inset-0 bg-white/5 translate-x-full group-hover:translate-x-0 transition-transform duration-300"></div>
               </button>

               <button 
                 onClick={onSettings}
                 className="px-8 py-4 bg-slate-900 hover:bg-slate-800 text-slate-400 font-bold rounded-lg transition-all border border-slate-700 hover:border-slate-500"
               >
                 SETTINGS
               </button>

               {isElectron && (
                   <button 
                     onClick={handleExit}
                     className="px-8 py-4 bg-slate-950 hover:bg-red-950 text-red-900 hover:text-red-500 font-bold rounded-lg transition-all border border-slate-800 hover:border-red-900"
                   >
                     EXIT
                   </button>
               )}
               
               <div className="mt-8 text-[0.625rem] text-slate-500 font-mono">
                   v0.0.3a &bull; SYSTEM READY
               </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default MainMenu;
