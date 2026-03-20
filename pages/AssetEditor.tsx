
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Stage, Layer, Image as KonvaImage, Line as KonvaLine } from 'react-konva';
import Konva from 'konva';
import useImage from 'use-image';
import { dbService } from '../services/dbService';
import { Asset, LayerData, LineData } from '../types';
import { Icon } from '../components/Icon';
import { Loader2, Download, Save, Plus, Trash2, Eye, EyeOff, Move, Undo, Redo } from 'lucide-react';
import { useProject } from '../hooks/useProject';

// Custom hook for managing state history (undo/redo)
const useHistory = <T,>(initialState: T): [T, (action: React.SetStateAction<T>) => void, () => void, () => void, boolean, boolean] => {
    const [history, setHistory] = useState<T[]>([initialState]);
    const [index, setIndex] = useState(0);

    const setState = useCallback((action: React.SetStateAction<T>) => {
        setHistory(prevHistory => {
            const currentState = prevHistory[index];
            const newState = typeof action === 'function' ? (action as (prevState: T) => T)(currentState) : action;
            const newHistory = prevHistory.slice(0, index + 1);
            newHistory.push(newState);
            return newHistory;
        });
        setIndex(prevIndex => prevIndex + 1);
    }, [index]);

    const undo = useCallback(() => {
        if (index > 0) {
            setIndex(index - 1);
        }
    }, [index]);

    const redo = useCallback(() => {
        if (index < history.length - 1) {
            setIndex(index + 1);
        }
    }, [index, history.length]);

    const canUndo = index > 0;
    const canRedo = index < history.length - 1;

    return [history[index], setState, undo, redo, canUndo, canRedo];
};

const AssetEditor: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const assetId = searchParams.get('assetId');

    // State
    const [asset, setAsset] = useState<Asset | null>(null);
    const [base64Url, setBase64Url] = useState<string | undefined>(undefined);
    const [image] = useImage(base64Url || '', 'anonymous');
    const [layers, setLayers, undo, redo, canUndo, canRedo] = useHistory<LayerData[]>([]);
    const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
    const [selectedTool, setSelectedTool] = useState<'brush' | 'eraser' | 'move'>('brush');
    const [toolConfig, setToolConfig] = useState({ color: '#ffffff', size: 5, opacity: 1 });
    const [stageSize, setStageSize] = useState({ width: 1024, height: 1024 });
    const [stageTransform, setStageTransform] = useState({ scale: 1, x: 0, y: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [assetName, setAssetName] = useState('Asset Editor');
    const [currentLine, setCurrentLine] = useState<LineData | null>(null);

    // Refs
    const stageRef = useRef<Konva.Stage>(null);
    const isDrawingRef = useRef(false);
    const layerRefs = useRef(new Map<string, Konva.Layer>());
    const { currentProject } = useProject();

    // Initial data loading
    useEffect(() => {
        const createNewCanvas = (width = 1024, height = 1024) => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const dataUrl = canvas.toDataURL();

            const newAsset: Asset = {
                id: `new-canvas-${Date.now()}`,
                projectId: currentProject?.id || 'temp',
                base64: dataUrl,
                promptConfig: { prompt: `New Canvas (${width}x${height})` } as any,
                createdAt: new Date(),
            };
            setAsset(newAsset);
            setBase64Url(newAsset.base64);
            setAssetName('New Canvas');
            
            // Initialize layers for new canvas
             const baseLayer: LayerData = {
                id: `layer-base-${newAsset.id}`, name: 'Base Image', isVisible: true, opacity: 1,
                lines: [], filters: [], filterValues: {},
            };
            const newLayer: LayerData = {
                id: `layer-${Date.now()}`, name: 'Layer 1', isVisible: true, opacity: 1,
                lines: [], filters: [], filterValues: {},
            };
            setLayers([baseLayer, newLayer]);
            setSelectedLayerId(newLayer.id);
            setIsLoading(false);
        };

        const loadAsset = async () => {
            setIsLoading(true);
            if (assetId) {
                try {
                    const loadedAsset = await dbService.getAsset(assetId);
                    if (loadedAsset) {
                        setAsset(loadedAsset);
                        const url = loadedAsset.base64.startsWith('data:') || loadedAsset.base64.startsWith('http') ? loadedAsset.base64 : `data:image/png;base64,${loadedAsset.base64}`;
                        setBase64Url(url);
                        setAssetName(`Editing: ${loadedAsset.promptConfig.prompt.substring(0, 40)}...`);
                        
                        // Initialize layers for loaded asset
                        const baseLayer: LayerData = {
                            id: `layer-base-${loadedAsset.id}`, name: 'Base Image', isVisible: true, opacity: 1,
                            lines: [], filters: [], filterValues: {},
                        };
                        const newLayer: LayerData = {
                            id: `layer-${Date.now()}`, name: 'Layer 1', isVisible: true, opacity: 1,
                            lines: [], filters: [], filterValues: {},
                        };
                        setLayers([baseLayer, newLayer]);
                        setSelectedLayerId(newLayer.id);

                    } else {
                        console.warn('Asset not found, creating a new canvas.');
                        createNewCanvas();
                    }
                } catch (e) {
                    console.error('Failed to load asset:', e);
                    createNewCanvas();
                }
            } else {
                createNewCanvas();
            }
            setIsLoading(false);
        };
        loadAsset();
    }, [assetId, currentProject]);
    
    // Update stage size when image loads
    useEffect(() => {
        if (image) {
            setStageSize({ width: image.width, height: image.height });
        }
    }, [image]);


    // Drawing handlers
    const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (selectedTool === 'move' || !selectedLayerId || selectedLayerId.startsWith('layer-base-')) return;
        isDrawingRef.current = true;
        const pos = e.target.getStage()?.getRelativePointerPosition();
        if (!pos) return;

        setCurrentLine({
            tool: selectedTool, points: [pos.x, pos.y], color: toolConfig.color,
            size: toolConfig.size, opacity: toolConfig.opacity,
        });
    };

    const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (!isDrawingRef.current || !currentLine) return;
        const stage = e.target.getStage();
        if (!stage) return;
        const point = stage.getRelativePointerPosition();
        if (!point) return;

        // Using functional update to avoid dependency on currentLine in effect/callback if needed, 
        // but here we just update state. Note: Performance optimization handled by avoiding 
        // pushing to history on every move, only on mouse up.
        setCurrentLine(prev => prev ? { ...prev, points: prev.points.concat([point.x, point.y]) } : null);
    };

    const handleMouseUp = () => {
        if (isDrawingRef.current && currentLine && selectedLayerId) {
            isDrawingRef.current = false;
            setLayers(prev => prev.map(layer =>
                layer.id === selectedLayerId ? { ...layer, lines: [...layer.lines, currentLine] } : layer
            ));
            setCurrentLine(null);
        }
        isDrawingRef.current = false;
    };
    
    const handleMouseLeave = () => {
        if (isDrawingRef.current) {
             handleMouseUp();
        }
    };

    // Zoom/Pan
    const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
        e.evt.preventDefault();
        const stage = stageRef.current;
        if (!stage) return;

        const oldScale = stage.scaleX();
        const pointer = stage.getPointerPosition();
        if (!pointer) return;
        
        const mousePointTo = {
            x: (pointer.x - stage.x()) / oldScale,
            y: (pointer.y - stage.y()) / oldScale,
        };

        const newScale = e.evt.deltaY > 0 ? oldScale * 0.95 : oldScale * 1.05;

        setStageTransform({
            scale: newScale,
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
        });
    };

    // UI actions
    const handleSave = async () => {
        if (!stageRef.current || !asset) return;
        setIsSaving(true);
        try {
            const dataURL = stageRef.current.toDataURL({ pixelRatio: 1 });
            const base64 = dataURL.split(',')[1];
            
            const newAsset: Asset = {
                ...asset,
                id: `asset-edited-${Date.now()}`, base64,
                promptConfig: { ...asset.promptConfig, prompt: `Advanced edit of: ${asset.promptConfig.prompt}` },
                createdAt: new Date(), updatedAt: new Date(),
            };
            
            await dbService.saveAsset(newAsset);
            localStorage.setItem('chimera-assets-updated', Date.now().toString());
            window.dispatchEvent(new Event('chimera-assets-updated'));
            alert('Saved as new asset!');
            navigate('/forge');
        } catch (e) {
            console.error("Save failed", e);
            alert("Failed to save asset.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleExport = () => {
        if (!stageRef.current) return;
        const uri = stageRef.current.toDataURL();
        const link = document.createElement('a');
        link.download = `edited-asset-${Date.now()}.png`;
        link.href = uri;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Layer Management
    const updateLayer = (id: string, updates: Partial<LayerData>) => {
        setLayers(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
    };

    const addLayer = () => {
        const newLayer: LayerData = {
            id: `layer-${Date.now()}`, name: `Layer ${layers.length}`, isVisible: true, opacity: 1,
            lines: [], filters: [], filterValues: {},
        };
        setLayers(prev => [...prev, newLayer]);
        setSelectedLayerId(newLayer.id);
    };
    
    const deleteLayer = (id: string) => {
        if (layers.length <= 2) return;
        setLayers(prev => prev.filter(l => l.id !== id));
        if (selectedLayerId === id) {
            setSelectedLayerId(layers.find(l => !l.id.startsWith('layer-base-'))?.id || null);
        }
    };

    // Apply filters
    useEffect(() => {
        layers.forEach(layer => {
            const node = layerRefs.current.get(layer.id);
            if (node && layer.filters.length > 0) {
                node.cache();
            } else if (node) {
                node.clearCache();
            }
        });
    }, [layers]);
    
    const selectedLayer = layers.find(l => l.id === selectedLayerId);

    const handleFilterChange = (filter: any, filterName: string, value: number | undefined) => {
        if (!selectedLayer) return;

        let newFilters = [...selectedLayer.filters];
        const newFilterValues = { ...selectedLayer.filterValues };

        if (value === undefined) {
            newFilters = newFilters.filter(f => f !== filter);
            delete newFilterValues[filterName];
        } else {
            if (!newFilters.includes(filter)) {
                newFilters.push(filter);
            }
            newFilterValues[filterName] = value;
        }
        updateLayer(selectedLayer.id, { filters: newFilters, filterValues: newFilterValues });
    };
    
    const handleGrayscaleChange = (checked: boolean) => {
         if (!selectedLayer) return;
        let newFilters = [...selectedLayer.filters];
        if (checked) {
             if (!newFilters.includes(Konva.Filters.Grayscale)) newFilters.push(Konva.Filters.Grayscale);
        } else {
             newFilters = newFilters.filter(f => f !== Konva.Filters.Grayscale);
        }
        updateLayer(selectedLayer.id, { filters: newFilters });
    };

    if (isLoading) {
        return <div className="w-full h-full flex items-center justify-center bg-gray-900"><Loader2 className="animate-spin h-8 w-8 text-indigo-400" /></div>;
    }

    return (
        <div className="flex h-screen bg-gray-900 text-white font-sans text-sm">
            {/* Toolbar */}
            <div className="w-16 bg-gray-950 border-r border-gray-700 flex flex-col items-center p-2 gap-2">
                <button onClick={() => navigate(-1)} className="p-3 rounded-lg hover:bg-gray-800 text-gray-400" title="Back"><Icon name="arrowLeft"/></button>
                <div className="w-full h-px bg-gray-700 my-1"/>
                <button onClick={() => setSelectedTool('brush')} className={`p-3 rounded-lg ${selectedTool === 'brush' ? 'bg-indigo-600' : 'hover:bg-gray-800 text-gray-400'}`} title="Brush"><Icon name="brush"/></button>
                <button onClick={() => setSelectedTool('eraser')} className={`p-3 rounded-lg ${selectedTool === 'eraser' ? 'bg-indigo-600' : 'hover:bg-gray-800 text-gray-400'}`} title="Eraser"><Icon name="eraser"/></button>
                <button onClick={() => setSelectedTool('move')} className={`p-3 rounded-lg ${selectedTool === 'move' ? 'bg-indigo-600' : 'hover:bg-gray-800 text-gray-400'}`} title="Move/Pan"><Move size={24}/></button>
            </div>

            {/* Main Content */}
            <div className="flex-grow flex flex-col">
                <header className="h-12 bg-gray-950 border-b border-gray-700 flex items-center justify-between px-4 flex-shrink-0">
                    <span className="font-semibold truncate">{assetName}</span>
                    <div className="flex items-center gap-2">
                        <button onClick={undo} disabled={!canUndo} className="p-2 rounded-md hover:bg-gray-700 disabled:opacity-50" title="Undo"><Undo size={16}/></button>
                        <button onClick={redo} disabled={!canRedo} className="p-2 rounded-md hover:bg-gray-700 disabled:opacity-50" title="Redo"><Redo size={16}/></button>
                        <div className="w-px h-6 bg-gray-700 mx-2"/>
                        <button onClick={handleExport} className="flex items-center gap-2 px-3 py-1.5 bg-gray-700 rounded-md hover:bg-gray-600"><Download size={16} /> Export</button>
                        <button onClick={handleSave} disabled={isSaving} className="flex items-center gap-2 px-3 py-1.5 bg-green-600 rounded-md hover:bg-green-500 disabled:opacity-50">
                            {isSaving ? <Loader2 className="animate-spin" size={16}/> : <Save size={16} />} Save & Close
                        </button>
                    </div>
                </header>
                <main className="flex-grow bg-gray-800 bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAACRJREFUOI1jZGRgZPgPyMDIyODYwIAgA0NEKq5wB2JkYWEAAEE8An1iQ28aAAAAAElFTSuQmCC')] overflow-auto">
                    <Stage
                        ref={stageRef}
                        width={stageSize.width}
                        height={stageSize.height}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseLeave}
                        onWheel={handleWheel}
                        scaleX={stageTransform.scale}
                        scaleY={stageTransform.scale}
                        x={stageTransform.x}
                        y={stageTransform.y}
                        draggable={selectedTool === 'move'}
                        onDragEnd={e => setStageTransform({...stageTransform, x: e.target.x(), y: e.target.y()})}
                        className="mx-auto my-4 shadow-2xl"
                        style={{ cursor: selectedTool === 'move' ? 'grab' : 'crosshair' }}
                    >
                        {asset && (
                            <Layer listening={false}>
                                <KonvaImage image={image} listening={false} />
                            </Layer>
                        )}
                        {layers.filter(l => !l.id.startsWith('layer-base-')).map(layer => (
                            <Layer 
                                key={layer.id} 
                                id={layer.id}
                                ref={node => node && layerRefs.current.set(layer.id, node)}
                                visible={layer.isVisible} 
                                opacity={layer.opacity}
                                filters={layer.filters}
                                {...layer.filterValues}
                            >
                                {layer.lines.map((line, i) => (
                                    <KonvaLine
                                        key={i}
                                        points={line.points}
                                        stroke={line.color}
                                        strokeWidth={line.size}
                                        opacity={line.opacity}
                                        tension={0.5}
                                        lineCap="round"
                                        lineJoin="round"
                                        globalCompositeOperation={line.tool === 'eraser' ? 'destination-out' : 'source-over'}
                                        listening={false}
                                    />
                                ))}
                                {layer.id === selectedLayerId && currentLine ? (
                                    <KonvaLine
                                        points={currentLine.points}
                                        stroke={currentLine.color}
                                        strokeWidth={currentLine.size}
                                        opacity={currentLine.opacity}
                                        tension={0.5}
                                        lineCap="round"
                                        lineJoin="round"
                                        globalCompositeOperation={currentLine.tool === 'eraser' ? 'destination-out' : 'source-over'}
                                        listening={false}
                                    />
                                ) : null}
                            </Layer>
                        ))}
                    </Stage>
                </main>
            </div>
            
            {/* Right Sidebar */}
            <div className="w-64 bg-gray-950 border-l border-gray-700 flex flex-col">
                {/* Properties */}
                <div className="p-4 border-b border-gray-700">
                    <h3 className="text-xs font-bold uppercase text-gray-500 mb-3">Tool Properties</h3>
                    {selectedTool === 'brush' && (
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs">Color</label>
                                <div className="flex items-center gap-2 mt-1">
                                    <input type="color" value={toolConfig.color} onChange={e => setToolConfig({...toolConfig, color: e.target.value})} className="p-0 w-8 h-8 bg-transparent border-none rounded"/>
                                    <input type="text" value={toolConfig.color} onChange={e => setToolConfig({...toolConfig, color: e.target.value})} className="w-full bg-gray-800 border border-gray-600 px-2 py-1 rounded-md text-xs"/>
                                </div>
                            </div>
                            <div>
                                <label>Size ({toolConfig.size}px)</label>
                                <input type="range" min="1" max="100" value={toolConfig.size} onChange={e => setToolConfig({...toolConfig, size: Number(e.target.value)})} className="w-full mt-1"/>
                            </div>
                            <div>
                                <label>Opacity ({Math.round(toolConfig.opacity * 100)}%)</label>
                                <input type="range" min="0.05" max="1" step="0.05" value={toolConfig.opacity} onChange={e => setToolConfig({...toolConfig, opacity: Number(e.target.value)})} className="w-full mt-1"/>
                            </div>
                        </div>
                    )}
                     {selectedTool === 'eraser' && (
                        <div>
                            <label>Size ({toolConfig.size}px)</label>
                            <input type="range" min="1" max="100" value={toolConfig.size} onChange={e => setToolConfig({...toolConfig, size: Number(e.target.value)})} className="w-full mt-1"/>
                        </div>
                     )}
                </div>
                 {/* Adjustments */}
                {selectedLayer && !selectedLayerId?.startsWith('layer-base-') && (
                    <div className="p-4 border-b border-gray-700">
                        <h3 className="text-xs font-bold uppercase text-gray-500 mb-3">Adjustments</h3>
                        <div className="space-y-4">
                            <div>
                                <label>Brightness ({selectedLayer.filterValues.brighten?.toFixed(2) || 0})</label>
                                <input type="range" min="-1" max="1" step="0.05" value={selectedLayer.filterValues.brighten || 0} onChange={e => handleFilterChange(Konva.Filters.Brighten, 'brighten', e.target.value === '0' ? undefined : Number(e.target.value))} className="w-full mt-1"/>
                            </div>
                             <div>
                                <label>Contrast ({selectedLayer.filterValues.contrast?.toFixed(2) || 0})</label>
                                <input type="range" min="-100" max="100" step="1" value={selectedLayer.filterValues.contrast || 0} onChange={e => handleFilterChange(Konva.Filters.Contrast, 'contrast', e.target.value === '0' ? undefined : Number(e.target.value))} className="w-full mt-1"/>
                            </div>
                             <div>
                                <label>Saturation ({selectedLayer.filterValues.saturation?.toFixed(2) || 0})</label>
                                <input type="range" min="-1" max="1" step="0.05" value={selectedLayer.filterValues.saturation || 0} onChange={e => handleFilterChange(Konva.Filters.HSL, 'saturation', e.target.value === '0' ? undefined : Number(e.target.value))} className="w-full mt-1"/>
                            </div>
                            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedLayer.filters.includes(Konva.Filters.Grayscale)} onChange={e => handleGrayscaleChange(e.target.checked)} />Grayscale</label>
                        </div>
                    </div>
                )}
                {/* Layers */}
                <div className="p-4 flex-grow flex flex-col">
                    <div className="flex justify-between items-center mb-3">
                         <h3 className="text-xs font-bold uppercase text-gray-500">Layers</h3>
                         <button onClick={addLayer} className="p-1 hover:bg-gray-700 rounded-md" title="Add Layer"><Plus size={16}/></button>
                    </div>
                    <div className="flex-grow overflow-y-auto -mr-2 pr-2 space-y-1">
                        {[...layers].reverse().map(layer => (
                            <div key={layer.id} onClick={() => setSelectedLayerId(layer.id)} className={`p-2 rounded-md cursor-pointer ${selectedLayerId === layer.id ? 'bg-indigo-900/50' : 'hover:bg-gray-800'}`}>
                                <div className="flex items-center justify-between">
                                    <span className="truncate">{layer.name}</span>
                                    <div className="flex items-center gap-1">
                                        <button onClick={e => {e.stopPropagation(); updateLayer(layer.id, { isVisible: !layer.isVisible });}} className="p-1 text-gray-400 hover:text-white">{layer.isVisible ? <Eye size={14}/> : <EyeOff size={14}/>}</button>
                                        {!layer.id.startsWith('layer-base-') && <button onClick={e => {e.stopPropagation(); deleteLayer(layer.id)}} className="p-1 text-gray-400 hover:text-red-400"><Trash2 size={14}/></button>}
                                    </div>
                                </div>
                                {!layer.id.startsWith('layer-base-') && (
                                    <div className="mt-2">
                                        <label className="text-xs text-gray-500">Opacity</label>
                                        <input type="range" min="0" max="1" step="0.01" value={layer.opacity} onChange={e => updateLayer(layer.id, {opacity: Number(e.target.value)})} className="w-full"/>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AssetEditor;
