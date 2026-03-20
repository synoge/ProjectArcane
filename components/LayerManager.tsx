import React from 'react';
import { MapLayer } from '../types';
import { Layers, Plus, Trash2, Eye, EyeOff, Edit } from 'lucide-react';

interface LayerManagerProps {
    layers: MapLayer[];
    activeLayerId: string;
    setActiveLayerId: (id: string) => void;
    onAddLayer: () => void;
    onUpdateLayer: (id: string, updates: Partial<MapLayer>) => void;
    onDeleteLayer: (id: string) => void;
    onReorderLayers: (sourceIndex: number, destIndex: number) => void;
}

const LayerManager: React.FC<LayerManagerProps> = ({
    layers, activeLayerId, setActiveLayerId,
    onAddLayer, onUpdateLayer, onDeleteLayer
}) => {
    const handleRename = (id: string) => {
        const newName = prompt("Enter new layer name:", layers.find(l=>l.id===id)?.name);
        if (newName) {
            onUpdateLayer(id, { name: newName });
        }
    };
    
    return (
        <div className="w-64 bg-gray-800/80 border-l border-gray-700/50 flex flex-col">
            <header className="p-3 border-b border-gray-700/50 flex justify-between items-center">
                <h3 className="font-bold flex items-center gap-2"><Layers size={16} /> Layers</h3>
                <button onClick={onAddLayer} className="p-1 hover:bg-gray-700 rounded-md"><Plus size={18} /></button>
            </header>
            <div className="flex-grow overflow-y-auto">
                {layers.slice().reverse().map(layer => (
                    <div
                        key={layer.id}
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`flex items-center justify-between p-2 cursor-pointer ${activeLayerId === layer.id ? 'bg-indigo-900/50' : 'hover:bg-gray-700/50'}`}
                    >
                        <span className="truncate text-sm">{layer.name}</span>
                        <div className="flex items-center gap-1">
                            <button onClick={(e) => { e.stopPropagation(); onUpdateLayer(layer.id, { isVisible: !layer.isVisible }); }} className="p-1 hover:bg-gray-600 rounded">
                                {layer.isVisible ? <Eye size={14} /> : <EyeOff size={14} className="text-gray-500"/>}
                            </button>
                             <button onClick={(e) => { e.stopPropagation(); handleRename(layer.id); }} className="p-1 hover:bg-gray-600 rounded">
                                <Edit size={14} />
                            </button>
                             <button onClick={(e) => { e.stopPropagation(); onDeleteLayer(layer.id); }} className="p-1 hover:bg-red-800/50 rounded text-gray-400 hover:text-red-400">
                                <Trash2 size={14} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default LayerManager;
