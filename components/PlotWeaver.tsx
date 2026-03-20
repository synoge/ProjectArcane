
import React, { useState, useEffect } from 'react';
import { Plot, PlotNode } from '../types';
import { GitBranch, FilePlus } from 'lucide-react';

interface PlotWeaverProps {
    plots: Plot[];
    setPlots: React.Dispatch<React.SetStateAction<Plot[]>>;
    onSave: () => void;
    onSendToFragments: (title: string, content: string) => void;
    onImportFromFragments: (callback: (content: string) => void) => void;
}

const PlotTree: React.FC<{ node: PlotNode; level: number }> = ({ node, level }) => (
    <div className="ml-4 relative">
        {level > 0 && (
            <div className="absolute -left-4 top-3 w-4 h-px bg-gray-600"></div>
        )}
        <div className="bg-gray-800 border border-gray-700 rounded p-2 my-2 text-sm relative group hover:border-gray-500 transition-colors">
            {level > 0 && <div className="absolute -left-px -top-4 h-7 w-px bg-gray-600"></div>}
            <p className="text-gray-200">{node.text}</p>
        </div>
        {node.children && node.children.length > 0 && (
            <div className="border-l border-gray-600 pl-2 ml-2">
                {node.children.map((child, i) => <PlotTree key={i} node={child} level={level + 1} />)}
            </div>
        )}
    </div>
);

export const PlotWeaver: React.FC<PlotWeaverProps> = ({ plots, setPlots, onSave, onSendToFragments, onImportFromFragments }) => {
    const [selectedPlot, setSelectedPlot] = useState<Plot | null>(plots[0] || null);

    useEffect(() => {
        if (!selectedPlot && plots.length > 0) setSelectedPlot(plots[0]);
    }, [plots]);

    return (
        <div className="flex h-full bg-black">
            <div className="w-64 bg-[#0e0e0e] border-r border-gray-800 flex flex-col">
                <div className="p-4 border-b border-gray-800">
                    <h3 className="font-bold text-gray-200">Plot Threads</h3>
                </div>
                <div className="flex-grow overflow-y-auto p-2 space-y-2">
                    {plots.map(plot => (
                        <div 
                            key={plot.id} 
                            onClick={() => setSelectedPlot(plot)}
                            className={`p-3 rounded cursor-pointer transition-colors ${selectedPlot?.id === plot.id ? 'bg-gray-800 border border-purple-500' : 'bg-gray-900/50 hover:bg-gray-800'}`}
                        >
                            <p className="font-semibold text-sm text-gray-200">{plot.name}</p>
                            <p className="text-xs text-gray-500 mt-1">{new Date(plot.updatedAt).toLocaleDateString()}</p>
                        </div>
                    ))}
                    {plots.length === 0 && <p className="text-sm text-gray-500 p-4">No plots found. Create one through Muse in The Scribe.</p>}
                </div>
            </div>
            <div className="flex-grow p-8 overflow-y-auto bg-[#111111] flex flex-col">
                {selectedPlot ? (
                    <>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-white">{selectedPlot.name}</h2>
                            <div className="flex gap-2">
                                <button onClick={() => onSendToFragments(selectedPlot.name, selectedPlot.root.text)} className="flex items-center gap-2 bg-gray-800 px-3 py-1.5 rounded hover:bg-gray-700 text-sm text-gray-300">
                                    <FilePlus size={14}/> Send Root to Fragments
                                </button>
                            </div>
                        </div>
                        <PlotTree node={selectedPlot.root} level={0} />
                    </>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500">
                        <GitBranch size={48} className="mb-4 opacity-50" />
                        <p>Select a plot thread to visualize.</p>
                    </div>
                )}
            </div>
        </div>
    );
};
