
import React from 'react';
import { GameState, Bot } from '../types';
import TutorialOverlay, { TutorialStep } from './TutorialOverlay';
import { GameEngine } from '../services/GameEngine';

interface TutorialManagerProps {
    engine: GameEngine;
    state: { flags: GameState['flags'], manipulatorCode: string, bots: Bot[] };
    actions: any;
    activeTab: string;
}

const TutorialManager: React.FC<TutorialManagerProps> = ({ engine, state, actions, activeTab }) => {
    
    // --- SEQUENCE 1: SENSOR INIT ---
    // Condition: Beginner Mode + Editor Unlocked + Step 1 NOT seen
    if (state.flags.showTutorialBasics && 
        state.flags.editorUnlocked && 
        !state.flags.manipulatorTutorialSeen
    ) {
        const INTRO_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Initialize Sensors',
                position: 'left', // Positioned to the left of the editor (which is on the right)
                text: (
                    <span>
                        The system is blind. We need to initialize the sensor to find resources.<br/><br/>
                        Define a <code>const</code> variable named <b>detected</b> and assign it the result of <code>manipulator.sensor()</code>.<br/><br/>
                        <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono">const detected = manipulator.sensor();</code>
                        <br/>
                        <span 
                            className="text-space-accent cursor-pointer hover:underline font-mono font-bold text-xs mt-2 block"
                            onClick={() => window.dispatchEvent(new CustomEvent('open-docs', { detail: { category: 'MANIPULATOR' } }))}
                        >
                            Open Manual: manipulator.sensor()
                        </span>
                    </span>
                )
            },
            {
                targetId: 'tutorial-console',
                title: 'System Logs',
                position: 'top',
                text: (
                    <span>
                        The Console is your primary debugging tool.<br/><br/>
                        Try adding this line to see what the sensor sees:<br/>
                        <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono block my-2">console.log(detected);</code>
                        <i>(You can remove it later to keep logs clean!)</i>
                    </span>
                )
            },
            {
                targetId: 'tutorial-deploy-btn',
                title: 'Deploy Patch',
                position: 'top',
                text: 'Code changes are not instant. You must click DEPLOY PATCH (or press Ctrl+S) to upload your script to the hardware.'
            }
        ];

        const completeIntro = () => {
            // Update Engine State
            engine.state.flags.manipulatorTutorialSeen = true;
            engine.saveGame();
            // Sync React State
            actions.setFlags({ ...engine.state.flags });
        };

        return (
            <TutorialOverlay 
                key="intro"
                steps={INTRO_STEPS} 
                onComplete={completeIntro}
                onClose={completeIntro}
            />
        );
    }

    // --- SEQUENCE 2: CARBONITE FILTER ---
    // Condition: Step 1 SEEN + code contains sensor() + Step 2 NOT seen
    if (state.flags.showTutorialBasics && 
        state.flags.manipulatorTutorialSeen && 
        !state.flags.tutorialCarboniteStepSeen &&
        state.manipulatorCode.includes('manipulator.sensor()')
    ) {
        const CARBONITE_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Filtering Data',
                position: 'left',
                text: (
                    <span>
                        Great! <code>sensor()</code> returns an array (list) of objects. We need to specifically find <b>CARBONITE</b>.<br/><br/>
                        Create a <code>const fuel</code> variable using the <code>.find()</code> method.<br/><br/>
                        <i>Syntax Example:</i><br/>
                        <code className="text-slate-400 bg-black/30 px-1 rounded text-xs font-mono block mb-2">
                            const apple = fruits.find(f =&gt; f.type === 'APPLE');
                        </code>
                        Adapt this pattern to your <b>detected</b> array to find an item where:<br/>
                        <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono block my-1">item.type === ItemType.CARBONITE</code>
                        <span 
                            className="text-space-accent cursor-pointer hover:underline font-mono font-bold text-xs mt-2 block"
                            onClick={() => window.dispatchEvent(new CustomEvent('open-docs', { detail: { category: 'TYPES' } }))}
                        >
                            View ItemType Enum
                        </span>
                    </span>
                )
            }
        ];

        const completeCarbonite = () => {
            engine.state.flags.tutorialCarboniteStepSeen = true;
            engine.saveGame();
            actions.setFlags({ ...engine.state.flags });
        };

        return (
            <TutorialOverlay 
                key="carbonite"
                steps={CARBONITE_STEPS} 
                onComplete={completeCarbonite}
                onClose={completeCarbonite}
            />
        );
    }

    // --- SEQUENCE 3: GRAB LOGIC ---
    // Condition: Step 2 SEEN + code contains filtering logic + Step 3 NOT seen
    if (state.flags.showTutorialBasics && 
        state.flags.tutorialCarboniteStepSeen && 
        !state.flags.tutorialGrabStepSeen &&
        (state.manipulatorCode.includes('ItemType.CARBONITE') || state.manipulatorCode.includes('detected.find'))
    ) {
        const GRAB_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Engaging Hardware',
                position: 'left',
                text: (
                    <span>
                        Target acquired. Now we must engage the arm.<br/><br/>
                        1. Write an <code>if (fuel)</code> block to ensure we found something.<br/>
                        2. Inside it, call <code>await manipulator.grab(fuel)</code>.<br/><br/>
                        <div className="bg-yellow-900/30 p-2 rounded border border-yellow-700/50 text-yellow-200 text-xs">
                            <b>CRITICAL:</b> You must use <code>await</code>! Physical actions take time to complete.
                        </div>
                    </span>
                )
            }
        ];

        const completeGrab = () => {
            engine.state.flags.tutorialGrabStepSeen = true;
            engine.saveGame();
            actions.setFlags({ ...engine.state.flags });
        };

        return (
            <TutorialOverlay 
                key="grab"
                steps={GRAB_STEPS} 
                onComplete={completeGrab}
                onClose={completeGrab}
            />
        );
    }

    // --- SEQUENCE 4: AUTOMATION UNLOCKED ---
    // Condition: Automation Started + NOT seen automation tutorial
    // Note: automationStarted is set by GameEngine when carbonite is manually delivered.
    if (state.flags.showTutorialBasics && 
        state.flags.automationStarted && 
        !state.flags.tutorialAutomationSeen
    ) {
        const AUTO_STEPS: TutorialStep[] = [
            {
                targetId: 'tab-bot-alpha',
                title: 'Automation Available',
                position: 'bottom',
                text: (
                    <span>
                        Hey! Manual repetitive labor detected. Efficiency protocols suggest we automate this delivery loop.<br/><br/>
                        I have unlocked the <b>Unit-Alpha</b> control tab. Click it to program your bot's behavior loop.<br/><br/>
                        <div className="text-xs text-slate-400 italic">
                            Your manual actions have been recorded as a template script.
                        </div>
                    </span>
                )
            }
        ];

        const completeAuto = () => {
            engine.state.flags.tutorialAutomationSeen = true;
            engine.saveGame();
            actions.setFlags({ ...engine.state.flags });
        };

        return (
            <TutorialOverlay 
                key="automation"
                steps={AUTO_STEPS} 
                onComplete={completeAuto}
                onClose={completeAuto}
            />
        );
    }

    // --- SEQUENCE 5: BOT CODE EXPLANATION ---
    // Condition: Automation Started + Seen 'Automation Available' + NOT seen code explanation
    // CRITICAL: We also check if the user has ACTUALLY CLICKED the bot tab (activeTab === botId).
    // This prevents the tutorial from showing up while the user is still looking at the Manipulator tab.
    const botId = state.bots.length > 0 ? state.bots[0].id : null;
    if (state.flags.showTutorialBasics && 
        state.flags.automationStarted && 
        state.flags.tutorialAutomationSeen &&
        !state.flags.tutorialBotCodeSeen &&
        botId && activeTab === botId
    ) {
        const BOT_CODE_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor', // Target the whole editor since we can't target line numbers directly
                title: 'Action Memory',
                position: 'left',
                text: (
                    <span>
                        Look at the comments in the code (Lines 6-10).<br/><br/>
                        <code className="text-slate-400 bg-black/30 px-1 rounded text-xs font-mono block mb-2">
                        // > await bot.move('right') 9 times<br/>
                        // > await bot.take()
                        </code>
                        These are <b>approximate pseudocode</b> recordings of the manual actions you just performed.<br/><br/>
                        Use this as a guide to write a real loop using <code>for</code> loops and <code>await bot.move()</code>.
                    </span>
                )
            }
        ];

        const completeBotCode = () => {
            engine.state.flags.tutorialBotCodeSeen = true;
            engine.saveGame();
            actions.setFlags({ ...engine.state.flags });
        };

        return (
            <TutorialOverlay 
                key="bot-code"
                steps={BOT_CODE_STEPS} 
                onComplete={completeBotCode}
                onClose={completeBotCode}
            />
        );
    }

    return null;
};

export default TutorialManager;
