
import { GameState, Resource, ResourceType, Bot, GridCell, Door } from '../../types';
import { 
    CELL_SIZE, RESOURCE_VALUES, INITIAL_FUEL, MAX_FUEL_CAPACITY,
    BUFFER_START_X, BUFFER_START_Y, BUFFER_ROWS, BUFFER_COLS,
    ENGINE_START_X, ENGINE_START_Y, ENGINE_ROWS, ENGINE_COLS, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT,
    HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES, HALLWAY_GRID_HEIGHT, HALLWAY_GRID_WIDTH,
    STORAGE_START_X, STORAGE_START_Y, STORAGE_ROWS, STORAGE_COLS, STORAGE_GRID_HEIGHT, STORAGE_GRID_WIDTH,
    QUARTERS_START_X, QUARTERS_START_Y, QUARTERS_COLS, QUARTERS_ROWS, QUARTERS_GRID_WIDTH,
    LAB_START_X, LAB_START_Y, LAB_COLS, LAB_ROWS, LAB_GRID_WIDTH, LAB_GRID_HEIGHT,
    MINING_START_X, MINING_START_Y, MINING_COLS, MINING_ROWS, MINING_GRID_WIDTH,
    SHIP_NOSE_X, SHIP_CENTER_Y,
    DEFAULT_BOT_CODE_RECRUIT, BROKEN_MANIPULATOR_CODE, DEFAULT_GLOBAL_CODE_RECRUIT,
    BUFFER_GRID_HEIGHT
} from '../../constants';

const SAVE_KEY = 'void_scripter_save_v15';
const SETTINGS_KEY = 'void_scripter_settings_v1';

export class GameStateManager {
    
    public static getInitialState(): GameState {
        const stars = [];
        for(let i=0; i<300; i++) { stars.push({ x: Math.random() * 4000 - 1000, y: Math.random() * 3000 - 1000, size: Math.random() * 2 + 0.5, speed: Math.random() * 3 + 0.2, opacity: Math.random() }); }
        const manipPos = { x: SHIP_NOSE_X, y: SHIP_CENTER_Y };
        
        // GRIDS
        const createGrid = (w: number, h: number, offsetX: number, offsetY: number, isUnlocked: boolean): GridCell[] => {
            const grid: GridCell[] = [];
            for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { grid.push({ x: offsetX + x * CELL_SIZE + (CELL_SIZE/2), y: offsetY + y * CELL_SIZE + (CELL_SIZE/2), items: [], unlocked: isUnlocked }); } }
            return grid;
        };

        const engineGrid = createGrid(ENGINE_COLS, ENGINE_ROWS, ENGINE_START_X, ENGINE_START_Y, true);
        const bufferGrid = createGrid(BUFFER_COLS, BUFFER_ROWS, BUFFER_START_X, BUFFER_START_Y, true); 
        const hallwayGrid = createGrid(HALLWAY_LENGTH_TILES, HALLWAY_WIDTH_TILES, HALLWAY_START_X, HALLWAY_START_Y, true);
        const storageGrid = createGrid(STORAGE_COLS, STORAGE_ROWS, STORAGE_START_X, STORAGE_START_Y, false);
        const quartersGrid = createGrid(QUARTERS_COLS, QUARTERS_ROWS, QUARTERS_START_X, QUARTERS_START_Y, false);
        const labGrid = createGrid(LAB_COLS, LAB_ROWS, LAB_START_X, LAB_START_Y, false);
        const miningGrid = createGrid(MINING_COLS, MINING_ROWS, MINING_START_X, MINING_START_Y, false);
        
        // DOORS
        // Removing doors between hallway and 4x4 sectors
        const doors: Door[] = [ 
            { id: 'door-buffer-hall', x: BUFFER_START_X, y: BUFFER_START_Y + (BUFFER_GRID_HEIGHT/2), width: 6, height: BUFFER_GRID_HEIGHT, vertical: true, openFactor: 0 }, 
            { id: 'door-hall-engine', x: ENGINE_START_X + ENGINE_GRID_WIDTH, y: ENGINE_START_Y + (ENGINE_GRID_HEIGHT/2), width: 6, height: ENGINE_GRID_HEIGHT, vertical: true, openFactor: 0 },
        ];
        
        const initialResources: Resource[] = [];
        for(let i=0; i<50; i++) {
            const rand = Math.random();
            let type = ResourceType.TRASH;
            if (rand > 0.95) type = ResourceType.GOLD; else if (rand > 0.88) type = ResourceType.COPPER; else if (rand > 0.75) type = ResourceType.ICE; else if (rand > 0.35) type = ResourceType.CARBONITE; else if (rand > 0.15) type = ResourceType.IRON;
            const x = Math.random() * 2000 - 500; const y = Math.random() * 1600 - 400;
            if (x > ENGINE_START_X - 100 && x < SHIP_NOSE_X + 100 && y > STORAGE_START_Y - 100 && y < ENGINE_START_Y + ENGINE_GRID_HEIGHT + 100) continue;
            initialResources.push({ id: `init-res-${i}`, type, value: RESOURCE_VALUES[type], pos: { x, y }, driftSpeed: 1 + Math.random() * 2, radius: 12 });
        }

        const botX = BUFFER_START_X + (CELL_SIZE / 2);
        const botY = BUFFER_START_Y + (CELL_SIZE / 2);
        
        // SPEED ADJUSTED TO 2.0 (Smoother than 3.0)
        const initialBot: Bot = { 
            id: `bot-alpha`, name: `Unit-Alpha`, color: '#a855f7', pos: { x: botX, y: botY }, targetPos: null, currentVelocity: { x: 0, y: 0 }, actionQueue: [], currentAction: null, holding: [], speed: 2.0, efficiency: 1, active: false, loop: false, triggerOnce: false, code: DEFAULT_BOT_CODE_RECRUIT, logs: [], lastExecutionTime: 0, crashed: false, carryLevel: 0, failureCount: 0, runId: 0, isRunning: false,
            rollback: false, rollbackActive: false, moveHistory: []
        };

        // LOAD SETTINGS (Try separate file first, then legacy save)
        let settings = { musicVolume: 0.5, sfxVolume: 0.5, interfaceSize: 1.0 };
        const rawSettings = localStorage.getItem(SETTINGS_KEY);
        if (rawSettings) {
            try { 
                const s = JSON.parse(rawSettings); 
                settings = { ...settings, ...s };
            } catch (e) { console.error("Bad settings file", e); }
        } else {
            // Migration: Try to read from legacy save
            const rawSave = localStorage.getItem(SAVE_KEY);
            if (rawSave) {
                try {
                    const json = atob(rawSave);
                    const data = JSON.parse(json);
                    if (data.settings) settings = { ...settings, ...data.settings };
                } catch(e) {}
            }
        }

        return { 
            credits: 0, fuel: INITIAL_FUEL, maxFuel: MAX_FUEL_CAPACITY, resources: initialResources, backgroundStars: stars, particles: [], 
            bufferGrid, engineGrid, hallwayGrid, storageGrid, quartersGrid, labGrid, miningGrid, doors, 
            manipulator: { id: 'arm-01', pos: manipPos, rangeLevel: 0, speedLevel: 0, cooldown: 0, maxCooldown: 60, holding: null, targetResourceId: null, armPos: { ...manipPos }, targetPos: { ...manipPos }, state: 'IDLE', crashed: false, isRunning: false, runId: 0, lastErrorTick: 0 }, 
            manipulatorCode: BROKEN_MANIPULATOR_CODE, globalCode: DEFAULT_GLOBAL_CODE_RECRUIT, bots: [initialBot], logs: [], tick: 0, stackLevel: 0, bufferStackLevel: 0, resourcesMined: 0, manualFuelDeposited: 0, resourcesRefined: 0,
            flags: { 
                firstBotFound: false, storageUnlocked: false, manuscriptFound: false, tutorialComplete: false, showTutorialBasics: false, experiencedMode: false, editorUnlocked: false, generatorInspected: false, carboniteHarvested: false, carboniteDelivered: false, automationStarted: false, introSequenceComplete: false, 
                seenTutorials: [], searchAlgorithmUnlocked: false
            }, 
            fuelEvent: null, paused: false, pauseRequested: false, stepMode: 'NONE',
            settings 
        };
    }

    public static saveSettings(settings: any) {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) { console.error("Save settings failed", e); }
    }

    public static saveGame(state: GameState) {
        try {
            // Safer Flag Saving: Construct a pristine object to avoid reference pollution
            const flagsToSave = {
                firstBotFound: !!state.flags.firstBotFound,
                storageUnlocked: !!state.flags.storageUnlocked,
                manuscriptFound: !!state.flags.manuscriptFound,
                tutorialComplete: !!state.flags.tutorialComplete,
                showTutorialBasics: !!state.flags.showTutorialBasics,
                experiencedMode: !!state.flags.experiencedMode,
                editorUnlocked: !!state.flags.editorUnlocked,
                generatorInspected: !!state.flags.generatorInspected,
                carboniteHarvested: !!state.flags.carboniteHarvested,
                carboniteDelivered: !!state.flags.carboniteDelivered,
                automationStarted: !!state.flags.automationStarted,
                introSequenceComplete: !!state.flags.introSequenceComplete,
                seenTutorials: Array.isArray(state.flags.seenTutorials) ? [...state.flags.seenTutorials] : [],
                searchAlgorithmUnlocked: !!state.flags.searchAlgorithmUnlocked
            };

            const data = { 
                credits: state.credits, 
                fuel: state.fuel, 
                stackLevel: state.stackLevel, 
                bufferStackLevel: state.bufferStackLevel, 
                manipulatorCode: state.manipulatorCode,
                manipulatorDraftCode: state.manipulatorDraftCode, 
                globalCode: state.globalCode,
                globalDraftCode: state.globalDraftCode, 
                fuelEvent: state.fuelEvent, 
                resourcesMined: state.resourcesMined, 
                manualFuelDeposited: state.manualFuelDeposited, 
                resourcesRefined: state.resourcesRefined,
                flags: flagsToSave,
                manipulatorLevels: { range: state.manipulator.rangeLevel, speed: state.manipulator.speedLevel }, 
                grids: { buffer: state.bufferGrid.map(c => ({ items: c.items, unlocked: c.unlocked, building: c.building })), engine: state.engineGrid.map(c => ({ items: c.items, unlocked: c.unlocked })), hallway: state.hallwayGrid.map(c => ({ items: c.items, unlocked: c.unlocked })), storage: state.storageGrid.map(c => ({ items: c.items, unlocked: c.unlocked, building: c.building })), quarters: state.quartersGrid.map(c => ({ items: c.items, unlocked: c.unlocked, building: c.building })), lab: state.labGrid.map(c => ({ items: c.items, unlocked: c.unlocked, building: c.building })), mining: state.miningGrid.map(c => ({ items: c.items, unlocked: c.unlocked, building: c.building })) }, 
                resources: state.resources, 
                bots: state.bots.map(b => ({ id: b.id, name: b.name, color: b.color, pos: b.pos, holding: b.holding, active: b.active, loop: b.loop, code: b.code, draftCode: b.draftCode, carryLevel: b.carryLevel, rollback: b.rollback })),
            };
            localStorage.setItem(SAVE_KEY, btoa(JSON.stringify(data)));
        } catch (e) { console.error("Save failed", e); }
    }

    public static hasSave(): boolean { return !!localStorage.getItem(SAVE_KEY); }

    public static loadGame(state: GameState): boolean {
        try {
            const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
            let jsonStr = ''; try { jsonStr = atob(raw); } catch (e) { jsonStr = raw; }
            const data = JSON.parse(jsonStr);
            if (data.credits !== undefined) state.credits = data.credits;
            if (data.fuel !== undefined) state.fuel = data.fuel;
            if (data.stackLevel !== undefined) state.stackLevel = data.stackLevel;
            if (data.bufferStackLevel !== undefined) state.bufferStackLevel = data.bufferStackLevel;
            if (data.manipulatorCode) state.manipulatorCode = data.manipulatorCode;
            if (data.manipulatorDraftCode) state.manipulatorDraftCode = data.manipulatorDraftCode;
            if (data.globalCode) state.globalCode = data.globalCode;
            if (data.globalDraftCode) state.globalDraftCode = data.globalDraftCode;
            if (data.fuelEvent) state.fuelEvent = data.fuelEvent;
            if (data.resourcesMined !== undefined) state.resourcesMined = data.resourcesMined;
            if (data.manualFuelDeposited !== undefined) state.manualFuelDeposited = data.manualFuelDeposited;
            if (data.resourcesRefined !== undefined) state.resourcesRefined = data.resourcesRefined;
            
            if (data.flags) {
                // MANUAL MAPPING
                state.flags.firstBotFound = !!data.flags.firstBotFound;
                state.flags.storageUnlocked = !!data.flags.storageUnlocked;
                state.flags.manuscriptFound = !!data.flags.manuscriptFound;
                state.flags.tutorialComplete = !!data.flags.tutorialComplete;
                state.flags.showTutorialBasics = !!data.flags.showTutorialBasics;
                state.flags.experiencedMode = !!data.flags.experiencedMode;
                state.flags.editorUnlocked = !!data.flags.editorUnlocked;
                state.flags.generatorInspected = !!data.flags.generatorInspected;
                state.flags.carboniteHarvested = !!data.flags.carboniteHarvested;
                state.flags.carboniteDelivered = !!data.flags.carboniteDelivered;
                state.flags.automationStarted = !!data.flags.automationStarted;
                state.flags.introSequenceComplete = !!data.flags.introSequenceComplete;
                state.flags.searchAlgorithmUnlocked = !!data.flags.searchAlgorithmUnlocked;

                if (Array.isArray(data.flags.seenTutorials)) {
                    state.flags.seenTutorials = [...data.flags.seenTutorials];
                } else {
                    state.flags.seenTutorials = [];
                }
            }

            if (data.manipulatorLevels) { state.manipulator.rangeLevel = data.manipulatorLevels.range || 0; state.manipulator.speedLevel = data.manipulatorLevels.speed || 0; state.manipulator.maxCooldown = Math.max(10, 60 - (state.manipulator.speedLevel * 10)); }
            
            // Backwards compatibility: Assign ID if missing
            const ensureIds = (items: any[]) => {
                return items.map((i: any) => ({ ...i, id: i.id || Math.random().toString(36).substr(2, 9) }));
            }

            const loadGrid = (target: GridCell[], source: any[]) => { 
                if (!source) return; 
                for (let i = 0; i < Math.min(target.length, source.length); i++) { 
                    target[i].items = ensureIds(source[i].items || []); 
                    target[i].unlocked = source[i].unlocked;
                    // Restore Building if present
                    if (source[i].building) {
                        target[i].building = {
                            ...source[i].building,
                            inventory: ensureIds(source[i].building.inventory || []),
                            output: ensureIds(source[i].building.output || [])
                        };
                    }
                } 
            };
            if (data.grids) { 
                loadGrid(state.bufferGrid, data.grids.buffer); loadGrid(state.engineGrid, data.grids.engine); loadGrid(state.hallwayGrid, data.grids.hallway); 
                loadGrid(state.storageGrid, data.grids.storage); loadGrid(state.quartersGrid, data.grids.quarters); loadGrid(state.labGrid, data.grids.lab); loadGrid(state.miningGrid, data.grids.mining);
            }
            if (data.resources) state.resources = data.resources;
            if (data.bots) { 
                state.bots = data.bots.map((b: any) => ({ 
                    id: b.id, name: b.name, color: b.color, 
                    pos: b.pos || { x: BUFFER_START_X + (CELL_SIZE * 0.5), y: BUFFER_START_Y + (CELL_SIZE * 0.5) }, 
                    targetPos: null, currentVelocity: { x: 0, y: 0 }, 
                    actionQueue: [], currentAction: null, 
                    holding: ensureIds(b.holding || []), speed: b.speed || 2.0, efficiency: 1, 
                    active: b.active, loop: b.loop || false, triggerOnce: false, code: b.code, draftCode: b.draftCode, logs: [], 
                    lastExecutionTime: 0, crashed: false, carryLevel: b.carryLevel || 0, failureCount: 0, runId: 0, 
                    isRunning: false, rollback: b.rollback || false, rollbackActive: false, moveHistory: [] 
                })); 
            }
            return true;
        } catch (e) { console.error('Load Failed', e); return false; }
    }
}
