import React, { useState, useCallback, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { SubtextAnalysisReport, LoreEntity, ScribeData } from '../types';
import { Fingerprint, Loader2, ChevronDown, ChevronRight } from 'lucide-react';

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean; count: number; }> = ({ title, children, defaultOpen = true, count }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="bg-gray-900/50 p-4 rounded-lg">
            <div className="flex justify-between items-center cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
                <h3 className="text-xl font-semibold text-indigo-300 flex items-center">
                    {title} <span className="ml-2 text-sm font-normal bg-gray-700 text-gray-300 rounded-full px-2 py-0.5">{count}</span>
                </h3>
                {isOpen ? <ChevronDown /> : <ChevronRight />}
            </div>
            {isOpen && <div className="mt-4 border-t border-gray-700/50 pt-4 space-y-4">{children}</div>}
        </div>
    );
};


const SubtextArchaeologist: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [report, setReport] = useState<SubtextAnalysisReport | null>(null);
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [scribeData, setScribeData] = useState<ScribeData | null>(null);

    const isLoading = tasks.some(t => t.name === 'Analyzing Project Subtext' && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(setAllLore);
            dbService.getScribeData(currentProject.id).then(setScribeData);
        }
    }, [currentProject]);

    const handleAnalyze = useCallback(() => {
        if (!scribeData || allLore.length === 0) {
            alert("Not enough data to analyze. Please write some scenes and create lore entries first.");
            return;
        }
        setReport(null);
        const logic = () => api.subtext.analyzeSubtext(scribeData.scenes, allLore);
        runTask('Analyzing Project Subtext', logic, (result) => {
            setReport(result);
        });
    }, [scribeData, allLore, runTask]);

    return (
        <div className="p-6 h-full flex flex-col">
            <div className="mb-6 flex-shrink-0">
                <button
                    onClick={handleAnalyze}
                    disabled={isLoading}
                    className="w-full md:w-auto flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                >
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Fingerprint className="h-5 w-5 mr-2" />}
                    Analyze Project Subtext
                </button>
            </div>

            <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                {isLoading && !report && (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
                        <p>Reading between the lines...</p>
                    </div>
                )}
                {!isLoading && !report && (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500">
                        <Fingerprint size={48} className="mb-4" />
                        <p>Your project's "Hidden Layers" report will appear here.</p>
                    </div>
                )}
                {report && (
                    <div className="space-y-6">
                        <CollapsibleSection title="Unspoken Tensions" count={report.unspoken_tensions.length}>
                            {report.unspoken_tensions.length > 0 ? report.unspoken_tensions.map((item, index) => (
                                <div key={index} className="p-3 bg-gray-800 rounded-md">
                                    <p className="font-semibold text-gray-200">{item.description}</p>
                                    <blockquote className="text-sm text-gray-400 italic border-l-2 border-gray-600 pl-3 my-2">"{item.evidence}"</blockquote>
                                    <p className="text-xs text-gray-500">In scene: <span className="font-semibold text-gray-400">{item.scene_title}</span> | Characters: <span className="font-semibold text-gray-400">{item.involved_characters.join(', ')}</span></p>
                                </div>
                            )) : <p className="text-gray-500">No significant unspoken tensions found.</p>}
                        </CollapsibleSection>
                        
                        <CollapsibleSection title="Hidden Layers" count={report.hidden_layers.length}>
                            {report.hidden_layers.length > 0 ? report.hidden_layers.map((item, index) => (
                                <div key={index} className="p-3 bg-gray-800 rounded-md">
                                    <p className="font-semibold text-gray-200"><span className="text-indigo-400">{item.layer_type}:</span> {item.description}</p>
                                    <div className="mt-2 space-y-1">
                                        <p className="text-xs text-gray-400 font-bold">Evidence:</p>
                                        {item.evidence.map((e, i) => (
                                            <div key={i} className="pl-3 border-l-2 border-gray-700">
                                                <blockquote className="text-sm text-gray-400 italic">"{e.text_quote}"</blockquote>
                                                <p className="text-xs text-right text-gray-500"> - from "{e.scene_title}"</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )) : <p className="text-gray-500">No distinct hidden layers identified.</p>}
                        </CollapsibleSection>

                        <CollapsibleSection title="Subconscious Themes" count={report.subconscious_themes.length}>
                             {report.subconscious_themes.length > 0 ? report.subconscious_themes.map((item, index) => (
                                <div key={index} className="p-3 bg-gray-800 rounded-md">
                                    <p className="font-semibold text-2xl text-indigo-300">{item.theme}</p>
                                    <p className="text-sm text-gray-300 mt-1">{item.description}</p>
                                    <div className="mt-2">
                                         <p className="text-xs text-gray-400 font-bold">Recurring Motifs:</p>
                                         <div className="flex flex-wrap gap-2 mt-1">
                                            {item.recurring_motifs.map(motif => <span key={motif} className="text-xs bg-gray-700 text-gray-300 px-2 py-1 rounded-full">{motif}</span>)}
                                         </div>
                                    </div>
                                </div>
                            )) : <p className="text-gray-500">No prominent subconscious themes discovered yet.</p>}
                        </CollapsibleSection>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SubtextArchaeologist;
