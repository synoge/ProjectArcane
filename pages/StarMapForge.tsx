import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { StarMapData, StarSystem, StellarBody, StellarBodyType, Star, SpectralClass, AtmosphereType } from '../types';
import { Wand2, Loader2, Orbit, ZoomIn, ZoomOut, Maximize, X, Move, GitBranch, Eraser, Plus, Edit, Save } from 'lucide-react';

const SYSTEM_VIEW_THRESHOLD = 2.5;
const PLANET_LABEL_THRESHOLD = 4;
const MOON_THRESHOLD = 8;
const MOON_LABEL_THRESHOLD = 9;

const spectralClassColor: Record<SpectralClass, string> = {
    O: '#9bb0ff', B: '#aabfff', A: '#cad8ff', F: '#fbf8ff', G: '#fff4e8',
    K: '#ffddb4', M: '#ffbd6f', L: '#ff962c', T: '#ff6c00', Y: '#ff3a00',
    D: '#ffffff', NS: '#ccccff', BH: '#000000',
};

type EditorTool = 'select' | 'move' | 'add_route' | 'delete';
type TradeRouteLink = { source_system_id: string; target_system_id: string; };

function debounce<F extends (...args: any[]) => any>(func: F, waitFor: number) {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    return (...args: Parameters<F>): void => {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), waitFor);
    };
}

const EditAndDetailPanel: React.FC<{
    body: StarSystem | Star | StellarBody | null;
    factionColor?: string;
    onClose: () => void;
    onUpdate: (updates: Partial<StarSystem | Star | StellarBody>) => void;
    onAdd: (type: 'planet' | 'moon', parentId: string) => void;
}> = ({ body, factionColor, onClose, onUpdate, onAdd }) => {
    if (!body) return null;

    const isSystem = 'stars' in body;
    const isStar = 'spectral_class' in body;
    const isPlanetOrMoon = 'orbital_period_days' in body;
    const isPlanet = isPlanetOrMoon && body.type !== 'Moon';

    const handleUpdate = (field: keyof (StarSystem & Star & StellarBody), value: any) => {
        onUpdate({ [field]: value });
    };
    
    const renderSystemDetails = (system: StarSystem) => (
        <>
            <p className="text-sm text-gray-400">{system.description}</p>
            <p className="text-sm"><strong className="text-gray-400">Coordinates:</strong> ({system.x.toFixed(0)}, {system.y.toFixed(0)})</p>
            <h4 className="font-semibold text-indigo-300 mt-4 mb-2 border-t border-gray-700 pt-2">Stars ({system.stars.length})</h4>
            {system.stars.map(star => <div key={star.id} className="text-xs p-1 bg-gray-700/50 rounded">{star.name} ({star.spectral_class})</div>)}
            <h4 className="font-semibold text-indigo-300 mt-2 mb-2">Planetary Bodies ({system.planets.length})</h4>
            <div className="space-y-2 text-xs">
                {system.planets.map(p => <div key={p.id}>{p.name} ({p.type})</div>)}
            </div>
        </>
    );

    const renderStarDetails = (star: Star) => (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <span>Class:</span><span className="text-gray-300">{star.spectral_class}</span>
            <span>Mass:</span><span className="text-gray-300">{star.mass.toFixed(2)} M☉</span>
            <span>Radius:</span><span className="text-gray-300">{star.radius.toFixed(2)} R☉</span>
            <span>Luminosity:</span><span className="text-gray-300">{star.luminosity.toFixed(2)} L☉</span>
        </div>
    );

    const renderPlanetDetails = (planet: StellarBody) => (
         <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <span>Type:</span><span className="text-gray-300">{planet.type}</span>
            <span>Period:</span><span className="text-gray-300">{planet.orbital_period_days} days</span>
            <span>Radius:</span><span className="text-gray-300">{planet.radius.toFixed(2)} R🜨</span>
            <span>Gravity:</span><span className="text-gray-300">{planet.gravity.toFixed(2)} G</span>
            <span>Atmosphere:</span><span className="text-gray-300">{planet.atmosphere_type}</span>
            <span>Water:</span><span className="text-gray-300">{planet.has_surface_water ? 'Yes' : 'No'}</span>
            <span>Rings:</span><span className="text-gray-300">{planet.has_rings ? 'Yes' : 'No'}</span>
            <div className="col-span-2 mt-2 pt-2 border-t border-gray-700">
                <p className="text-gray-400">{planet.description}</p>
            </div>
        </div>
    );
    
     const renderEditor = () => (
         <div className="p-4 overflow-y-auto space-y-3 text-sm">
             <label>Name</label><input type="text" value={body.name} onChange={e => handleUpdate('name', e.target.value)} className="w-full bg-gray-700 p-1 rounded-md" />
             
             {isSystem && <><label>Description</label><textarea value={(body as StarSystem).description} onChange={e => handleUpdate('description', e.target.value)} rows={3} className="w-full bg-gray-700 p-1 rounded-md" /></>}
             
             {isStar && <>
                <label>Spectral Class</label><input value={(body as Star).spectral_class} onChange={e => handleUpdate('spectral_class', e.target.value)} className="w-full bg-gray-700 p-1 rounded-md" />
                <label>Mass (M☉)</label><input type="number" step="0.1" value={(body as Star).mass} onChange={e => handleUpdate('mass', Number(e.target.value))} className="w-full bg-gray-700 p-1 rounded-md" />
                <label>Radius (R☉)</label><input type="number" step="0.1" value={(body as Star).radius} onChange={e => handleUpdate('radius', Number(e.target.value))} className="w-full bg-gray-700 p-1 rounded-md" />
                <label>Luminosity (L☉)</label><input type="number" step="0.1" value={(body as Star).luminosity} onChange={e => handleUpdate('luminosity', Number(e.target.value))} className="w-full bg-gray-700 p-1 rounded-md" />
             </>}
             
             {isPlanetOrMoon && <>
                 <label>Type</label>
                 <select value={(body as StellarBody).type} onChange={e => handleUpdate('type', e.target.value)} className="w-full bg-gray-700 p-1 rounded-md">
                    {(['Terrestrial', 'Gas Giant', 'Ice Giant', 'Dwarf Planet', 'Asteroid Belt', 'Moon'] as StellarBodyType[]).map(t => <option key={t} value={t}>{t}</option>)}
                 </select>
                 <label>Orbital Period (days)</label><input type="number" value={(body as StellarBody).orbital_period_days} onChange={e => handleUpdate('orbital_period_days', Number(e.target.value))} className="w-full bg-gray-700 p-1 rounded-md" />
                 <label>Radius (R🜨)</label><input type="number" step="0.1" value={(body as StellarBody).radius} onChange={e => handleUpdate('radius', Number(e.target.value))} className="w-full bg-gray-700 p-1 rounded-md" />
                 <label>Description</label><textarea value={(body as StellarBody).description} onChange={e => handleUpdate('description', e.target.value)} rows={3} className="w-full bg-gray-700 p-1 rounded-md" />
                 
                 {isPlanet && <button onClick={() => onAdd('moon', body.id)} className="w-full text-xs bg-indigo-800 p-1 mt-2 rounded">Add Moon</button>}
             </>}
             {isSystem && <button onClick={() => onAdd('planet', body.id)} className="w-full text-xs bg-indigo-800 p-1 mt-2 rounded">Add Planet</button>}
         </div>
     );

    const [isEditing, setIsEditing] = useState(false);

    return (
        <div className="absolute top-4 right-4 w-96 bg-gray-800/80 backdrop-blur-sm border border-gray-600 rounded-lg shadow-lg flex flex-col max-h-[calc(100vh-2rem)] z-10">
            <header className="flex justify-between items-center p-3 border-b border-gray-700 flex-shrink-0" style={{backgroundColor: factionColor || 'transparent'}}>
                <h3 className="text-lg font-bold text-white truncate">{body.name}</h3>
                <div className="flex items-center gap-2">
                    <button onClick={() => setIsEditing(!isEditing)} className="p-1.5 rounded-md hover:bg-gray-700/50" title={isEditing ? 'View Details' : 'Edit'}>
                        {isEditing ? <X size={16} /> : <Edit size={16} />}
                    </button>
                    <button onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-700/50" title="Close">
                        <X size={16} />
                    </button>
                </div>
            </header>
            
            {isEditing ? (
                renderEditor()
            ) : (
                <div className="p-4 overflow-y-auto">
                    {isSystem && renderSystemDetails(body as StarSystem)}
                    {isStar && renderStarDetails(body as Star)}
                    {isPlanetOrMoon && renderPlanetDetails(body as StellarBody)}
                </div>
            )}
        </div>
    );
};


const StarMapForge: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [starMapData, setStarMapData] = useState<StarMapData | null>(null);
    const [selectedBody, setSelectedBody] = useState<StarSystem | Star | StellarBody | null>(null);
    const [editorTool, setEditorTool] = useState<EditorTool>('select');
    const [routeStartNode, setRouteStartNode] = useState<StarSystem | null>(null);
    
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
    
    // Config state
    const [sectorName, setSectorName] = useState('Known Expanse');
    const [density, setDensity] = useState('Average');
    const [numFactions, setNumFactions] = useState(3);

    const isLoading = tasks.some(t => t.name.startsWith('Generating Star Map') && t.status === 'running');
    const isSaving = tasks.some(t => t.name === 'Saving Star Map' && t.status === 'running');

    const loadData = useCallback(async () => {
        if (!currentProject) return;
        const data = await dbService.getStarMap(currentProject.id);
        setStarMapData(data);
    }, [currentProject]);

    useEffect(() => {
        if (containerRef.current) {
            const resizeObserver = new ResizeObserver(entries => {
                if (entries[0]) {
                    const { width, height } = entries[0].contentRect;
                    setDimensions({ width, height });
                }
            });
            resizeObserver.observe(containerRef.current);
            return () => resizeObserver.disconnect();
        }
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const saveData = useCallback((data: StarMapData) => {
        if (!isSaving && currentProject) {
            runTask('Saving Star Map', () => dbService.saveStarMap({ ...data, sector_name: currentProject.id }));
        }
    }, [runTask, isSaving, currentProject]);
    
    const debouncedSave = useRef(debounce((data: StarMapData) => saveData(data), 2000)).current;

    const handleGenerate = useCallback(() => {
        setStarMapData(null);
        const logic = () => api.generators.generateStarMap(sectorName, density, numFactions);
        runTask(`Generating Star Map for ${sectorName}`, logic, (data) => {
            setStarMapData(data);
            saveData(data);
        });
    }, [sectorName, density, numFactions, runTask, saveData]);

    const updateBody = (updates: Partial<StarSystem | Star | StellarBody>) => {
        if (!starMapData || !selectedBody) return;
        
        let newSystems = [...starMapData.systems];
        const systemIndex = newSystems.findIndex(sys => 
            sys.id === selectedBody.id || 
            sys.stars.some(s => s.id === selectedBody.id) || 
            sys.planets.some(p => p.id === selectedBody.id || p.moons?.some(m => m.id === selectedBody.id))
        );
        if(systemIndex === -1) return;

        let systemToUpdate = { ...newSystems[systemIndex] };

        if ('stars' in selectedBody) { // It's a system
            systemToUpdate = { ...systemToUpdate, ...updates };
        } else if ('spectral_class' in selectedBody) { // It's a star
            systemToUpdate.stars = systemToUpdate.stars.map(s => s.id === selectedBody.id ? { ...s, ...updates } : s);
        } else { // It's a planet or moon
            systemToUpdate.planets = systemToUpdate.planets.map(p => {
                if (p.id === selectedBody.id) return { ...p, ...updates };
                if (p.moons?.some(m => m.id === selectedBody.id)) {
                    return { ...p, moons: p.moons.map(m => m.id === selectedBody.id ? { ...m, ...updates } : m) };
                }
                return p;
            });
        }
        
        newSystems[systemIndex] = systemToUpdate;
        const newData = { ...starMapData, systems: newSystems };
        setStarMapData(newData);
        setSelectedBody(prev => prev ? ({...prev, ...updates}) : null);
        debouncedSave(newData);
    };

    const addBody = (type: 'planet' | 'moon', parentId: string) => {
        // Implementation for manual addition can be added here
    };

    const handleDelete = () => {
        if (!starMapData || !selectedBody) return;
        let newMapData = { ...starMapData };
        if ('stars' in selectedBody) { // System
            newMapData.systems = newMapData.systems.filter(s => s.id !== selectedBody.id);
            newMapData.trade_routes = newMapData.trade_routes.filter(r => r.source_system_id !== selectedBody.id && r.target_system_id !== selectedBody.id);
        } // Add logic for other body types
        setStarMapData(newMapData);
        setSelectedBody(null);
        saveData(newMapData);
    };

    const handleToolChange = (tool: EditorTool) => {
        setEditorTool(tool);
        setRouteStartNode(null);
    };
    
    const handleZoom = (direction: 'in' | 'out' | 'reset') => {
        const svg = d3.select(svgRef.current);
        if (svg.empty() || !zoomRef.current) return;
        
        if (direction === 'in') svg.transition().duration(250).call(zoomRef.current.scaleBy, 1.2);
        if (direction === 'out') svg.transition().duration(250).call(zoomRef.current.scaleBy, 0.8);
        if (direction === 'reset') svg.transition().duration(250).call(zoomRef.current.transform, d3.zoomIdentity);
    };

    useEffect(() => {
        if (!svgRef.current || !starMapData || dimensions.width === 0) {
            d3.select(svgRef.current).selectAll("*").remove();
            return;
        }

        const svg = d3.select(svgRef.current);
        svg.selectAll("*").remove();

        const g = svg.append("g");
        const factionMap = new Map<string, { id: string; name: string; color: string; }>(starMapData.factions.map(f => [f.id, f]));
        
        // Filter out routes that point to non-existent systems to prevent crashes
        const valid_routes = starMapData.trade_routes.filter(r => 
            starMapData.systems.find(s => s.id === r.source_system_id) && 
            starMapData.systems.find(s => s.id === r.target_system_id)
        );

        const routes = g.append("g").attr("class", "routes");
        routes.selectAll("line")
            .data(valid_routes)
            .join("line")
            .attr("x1", (d: TradeRouteLink) => starMapData.systems.find(s => s.id === d.source_system_id)!.x)
            .attr("y1", (d: TradeRouteLink) => starMapData.systems.find(s => s.id === d.source_system_id)!.y)
            .attr("x2", (d: TradeRouteLink) => starMapData.systems.find(s => s.id === d.target_system_id)!.x)
            .attr("y2", (d: TradeRouteLink) => starMapData.systems.find(s => s.id === d.target_system_id)!.y)
            .attr("stroke", "#4b5563")
            .attr("stroke-width", 1)
            .attr("stroke-dasharray", "4 2");

        const systems = g.append("g").attr("class", "systems");
        const systemNodes = systems.selectAll<SVGGElement, StarSystem>("g")
            .data(starMapData.systems)
            .join("g")
            .attr("transform", (d: StarSystem) => `translate(${d.x}, ${d.y})`)
            .on('click', (event, d: StarSystem) => {
                event.stopPropagation();
                if (editorTool === 'add_route') {
                    if (!routeStartNode) {
                        setRouteStartNode(d);
                    } else {
                        // Logic to add route and reset
                    }
                } else {
                    setSelectedBody(d);
                }
            });

        systemNodes.append("circle")
            .attr("r", 5)
            .attr("fill", (d: StarSystem) => (factionMap.get(d.faction_id)?.color || '#9ca3af'))
            .attr("stroke", (d: StarSystem) => d.id === selectedBody?.id ? "#fff" : "#000")
            .attr("stroke-width", 1.5);
        
        systemNodes.append("text")
            .text((d: StarSystem) => d.name)
            .attr("x", 10)
            .attr("y", 4)
            .attr("fill", "#d1d5db")
            .attr("font-size", "10px")
            .attr("paint-order", "stroke")
            .attr("stroke", "#111827")
            .attr("stroke-width", "3px");

        const zoomed = (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
            g.attr("transform", event.transform.toString());
        };

        const zoom = d3.zoom<SVGSVGElement, unknown>()
            .scaleExtent([0.1, 10])
            .on("zoom", zoomed);
            
        svg.call(zoom);
        zoomRef.current = zoom;

    }, [starMapData, dimensions, selectedBody, editorTool, routeStartNode]);

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Generation Parameters</h3>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Sector Name</label>
                        <input type="text" value={sectorName} onChange={e => setSectorName(e.target.value)} className="w-full bg-gray-700 p-2 rounded-md"/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">System Density</label>
                        <select value={density} onChange={e => setDensity(e.target.value)} className="w-full bg-gray-700 p-2 rounded-md">
                            <option>Sparse</option>
                            <option>Average</option>
                            <option>Dense</option>
                        </select>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Number of Factions: {numFactions}</label>
                        <input type="range" min="1" max="8" value={numFactions} onChange={e => setNumFactions(Number(e.target.value))} className="w-full"/>
                    </div>
                </div>
                 <button onClick={handleGenerate} disabled={isLoading} className="mt-4 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate New Map
                </button>
            </div>
            <div className="flex-grow flex flex-col overflow-hidden relative">
                <div ref={containerRef} className="flex-grow bg-gray-900/70 rounded-xl border border-gray-700/50 overflow-hidden relative">
                    {!starMapData && !isLoading && (
                        <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
                            <Orbit size={48} className="mb-4" />
                            <p>Generate a star map to begin exploring.</p>
                        </div>
                    )}
                    <svg ref={svgRef} className="w-full h-full block" />
                     <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                        <button onClick={() => handleZoom('in')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><ZoomIn size={16}/></button>
                        <button onClick={() => handleZoom('out')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><ZoomOut size={16}/></button>
                        <button onClick={() => handleZoom('reset')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><Maximize size={16}/></button>
                    </div>
                </div>
                 {selectedBody && (
                    <EditAndDetailPanel 
                        body={selectedBody} 
                        onClose={() => setSelectedBody(null)}
                        onUpdate={updateBody}
                        onAdd={addBody}
                        factionColor={starMapData?.factions.find(f => f.id === (selectedBody as StarSystem).faction_id)?.color}
                    />
                )}
            </div>
        </div>
    );
};
export default StarMapForge;
