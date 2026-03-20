


import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { DiplomacyWebData, LoreEntity, DocType } from '../types';
import { Banknote, Loader2, HelpCircle } from 'lucide-react';
import HelpModal from '../components/HelpModal';

const statusColor: Record<string, string> = {
    'allied': '#22c55e',
    'war': '#ef4444',
    'tense': '#f97316',
    'neutral': '#6b7280',
};


const DiplomacyWebVisualizer: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [webData, setWebData] = useState<DiplomacyWebData | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    const isLoading = tasks.some(t => t.name === 'Analyzing Diplomacy' && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(setAllLore);
        }
    }, [currentProject]);

    useEffect(() => {
        if (containerRef.current) {
            const observer = new ResizeObserver(entries => {
                if (entries[0]) {
                    const { width, height } = entries[0].contentRect;
                    setDimensions({ width, height });
                }
            });
            observer.observe(containerRef.current);
            return () => observer.disconnect();
        }
    }, []);

    const handleGenerate = useCallback(() => {
        setWebData(null);
        const logic = () => api.graph.generateDiplomacyWebData(allLore);
        runTask('Analyzing Diplomacy', logic, setWebData);
    }, [allLore, runTask]);
    
    useEffect(() => {
        if (!svgRef.current || !webData || dimensions.width === 0) {
            d3.select(svgRef.current).selectAll('*').remove();
            return;
        }

        const svg = d3.select(svgRef.current);
        svg.selectAll('*').remove();

        const { nodes, links } = webData;
        if (nodes.length === 0) {
            return;
        }

        const { width, height } = dimensions;

        const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
            .force("link", d3.forceLink(links).id((d: any) => d.id).distance(200))
            .force("charge", d3.forceManyBody().strength(-500))
            .force("center", d3.forceCenter(width / 2, height / 2));

        const link = svg.append("g")
            .selectAll("line")
            .data(links)
            .join("line")
            .attr("stroke", d => statusColor[d.status.toLowerCase()] || "#6b7280")
            .attr("stroke-width", 3)
            .attr("stroke-opacity", d => 0.4 + (Math.abs(d.sentiment_score) * 0.6));
            
        link.append("title").text(d => `${d.status.toUpperCase()}: ${d.description}`);

        const node = svg.append("g")
            .selectAll("g")
            .data(nodes)
            .join("g")
            .call(d3.drag<any, any>().on("start", dragstarted).on("drag", dragged).on("end", dragended));
            
        node.append("circle")
            .attr("r", 12)
            .attr("fill", "#a855f7")
            .attr("stroke", "#111827")
            .attr("stroke-width", 2);

        node.append("text")
            .text(d => d.name)
            .attr("x", 18)
            .attr("y", 5)
            .attr("fill", "#e5e7eb")
            .attr("font-size", "14px");
            
        node.append("title").text(d => d.name);

        simulation.on("tick", () => {
            link
                .attr("x1", (d: any) => d.source.x)
                .attr("y1", (d: any) => d.source.y)
                .attr("x2", (d: any) => d.target.x)
                .attr("y2", (d: any) => d.target.y);

            node.attr("transform", (d: any) => `translate(${d.x}, ${d.y})`);
        });
        
        function dragstarted(event: any, d: d3.SimulationNodeDatum) { if (!event.active) simulation.alphaTarget(0.3).restart(); (d as any).fx = d.x; (d as any).fy = d.y; }
        function dragged(event: any, d: d3.SimulationNodeDatum) { (d as any).fx = event.x; (d as any).fy = event.y; }
        function dragended(event: any, d: d3.SimulationNodeDatum) { if (!event.active) simulation.alphaTarget(0); (d as any).fx = null; (d as any).fy = null; }

    }, [webData, dimensions]);

    return (
        <div className="p-8 h-full flex flex-col">
            {isHelpOpen && <HelpModal contentKey="DIPLOMACY_WEB" onClose={() => setIsHelpOpen(false)} />}
            <header className="mb-6 flex-shrink-0 flex justify-between items-start">
                <div>
                    <h1 className="text-4xl font-extrabold text-white tracking-tight">Diplomacy Web Visualizer</h1>
                    <p className="mt-2 text-lg text-gray-400">Map the political landscape of your world's factions.</p>
                </div>
                <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full"><HelpCircle /></button>
            </header>
            <div className="mb-4">
                <button onClick={handleGenerate} disabled={isLoading} className="flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Banknote className="h-5 w-5 mr-2" />}
                    Analyze Diplomacy
                </button>
            </div>
            <div ref={containerRef} className="flex-grow w-full bg-gray-900/70 rounded-xl border border-gray-700/50 overflow-hidden relative">
                 {(!webData || (webData && webData.nodes.length === 0)) && (
                    <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
                         {isLoading ? (
                            <><Loader2 size={48} className="mb-4 animate-spin text-indigo-400" /><p className="text-lg">Mapping political tensions...</p></>
                        ) : (
                            <><Banknote size={48} className="mb-4" /><p>{webData ? "Analysis complete. No factions with defined relationships found." : 'Click "Analyze" to visualize your world\'s diplomacy.'}</p></>
                        )}
                    </div>
                )}
                <svg ref={svgRef} width={dimensions.width} height={dimensions.height}></svg>
            </div>
        </div>
    );
};

export default DiplomacyWebVisualizer;
