
import { useMemo } from 'react';
import { GameState, ResourceType } from '../types';
import { StoryTask } from '../components/HUD';

export const useQuestTracker = (state: GameState, manipulatorCode: string, resourcesRefined: number) => {
    return useMemo(() => {
        const tasks: StoryTask[] = [];
        let isTaskComplete = false;
        const flags = state.flags;
        
        if (flags.tutorialComplete && !flags.generatorInspected) {
            tasks.push({ id: 'inspect', text: "Inspect Red Flashing Light (Engine Room)", complete: false });
        } else if (flags.generatorInspected && !flags.carboniteHarvested) {
            tasks.push({ id: 'fix-code', text: "Fix manipulator code to find and grab carbonite", complete: false });
        } else if (flags.carboniteHarvested && !flags.carboniteDelivered) {
            tasks.push({ id: 'manual-drop', text: "Deliver Carbonite to Engine (Manual Control)", complete: false });
        } else if (flags.carboniteDelivered && !flags.storageUnlocked) {
            tasks.push({ id: 'refuel', text: "Refuel Engine to 50% Capacity", complete: false });
        } else if (flags.storageUnlocked && !flags.manuscriptFound) {
            tasks.push({ id: 'find-cache', text: "Locate 'Secure Cache' in Quarters (Top Left)", complete: false });
        } else if (flags.manuscriptFound) {
            // INDUSTRIALIZATION PHASE
            
            // 0. Check Iron Harvest (Prerequisite for Smelter)
            const hasIronInCode = manipulatorCode.includes('IRON') || manipulatorCode.includes('ItemType.IRON');
            // Or check storage directly
            const ironCount = state.bufferGrid.reduce((acc, c) => acc + c.items.filter(i => i.type === ResourceType.IRON).length, 0);
            
            const isIronHarvestComplete = hasIronInCode || ironCount >= 5;
    
            if (!isIronHarvestComplete) {
                tasks.push({ 
                    id: 'harvest-iron', 
                    text: "Update Manipulator: Gather IRON (Required for construction)", 
                    complete: false 
                });
            } else {
                // 1. Check if Smeltery Built
                const hasSmeltery = 
                    state.storageGrid.some(c => c.building?.type === 'SMELTERY') ||
                    state.quartersGrid.some(c => c.building?.type === 'SMELTERY') ||
                    state.labGrid.some(c => c.building?.type === 'SMELTERY') ||
                    state.miningGrid.some(c => c.building?.type === 'SMELTERY');
    
                tasks.push({ 
                    id: 'build-smelter', 
                    text: "Construct a SMELTERY (Needs 5 IRON, 2 CARBONITE)", 
                    complete: hasSmeltery 
                });
    
                // 2. Check Refined Count (Phase 1: Iron)
                const refined = resourcesRefined || 0;
                const ironTarget = 5;
                const isIronRefinedComplete = refined >= ironTarget;
                
                tasks.push({ 
                    id: 'refine-iron', 
                    text: `Refine IRON INGOTS (${Math.min(refined, ironTarget)}/${ironTarget})`, 
                    complete: isIronRefinedComplete 
                });
    
                // 3. Check Assembler Built (Phase 2)
                if (hasSmeltery && isIronRefinedComplete) {
                    const hasAssembler = 
                        state.storageGrid.some(c => c.building?.type === 'ASSEMBLER') ||
                        state.quartersGrid.some(c => c.building?.type === 'ASSEMBLER') ||
                        state.labGrid.some(c => c.building?.type === 'ASSEMBLER') ||
                        state.miningGrid.some(c => c.building?.type === 'ASSEMBLER');
    
                    tasks.push({
                        id: 'build-assembler',
                        text: "Construct an ASSEMBLER (Needs 5 IRON INGOTS)",
                        complete: hasAssembler
                    });
    
                    // 4. Setup Copper Processing (Refine Copper)
                    const copperIngotCount = 
                        state.storageGrid.reduce((acc, cell) => acc + cell.items.filter(i => i.type === ResourceType.COPPER_INGOT).length, 0) +
                        state.bots.reduce((acc, b) => acc + b.holding.filter(i => i.type === ResourceType.COPPER_INGOT).length, 0) +
                        state.storageGrid.reduce((acc, cell) => acc + (cell.building?.inventory.filter(i => i.type === ResourceType.COPPER_INGOT).length || 0), 0);
    
                    const copperTarget = 5;
                    const isCopperRefinedComplete = copperIngotCount >= copperTarget;
    
                    if (hasAssembler) {
                        tasks.push({
                            id: 'setup-copper',
                            text: `Setup Copper Processing (Refine ${Math.min(copperIngotCount, copperTarget)}/${copperTarget} Copper Ingots)`,
                            complete: isCopperRefinedComplete
                        });
                        
                        if (!isCopperRefinedComplete) {
                             const manipCode = manipulatorCode;
                             if (!manipCode.includes('COPPER') && !manipCode.includes('ItemType.COPPER')) {
                                 tasks.push({
                                     id: 'hint-copper-code',
                                     text: "HINT: Update Manipulator code to grab COPPER",
                                     complete: false
                                 });
                             }
                        }
                    }
    
                    // 5. Construct Lab
                    if (isCopperRefinedComplete) {
                        const hasLab = 
                            state.storageGrid.some(c => c.building?.type === 'LAB') ||
                            state.quartersGrid.some(c => c.building?.type === 'LAB') ||
                            state.labGrid.some(c => c.building?.type === 'LAB') ||
                            state.miningGrid.some(c => c.building?.type === 'LAB');
    
                        tasks.push({
                            id: 'build-lab',
                            text: "Construct RESEARCH LAB (Needs 4 Micro Schemes, 2 Copper Ingots)",
                            complete: hasLab
                        });
    
                        if (hasLab) {
                            isTaskComplete = true;
                            tasks.push({ id: 'done', text: "Expansion Phase Complete.", complete: true });
                        }
                    }
                }
            }
        } else {
            tasks.push({ id: 'boot', text: "Complete Boot Sequence", complete: false });
        }

        return { tasks, isTaskComplete };
    }, [
        state.flags, 
        // We use specific flags to trigger updates
        state.flags.tutorialComplete, state.flags.generatorInspected, state.flags.carboniteHarvested, 
        state.flags.carboniteDelivered, state.flags.storageUnlocked, state.flags.manuscriptFound,
        resourcesRefined, 
        manipulatorCode,
        // Because grids are mutable in GameEngine, we might miss deep updates unless something else triggers render.
        // GameInterface re-renders periodically via useGameEngine, so we should be fine.
        state.bufferGrid, state.storageGrid, state.quartersGrid, state.labGrid, state.miningGrid, state.bots
    ]);
};
