
import React, { useEffect, useMemo } from 'react';
import { GameState, Bot } from '../types';
import TutorialOverlay, { TutorialStep } from './TutorialOverlay';
import { GameEngine } from '../services/GameEngine';

interface TutorialManagerProps {
    engine: GameEngine;
    state: { flags: GameState['flags'], manipulatorCode: string, bots: Bot[], globalCode: string };
    actions: any;
    activeTab: string;
    isAnimationComplete?: boolean;
    replayRequested?: boolean;
    onReplayHandled?: () => void;
}

const TutorialManager: React.FC<TutorialManagerProps> = ({ engine, state, actions, activeTab, isAnimationComplete, replayRequested, onReplayHandled }) => {
    const hasSeen = (id: string) => state.flags.seenTutorials.includes(id);
    const markSeen = (id: string) => {
        engine.markTutorialSeen(id);
        actions.setFlags({ ...engine.state.flags });
    };
    const markUnseen = (id: string) => {
        engine.markTutorialUnseen(id);
        actions.setFlags({ ...engine.state.flags });
    };

    // Helper vars
    const firstBot = state.bots[0];
    const REPETITION_REGEX = /(await bot\.move\(['"][a-z]+['"]\)\s*){3,}/;
    const currentBotCode = state.bots[0]?.code || '';
    const botId = state.bots.length > 0 ? state.bots[0].id : null;
    const isBotTabActive = botId && activeTab === botId;
    const hasHelper = state.globalCode.includes('async function moveTimes') || state.globalCode.includes('const moveTimes');

    // --- TUTORIAL DEFINITIONS ---
    // Defined in reverse dependency order ideally, but logic handles it via conditions
    const tutorialDefs = useMemo(() => [
        {
            id: 'MANIPULATOR_INTRO',
            condition: () => state.flags.showTutorialBasics && state.flags.editorUnlocked && isAnimationComplete,
            steps: [
                {
                    targetId: 'tutorial-code-editor',
                    title: 'Initialize Sensors',
                    position: 'left' as const,
                    text: (
                        <span>
                            The system is blind. We need to initialize the sensor to find resources.<br/><br/>
                            Define a <code>const</code> variable named <b>resources</b> and assign it the result of <code>manipulator.sensor()</code>.<br/><br/>
                            <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono">const resources = manipulator.sensor();</code>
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
                    position: 'top' as const,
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
                    position: 'top' as const,
                    text: 'Code changes are not instant. You must click DEPLOY PATCH (or press Ctrl+S) to upload your script to the hardware.'
                },
                {
                    targetId: 'manual-open-btn',
                    title: 'Have questions?',
                    position: 'bottom' as const,
                    text: 'A lot of useful information can be found in the manual window, along with a list of available commands and their usage.'
                },
                {
                    targetId: 'tutorial-replay-btn',
                    title: 'Replay Available',
                    position: 'bottom' as const,
                    text: 'Missed something? Click REPLAY to restart the current lesson at any time.'
                }
            ]
        },
        {
            id: 'CARBONITE_FILTER',
            condition: () => state.flags.showTutorialBasics && hasSeen('MANIPULATOR_INTRO') && state.manipulatorCode.includes('manipulator.sensor()'),
            steps: [
                {
                    targetId: 'tutorial-code-editor',
                    title: 'Filtering Data',
                    position: 'left' as const,
                    text: (
                        <span>
                            Great! <code>sensor()</code> returns an array (list) of objects. We need to specifically find <b>ItemType.CARBONITE</b>.<br/><br/>
                            Create a <code>const fuel</code> variable using the <code>.find()</code> method.<br/><br/>
                            <i>Syntax Example:</i><br/>
                            <code className="text-slate-400 bg-black/30 px-1 rounded text-xs font-mono block mb-2">
                                const apple = fruits.find(fruit =&gt; fruit.type === 'APPLE');
                            </code>
                            Adapt above pattern to your <b>resources</b> array to find an item where:<br/>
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
            ]
        },
        {
            id: 'GRAB_LOGIC',
            condition: () => state.flags.showTutorialBasics && hasSeen('CARBONITE_FILTER') && (state.manipulatorCode.includes('ItemType.CARBONITE') || state.manipulatorCode.includes('detected.find')),
            steps: [
                {
                    targetId: 'tutorial-code-editor',
                    title: 'Engaging Hardware',
                    position: 'left' as const,
                    text: (
                        <span>
                            Target acquired. Now we must engage the arm.<br/><br/>
                            1. Write an <code>if (fuel) {}</code> block to ensure we found something.<br/>
                            2. Inside it, call <br />
                            <code>await manipulator.grab(fuel)</code>.<br/><br/>
                            <div className="bg-yellow-900/30 p-2 rounded border border-yellow-700/50 text-yellow-200 text-xs">
                                <b>CRITICAL:</b> You must use <code>await</code>! Physical actions take time to complete.
                            </div>
                        </span>
                    )
                }
            ]
        },
        {
            id: 'AUTOMATION_UNLOCK',
            condition: () => state.flags.showTutorialBasics && state.flags.automationStarted,
            steps: [
                {
                    targetId: `tab-${firstBot?.id}`, 
                    title: 'Automation Available',
                    position: 'bottom' as const,
                    text: (
                        <span>
                            Hey! Manual repetitive labor detected. Efficiency protocols suggest we automate this delivery loop.<br/><br/>
                            I have unlocked the <b>{firstBot?.name}</b> control tab. Click it to program your bot's behavior loop.<br/><br/>
                            <div className="text-xs text-slate-400 italic">
                                Your manual actions have been recorded as a template script.
                            </div>
                        </span>
                    )
                }
            ]
        },
        {
            id: 'BOT_CODE',
            condition: () => state.flags.showTutorialBasics && state.flags.automationStarted && hasSeen('AUTOMATION_UNLOCK') && isBotTabActive,
            steps: [
                {
                    targetId: 'tutorial-code-editor', 
                    title: 'Action Memory',
                    position: 'left' as const,
                    text: (
                        <span>
                            Look at the comments in the code (Lines 6-10).<br/><br/>
                            <code className="text-slate-400 bg-black/30 px-1 rounded text-xs font-mono block mb-2">
                            // await bot.move('right') 9 times<br/>
                            // await bot.take()
                            </code>
                            These are <b>approximate pseudocode</b> recordings of the manual actions you just performed.<br/><br/>
                            Use this as a guide to write a real loop using <code>for</code> loops and <code>await bot.move()</code>.
                        </span>
                    )
                },
                {
                    targetId: 'tutorial-rollback-btn',
                    title: 'Crash Safety',
                    position: 'top' as const,
                    text: (
                        <span>
                            Bots running experimental code often crash into walls. <br/><br/>
                            Enable <b>ROLLBACK</b> to make them automatically reverse their last move when they crash, preventing them from getting stuck.
                        </span>
                    )
                },
                {
                    targetId: 'tutorial-loop-btn',
                    title: 'Infinite Loop',
                    position: 'top' as const,
                    text: (
                        <span>
                            By default, scripts run once and stop. <br/><br/>
                            Enable <b>LOOP</b> to make the bot automatically restart the script immediately after it finishes. Essential for delivery routes.
                        </span>
                    )
                }
            ]
        },
        {
            id: 'TUTORIAL_REPETITION',
            condition: () => state.flags.showTutorialBasics && hasSeen('BOT_CODE') && (isBotTabActive || activeTab === 'global') && REPETITION_REGEX.test(currentBotCode),
            steps: [
                {
                    targetId: 'tab-global',
                    title: 'Optimizing Code',
                    position: 'left' as const,
                    text: (
                        <span>
                            I detect redundant movement commands. Repeating <code>await bot.move()</code> is inefficient and hard to read.<br/><br/>
                            We can create a reusable <b>Helper Function</b> in the <b>Global Lib</b> to automate this pattern.<br/><br/>
                            Click the <b>Global Lib</b> tab to proceed.
                        </span>
                    )
                }
            ]
        },
        {
            id: 'TUTORIAL_GLOBAL_LIB',
            condition: () => state.flags.showTutorialBasics && hasSeen('TUTORIAL_REPETITION') && activeTab === 'global',
            steps: [
                {
                    targetId: 'tutorial-code-editor',
                    title: 'Shared Functions',
                    position: 'left' as const,
                    text: (
                        <span>
                            Code written here is accessible by ALL bots and the Manipulator. It's the perfect place for helper functions.<br/><br/>
                            Since this is a shared scope, you can access the global <code>bot</code> object directly (it refers to whichever bot is running the code).<br/><br/>
                            Copy and paste this function into the editor:<br/><br/>
                            <div className="bg-slate-950 p-2 rounded text-xs font-mono text-purple-300 border border-purple-900/50 mb-2 select-text">
                                async function moveTimes(dir, n) {'{'}<br/>
                                &nbsp;&nbsp;// Check if bot exists (Manipulator context lacks it)<br/>
                                &nbsp;&nbsp;if (typeof bot === 'undefined') return false;<br/>
                                &nbsp;&nbsp;<br/>
                                &nbsp;&nbsp;for(let i=0; i&lt;n; i++) {'{'}<br/>
                                &nbsp;&nbsp;&nbsp;&nbsp;await bot.move(dir);<br/>
                                &nbsp;&nbsp;{'}'}<br/>
                                {'}'}
                            </div>
                            As you can see, we already have <code>grab()</code> here which helps us to save space and write a single line to call to action.
                        </span>
                    )
                },
                {
                    targetId: 'tutorial-deploy-btn',
                    title: 'Deploy Library',
                    position: 'top' as const,
                    text: (
                        <span>
                            <b>CRITICAL:</b> Changes to the Global Library are NOT applied instantly.<br/><br/>
                            You MUST click <b>UPDATE LIB</b> (or press Ctrl+S) to compile and deploy your helper functions to the network.
                        </span>
                    )
                }
            ]
        },
        {
            id: 'TUTORIAL_HELPER_USAGE',
            condition: () => state.flags.showTutorialBasics && hasSeen('TUTORIAL_GLOBAL_LIB') && hasHelper,
            steps: [
                {
                    targetId: activeTab === 'global' ? `tab-${botId}` : 'tutorial-code-editor',
                    title: 'Implementation',
                    position: (activeTab === 'global' ? 'bottom' : 'left') as any,
                    text: (
                        <span>
                            Excellent. The function is now globally available.<br/><br/>
                            Switch back to your Bot's tab and replace those repeated lines with a single clean call:<br/><br/>
                            <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono">await moveTimes('right', 9);</code>
                        </span>
                    )
                }
            ]
        },
        {
            id: 'TUTORIAL_MANUSCRIPT_HINT',
            condition: () => state.flags.storageUnlocked && !state.flags.manuscriptFound,
            steps: [
                {
                    targetId: 'loc-bot-beta', 
                    title: 'New Unit Detected',
                    position: 'right' as const,
                    text: (
                        <span>
                            Sensors have detected a dormant unit in the <b>Mining Sector</b> (Bottom Left).<br/><br/>
                            Since Unit-Alpha is occupied with fueling, you should program this new unit for construction or expansion tasks.
                        </span>
                    )
                },
                {
                    targetId: 'loc-chest', 
                    title: 'Secure Cache Detected',
                    position: 'right' as const,
                    text: (
                        <span>
                            Also detected: A <b>Secure Cache</b> in the newly opened <b>Quarters Sector</b> (Top Left).<br/><br/>
                            Program a bot to travel there and <b>TAKE</b> the object to decrypt its contents and unlock new blueprints.
                        </span>
                    )
                },
                {
                    targetId: 'loc-buffer',
                    title: 'Resource Diversification',
                    position: 'top' as const,
                    text: (
                        <span>
                            To expand our base we will need more other resources.<br/><br/>
                            Let's change <b>Manipulator</b> code to grab some <b>IRON</b> as well?<br/><br/>
                            <div className="bg-slate-800 p-2 rounded text-[10px] mt-2 border border-yellow-500/20 text-yellow-100">
                                💡 <b>HINT:</b> Don't forget to update your fueling bot script to inspect items before taking them! If it grabs Iron instead of Carbonite, the engine will jam.
                            </div>
                        </span>
                    )
                }
            ]
        }
    ], [state.flags, state.manipulatorCode, state.globalCode, currentBotCode, activeTab, isAnimationComplete, firstBot, botId, hasHelper, isBotTabActive]);

    // REPLAY HANDLER
    useEffect(() => {
        if (replayRequested && onReplayHandled) {
            // Find the last tutorial where condition matches state (ignoring hasSeen check)
            // We iterate backwards to find the most advanced "unlocked" tutorial
            for (let i = tutorialDefs.length - 1; i >= 0; i--) {
                const def = tutorialDefs[i];
                // We check if the condition is true. The condition logic above includes `!hasSeen` usually implicitly by dependencies.
                // Wait, the conditions in useMemo INCLUDE !hasSeen checks only if they are dependent on previous step being seen.
                // Actually, my conditions above rely on `hasSeen(PREVIOUS)`.
                // So if I am at step 3, `hasSeen(1)` and `hasSeen(2)` are true.
                // So condition for 3 returns true.
                // condition for 1 returns true.
                // We want the last one that is true.
                if (def.condition()) {
                    markUnseen(def.id);
                    onReplayHandled();
                    return;
                }
            }
            onReplayHandled();
        }
    }, [replayRequested, tutorialDefs, onReplayHandled]);

    // RENDER CHECK
    // Iterate sequentially. First matching condition (where !hasSeen) wins.
    for (const def of tutorialDefs) {
        if (def.condition() && !hasSeen(def.id)) {
            return (
                <TutorialOverlay 
                    key={def.id}
                    steps={def.steps} 
                    onComplete={() => markSeen(def.id)}
                    onClose={() => markSeen(def.id)}
                />
            );
        }
    }

    return null;
};

export default TutorialManager;
