
import React from 'react';
import { GameState, Bot } from '../types';
import TutorialOverlay, { TutorialStep } from './TutorialOverlay';
import { GameEngine } from '../services/GameEngine';

interface TutorialManagerProps {
    engine: GameEngine;
    state: { flags: GameState['flags'], manipulatorCode: string, bots: Bot[], globalCode: string };
    actions: any;
    activeTab: string;
    isAnimationComplete?: boolean;
}

const TutorialManager: React.FC<TutorialManagerProps> = ({ engine, state, actions, activeTab, isAnimationComplete }) => {
    
    const hasSeen = (id: string) => state.flags.seenTutorials.includes(id);
    const markSeen = (id: string) => {
        engine.markTutorialSeen(id);
        actions.setFlags({ ...engine.state.flags });
    };

    // --- SEQUENCE 1: SENSOR INIT ---
    // Condition: Beginner Mode + Editor Unlocked + Animation DONE + Step 1 NOT seen
    if (state.flags.showTutorialBasics && 
        state.flags.editorUnlocked && 
        isAnimationComplete &&
        !hasSeen('MANIPULATOR_INTRO')
    ) {
        const INTRO_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Initialize Sensors',
                position: 'left', // Positioned to the left of the editor (which is on the right)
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
            },
            {
                targetId: 'manual-open-btn',
                title: 'Have questions?',
                position: 'bottom',
                text: 'A lot of useful information can be found in the manual window, along with a list of available commands and their usage.'
            }
        ];

        return (
            <TutorialOverlay 
                key="intro"
                steps={INTRO_STEPS} 
                onComplete={() => markSeen('MANIPULATOR_INTRO')}
                onClose={() => markSeen('MANIPULATOR_INTRO')}
            />
        );
    }

    // --- SEQUENCE 2: CARBONITE FILTER ---
    // Condition: Step 1 SEEN + code contains sensor() + Step 2 NOT seen
    if (state.flags.showTutorialBasics && 
        hasSeen('MANIPULATOR_INTRO') && 
        !hasSeen('CARBONITE_FILTER') &&
        state.manipulatorCode.includes('manipulator.sensor()')
    ) {
        const CARBONITE_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Filtering Data',
                position: 'left',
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
        ];

        return (
            <TutorialOverlay 
                key="carbonite"
                steps={CARBONITE_STEPS} 
                onComplete={() => markSeen('CARBONITE_FILTER')}
                onClose={() => markSeen('CARBONITE_FILTER')}
            />
        );
    }

    // --- SEQUENCE 3: GRAB LOGIC ---
    // Condition: Step 2 SEEN + code contains filtering logic + Step 3 NOT seen
    if (state.flags.showTutorialBasics && 
        hasSeen('CARBONITE_FILTER') && 
        !hasSeen('GRAB_LOGIC') &&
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
                        1. Write an <code>if (fuel) {}</code> block to ensure we found something.<br/>
                        2. Inside it, call <br />
                        <code>await manipulator.grab(fuel)</code>.<br/><br/>
                        <div className="bg-yellow-900/30 p-2 rounded border border-yellow-700/50 text-yellow-200 text-xs">
                            <b>CRITICAL:</b> You must use <code>await</code>! Physical actions take time to complete.
                        </div>
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="grab"
                steps={GRAB_STEPS} 
                onComplete={() => markSeen('GRAB_LOGIC')}
                onClose={() => markSeen('GRAB_LOGIC')}
            />
        );
    }

    // --- SEQUENCE 4: AUTOMATION UNLOCKED ---
    // Condition: Automation Started + NOT seen automation tutorial
    // Note: automationStarted is set by GameEngine when carbonite is manually delivered.
    // We check state.bots[0] existence to ensure the tab is rendered.
    const firstBot = state.bots[0];
    if (state.flags.showTutorialBasics && 
        state.flags.automationStarted && 
        !hasSeen('AUTOMATION_UNLOCK') && 
        firstBot
    ) {
        // Fallback: If for some reason activeTab is stuck, we still show this.
        const AUTO_STEPS: TutorialStep[] = [
            {
                targetId: `tab-${firstBot.id}`, // Dynamic ID based on bot
                title: 'Automation Available',
                position: 'bottom',
                text: (
                    <span>
                        Hey! Manual repetitive labor detected. Efficiency protocols suggest we automate this delivery loop.<br/><br/>
                        I have unlocked the <b>{firstBot.name}</b> control tab. Click it to program your bot's behavior loop.<br/><br/>
                        <div className="text-xs text-slate-400 italic">
                            Your manual actions have been recorded as a template script.
                        </div>
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="automation"
                steps={AUTO_STEPS} 
                onComplete={() => markSeen('AUTOMATION_UNLOCK')}
                onClose={() => markSeen('AUTOMATION_UNLOCK')}
            />
        );
    }

    // --- SEQUENCE 5: BOT CODE EXPLANATION ---
    // Condition: Automation Started + Seen 'Automation Available' + NOT seen code explanation
    // CRITICAL: We also check if the user has ACTUALLY CLICKED the bot tab (activeTab === botId).
    // This prevents the tutorial from showing up while the user is still looking at the Manipulator tab.
    
    // We use a looser check: If activeTab is NOT manipulator and NOT global, it's likely a bot tab.
    // This avoids issues if IDs have subtle mismatches or race conditions.
    const isBotTabActive = activeTab !== 'manipulator' && activeTab !== 'global';
    
    if (state.flags.showTutorialBasics && 
        state.flags.automationStarted && 
        hasSeen('AUTOMATION_UNLOCK') &&
        !hasSeen('BOT_CODE') &&
        isBotTabActive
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
                        // await bot.move('right') 9 times<br/>
                        // await bot.take()
                        </code>
                        These are <b>approximate pseudocode</b> recordings of the manual actions you just performed.<br/><br/>
                        Use this as a guide to write a real loop using <code>for</code> loops and <code>await bot.move()</code>.
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="bot-code"
                steps={BOT_CODE_STEPS} 
                onComplete={() => markSeen('BOT_CODE')}
                onClose={() => markSeen('BOT_CODE')}
            />
        );
    }

    // --- SEQUENCE 6: ROLLBACK ---
    // Condition: Seen Code Explanation + NOT seen Rollback + Bot tab active
    if (state.flags.showTutorialBasics && 
        hasSeen('BOT_CODE') && 
        !hasSeen('ROLLBACK') &&
        isBotTabActive
    ) {
        const ROLLBACK_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-rollback-btn',
                title: 'Crash Safety',
                position: 'top',
                text: (
                    <span>
                        Bots running experimental code often crash into walls. <br/><br/>
                        Enable <b>ROLLBACK</b> to make them automatically reverse their last move when they crash, preventing them from getting stuck.
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="rollback"
                steps={ROLLBACK_STEPS} 
                onComplete={() => markSeen('ROLLBACK')}
                onClose={() => markSeen('ROLLBACK')}
            />
        );
    }

    // --- SEQUENCE 7: LOOP ---
    // Condition: Seen Rollback + NOT seen Loop + Bot tab active
    if (state.flags.showTutorialBasics && 
        hasSeen('ROLLBACK') && 
        !hasSeen('LOOP') &&
        isBotTabActive
    ) {
        const LOOP_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-loop-btn',
                title: 'Infinite Loop',
                position: 'top',
                text: (
                    <span>
                        By default, scripts run once and stop. <br/><br/>
                        Enable <b>LOOP</b> to make the bot automatically restart the script immediately after it finishes. Essential for delivery routes.
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="loop"
                steps={LOOP_STEPS} 
                onComplete={() => markSeen('LOOP')}
                onClose={() => markSeen('LOOP')}
            />
        );
    }

    // --- SEQUENCE 8: DETECT REPETITION ---
    // Condition: Seen Loop + NOT seen Repetition Warning + Bot tab active + Repetition pattern detected
    // Regex matches 3 or more consecutive identical move calls
    const REPETITION_REGEX = /(await bot\.move\(['"][a-z]+['"]\);\s*){3,}/;
    const currentBotCode = state.bots[0]?.code || '';
    
    if (state.flags.showTutorialBasics &&
        hasSeen('LOOP') &&
        !hasSeen('TUTORIAL_REPETITION') &&
        isBotTabActive &&
        REPETITION_REGEX.test(currentBotCode)
    ) {
        const REP_STEPS: TutorialStep[] = [
            {
                targetId: 'tab-global',
                title: 'Optimizing Code',
                position: 'bottom',
                text: (
                    <span>
                        I detect redundant movement commands. Repeating <code>await bot.move()</code> is inefficient and hard to read.<br/><br/>
                        We can create a reusable <b>Helper Function</b> in the <b>Global Lib</b> to automate this pattern.<br/><br/>
                        Click the <b>Global Lib</b> tab to proceed.
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="repetition"
                steps={REP_STEPS} 
                onComplete={() => markSeen('TUTORIAL_REPETITION')}
                onClose={() => markSeen('TUTORIAL_REPETITION')}
            />
        );
    }

    // --- SEQUENCE 9: GLOBAL LIB EXPLANATION ---
    // Condition: Seen Repetition Warning + Global Tab Active + NOT seen Global Lib Tutorial
    if (state.flags.showTutorialBasics &&
        hasSeen('TUTORIAL_REPETITION') &&
        !hasSeen('TUTORIAL_GLOBAL_LIB') &&
        activeTab === 'global'
    ) {
        const GLOBAL_STEPS: TutorialStep[] = [
            {
                targetId: 'tutorial-code-editor',
                title: 'Shared Functions',
                position: 'left',
                text: (
                    <span>
                        Code written here is accessible by ALL bots and the Manipulator. It's the perfect place for helper functions.<br/><br/>
                        Copy and paste this function into the editor:<br/><br/>
                        <div className="bg-slate-950 p-2 rounded text-xs font-mono text-purple-300 border border-purple-900/50 mb-2 select-text">
                            async function moveTimes(bot, dir, n) {'{'}<br/>
                            &nbsp;&nbsp;for(let i=0; i&lt;n; i++) {'{'}<br/>
                            &nbsp;&nbsp;&nbsp;&nbsp;await bot.move(dir);<br/>
                            &nbsp;&nbsp;{'}'}<br/>
                            {'}'}
                        </div>
                        This function will move the bot <b>N</b> times in a given direction.
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="global-lib"
                steps={GLOBAL_STEPS} 
                onComplete={() => markSeen('TUTORIAL_GLOBAL_LIB')}
                onClose={() => markSeen('TUTORIAL_GLOBAL_LIB')}
            />
        );
    }

    // --- SEQUENCE 10: HELPER USAGE ---
    // Condition: Global Lib seen + Helper function detected in Global Code + Usage not seen
    const hasHelper = state.globalCode.includes('async function moveTimes') || state.globalCode.includes('const moveTimes');
    
    if (state.flags.showTutorialBasics &&
        hasSeen('TUTORIAL_GLOBAL_LIB') &&
        !hasSeen('TUTORIAL_HELPER_USAGE') &&
        hasHelper
    ) {
        const targetBotId = state.bots[0]?.id;
        const targetTabId = activeTab === 'global' ? `tab-${targetBotId}` : 'tutorial-code-editor';
        const position = activeTab === 'global' ? 'bottom' : 'left';

        const USAGE_STEPS: TutorialStep[] = [
            {
                targetId: targetTabId,
                title: 'Implementation',
                position: position,
                text: (
                    <span>
                        Excellent. The function is now globally available.<br/><br/>
                        Switch back to your Bot's tab and replace those repeated lines with a single clean call:<br/><br/>
                        <code className="text-blue-300 bg-black/30 px-1 rounded text-xs font-mono">await moveTimes(bot, 'right', 9);</code>
                    </span>
                )
            }
        ];

        return (
            <TutorialOverlay 
                key="helper-usage"
                steps={USAGE_STEPS} 
                onComplete={() => markSeen('TUTORIAL_HELPER_USAGE')}
                onClose={() => markSeen('TUTORIAL_HELPER_USAGE')}
            />
        );
    }

    return null;
};

export default TutorialManager;
