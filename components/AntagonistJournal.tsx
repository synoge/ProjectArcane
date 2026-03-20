import React, { useState, useCallback, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { AntagonistJournalData, Character, DocType, LoreEntity, ScribeData } from '../types';
import { Wand2, Loader2, BookHeart, ShieldCheck, X, Save } from 'lucide-react';

const formatJournalForCodex = (journalData: AntagonistJournalData, antagonistName: string, scenes: ScribeData['scenes']): string => {
    let content = `# The Secret Journal of ${antagonistName}\n\n---\n\n`;

    content += "## Private Journal Entries\n\n";
    journalData.journal_entries.forEach((entry, index) => {
        const sceneTitle = scenes.find(s => s.id === entry.scene_id_reference)?.title || 'a recent event';
        content += `### Regarding "${sceneTitle}"\n\n`;
        content += `**Public Summary of Events:** *${entry.event_summary}*\n\n`;
        content += `**Private Thoughts:**\n> ${entry.private_thoughts.replace(/\n/g, '\n> ')}\n\n---\n\n`;
    });

    content += "## A Villain's Defense\n\n";
    content += `### ${journalData.empathy_test.title}\n\n`;
    content += `${journalData.empathy_test.argument}\n`;

    return content;
};


const AntagonistJournal: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [characters, setCharacters] = useState<Character[]>([]);
    const [selectedAntagonistId, setSelectedAntagonistId] = useState<string>('');
    const [journalData, setJournalData] = useState<AntagonistJournalData | null>(null);
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [scribeData, setScribeData] = useState<ScribeData | null>(null);
    const [isEmpathyModalOpen, setIsEmpathyModalOpen] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    const isLoading = tasks.some(t => t.name === "Generating Antagonist's Journal" && t.status === 'running');
    const isSaving = tasks.some(t => t.name === "Saving Journal to Codex" && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(lore => {
                setAllLore(lore);
                const chars = lore.filter(l => l.doc_type === DocType.CHARACTER) as Character[];
                setCharacters(chars);
                if (chars.length > 0 && !selectedAntagonistId) {
                    const defaultAntagonist = chars.find(c => c.name.toLowerCase().includes('antagonist'));
                    setSelectedAntagonistId(defaultAntagonist ? defaultAntagonist.id : chars[0].id);
                }
            });
            dbService.getScribeData(currentProject.id).then(setScribeData);
        }
    }, [currentProject, selectedAntagonistId]);

    const handleGenerate = useCallback(() => {
        const antagonist = characters.find(c => c.id === selectedAntagonistId);
        if (!antagonist || !scribeData) {
            alert("Please select an antagonist and ensure there is some story written in The Scribe.");
            return;
        }
        setJournalData(null);
        setSaveSuccess(false);
        const logic = () => api.antagonist.generateAntagonistJournal(antagonist, scribeData.scenes, allLore);
        runTask("Generating Antagonist's Journal", logic, (result) => {
            setJournalData(result);
        });
    }, [selectedAntagonistId, characters, scribeData, allLore, runTask]);

    const handleSaveToCodex = useCallback(() => {
        const antagonist = characters.find(c => c.id === selectedAntagonistId);
        if (!journalData || !currentProject || !antagonist || !scribeData) return;
    
        const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
            id: `doc-journal-${Date.now()}`,
            projectId: currentProject.id,
            name: `The Journal of ${antagonist.name}`,
            doc_type: DocType.DOCUMENT,
            content: formatJournalForCodex(journalData, antagonist.name, scribeData.scenes),
            metadata: { source: 'Antagonist\'s Journal', characterId: antagonist.id },
        };
    
        const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Antagonist's Journal");
    
        runTask('Saving Journal to Codex', logic, () => {
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2000);
            alert(`Journal "${newLore.name}" saved to Codex.`);
        });
    }, [journalData, currentProject, characters, selectedAntagonistId, scribeData, runTask]);

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Journal Parameters</h3>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Select Antagonist</label>
                        <select
                            value={selectedAntagonistId}
                            onChange={e => setSelectedAntagonistId(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
                        >
                            {characters.map(char => <option key={char.id} value={char.id}>{char.name}</option>)}
                        </select>
                    </div>
                </div>
                <button
                    onClick={handleGenerate}
                    disabled={isLoading || !selectedAntagonistId}
                    className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                >
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Journal
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                    {isLoading && !journalData && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400">
                            <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
                            <p>Delving into the villain's mind...</p>
                        </div>
                    )}
                    {!isLoading && !journalData && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <BookHeart size={48} className="mb-4" />
                            <p>The antagonist's secret journal will appear here.</p>
                        </div>
                    )}
                    {journalData && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h2 className="text-2xl font-bold">The Secret Journal</h2>
                                <div className="flex items-center gap-2">
                                     <button
                                        onClick={handleSaveToCodex}
                                        disabled={isLoading || isSaving || !journalData || saveSuccess}
                                        className="flex items-center justify-center bg-green-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-green-500 transition-colors disabled:bg-green-800 disabled:cursor-not-allowed text-sm"
                                    >
                                        {isSaving ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                                        {saveSuccess ? 'Saved!' : 'Save to Codex'}
                                    </button>
                                    <button onClick={() => setIsEmpathyModalOpen(true)} className="flex items-center gap-2 text-sm font-semibold text-yellow-300 bg-yellow-900/50 px-4 py-2 rounded-lg hover:bg-yellow-800/50">
                                        <ShieldCheck size={16} /> Villain Empathy Test
                                    </button>
                                </div>
                            </div>
                            {journalData.journal_entries.map((entry, index) => (
                                <div key={index} className="p-4 bg-gray-900/50 rounded-lg">
                                    <p className="text-xs text-gray-500 mb-2">In reaction to: <span className="font-semibold text-gray-400">"{scribeData?.scenes.find(s => s.id === entry.scene_id_reference)?.title || 'a recent event'}"</span></p>
                                    <h3 className="font-semibold text-indigo-300 italic">"{entry.event_summary}"</h3>
                                    <p className="text-sm text-gray-300 mt-2 border-l-2 border-gray-600 pl-4">{entry.private_thoughts}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            {isEmpathyModalOpen && journalData && (
                 <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setIsEmpathyModalOpen(false)}>
                    <div className="bg-gray-800 rounded-xl border border-yellow-500/50 w-full max-w-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <header className="flex justify-between items-center p-4 border-b border-gray-700">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2"><ShieldCheck className="text-yellow-400"/> Villain Empathy Test</h2>
                            <button onClick={() => setIsEmpathyModalOpen(false)} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
                        </header>
                        <div className="p-6 overflow-y-auto">
                            <h3 className="text-2xl font-bold text-yellow-300 mb-2">"{journalData.empathy_test.title}"</h3>
                            <p className="text-gray-300 whitespace-pre-wrap">{journalData.empathy_test.argument}</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AntagonistJournal;
