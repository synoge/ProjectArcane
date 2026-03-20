
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { MetaArcData, PlotEventNode, ScribeData, LoreEntity, PlotThread } from '../types';
import { GitCommitVertical, Loader2, HelpCircle } from 'lucide-react';
import HelpModal from '../components/HelpModal';
import type { D3DragEvent } from 'd3';

type ViewMode = 'chronological' | 'character' | 'theme' | 'location';

type CustomLinkDatum = d3.SimulationLinkDatum<PlotEventNode & d3.SimulationNodeDatum> & {
    threadId: string;
};

const MetaArcVisualizer: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [scribeData, setScribeData] = useState<ScribeData | null>(null);
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [metaArcData, setMetaArcData] = useState<MetaArcData | null>(null);
    const [viewMode, setViewMode] = useState<ViewMode>('chronological');
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    const isLoading = tasks.some(t => t.name === 'Visualizing Meta-Arc' && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getScribeData(currentProject.id).then(setScribeData);
            dbService.getLoreForProject(currentProject.id).then(setAllLore);
        }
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

    useEffect(() => {
        if (scribeData && scribeData.scenes.length > 0 && !metaArcData && !isLoading) {
            const logic = () => api.metaArc.visualizePlot(scribeData.scenes, allLore);
            runTask(
                'Visualizing Meta-Arc',
                logic,
                setMetaArcData,
                (error) => {
                    console.error("Meta-Arc generation failed:", error);
                    alert(`Failed to visualize plot: ${error.message}. The AI may have been unable to structure the data from the provided scenes.`);
                }
            );
        }
    }, [scribeData, allLore, metaArcData, isLoading, runTask]);

    useEffect(() => {
        if (!svgRef.current || !metaArcData || dimensions.width === 0) {
            d3.select(svgRef.current).selectAll("*").remove();
            return;
        }

        const svg = d3.select(svgRef.current);
        svg.selectAll("*").remove();
        
        const { width, height } = dimensions;
        // FIX: Used an 'as' cast to correctly type the nodes for the d3 simulation, resolving the intersection type error.
        const nodes = JSON.parse(JSON.stringify(metaArcData.events)) as (PlotEventNode & d3.SimulationNodeDatum)[];
        const threadMap = new Map<string, PlotThread>(metaArcData.threads.map(t => [t.id, t]));

        const links: CustomLinkDatum[] = [];
        for (let i = 0; i < nodes.length - 1; i++) {
            const source = nodes[i];
            const target = nodes[i+1];
            const commonThreads = source.threads.filter(t => target.threads.includes(t));
            if (commonThreads.length > 0) {
                links.push({ source: source.id, target: target.id, threadId: commonThreads[0] } as any);
            }
        }

        const simulation = d3.forceSimulation(nodes)
            // FIX: The NodeDatum for forceLink must extend SimulationNodeDatum. Changed PlotEventNode to the correct intersection type.
            .force("link", d3.forceLink<(PlotEventNode & d3.SimulationNodeDatum), CustomLinkDatum>(links).id(d => d.id).distance(100).strength(0.5))
            .force("charge", d3.forceManyBody().strength(-200))
            .force("center", d3.forceCenter(width / 2, height / 2));

        const g = svg.append("g");

        const link = g.append("g")
            .selectAll("line")
            .data(links)
            .join("line")
            .attr("stroke", d => threadMap.get(d.threadId)?.color || '#999')
            .attr("stroke-width", 2);

        const node = g.append("g")
            .selectAll("g")
            .data(nodes)
            .join("g")
            .call(d3.drag<any, PlotEventNode & d3.SimulationNodeDatum>().on("start", dragstarted).on("drag", dragged).on("end", dragended));

        node.append("circle")
            .attr("r", d => d.is_convergence_point ? 12 : 8)
            .attr("fill", d => d.is_dangling_thread_end ? '#ef4444' : '#6366f1')
            .attr("stroke", "#111827")
            .attr("stroke-width", 2);

        node.append("text")
            .text(d => d.scene_title)
            .attr("x", 15)
            .attr("y", 5)
            .attr("fill", "#e5e7eb")
            .attr("font-size", "12px");

        node.append("title")
            .text(d => `${d.scene_title}:\n${d.description}\nThreads: ${d.threads.map(t => threadMap.get(t)?.name).join(', ')}`);

        simulation.on('tick', () => {
            link
                .attr('x1', (d: any) => d.source.x)
                .attr('y1', (d: any) => d.source.y)
                .attr('x2', (d: any) => d.target.x)
                .attr('y2', (d: any) => d.target.y);

            node.attr('transform', d => `translate(${d.x!},${d.y!})`);
        });

        const zoom = d3.zoom<SVGSVGElement, unknown>().on('zoom', (event) => {
            g.attr('transform', event.transform);
        });
        svg.call(zoom as any);

        function dragstarted(event: D3DragEvent<any, any, any>, d: PlotEventNode & d3.SimulationNodeDatum) { if (!event.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; }
        function dragged(event: D3DragEvent<any, any, any>, d: PlotEventNode & d3.SimulationNodeDatum) { d.fx = event.x; d.fy = event.y; }
        function dragended(event: D3DragEvent<any, any, any>, d: PlotEventNode & d3.SimulationNodeDatum) { if (!event.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; }

    }, [metaArcData, dimensions, viewMode]);


    return (
         <div className="p-8 h-full flex flex-col">
            {isHelpOpen && <HelpModal contentKey="META_ARC_VISUALIZER" onClose={() => setIsHelpOpen(false)} />}
            <header className="mb-6 flex-shrink-0 flex justify-between items-start">
                <div>
                    <h1 className="text-4xl font-extrabold text-white tracking-tight">Meta-Arc Visualizer</h1>
                    <p className="mt-2 text-lg text-gray-400">View a high-level visualization of your story's interwoven plotlines.</p>
                </div>
                <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full"><HelpCircle /></button>
            </header>
            <div ref={containerRef} className="flex-grow w-full bg-gray-900/70 rounded-xl border border-gray-700/50 overflow-hidden relative">
                 {!metaArcData && (
                    <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
                         {isLoading ? (
                            <><Loader2 size={48} className="mb-4 animate-spin text-indigo-400" /><p className="text-lg">Analyzing narrative structure...</p></>
                        ) : (
                            <><GitCommitVertical size={48} className="mb-4" /><p>No scenes found in The Scribe to analyze.</p></>
                        )}
                    </div>
                )}
                <svg ref={svgRef} width={dimensions.width} height={dimensions.height}></svg>
            </div>
        </div>
    );
};

export default MetaArcVisualizer;

