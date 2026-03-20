import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Stage, Layer, Image, Transformer } from 'react-konva';
import Konva from 'konva';
import useImage from 'use-image';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';
import { MapScene, MapLayer, MapObject } from '../types';
import MapAssetLibrary from './MapAssetLibrary';
import LayerManager from './LayerManager';
import { Loader2, Plus, X } from 'lucide-react';
import { debounce } from '../utils/helpers';

const URLImage: React.FC<{
    shapeProps: MapObject;
    isSelected: boolean;
    onSelect: () => void;
    onChange: (newAttrs: Partial<MapObject>) => void;
}> = ({ shapeProps, isSelected, onSelect, onChange }) => {
    const [img] = useImage(shapeProps.src, 'anonymous');
    const shapeRef = useRef<Konva.Image>(null);
    const trRef = useRef<Konva.Transformer>(null);

    useEffect(() => {
        if (isSelected && trRef.current && shapeRef.current) {
            trRef.current.nodes([shapeRef.current]);
            trRef.current.getLayer()?.batchDraw();
        }
    }, [isSelected]);

    return (
        <React.Fragment>
            <Image
                image={img}
                onClick={onSelect}
                onTap={onSelect}
                ref={shapeRef}
                {...shapeProps}
                draggable
                onDragEnd={(e) => {
                    onChange({
                        x: e.target.x(),
                        y: e.target.y(),
                    });
                }}
                onTransformEnd={(e) => {
                    const node = shapeRef.current;
                    if (!node) return;
                    const scaleX = node.scaleX();
                    const scaleY = node.scaleY();
                    node.scaleX(1);
                    node.scaleY(1);
                    onChange({
                        x: node.x(),
                        y: node.y(),
                        width: Math.max(5, node.width() * scaleX),
                        height: Math.max(5, node.height() * scaleY),
                        rotation: node.rotation(),
                    });
                }}
            />
            {isSelected && (
                <Transformer
                    ref={trRef}
                    boundBoxFunc={(oldBox, newBox) => {
                        if (newBox.width < 5 || newBox.height < 5) {
                            return oldBox;
                        }
                        return newBox;
                    }}
                />
            )}
        </React.Fragment>
    );
};


const MapEditor: React.FC<{ map: MapScene, onSave: (map: MapScene) => void, onBack: () => void }> = ({ map, onSave, onBack }) => {
    const [scene, setScene] = useState<MapScene>(map);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [activeLayerId, setActiveLayerId] = useState<string>(map.layers[map.layers.length -1]?.id || '');
    
    const stageRef = useRef<Konva.Stage>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const debouncedSave = useCallback(
        debounce((data: MapScene) => { onSave(data); }, 1000), 
        [onSave]
    );

    useEffect(() => {
        debouncedSave(scene);
    }, [scene, debouncedSave]);
    
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (!stageRef.current) return;
        
        stageRef.current.setPointersPositions(e);
        const pos = stageRef.current.getPointerPosition();
        if (!pos) return;

        const src = e.dataTransfer.getData('asset-src');
        
        const newObject: MapObject = {
            id: `obj-${Date.now()}`,
            src,
            x: pos.x,
            y: pos.y,
            width: 100,
            height: 100,
            rotation: 0,
            name: `object-${Date.now()}`
        };
        
        setScene(prev => {
            const newLayers = prev.layers.map(layer => {
                if (layer.id === activeLayerId) {
                    return { ...layer, objects: [...layer.objects, newObject] };
                }
                return layer;
            });
            return { ...prev, layers: newLayers };
        });
    };

    const updateObject = (id: string, newAttrs: Partial<MapObject>) => {
        setScene(prev => {
            const newLayers = prev.layers.map(layer => ({
                ...layer,
                objects: layer.objects.map(obj => obj.id === id ? { ...obj, ...newAttrs } : obj)
            }));
            return { ...prev, layers: newLayers };
        });
    };
    
    const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const clickedOnEmpty = e.target === e.target.getStage();
      if (clickedOnEmpty) {
        setSelectedId(null);
      }
    };
    
    const addLayer = () => {
        const newLayer: MapLayer = { id: `layer-${Date.now()}`, name: `Layer ${scene.layers.length + 1}`, objects: [], isVisible: true };
        setScene(prev => ({ ...prev, layers: [...prev.layers, newLayer] }));
    };
    const updateLayer = (id: string, updates: Partial<MapLayer>) => {
        setScene(prev => ({ ...prev, layers: prev.layers.map(l => l.id === id ? {...l, ...updates} : l) }));
    };
    const deleteLayer = (id: string) => {
        if(scene.layers.length <= 1) return alert("Cannot delete the last layer.");
        setScene(prev => ({ ...prev, layers: prev.layers.filter(l => l.id !== id) }));
    };
    const reorderLayers = (sourceIndex: number, destIndex: number) => {
        setScene(prev => {
            const result = Array.from(prev.layers);
            const [removed] = result.splice(sourceIndex, 1);
            result.splice(destIndex, 0, removed);
            return { ...prev, layers: result };
        });
    };

    return (
        <div className="h-full flex">
            <MapAssetLibrary />
            <div className="flex-grow flex flex-col p-4">
                 <div className="flex justify-between items-center mb-2">
                    <h3 className="text-xl font-bold text-white">{scene.name}</h3>
                    <button onClick={onBack} className="text-sm text-indigo-400 hover:underline">Back to Map Selection</button>
                </div>
                <div ref={containerRef} onDrop={handleDrop} onDragOver={e => e.preventDefault()} className="flex-grow bg-gray-900 rounded-md overflow-hidden">
                    <Stage
                        ref={stageRef}
                        width={containerRef.current?.clientWidth || 800}
                        height={containerRef.current?.clientHeight || 600}
                        onMouseDown={checkDeselect}
                        onTouchStart={checkDeselect}
                    >
                        {scene.layers.map(layer => (
                            <Layer key={layer.id} visible={layer.isVisible}>
                                {layer.objects.map(obj => (
                                    <URLImage 
                                        key={obj.id}
                                        shapeProps={obj}
                                        isSelected={obj.id === selectedId}
                                        onSelect={() => setSelectedId(obj.id)}
                                        onChange={(newAttrs) => updateObject(obj.id, newAttrs)}
                                    />
                                ))}
                            </Layer>
                        ))}
                    </Stage>
                </div>
            </div>
             <LayerManager 
                layers={scene.layers} 
                activeLayerId={activeLayerId}
                setActiveLayerId={setActiveLayerId}
                onAddLayer={addLayer}
                onUpdateLayer={updateLayer}
                onDeleteLayer={deleteLayer}
                onReorderLayers={reorderLayers}
             />
        </div>
    );
};

const MapSelectionModal: React.FC<{
    maps: MapScene[],
    onSelect: (map: MapScene) => void,
    onCreate: (name: string, width: number, height: number, prompt: string) => void,
}> = ({ maps, onSelect, onCreate }) => {
    const [name, setName] = useState('New Battlemap');
    const [width, setWidth] = useState(2048);
    const [height, setHeight] = useState(2048);
    const [prompt, setPrompt] = useState('grassy field');
    const { runTask, tasks } = useTask();

    const isGenerating = tasks.some(t => t.name === 'Generating Map Background' && t.status === 'running');

    const handleCreate = async () => {
        runTask('Generating Map Background', () => api.generators.generateInteractiveMap(prompt), (bgBase64) => {
            onCreate(name, width, height, bgBase64);
        });
    };

    return (
        <div className="absolute inset-0 bg-gray-900/80 z-10 flex items-center justify-center p-4">
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-4xl max-h-[80vh] flex flex-col">
                <header className="p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold">Select or Create a Map</h2>
                </header>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
                    <div className="space-y-4">
                        <h3 className="font-semibold text-lg text-indigo-300">Create New Map</h3>
                        <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Map Name" className="w-full bg-gray-700 p-2 rounded" />
                        <div className="flex gap-4">
                            <input type="number" value={width} onChange={e => setWidth(Number(e.target.value))} placeholder="Width" className="w-1/2 bg-gray-700 p-2 rounded" />
                            <input type="number" value={height} onChange={e => setHeight(Number(e.target.value))} placeholder="Height" className="w-1/2 bg-gray-700 p-2 rounded" />
                        </div>
                        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Describe the background texture (e.g., 'stone dungeon floor', 'starship deck')..." rows={3} className="w-full bg-gray-700 p-2 rounded" />
                        <button onClick={handleCreate} disabled={isGenerating} className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold p-2 rounded hover:bg-indigo-500 disabled:bg-indigo-800">
                           {isGenerating ? <Loader2 className="animate-spin" /> : <Plus />} Create & Generate Background
                        </button>
                    </div>
                     <div className="space-y-4">
                         <h3 className="font-semibold text-lg text-indigo-300">Open Existing Map</h3>
                         <div className="max-h-80 overflow-y-auto space-y-2 bg-gray-900/50 p-2 rounded">
                            {maps.length > 0 ? maps.map(map => (
                                <button key={map.id} onClick={() => onSelect(map)} className="w-full text-left p-2 rounded hover:bg-gray-700">
                                    <p className="font-semibold">{map.name}</p>
                                    <p className="text-xs text-gray-400">Last updated: {new Date(map.updatedAt).toLocaleDateString()}</p>
                                </button>
                            )) : <p className="text-gray-500 p-4 text-center">No maps created yet.</p>}
                         </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const InteractiveMap: React.FC = () => {
    const { currentProject } = useProject();
    const [maps, setMaps] = useState<MapScene[]>([]);
    const [activeMap, setActiveMap] = useState<MapScene | null>(null);

    const refreshMaps = useCallback(async () => {
        if (!currentProject) return;
        const projectMaps = await dbService.getMapsForProject(currentProject.id);
        setMaps(projectMaps);
    }, [currentProject]);

    useEffect(() => {
        refreshMaps();
    }, [refreshMaps]);

    const handleCreateMap = async (name: string, width: number, height: number, bgBase64: string) => {
        if (!currentProject) return;
        const now = new Date();
        const backgroundObject: MapObject = {
            id: `bg-${Date.now()}`,
            src: `data:image/png;base64,${bgBase64}`,
            x: 0, y: 0, width, height, rotation: 0, isAiGenerated: true,
            name: 'background'
        };
        const backgroundLayer: MapLayer = { id: `layer-bg-${Date.now()}`, name: 'Background', objects: [backgroundObject], isVisible: true };
        const objectLayer: MapLayer = { id: `layer-obj-${Date.now()}`, name: 'Objects', objects: [], isVisible: true };
        
        const newMap: MapScene = {
            id: `map-${Date.now()}`,
            projectId: currentProject.id,
            name, width, height,
            layers: [backgroundLayer, objectLayer],
            createdAt: now,
            updatedAt: now,
        };
        await dbService.saveMap(newMap);
        refreshMaps();
        setActiveMap(newMap);
    };

    const handleSaveMap = async (map: MapScene) => {
        await dbService.saveMap(map);
        refreshMaps(); // To update the list with new timestamp
    };

    if (!activeMap) {
        return <MapSelectionModal maps={maps} onSelect={setActiveMap} onCreate={handleCreateMap} />;
    }

    return <MapEditor map={activeMap} onSave={handleSaveMap} onBack={() => setActiveMap(null)} />;
};

export default InteractiveMap;

