
import { ResourceType } from "../types";

export interface BuildingConfig {
    id: string;
    name: string;
    cost: Partial<Record<ResourceType, number>>;
    desc: string;
    icon: string;
    color: string;
}

export const BUILDINGS: Record<string, BuildingConfig> = {
    SMELTERY: {
        id: 'SMELTERY',
        name: 'Smeltery',
        cost: { [ResourceType.IRON]: 5, [ResourceType.CARBONITE]: 2 },
        desc: "Refines raw ores into ingots.",
        icon: "🔥",
        color: "text-orange-400"
    },
    ASSEMBLER: {
        id: 'ASSEMBLER',
        name: 'Assembler',
        cost: { [ResourceType.IRON_INGOT]: 5 },
        desc: "Fabricates complex components.",
        icon: "⚙️",
        color: "text-blue-400"
    },
    CONVEYOR: {
        id: 'CONVEYOR',
        name: 'Conveyor',
        cost: { [ResourceType.IRON_INGOT]: 1 },
        desc: "Transports items between tiles.",
        icon: "⟳",
        color: "text-slate-300"
    },
    CHEST: {
        id: 'CHEST',
        name: 'Storage Chest',
        cost: { [ResourceType.IRON]: 2 },
        desc: "Simple storage container.",
        icon: "📦",
        color: "text-amber-400"
    },
    LAB: {
        id: 'LAB',
        name: 'Research Lab',
        cost: { [ResourceType.MICRO_SCHEME]: 4, [ResourceType.COPPER_INGOT]: 2 },
        desc: "Unlocks new technology trees.",
        icon: "🔬",
        color: "text-purple-400"
    }
};
