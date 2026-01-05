
import { GameState, ResourceType } from '../../types';
import {
    SHIP_CENTER_Y, RESOURCE_VALUES, RESOURCE_COLORS,
    BUFFER_START_X, BUFFER_START_Y, BUFFER_GRID_WIDTH, BUFFER_GRID_HEIGHT,
    ENGINE_START_X, ENGINE_START_Y, ENGINE_GRID_WIDTH, ENGINE_GRID_HEIGHT,
    HALLWAY_START_X, HALLWAY_START_Y, HALLWAY_GRID_WIDTH, HALLWAY_GRID_HEIGHT,
    SHIP_NOSE_X, STORAGE_START_X, STORAGE_START_Y, STORAGE_GRID_WIDTH, STORAGE_GRID_HEIGHT,
    QUARTERS_START_X, QUARTERS_START_Y, QUARTERS_GRID_WIDTH, QUARTERS_GRID_HEIGHT,
    LAB_START_X, LAB_START_Y, LAB_GRID_WIDTH, LAB_GRID_HEIGHT,
    MINING_START_X, MINING_START_Y, MINING_GRID_WIDTH, MINING_GRID_HEIGHT
} from '../../constants';

export class PhysicsSystem {

    // Shared helper for predicting resource movement
    static getDriftMod(state: GameState): number {
        const hasFuel = state.fuel > 0;
        const MAX_SPEED_MOD = 2.5;
        const fuelRatio = state.maxFuel > 0 ? state.fuel / state.maxFuel : 0;
        // If out of fuel, drift is minimal (0.1 multiplier), otherwise scales 0.25x to 2.5x
        if (!hasFuel) return 0.1;
        return MAX_SPEED_MOD * (0.1 + (fuelRatio * 0.9));
    }

    static update(state: GameState, onSfx: (id: string, x: number, y: number) => void) {
        const hasFuel = state.fuel > 0;
        const driftMod = PhysicsSystem.getDriftMod(state);
        const fuelRatio = state.maxFuel > 0 ? state.fuel / state.maxFuel : 0;

        // Spawn Rate Balancing - FASTER SPAWNS
        const baseSpawnRate = 10; // Was 20
        const spawnPenalty = Math.floor(fuelRatio * 15);
        const spawnRate = hasFuel ? (baseSpawnRate + spawnPenalty) : 100;

        // Spawn particles logic
        for (let i = state.particles.length - 1; i >= 0; i--) {
            const p = state.particles[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.02;
            if (p.life <= 0) state.particles.splice(i, 1);
        }

        // Spawn Resources
        if (state.tick % spawnRate === 0) {
            if (Math.random() > 0.1) {
                const rand = Math.random();
                let type = ResourceType.TRASH;
                
                // Dynamic Carbonite Probability
                // Low Fuel = Higher Chance. High Fuel = Lower Chance.
                // Range: 0.2 (Full Fuel) to 0.6 (Empty Fuel)
                const carboniteChance = 0.2 + ((1 - fuelRatio) * 0.4);
                
                // Adjust other probabilities around Carbonite
                const remaining = 1.0 - carboniteChance;
                const goldChance = 0.05;
                const copperChance = 0.07;
                const iceChance = 0.13;
                
                // Determine Thresholds (High to Low)
                const tGold = 1.0 - goldChance;
                const tCopper = tGold - copperChance;
                const tIce = tCopper - iceChance;
                const tCarbonite = tIce - carboniteChance;
                
                if (rand > tGold) type = ResourceType.GOLD; 
                else if (rand > tCopper) type = ResourceType.COPPER; 
                else if (rand > tIce) type = ResourceType.ICE; 
                else if (rand > tCarbonite) type = ResourceType.CARBONITE; 
                else if (rand > 0.15) type = ResourceType.IRON;
                
                const yOffset = (Math.random() - 0.5 + Math.random() - 0.5) * 300;
                state.resources.push({ id: `res-${state.tick}`, type, value: RESOURCE_VALUES[type], pos: { x: 2000, y: SHIP_CENTER_Y + yOffset }, driftSpeed: 1 + Math.random() * 2, radius: 12 });
            }
        }

        // Update Resources
        const bufferBox = { x: BUFFER_START_X, y: BUFFER_START_Y, w: BUFFER_GRID_WIDTH, h: BUFFER_GRID_HEIGHT };
        const engineBox = { x: ENGINE_START_X, y: ENGINE_START_Y, w: ENGINE_GRID_WIDTH, h: ENGINE_GRID_HEIGHT };
        const hallwayBox = { x: HALLWAY_START_X, y: HALLWAY_START_Y, w: HALLWAY_GRID_WIDTH, h: HALLWAY_GRID_HEIGHT };
        const noseBox = { x: BUFFER_START_X + BUFFER_GRID_WIDTH, y: BUFFER_START_Y + 20, w: SHIP_NOSE_X - (BUFFER_START_X + BUFFER_GRID_WIDTH), h: BUFFER_GRID_HEIGHT - 40 };
        const storageBox = { x: STORAGE_START_X, y: STORAGE_START_Y, w: STORAGE_GRID_WIDTH, h: STORAGE_GRID_HEIGHT };
        const quartersBox = { x: QUARTERS_START_X, y: QUARTERS_START_Y, w: QUARTERS_GRID_WIDTH, h: QUARTERS_GRID_HEIGHT };
        const labBox = { x: LAB_START_X, y: LAB_START_Y, w: LAB_GRID_WIDTH, h: LAB_GRID_HEIGHT };
        const miningBox = { x: MINING_START_X, y: MINING_START_Y, w: MINING_GRID_WIDTH, h: MINING_GRID_HEIGHT };

        for (let i = state.resources.length - 1; i >= 0; i--) {
            const res = state.resources[i];
            res.pos.x -= res.driftSpeed * driftMod;
            let hit = false;
            const r = res.radius;

            if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, engineBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, bufferBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, hallwayBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, noseBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, storageBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, quartersBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, labBox)) hit = true;
            else if (PhysicsSystem.checkRect(res.pos.x, res.pos.y, r, miningBox)) hit = true;

            if (hit) {
                PhysicsSystem.spawnParticles(state, res.pos.x, res.pos.y, RESOURCE_COLORS[res.type]);
                onSfx('resource-destroy', res.pos.x, res.pos.y);
                state.resources.splice(i, 1);
                continue;
            }
            if (res.pos.x < -1000) { state.resources.splice(i, 1); }
        }

        // Update Background
        const speedMod = driftMod * 0.5;
        state.backgroundStars.forEach(star => {
            star.x -= star.speed * speedMod;
            if (star.x < -1000) { star.x = 3000; star.y = Math.random() * 3000 - 1000; }
        });
    }

    private static checkRect(x: number, y: number, r: number, box: {x:number, y:number, w:number, h:number}): boolean {
        const closestX = Math.max(box.x, Math.min(x, box.x + box.w));
        const closestY = Math.max(box.y, Math.min(y, box.y + box.h));
        const dx = x - closestX;
        const dy = y - closestY;
        return (dx*dx + dy*dy) < (r*r);
    }

    static spawnParticles(state: GameState, x: number, y: number, color: string) {
        for(let i=0; i<8; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 3 + 1;
            state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0, color, size: Math.random() * 3 + 1 });
        }
    }
}
