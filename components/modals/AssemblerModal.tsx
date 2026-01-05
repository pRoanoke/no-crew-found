
import React from 'react';
import { Building, ResourceType } from '../../types';
import { ASSEMBLER_RECIPES } from '../../constants';
import { ItemIcon } from './SmelterModal'; // Re-use the icon component

interface AssemblerModalProps {
    building: Building;
    onClose: () => void;
    onDemolish?: () => void;
    onSetRecipe?: (recipeId: string) => void;
    onSave?: () => void;
}

const AssemblerModal: React.FC<AssemblerModalProps> = ({ building, onClose, onDemolish, onSetRecipe, onSave }) => {
    const title = 'ASSEMBLER UNIT';
    const color = 'text-blue-400';
    const borderColor = 'border-blue-700';
    
    // --- DRAG AND DROP HANDLERS ---
    // Allow dragging out of output
    const handleDragStart = (e: React.DragEvent, index: number) => {
        e.dataTransfer.setData('sourceIndex', index.toString());
        e.dataTransfer.setData('sourceType', building.output[index].type);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e: React.DragEvent, targetType: ResourceType | null) => {
        e.preventDefault();
        const sourceIndex = parseInt(e.dataTransfer.getData('sourceIndex'));
        const sourceType = e.dataTransfer.getData('sourceType');

        if (!isNaN(sourceIndex) && sourceType) {
            if (targetType && sourceType !== targetType) return;

            const item = building.output[sourceIndex];
            building.output.splice(sourceIndex, 1);
            building.inventory.push(item);
            
            if (onSave) onSave();
        }
    };

    const renderInputSection = () => {
        const inv = building.inventory;
        const recipe = building.recipe ? ASSEMBLER_RECIPES[building.recipe] : null;

        if (!recipe) {
            return (
                <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col items-center justify-center min-h-[100px]">
                    <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Input Buffer</div>
                    <div className="text-slate-500 text-xs text-center px-4">Select a recipe to enable input ports.</div>
                </div>
            );
        }

        return (
            <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col min-h-[100px]">
                <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Input Requirements</div>
                <div className="space-y-2">
                    {Object.entries(recipe.inputs).map(([typeStr, reqCount]) => {
                        const type = typeStr as ResourceType;
                        const currentCount = inv.filter(i => i.type === type).length;
                        const isFull = currentCount >= (reqCount || 0); 
                        
                        return (
                            <div 
                                key={type} 
                                className={`flex items-center gap-2 p-1.5 rounded border border-dashed transition-colors ${isFull ? 'bg-emerald-900/20 border-emerald-700/50' : 'bg-slate-800/50 border-slate-600'}`}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, type)}
                            >
                                <div className="p-1 bg-slate-900 rounded border border-slate-700">
                                    <ItemIcon type={type} />
                                </div>
                                <div className="flex-1">
                                    <div className="text-[10px] text-slate-300 font-bold">{type.replace('_', ' ')}</div>
                                    <div className="h-1 bg-slate-700 rounded-full mt-1 overflow-hidden">
                                        <div className="h-full bg-blue-500 transition-all" style={{width: `${Math.min(100, (currentCount / (reqCount || 1)) * 100)}%`}}></div>
                                    </div>
                                </div>
                                <div className={`text-xs font-mono font-bold ${currentCount >= (reqCount||0) ? 'text-emerald-400' : 'text-slate-500'}`}>
                                    {currentCount}/{reqCount}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div className={`bg-slate-900 border-2 ${borderColor} rounded-lg p-6 w-[450px] shadow-2xl animate-fade-in`} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6 border-b border-slate-700 pb-4">
                    <div className="w-full">
                        <div className="flex justify-between items-center w-full">
                            <h2 className={`text-2xl font-bold ${color} tracking-widest uppercase mb-1`}>{title}</h2>
                            <div className="text-4xl">⚙️</div>
                        </div>
                        
                        <div className="flex justify-between items-end mt-2">
                            <div className="text-xs text-slate-500 font-mono">STATUS: <span className={building.status === 'PROCESSING' ? 'text-green-400 animate-pulse' : 'text-slate-400'}>{building.status}</span></div>
                            {building.status === 'PROCESSING' && (
                                <span className="text-[10px] text-blue-400 font-mono animate-pulse">ASSEMBLING...</span>
                            )}
                        </div>
                        {/* PROGRESS BAR */}
                        <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden border border-slate-700/50">
                            <div 
                                className="h-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-200 ease-out" 
                                style={{ width: `${(building.progress || 0) * 100}%` }}
                            />
                        </div>
                    </div>
                </div>

                {onSetRecipe && (
                    <div className="mb-6">
                        <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Select Fabrication Recipe</div>
                        <div className="flex gap-3">
                            {Object.values(ASSEMBLER_RECIPES).map(recipe => {
                                const outType = Object.keys(recipe.outputs)[0] as ResourceType;
                                const isSelected = building.recipe === recipe.id;

                                return (
                                    <div key={recipe.id} className="group relative">
                                        <button
                                            onClick={() => onSetRecipe(recipe.id)}
                                            className={`w-12 h-12 flex items-center justify-center rounded border-2 transition-all ${isSelected ? 'bg-blue-900/50 border-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.5)]' : 'bg-slate-800 border-slate-600 hover:border-slate-400 hover:bg-slate-700'}`}
                                        >
                                            <ItemIcon type={outType} />
                                        </button>
                                        
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-slate-950 border border-slate-600 rounded p-3 shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                                            <div className="text-xs font-bold text-white mb-1">{recipe.name}</div>
                                            <div className="border-t border-slate-800 my-1"></div>
                                            <div className="text-[10px] text-slate-400 mb-1">REQUIRES:</div>
                                            {Object.entries(recipe.inputs).map(([type, count]) => (
                                                <div key={type} className="flex justify-between text-[10px] text-slate-300">
                                                    <span>{type}</span>
                                                    <span>x{count}</span>
                                                </div>
                                            ))}
                                            <div className="text-[10px] text-slate-400 mt-2 mb-1">PRODUCES:</div>
                                            {Object.entries(recipe.outputs).map(([type, count]) => (
                                                <div key={type} className="flex justify-between text-[10px] text-emerald-400">
                                                    <span>{type}</span>
                                                    <span>x{count}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-4 mb-6">
                    {renderInputSection()}

                    <div className="bg-black/30 p-3 rounded border border-slate-700 flex flex-col min-h-[100px]">
                        <div className="text-[10px] text-slate-500 uppercase font-bold mb-2 flex justify-between">
                            <span>Output Buffer</span>
                            <span>{building.output.length} / 5</span>
                        </div>
                        {building.output.length > 0 ? (
                            <div className="flex flex-wrap justify-center gap-1">
                                {building.output.map((item, i) => (
                                    <div 
                                        key={i} 
                                        draggable={true}
                                        onDragStart={(e) => handleDragStart(e, i)}
                                        className={`cursor-grab active:cursor-grabbing hover:scale-110 transition-transform`}
                                    >
                                        <ItemIcon type={item.type} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-slate-600 text-xs italic">Empty</div>
                        )}
                    </div>
                </div>

                <div className="flex gap-2">
                    {onDemolish && (
                        <button onClick={() => { onDemolish(); onClose(); }} className="flex-1 py-3 bg-red-900/50 hover:bg-red-700 text-red-200 hover:text-white font-bold rounded transition-colors border border-red-800 text-xs">
                            DEMOLISH
                        </button>
                    )}
                    <button onClick={onClose} className="flex-[2] py-3 bg-slate-800 hover:bg-slate-700 rounded text-white font-bold transition-colors border border-slate-600">
                        CLOSE
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AssemblerModal;
