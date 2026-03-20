


import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { FamilyTreeData, FamilyTreeNode } from '../types';
import { Users, Loader2, HelpCircle, UserPlus, Save, Trash2, Upload, Link as LinkIcon, UserX, UserCheck, X, Edit, Plus, Users2, Image as ImageIcon, ZoomIn, ZoomOut, Maximize, Save as SaveIcon, RefreshCcw } from 'lucide-react';
import { debounce } from '../utils/helpers';
import HelpModal from '../components/HelpModal';

const EditPanel: React.FC<{
    selectedNode: FamilyTreeNode | null;
    onUpdate: (id: string, updates: Partial<FamilyTreeNode>) => void;
    onAddPerson: () => void;
    onAddRelative: (type: 'parent' | 'partner' | 'child') => void;
    onDelete: (nodeId: string) => void;
}> = ({ selectedNode, onUpdate, onAddPerson, onAddRelative, onDelete }) => {
    const [activeTab, setActiveTab] = useState<'PERSONAL' | 'BIOGRAPHY' | 'IMAGE'>('PERSONAL');

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!selectedNode) return;
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                onUpdate(selectedNode.id, { imageUrl: reader.result as string });
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="w-96 flex-shrink-0 bg-gray-800/80 border-r border-gray-700/50 p-4 flex flex-col">
            <div className="border-b border-gray-700 mb-4">
                <nav className="flex -mb-px">
                    <button onClick={() => setActiveTab('PERSONAL')} className={`py-2 px-4 text-sm font-medium ${activeTab === 'PERSONAL' ? 'border-b-2 border-indigo-400 text-indigo-300' : 'text-gray-400'}`}>PERSONAL</button>
                    <button onClick={() => setActiveTab('BIOGRAPHY')} className={`py-2 px-4 text-sm font-medium ${activeTab === 'BIOGRAPHY' ? 'border-b-2 border-indigo-400 text-indigo-300' : 'text-gray-400'}`} disabled={!selectedNode}>BIOGRAPHY</button>
                    <button onClick={() => setActiveTab('IMAGE')} className={`py-2 px-4 text-sm font-medium ${activeTab === 'IMAGE' ? 'border-b-2 border-indigo-400 text-indigo-300' : 'text-gray-400'}`} disabled={!selectedNode}>IMAGE</button>
                </nav>
            </div>

            <div className="overflow-y-auto flex-grow pr-2">
                {!selectedNode && (
                     <div className="text-center text-gray-500 pt-10">
                        <p>Select a person to edit their details, or add a new person to the tree.</p>
                        <button onClick={onAddPerson} className="mt-4 w-full flex items-center justify-center gap-2 bg-indigo-600 text-white font-semibold p-2 rounded-md hover:bg-indigo-500">
                            <Plus size={16} /> Add New Person
                        </button>
                    </div>
                )}
                {selectedNode && (
                    <>
                        {activeTab === 'PERSONAL' && (
                            <div className="space-y-3">
                                <input value={selectedNode.firstName} onChange={e => onUpdate(selectedNode.id, { firstName: e.target.value })} placeholder="First Name" className="w-full bg-gray-700 p-2 rounded-md" />
                                <input value={selectedNode.surnameNow || ''} onChange={e => onUpdate(selectedNode.id, { surnameNow: e.target.value })} placeholder="Surname Now" className="w-full bg-gray-700 p-2 rounded-md" />
                                <input value={selectedNode.surnameAtBirth || ''} onChange={e => onUpdate(selectedNode.id, { surnameAtBirth: e.target.value })} placeholder="Surname at Birth" className="w-full bg-gray-700 p-2 rounded-md" />
                                <select value={selectedNode.gender || 'unknown'} onChange={e => onUpdate(selectedNode.id, { gender: e.target.value as any })} className="w-full bg-gray-700 p-2 rounded-md">
                                    <option value="unknown">Unknown</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="other">Other</option>
                                </select>
                                <input value={selectedNode.birthDate || ''} onChange={e => onUpdate(selectedNode.id, { birthDate: e.target.value })} placeholder="Date of Birth" className="w-full bg-gray-700 p-2 rounded-md" />
                                <input value={selectedNode.deathDate || ''} onChange={e => onUpdate(selectedNode.id, { deathDate: e.target.value })} placeholder="Date of Death" className="w-full bg-gray-700 p-2 rounded-md" />
                            </div>
                        )}
                        {activeTab === 'BIOGRAPHY' && (
                            <textarea value={selectedNode.biography || ''} onChange={e => onUpdate(selectedNode.id, { biography: e.target.value })} placeholder="Biography..." rows={15} className="w-full bg-gray-700 p-2 rounded-md"/>
                        )}
                         {activeTab === 'IMAGE' && (
                            <div className="text-center">
                                <label className="cursor-pointer">
                                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                                    <div className="w-48 h-48 mx-auto bg-gray-700 rounded-md flex items-center justify-center border-2 border-dashed border-gray-500 hover:border-indigo-400">
                                        {selectedNode.imageUrl ? <img src={selectedNode.imageUrl} className="w-full h-full object-cover rounded-md" /> : <ImageIcon size={48} className="text-gray-400"/>}
                                    </div>
                                    <p className="text-xs text-gray-500 mt-2">Click to upload an image</p>
                                </label>
                            </div>
                        )}
                    </>
                )}
            </div>

            {selectedNode && (
                <div className="mt-4 pt-4 border-t border-gray-700 space-y-2 flex-shrink-0">
                    <button onClick={() => onAddRelative('parent')} className="w-full bg-gray-700 p-2 rounded-md hover:bg-gray-600 text-sm">Add Parents</button>
                    <button onClick={() => onAddRelative('partner')} className="w-full bg-gray-700 p-2 rounded-md hover:bg-gray-600 text-sm">Add Partner</button>
                    <button onClick={() => onAddRelative('child')} className="w-full bg-gray-700 p-2 rounded-md hover:bg-gray-600 text-sm">Add Child</button>
                    <button onClick={() => onDelete(selectedNode.id)} className="w-full bg-red-900/50 text-red-300 p-2 rounded-md hover:bg-red-800/50 text-sm">Delete Person</button>
                </div>
            )}
        </div>
    );
};


const FamilyTreeVisualizer: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [treeData, setTreeData] = useState<FamilyTreeData | null>(null);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

    const isLoading = tasks.some(t => t.name === 'Generating Family Tree' && t.status === 'running');
    const isSaving = tasks.some(t => t.name === 'Saving Family Tree' && t.status === 'running');

    const loadData = useCallback(async () => {
        if (!currentProject) return;
        const data = await dbService.getFamilyTree(currentProject.id);
        setTreeData(data || { id: currentProject.id, projectId: currentProject.id, nodes: [] });
    }, [currentProject]);

    useEffect(() => { loadData(); }, [loadData]);

    const saveData = useCallback((data: FamilyTreeData) => {
        if (!isSaving) {
            runTask('Saving Family Tree', () => dbService.saveFamilyTree(data));
        }
    }, [runTask, isSaving]);

    const handleGenerate = useCallback(async () => {
        if (!currentProject) return;
        const allLore = await dbService.getLoreForProject(currentProject.id);
        runTask('Generating Family Tree', () => api.graph.generateFamilyTreeData(allLore, currentProject.id), (data) => {
            setTreeData(data);
            saveData(data);
        });
    }, [currentProject, runTask, saveData]);

    const handleAddPerson = () => {
        if (!treeData) return;
        const newNode: FamilyTreeNode = {
            id: `person-${Date.now()}`,
            firstName: 'New Person',
            gender: 'unknown',
            parentIds: [], partnerIds: [], childrenIds: []
        };
        const newData = { ...treeData, nodes: [...treeData.nodes, newNode] };
        setTreeData(newData);
        saveData(newData);
        setSelectedNodeId(newNode.id);
    };
    
    const handleAddRelative = (type: 'parent' | 'partner' | 'child') => {
        if (!selectedNodeId || !treeData) return;
    
        let newNodes = [...treeData.nodes];
        let newSelectedId = selectedNodeId;
        const now = Date.now();
        const selectedNode = treeData.nodes.find(n => n.id === selectedNodeId);
    
        if (!selectedNode) return;
    
        if (type === 'parent') {
            const newParent1: FamilyTreeNode = { id: `person-${now}`, firstName: 'New Parent', gender: 'unknown', parentIds: [], partnerIds: [`person-${now + 1}`], childrenIds: [selectedNodeId] };
            const newParent2: FamilyTreeNode = { id: `person-${now + 1}`, firstName: 'New Parent', gender: 'unknown', parentIds: [], partnerIds: [newParent1.id], childrenIds: [selectedNodeId] };
            
            newNodes.push(newParent1, newParent2);
            
            newNodes = newNodes.map(n => {
                if (n.id === selectedNodeId) {
                    return { ...n, parentIds: [...n.parentIds, newParent1.id, newParent2.id] };
                }
                return n;
            });
            newSelectedId = newParent1.id;
    
        } else if (type === 'partner') {
            const newPartner: FamilyTreeNode = { id: `person-${now}`, firstName: 'New Partner', gender: 'unknown', parentIds: [], partnerIds: [selectedNodeId], childrenIds: [] };
            
            newNodes.push(newPartner);
            
            newNodes = newNodes.map(n => {
                if (n.id === selectedNodeId) {
                    return { ...n, partnerIds: [...n.partnerIds, newPartner.id] };
                }
                return n;
            });
            newSelectedId = newPartner.id;
    
        } else if (type === 'child') {
            const parentIds = [selectedNodeId, ...selectedNode.partnerIds];
            const newChild: FamilyTreeNode = { id: `person-${now}`, firstName: 'New Child', gender: 'unknown', parentIds, partnerIds: [], childrenIds: [] };
    
            newNodes.push(newChild);
    
            newNodes = newNodes.map(n => {
                if (parentIds.includes(n.id)) {
                    return { ...n, childrenIds: [...n.childrenIds, newChild.id] };
                }
                return n;
            });
            newSelectedId = newChild.id;
        }
    
        const newData = { ...treeData, nodes: newNodes };
        setTreeData(newData);
        saveData(newData);
        setSelectedNodeId(newSelectedId);
    };
    
    const debouncedSave = useRef(
        debounce((data: FamilyTreeData) => saveData(data), 1500)
    ).current;

    const updateNode = (id: string, updates: Partial<FamilyTreeNode>) => {
        if (!treeData) return;
        const newData = { ...treeData, nodes: treeData.nodes.map(n => n.id === id ? { ...n, ...updates } : n) };
        setTreeData(newData);
        debouncedSave(newData);
    };
    
    const deleteNode = (nodeId: string) => {
        if (!treeData || !window.confirm("Are you sure you want to delete this person and all their direct connections? This cannot be undone.")) return;
        const newNodes = treeData.nodes
            .filter(n => n.id !== nodeId)
            .map(n => ({
                ...n,
                partnerIds: n.partnerIds.filter(id => id !== nodeId),
                childrenIds: n.childrenIds.filter(id => id !== nodeId),
                parentIds: n.parentIds.filter(id => id !== nodeId),
            }));
        const newData = { ...treeData, nodes: newNodes };
        setTreeData(newData);
        saveData(newData);
        setSelectedNodeId(null);
    };

    const handleZoom = (direction: 'in' | 'out' | 'reset') => {
        const svg = d3.select(svgRef.current);
        if (svg.empty() || !zoomRef.current) return;
        
        if (direction === 'in') svg.transition().duration(250).call(zoomRef.current.scaleBy, 1.2);
        if (direction === 'out') svg.transition().duration(250).call(zoomRef.current.scaleBy, 0.8);
        if (direction === 'reset') svg.transition().duration(250).call(zoomRef.current.transform, d3.zoomIdentity);
    };

    useEffect(() => {
        const svgElement = svgRef.current;
        if (!svgElement || !treeData || treeData.nodes.length === 0) {
            d3.select(svgElement).select('g').remove();
            return;
        }

        const personNodes: (FamilyTreeNode & d3.SimulationNodeDatum)[] = JSON.parse(JSON.stringify(treeData.nodes));
        const nodeMap = new Map<string, FamilyTreeNode>(personNodes.map((n) => [n.id, n]));

        const allNodeIds = new Set(personNodes.map(n => n.id));
        personNodes.forEach(n => {
            n.parentIds = n.parentIds.filter(id => allNodeIds.has(id));
            n.partnerIds = n.partnerIds.filter(id => allNodeIds.has(id));
            n.childrenIds = n.childrenIds.filter(id => allNodeIds.has(id));
        });

        const familyLinks: {source: string, target: string}[] = [];
        const partnerLinks: {source: string, target: string}[] = [];
        
        personNodes.forEach(node => {
            node.parentIds.forEach(parentId => {
                familyLinks.push({ source: parentId, target: node.id });
            });
            node.partnerIds.forEach(partnerId => {
                if (node.id < partnerId) { 
                    partnerLinks.push({ source: node.id, target: partnerId });
                }
            });
        });
        
        const links = [...familyLinks, ...partnerLinks];

        const svg = d3.select(svgElement);
        let g = svg.select<SVGGElement>('g.content');
        if (g.empty()) {
            g = svg.append('g').attr('class', 'content');
        } else {
            g.selectAll('*').remove();
        }

        const { width, height } = svgElement.getBoundingClientRect();
        
        const simulation = d3.forceSimulation(personNodes)
            .force('link', d3.forceLink(links).id((d: any) => d.id)
                .distance(d => (d as any).source.partnerIds.includes((d as any).target.id) ? 180 : 120)
                .strength(1))
            .force('charge', d3.forceManyBody().strength(-800))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius(80));

        const link = g.append("g")
            .selectAll("line")
            .data(links)
            .join("line")
            .attr("stroke", d => partnerLinks.includes(d as any) ? "#6b7280" : "#4b5563")
            .attr("stroke-width", d => partnerLinks.includes(d as any) ? 3 : 1.5);

        const node = g.append("g")
            .selectAll("g")
            .data(personNodes)
            .join("g")
            .on('click', (event, d) => setSelectedNodeId(d.id))
            .call(d3.drag<any, any>().on("start", dragstarted).on("drag", dragged).on("end", dragended));

        node.append("circle")
            .attr("r", 40)
            .attr("fill", "#1f2937")
            .attr("stroke", d => d.id === selectedNodeId ? "#818cf8" : (d.gender === 'male' ? '#3b82f6' : d.gender === 'female' ? '#ec4899' : '#a855f7'))
            .attr("stroke-width", 3);
            
        node.append("clipPath")
            .attr("id", d => `clip-${d.id}`)
            .append("circle")
            .attr("r", 38);

        node.append("image")
            .attr("xlink:href", d => d.imageUrl || '')
            .attr("x", -38)
            .attr("y", -38)
            .attr("width", 76)
            .attr("height", 76)
            .attr("clip-path", d => `url(#clip-${d.id})`);
            
        node.append("text")
            .text(d => d.firstName)
            .attr("y", 55)
            .attr("text-anchor", "middle")
            .attr("fill", "#e5e7eb")
            .attr("font-size", "12px")
            .attr("paint-order", "stroke")
            .attr("stroke", "#111827")
            .attr("stroke-width", "3px");

        simulation.on('tick', () => {
            link
                .attr('x1', (d: any) => d.source.x)
                .attr('y1', (d: any) => d.source.y)
                .attr('x2', (d: any) => d.target.x)
                .attr('y2', (d: any) => d.target.y);

            node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
        });

        const zoom = d3.zoom<SVGSVGElement, unknown>().on('zoom', (event) => {
            g.attr('transform', event.transform);
        });
        svg.call(zoom);
        zoomRef.current = zoom;
        
        function dragstarted(event: any, d: any) { if (!event.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; }
        function dragged(event: any, d: any) { d.fx = event.x; d.fy = event.y; }
        function dragended(event: any, d: any) { if (!event.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; }
    }, [treeData, selectedNodeId]);

    return (
        <div className="h-full flex flex-col">
            {isHelpOpen && <HelpModal contentKey="FAMILY_TREE_VISUALIZER" onClose={() => setIsHelpOpen(false)} />}
            <header className="p-8 pb-4 flex-shrink-0 flex justify-between items-start">
                <div>
                    <h1 className="text-4xl font-extrabold text-white tracking-tight">Family Tree Visualizer</h1>
                    <p className="mt-2 text-lg text-gray-400">Generate and edit genealogical webs for your characters.</p>
                </div>
                <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full"><HelpCircle /></button>
            </header>
            <div className="flex-grow flex overflow-hidden px-8 pb-8">
                <EditPanel 
                    selectedNode={treeData?.nodes.find(n => n.id === selectedNodeId) || null}
                    onUpdate={updateNode}
                    onAddPerson={handleAddPerson}
                    onAddRelative={handleAddRelative}
                    onDelete={deleteNode}
                />
                <div className="flex-grow flex flex-col pl-6">
                    <div className="flex-shrink-0 mb-4 flex items-center gap-4">
                        <button onClick={handleGenerate} disabled={isLoading} className="flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                            {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Users2 className="h-5 w-5 mr-2" />}
                            Generate with AI
                        </button>
                         <button onClick={() => saveData(treeData!)} disabled={isSaving || !treeData} className="flex items-center justify-center bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-500 disabled:bg-gray-800">
                            {isSaving ? <Loader2 className="animate-spin mr-2" /> : <SaveIcon className="h-5 w-5 mr-2" />}
                            Save Now
                        </button>
                    </div>
                    <div ref={containerRef} className="flex-grow w-full bg-gray-900/70 rounded-xl border border-gray-700/50 overflow-hidden relative">
                         {treeData?.nodes.length === 0 && !isLoading && (
                            <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
                                <Users size={48} className="mb-4" />
                                <p>Generate a family tree with AI or add the first person manually.</p>
                            </div>
                        )}
                        <svg ref={svgRef} className="w-full h-full block" />
                         <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                            <button onClick={() => handleZoom('in')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><ZoomIn size={16}/></button>
                            <button onClick={() => handleZoom('out')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><ZoomOut size={16}/></button>
                            <button onClick={() => handleZoom('reset')} className="p-2 bg-gray-800/80 rounded-md hover:bg-gray-700"><Maximize size={16}/></button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FamilyTreeVisualizer;
