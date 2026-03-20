
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import type { SimulationNodeDatum, Simulation, D3DragEvent } from 'd3';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { GraphNode, GraphLink, DocType, LoreEntity } from '../types';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import HelpModal from '../components/HelpModal';
import { Icon } from '../components/Icon';


const sentimentColor = {
  Positive: '#4ade80', // green-400
  Negative: '#f87171', // red-400
  Neutral: '#9ca3af', // gray-400
};

const nodeColor = {
  [DocType.CHARACTER]: '#60a5fa', // blue-400
  [DocType.FACTION]: '#c084fc', // purple-400
  [DocType.LOCATION]: '#fb923c', // orange-400
  [DocType.EVENT]: '#2dd4bf', // teal-400
  [DocType.DOCUMENT]: '#9ca3af', // gray-400
};

const Graph: React.FC<{ 
    nodes: GraphNode[]; 
    links: GraphLink[]; 
    width: number; 
    height: number; 
    selectedNode: GraphNode | null;
    setSelectedNode: (node: GraphNode | null) => void;
    svgRef: React.RefObject<SVGSVGElement>;
}> = ({ nodes, links, width, height, selectedNode, setSelectedNode, svgRef }) => {
  
  useEffect(() => {
    if (!svgRef.current || !nodes.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous graph

    const g = svg.append("g");

    const simulation = d3.forceSimulation(nodes as SimulationNodeDatum[])
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2));

    const link = g.append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", d => sentimentColor[d.sentiment])
      .attr("stroke-width", 2);

    const node = g.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .call(drag(simulation) as any)
      .on('click', (event, d) => {
        event.stopPropagation();
        setSelectedNode(d === selectedNode ? null : d as GraphNode);
    });

    node.append("circle")
      .attr("r", 12)
      .attr("fill", d => nodeColor[d.type] || '#9ca3af')
      .attr("stroke", "#111827")
      .attr("stroke-width", 2);

    node.append("text")
      .text(d => d.name)
      .attr("x", 18)
      .attr("y", 5)
      .attr("fill", "#e5e7eb")
      .attr("font-size", "12px")
      .style('pointer-events', 'none');

    node.append("title")
      .text(d => `${d.type}: ${d.name}`);

    // Highlighting logic
    if (selectedNode) {
        const connectedNodeIds = new Set([selectedNode.id]);
        links.forEach(link => {
            if (String((link.source as any).id) === selectedNode.id) connectedNodeIds.add(String((link.target as any).id));
            if (String((link.target as any).id) === selectedNode.id) connectedNodeIds.add(String((link.source as any).id));
        });

        node.attr('opacity', d => connectedNodeIds.has((d as any).id) ? 1 : 0.15);
        link.attr('stroke-opacity', d => (String((d.source as any).id) === selectedNode.id || String((d.target as any).id) === selectedNode.id) ? 1 : 0.1);
    } else {
        node.attr('opacity', 1);
        link.attr('stroke-opacity', 0.6);
    }
    
    simulation.on("tick", () => {
      link
        .attr("x1", d => (d.source as any).x)
        .attr("y1", d => (d.source as any).y)
        .attr("x2", d => (d.target as any).x)
        .attr("y2", d => (d.target as any).y);

      node.attr("transform", d => `translate(${(d as any).x},${(d as any).y})`);
    });

    // Zoom functionality
    const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', (event) => {
            g.attr('transform', event.transform);
        });
    
    svg.call(zoomBehavior as any);

    svg.on('click', (event) => {
        if (event.target === svg.node()) {
            setSelectedNode(null);
        }
    });

    function drag(simulation: Simulation<SimulationNodeDatum, undefined>) {
        function dragstarted(event: D3DragEvent<Element, any, any>, d: GraphNode & SimulationNodeDatum) {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
        }
        function dragged(event: D3DragEvent<Element, any, any>, d: GraphNode & SimulationNodeDatum) {
            d.fx = event.x;
            d.fy = event.y;
        }
        function dragended(event: D3DragEvent<Element, any, any>, d: GraphNode & SimulationNodeDatum) {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
        }
        return d3.drag().on("start", dragstarted).on("drag", dragged).on("end", dragended);
    }

  }, [nodes, links, width, height, selectedNode, setSelectedNode, svgRef]);

  return <svg ref={svgRef} width={width} height={height}></svg>;
};

const NodeDetailPanel: React.FC<{
    node: LoreEntity, 
    onClose: () => void, 
    onUpdate: (id: string, updates: Partial<LoreEntity>) => void 
}> = ({ node, onClose, onUpdate }) => {
    const [tags, setTags] = useState(node.tags?.join(', ') || '');
    const [notes, setNotes] = useState(node.notes || '');

    useEffect(() => {
        setTags(node.tags?.join(', ') || '');
        setNotes(node.notes || '');
    }, [node]);

    useEffect(() => {
        const handler = setTimeout(() => {
            const newTags = tags.split(',').map(t => t.trim()).filter(Boolean);
            if (JSON.stringify(newTags) !== JSON.stringify(node.tags || []) || notes !== (node.notes || '')) {
                onUpdate(node.id, {
                    tags: newTags,
                    notes
                });
            }
        }, 1000); // Debounce saves
        return () => clearTimeout(handler);
    }, [tags, notes, node.id, node.tags, node.notes, onUpdate]);

    const getIcon = (type: DocType) => {
      switch(type) {
          case DocType.CHARACTER: return <Icon name="user" className="h-5 w-5 mr-2" />;
          case DocType.FACTION: return <Icon name="swords" className="h-5 w-5 mr-2" />;
          case DocType.LOCATION: return <Icon name="building2" className="h-5 w-5 mr-2" />;
          default: return null;
      }
    };
    
    return (
        <div className="absolute top-24 right-8 w-96 bg-gray-950/90 backdrop-blur-sm border border-gray-700 rounded-lg shadow-lg flex flex-col max-h-[calc(100%-7rem)] transition-opacity duration-300 animate-fade-in">
          <header className="flex justify-between items-center p-4 border-b border-gray-700 flex-shrink-0">
            <div className="flex items-center text-lg font-bold text-white">
                {getIcon(node.doc_type)}
                {node.name}
            </div>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
              <Icon name="x" className="h-5 w-5 text-gray-400"/>
            </button>
          </header>
          <div className="p-4 overflow-y-auto space-y-4">
            <div>
                <h4 className="font-semibold text-purple-400 mb-2">Lore Details</h4>
                <p className="text-gray-300 whitespace-pre-wrap font-sans text-sm">{node.content}</p>
            </div>
             <div>
                <h4 className="font-semibold text-purple-400 mb-2">Tags</h4>
                <input 
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="Comma-separated tags..."
                    className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 text-sm"
                />
            </div>
            <div>
                <h4 className="font-semibold text-purple-400 mb-2">Notes</h4>
                <textarea 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={4}
                    placeholder="Add private notes..."
                    className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 text-sm"
                />
            </div>
          </div>
        </div>
    );
};


const WebOfIntrigue: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; links: GraphLink[] } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);


  const isGenerating = tasks.some(t => t.name === 'Generating Relationship Graph' && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(setAllLore);
    }
  }, [currentProject]);

  const selectedNodeDetails = selectedNode ? allLore.find(e => e.id === selectedNode.id) : null;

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

  const handleGenerateGraph = useCallback(() => {
    setSelectedNode(null);

    const generationLogic = async () => {
        const data = await api.graph.generateGraphData(allLore);
        const nodeIds = new Set(data.nodes.map(n => n.id));
        data.links = data.links.filter(l => nodeIds.has(l.source) && nodeIds.has(l.target));
        return data;
    };
    
    runTask('Generating Relationship Graph', generationLogic, (data) => {
        setGraphData(data);
    });

  }, [allLore, runTask]);
  
  const handleUpdateLore = useCallback(async (id: string, updates: Partial<LoreEntity>) => {
      const existing = allLore.find(l => l.id === id);
      if (existing) {
          const updated = { ...existing, ...updates } as LoreEntity;
          await dbService.saveLoreEntity(updated, "Updated from Web of Intrigue");
          setAllLore(prev => prev.map(l => l.id === id ? updated : l));
      }
  }, [allLore]);
  
  const handleZoom = (direction: 'in' | 'out' | 'reset') => {
      const svg = d3.select(svgRef.current);
      if (svg.empty()) return;

      const g = svg.select('g');
      if (g.empty()) return;

      const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
          .scaleExtent([0.1, 4])
          .on('zoom', (event) => {
              g.attr('transform', event.transform);
          });
      
      svg.call(zoomBehavior);

      if (direction === 'in') svg.transition().duration(250).call(zoomBehavior.scaleBy, 1.2);
      if (direction === 'out') svg.transition().duration(250).call(zoomBehavior.scaleBy, 0.8);
      if (direction === 'reset') svg.transition().duration(250).call(zoomBehavior.transform, d3.zoomIdentity);
  };

  return (
    <div className="p-8 h-full flex flex-col relative bg-black">
       {isHelpOpen && <HelpModal contentKey="WEB_OF_INTRIGUE" onClose={() => setIsHelpOpen(false)} />}
      <header className="mb-6 flex justify-between items-start">
        <div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Web of Intrigue</h1>
            <p className="mt-2 text-lg text-gray-400">Visually map the inferred relationships between characters, factions, and locations.</p>
        </div>
        <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full">
            <Icon name="helpCircle" />
        </button>
      </header>
      <div className="mb-4">
        <button
          onClick={handleGenerateGraph}
          disabled={isGenerating || allLore.length === 0}
          className="flex items-center justify-center bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? (
             <><svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Generating Graph...</>
          ) : (
            <><Icon name="botMessageSquare" className="h-5 w-5 mr-2" />Analyze & Generate Graph</>
          )}
        </button>
      </div>
      
      <div ref={containerRef} className="flex-grow w-full bg-black rounded-xl border border-gray-800 overflow-hidden relative">
        <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
            <button onClick={() => handleZoom('in')} className="p-2 bg-gray-900/80 rounded-md hover:bg-gray-800"><Icon name="zoomIn" size={16}/></button>
            <button onClick={() => handleZoom('out')} className="p-2 bg-gray-900/80 rounded-md hover:bg-gray-800"><Icon name="zoomOut" size={16}/></button>
            <button onClick={() => handleZoom('reset')} className="p-2 bg-gray-900/80 rounded-md hover:bg-gray-800"><Icon name="maximize" size={16}/></button>
        </div>
        {!graphData && !isGenerating && (
          <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
            <Icon name="botMessageSquare" size={48} className="mb-4" />
            <p>Click the button to generate the relationship graph.</p>
            <p className="text-sm mt-1">Click nodes to see details and highlight connections.</p>
          </div>
        )}
         {isGenerating && !graphData && (
            <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-400">
                <svg className="animate-spin h-8 w-8 text-purple-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p className='text-lg font-semibold'>Analyzing Relationships...</p>
                <p className="text-sm mt-1 text-gray-500">Check the Task Runner for progress.</p>
            </div>
        )}
        {graphData && graphData.nodes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
            <Icon name="botMessageSquare" size={48} className="mb-4" />
            <p>Analysis complete. No discernible relationships found in the lore.</p>
            <p className="text-sm mt-1">Add more details to your Codex entries to build connections.</p>
          </div>
        )}
        {graphData && graphData.nodes.length > 0 && <Graph svgRef={svgRef} nodes={graphData.nodes} links={graphData.links} width={dimensions.width} height={dimensions.height} selectedNode={selectedNode} setSelectedNode={setSelectedNode} />}
      </div>
      {selectedNodeDetails && (
        <NodeDetailPanel 
            node={selectedNodeDetails} 
            onClose={() => setSelectedNode(null)} 
            onUpdate={handleUpdateLore}
        />
      )}
       <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateX(10px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default WebOfIntrigue;

