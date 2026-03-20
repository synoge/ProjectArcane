import React, { useState, useCallback } from 'react';
import { useTask } from '../hooks/useTask';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { useProject } from '../hooks/useProject';
import { CulturalGenome, DocType, LoreEntity } from '../types';
import { Wand2, Loader2, BookOpen, Ban, Calendar, MessageSquare, ChevronDown, ChevronRight, Blocks, Save } from 'lucide-react';

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode; icon: React.ReactNode; count: number; }> = ({ title, children, icon, count }) => {
    const [isOpen, setIsOpen] = useState(true);
    return (
        <div className="bg-gray-900/50 p-4 rounded-lg">
            <div className="flex justify-between items-center cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
                <h3 className="text-xl font-semibold text-indigo-300 flex items-center">
                    {icon} <span className="ml-3">{title}</span> <span className="ml-2 text-sm font-normal bg-gray-700 text-gray-300 rounded-full px-2 py-0.5">{count}</span>
                </h3>
                {isOpen ? <ChevronDown /> : <ChevronRight />}
            </div>
            {isOpen && <div className="mt-4 border-t border-gray-700/50 pt-4 space-y-4">{children}</div>}
        </div>
    );
};


const CulturalGenomeBuilder: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [prompt, setPrompt] = useState('A nomadic desert-dwelling culture that worships the twin moons and values survival above all else.');
    const [genome, setGenome] = useState<CulturalGenome | null>(null);
    const [saveSuccess, setSaveSuccess] = useState(false);

    const isLoading = tasks.some(t => t.name === 'Building Cultural Genome' && t.status === 'running');
    const isSaving = tasks.some(t => t.name === 'Saving Genome to Codex' && t.status === 'running');

    const handleGenerate = useCallback(() => {
        if (!prompt.trim()) return;
        setGenome(null);
        setSaveSuccess(false);
        const logic = () => api.culturalGenome.generateCulturalGenome(prompt);
        runTask('Building Cultural Genome', logic, (result) => {
            setGenome(result);
        });
    }, [prompt, runTask]);

    const handleSaveToCodex = useCallback(() => {
        if (!genome || !currentProject) return;
    
        const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
            id: `doc-genome-${Date.now()}`,
            projectId: currentProject.id,
            name: `Cultural Genome: ${prompt.substring(0, 30)}...`,
            doc_type: DocType.DOCUMENT,
            content: JSON.stringify(genome, null, 2),
            metadata: { source: 'Cultural Genome Builder' },
        };
    
        const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Cultural Genome Builder");
    
        runTask('Saving Genome to Codex', logic, () => {
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2000);
            alert(`Cultural Genome "${newLore.name}" saved to Codex.`);
        });
    }, [genome, currentProject, prompt, runTask]);

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Cultural Prompt</h3>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Describe the core concept of your culture:</label>
                        <textarea
                            value={prompt}
                            onChange={e => setPrompt(e.target.value)}
                            rows={5}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
                        />
                    </div>
                </div>
                <button
                    onClick={handleGenerate}
                    disabled={isLoading}
                    className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                >
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Build Genome
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                    <div className="flex justify-end items-center mb-4 -mt-2">
                         <button
                            onClick={handleSaveToCodex}
                            disabled={isLoading || isSaving || !genome || saveSuccess}
                            className="flex items-center justify-center bg-green-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-green-500 transition-colors disabled:bg-green-800 disabled:cursor-not-allowed text-sm"
                        >
                            {isSaving ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                            {saveSuccess ? 'Saved!' : 'Save to Codex'}
                        </button>
                    </div>
                    {isLoading && !genome && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400">
                            <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
                            <p>Weaving the fabric of culture...</p>
                        </div>
                    )}
                    {!isLoading && !genome && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <Blocks size={48} className="mb-4" />
                            <p>Your generated cultural genome will appear here.</p>
                        </div>
                    )}
                    {genome && (
                        <div className="space-y-6">
                            <CollapsibleSection title="Belief Systems" icon={<BookOpen size={20} />} count={genome.belief_systems.length}>
                                {genome.belief_systems.map((item, i) => (
                                    <div key={i} className="p-3 bg-gray-800 rounded-md">
                                        <p className="font-semibold text-gray-200">{item.name} <span className="text-xs font-normal bg-gray-700 text-gray-300 rounded-full px-2 py-0.5 ml-2">{item.type}</span></p>
                                        <p className="text-sm text-gray-400 mt-1">{item.description}</p>
                                        {item.historical_conflicts.length > 0 && <p className="text-xs text-red-300/80 mt-2">Conflicts: {item.historical_conflicts.join(', ')}</p>}
                                    </div>
                                ))}
                            </CollapsibleSection>
                             <CollapsibleSection title="Social Taboos" icon={<Ban size={20} />} count={genome.social_taboos.length}>
                                {genome.social_taboos.map((item, i) => (
                                    <div key={i} className="p-3 bg-gray-800 rounded-md">
                                        <p className="font-semibold text-gray-200">{item.taboo}</p>
                                        <p className="text-sm text-gray-400 mt-1 border-l-2 border-gray-600 pl-3">Reasoning: {item.reasoning}</p>
                                    </div>
                                ))}
                            </CollapsibleSection>
                             <CollapsibleSection title="Ritual Calendar" icon={<Calendar size={20} />} count={genome.ritual_calendar.length}>
                                 {genome.ritual_calendar.map((item, i) => (
                                    <div key={i} className="p-3 bg-gray-800 rounded-md">
                                        <p className="font-semibold text-gray-200">{item.name}</p>
                                        <p className="text-xs text-gray-400 mt-1">When: {item.timing}</p>
                                        <p className="text-sm text-gray-300 mt-1">Function: {item.function}</p>
                                    </div>
                                ))}
                            </CollapsibleSection>
                             <CollapsibleSection title="Slang & Idioms" icon={<MessageSquare size={20} />} count={genome.slang_and_idioms.length}>
                                {genome.slang_and_idioms.map((item, i) => (
                                    <div key={i} className="p-3 bg-gray-800 rounded-md">
                                        <p className="font-semibold text-gray-200 italic">"{item.expression}"</p>
                                        <p className="text-sm text-gray-400 mt-1">Meaning: {item.meaning}</p>
                                        <p className="text-xs text-gray-500 mt-1">Relevance: {item.worldview_relevance}</p>
                                    </div>
                                ))}
                            </CollapsibleSection>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CulturalGenomeBuilder;
