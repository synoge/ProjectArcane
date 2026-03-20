


import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { OrgChartData, LoreEntity, DocType } from '../types';
import { Building, Loader2, HelpCircle } from 'lucide-react';
import HelpModal from '../components/HelpModal';

const OrgChartVisualizer: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [organizations, setOrganizations] = useState<LoreEntity[]>([]);
    const [selectedOrgId, setSelectedOrgId] = useState<string>('');
    const [chartData, setChartData] = useState<OrgChartData | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    const isLoading = tasks.some(t => t.name.startsWith('Generating Org Chart') && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(lore => {
                setAllLore(lore);
                const orgs = lore.filter(l => l.doc_type === DocType.FACTION || l.doc_type === DocType.ORGANIZATION);
                setOrganizations(orgs);
                if (orgs.length > 0 && !selectedOrgId) {
                    setSelectedOrgId(orgs[0].id);
                }
            });
        }
    }, [currentProject, selectedOrgId]);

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
        const rootEntity = allLore.find(l => l.id === selectedOrgId);
        if (!rootEntity) return;
        setChartData(null);
        const logic = () => api.graph.generateOrgChartData(rootEntity, allLore);
        runTask(`Generating Org Chart for ${rootEntity.name}`, logic, setChartData);
    }, [selectedOrgId, allLore, runTask]);
    
    useEffect(() => {
        if (!svgRef.current || !chartData || dimensions.width === 0) {
            d3.select(svgRef.current).selectAll('*').remove();
            return;
        }

        const svg = d3.select(svgRef.current);
        svg.selectAll('*').remove();

        const { nodes, links } = chartData;
        if (nodes.length === 0) {
            return; // Guard against empty data
        }

        const { width, height } = dimensions;

        const root = d3.stratify<{id: string, name: string, title: string}>()
            .id(d => d.id)
            .parentId(d => links.find(l => l.target === d.id)?.source)
            (nodes);
        
        if (!root) return;

        const treeLayout = d3.tree().size([width - 100, height - 100]);
        treeLayout(root);

        const g = svg.append("g").attr("transform", "translate(50, 50)");

        g.selectAll('line')
            .data(root.links())
            .enter()
            .append('line')
            .attr('x1', d => d.source.x!)
            .attr('y1', d => d.source.y!)
            .attr('x2', d => d.target.x!)
            .attr('y2', d => d.target.y!)
            .attr('stroke', '#6b7280');

        const node = g.selectAll('g')
            .data(root.descendants())
            .enter()
            .append('g')
            .attr('transform', d => `translate(${d.x}, ${d.y})`);

        node.append('circle')
            .attr('r', 8)
            .attr('fill', '#a855f7')
            .attr('stroke', '#fff')
            .attr('stroke-width', 1.5);

        node.append('text')
            .text(d => d.data.name)
            .attr('dy', '0.31em')
            .attr('x', 15)
            .attr('text-anchor', 'start')
            .attr('fill', '#e5e7eb');
            
        node.append('text')
            .text(d => d.data.title)
            .attr('dy', '1.5em')
            .attr('x', 15)
            .attr('text-anchor', 'start')
            .attr('fill', '#9ca3af')
            .attr('font-size', '10px');

    }, [chartData, dimensions]);

    return (
        <div className="p-8 h-full flex flex-col">
            {isHelpOpen && <HelpModal contentKey="ORG_CHART" onClose={() => setIsHelpOpen(false)} />}
            <header className="mb-6 flex-shrink-0 flex justify-between items-start">
                <div>
                    <h1 className="text-4xl font-extrabold text-white tracking-tight">Organizational Chart</h1>
                    <p className="mt-2 text-lg text-gray-400">Visualize the internal hierarchy of a faction or organization.</p>
                </div>
                <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full"><HelpCircle /></button>
            </header>
            <div className="mb-4 flex items-end gap-4">
                <div className="flex-grow">
                    <label className="block text-sm font-medium text-gray-300 mb-1">Organization</label>
                    <select value={selectedOrgId} onChange={e => setSelectedOrgId(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2">
                        {organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
                    </select>
                </div>
                <button onClick={handleGenerate} disabled={isLoading || !selectedOrgId} className="flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Building className="h-5 w-5 mr-2" />}
                    Generate Chart
                </button>
            </div>
            <div ref={containerRef} className="flex-grow w-full bg-gray-900/70 rounded-xl border border-gray-700/50 overflow-hidden relative">
                 {(!chartData || (chartData && chartData.nodes.length === 0)) && (
                    <div className="absolute inset-0 flex items-center justify-center flex-col text-gray-500">
                         {isLoading ? (
                            <><Loader2 size={48} className="mb-4 animate-spin text-indigo-400" /><p className="text-lg">Mapping the chain of command...</p></>
                        ) : (
                            <><Building size={48} className="mb-4" /><p>{chartData ? "Analysis complete. No hierarchical structure could be determined." : 'Select an organization and click "Generate" to see its hierarchy.'}</p></>
                        )}
                    </div>
                )}
                <svg ref={svgRef} width={dimensions.width} height={dimensions.height}></svg>
            </div>
        </div>
    );
};

export default OrgChartVisualizer;
