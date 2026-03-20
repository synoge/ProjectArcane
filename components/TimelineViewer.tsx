
import React, { useState, useCallback, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { useTask } from '../hooks/useTask';
import { Timeline, TimelineEvent, TimelineGroup, LoreEntity } from '../types';
import { useProject } from '../hooks/useProject';
import { Wand2, Plus, Download, Calendar, Loader2, Save, Eye } from 'lucide-react';

const TimelineViewer: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [prompt, setPrompt] = useState('Generate a timeline of the Great War, including key battles and the reigns of the kings involved.');
  const [generatedData, setGeneratedData] = useState<{ events: TimelineEvent[], groups: TimelineGroup[] } | null>(null);
  
  const [viewMode, setViewMode] = useState<'generate' | 'view'>('generate');
  const [allTimelines, setAllTimelines] = useState<Timeline[]>([]);
  const [selectedTimelineIds, setSelectedTimelineIds] = useState<Set<number>>(new Set());

  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 600 });
  const containerRef = useRef<HTMLDivElement>(null);

  const isLoading = tasks.some(t => t.name === 'Generating Timeline' && t.status === 'running');
  const isSaving = tasks.some(t => t.name.startsWith('Saving Timeline') && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(setAllLore);
      if (viewMode === 'view') {
        dbService.getAllTimelinesForProject(currentProject.id).then(setAllTimelines);
      }
    }
  }, [currentProject, viewMode]);

  useEffect(() => {
    if (containerRef.current) {
        const resizeObserver = new ResizeObserver(entries => {
            if (entries[0]) {
                const { width } = entries[0].contentRect;
                setDimensions(d => ({ ...d, width }));
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }
  }, []);


  const handleGenerate = useCallback(() => {
    setGeneratedData(null);
    const generationLogic = () => api.generators.generateTimelineEvents(prompt, allLore);
    runTask('Generating Timeline', generationLogic, (result) => {
        setGeneratedData(result);
    });
  }, [prompt, allLore, runTask]);
  
  const handleSave = useCallback(() => {
      if (!generatedData || !currentProject) return;
      const name = prompt.substring(0, 50); // Use prompt as a default name
      const timelineToSave: Omit<Timeline, 'id'> = {
          projectId: currentProject.id,
          name: name,
          description: prompt,
          ...generatedData,
      };
      runTask(`Saving Timeline: ${name}`, () => dbService.saveTimeline(timelineToSave), () => {
          setViewMode('view');
      });
  }, [generatedData, currentProject, prompt, runTask]);

  const handleExport = () => {
    const dataToExport = viewMode === 'generate' ? generatedData : allTimelines.filter(t => selectedTimelineIds.has(t.id!));
    if (!dataToExport) return;
    const data = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'timeline-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };
  
  const displayedTimelines = viewMode === 'generate' && generatedData ? [{...generatedData, name: "Generated", id: -1}] : allTimelines.filter(t => selectedTimelineIds.has(t.id!));

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    if (displayedTimelines.length === 0 || dimensions.width === 0) return;

    const margin = { top: 20, right: 30, bottom: 40, left: 150 };
    const width = dimensions.width - margin.left - margin.right;
    
    const allEvents = displayedTimelines.flatMap(t => t.events);
    if (allEvents.length === 0) return;

    const allDates = allEvents.flatMap(e => [e.start, e.end]).filter(d => d != null) as number[];
    const [minDate, maxDate] = d3.extent(allDates) as [number, number];
    if (minDate === undefined || maxDate === undefined) return;

    const xScale = d3.scaleLinear()
      .domain([minDate - (maxDate - minDate) * 0.05, maxDate + (maxDate - minDate) * 0.05])
      .range([0, width]);
    
    const totalHeight = displayedTimelines.length * 120; // 120px per timeline track
    svg.attr("height", totalHeight + margin.top + margin.bottom);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    displayedTimelines.forEach((timeline, timelineIndex) => {
        const trackY = timelineIndex * 120;
        const timelineGroup = g.append("g").attr("transform", `translate(0, ${trackY})`);

        timelineGroup.append("text")
            .attr("x", -10)
            .attr("y", 15)
            .attr("text-anchor", "end")
            .attr("fill", "#e5e7eb")
            .attr("font-weight", "bold")
            .text(timeline.name);

        timelineGroup.append("line")
            .attr("x1", 0)
            .attr("x2", width)
            .attr("y1", 50)
            .attr("y2", 50)
            .attr("stroke", "#4b5563");
        
        const eventGroups = timelineGroup.selectAll("g.event")
            .data(timeline.events)
            .join("g")
            .attr("class", "event");

        eventGroups.each(function(d: TimelineEvent) {
            const group = d3.select(this);
            const startX = xScale(d.start);
            if (d.end && d.start !== d.end) { // Range event
                group.append("rect")
                    .attr("x", startX)
                    .attr("y", 45)
                    .attr("width", xScale(d.end) - startX)
                    .attr("height", 10)
                    .attr("fill", "#4f46e5");
            } else { // Point event
                group.append("circle")
                    .attr("cx", startX)
                    .attr("cy", 50)
                    .attr("r", 5)
                    .attr("fill", "#818cf8");
            }
            group.append("text")
                .attr("x", startX)
                .attr("y", 35)
                .attr("text-anchor", "middle")
                .attr("fill", "#d1d5db")
                .attr("font-size", "10px")
                .text(d.content);
            
            group.append("title").text(`${d.content} (Year ${d.start}${d.end ? `-${d.end}` : ''})`);
        });
    });

    const xAxis = d3.axisBottom(xScale).tickFormat(d3.format("d"));
    g.append("g")
      .attr("transform", `translate(0, ${totalHeight})`)
      .call(xAxis)
      .attr("color", "#9ca3af");

  }, [displayedTimelines, dimensions]);

  return (
    <div className="p-6 h-full flex flex-col md:flex-row gap-6">
      <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
        <div className="flex bg-gray-700 p-1 rounded-lg mb-4">
            <button onClick={() => setViewMode('generate')} className={`w-1/2 py-2 text-sm font-semibold rounded-md ${viewMode === 'generate' ? 'bg-indigo-600 text-white' : 'text-gray-300'}`}>Generate</button>
            <button onClick={() => setViewMode('view')} className={`w-1/2 py-2 text-sm font-semibold rounded-md ${viewMode === 'view' ? 'bg-indigo-600 text-white' : 'text-gray-300'}`}>View</button>
        </div>

        {viewMode === 'generate' && (
            <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
            <h3 className="text-lg font-semibold">AI Generation</h3>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Prompt</label>
                <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={4} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
            </div>
            <button onClick={handleGenerate} disabled={isLoading} className="w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />} Generate Timeline
            </button>
            <button onClick={handleSave} disabled={isSaving || !generatedData} className="w-full flex items-center justify-center bg-green-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-500 disabled:bg-green-800">
                {isSaving ? <Loader2 className="animate-spin mr-2" /> : <Save className="h-5 w-5 mr-2" />} Save Timeline
            </button>
            </div>
        )}
        
        {viewMode === 'view' && (
            <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                <h3 className="text-lg font-semibold">Select Timelines</h3>
                <div className="max-h-96 overflow-y-auto space-y-2">
                    {allTimelines.map(t => (
                        <label key={t.id} className="flex items-center p-2 rounded-md hover:bg-gray-700 cursor-pointer">
                            <input type="checkbox" checked={selectedTimelineIds.has(t.id!)} onChange={() => {
                                setSelectedTimelineIds(prev => {
                                    const newSet = new Set(prev);
                                    if (newSet.has(t.id!)) newSet.delete(t.id!);
                                    else newSet.add(t.id!);
                                    return newSet;
                                });
                            }} className="h-4 w-4 rounded bg-gray-800 border-gray-600 text-indigo-500" />
                            <span className="ml-3 text-gray-300">{t.name}</span>
                        </label>
                    ))}
                </div>
            </div>
        )}

        <div className="mt-6 space-y-2">
            <button onClick={handleExport} disabled={displayedTimelines.length === 0} className="w-full flex items-center justify-center bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed">
                <Download className="h-5 w-5 mr-2" /> Export JSON
            </button>
        </div>
      </div>

      <div className="flex-grow flex flex-col overflow-hidden relative">
        <h3 className="text-lg font-semibold text-white mb-2">Timeline Viewer</h3>
        <div ref={containerRef} className="flex-grow bg-gray-800/60 rounded-xl overflow-auto flex items-start justify-center p-4">
          {isLoading && <div className="text-gray-500 flex flex-col items-center"><Loader2 className="animate-spin h-8 w-8 text-indigo-400" /> <p className="mt-2">Generating History...</p></div>}
          {!isLoading && displayedTimelines.length === 0 && (
            <div className="text-gray-500 flex flex-col items-center">
              <Calendar size={32} className="mb-4" />
              <p>Your timeline will appear here.</p>
              <p className="text-sm mt-1">{viewMode === 'generate' ? "Use the controls to generate events." : "Select timelines to view."}</p>
            </div>
          )}
          <svg ref={svgRef} width={dimensions.width}></svg>
        </div>
      </div>
    </div>
  );
};

export default TimelineViewer;

