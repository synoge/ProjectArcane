import React, { useState, useCallback } from 'react';
import { useTask } from '../hooks/useTask';
import { api } from '../services/aiService';
import { GameSystem, Statblock } from '../types';
import { Wand2, Loader2, FileText } from 'lucide-react';

const systems: GameSystem[] = ['D&D 5e', 'Pathfinder 2e', 'Generic'];

const StatValue: React.FC<{ value: any }> = ({ value }) => {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return <pre className="whitespace-pre-wrap font-sans text-gray-400 inline"> {String(value)}</pre>;
    }
    if (Array.isArray(value)) {
        return <pre className="whitespace-pre-wrap font-sans text-gray-400 inline"> {value.join(', ')}</pre>;
    }
    if (typeof value === 'object' && value !== null) {
        return (
            <div className="pl-4 mt-1 border-l border-gray-600">
                {Object.entries(value).map(([key, subValue]) => (
                    <div key={key}>
                        <strong className="text-gray-400">{key}:</strong>
                        <StatValue value={subValue} />
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

const StatblockGenerator: React.FC = () => {
    const { runTask, tasks } = useTask();
    const [prompt, setPrompt] = useState('A goblin shaman that uses wild magic.');
    const [system, setSystem] = useState<GameSystem>('D&D 5e');
    const [statblock, setStatblock] = useState<Omit<Statblock, 'id' | 'projectId' | 'createdAt' | 'updatedAt'> | null>(null);

    const isLoading = tasks.some(t => t.name.startsWith('Generating Statblock') && t.status === 'running');

    const handleGenerate = useCallback(() => {
        if (!prompt.trim()) return;
        setStatblock(null);
        const logic = () => api.generators.generateStatblock(prompt, system);
        runTask(`Generating Statblock: ${prompt.substring(0, 20)}...`, logic, setStatblock);
    }, [prompt, system, runTask]);

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Statblock Parameters</h3>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Game System</label>
                        <select value={system} onChange={e => setSystem(e.target.value as GameSystem)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                            {systems.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Creature/NPC Prompt</label>
                        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={4} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
                    </div>
                </div>
                <button onClick={handleGenerate} disabled={isLoading} className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Statblock
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                     {isLoading && !statblock && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400">
                            <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
                            <p>Calculating combat ratings...</p>
                        </div>
                    )}
                    {!isLoading && !statblock && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <FileText size={48} className="mb-4" />
                            <p>Your generated statblock will appear here.</p>
                        </div>
                    )}
                    {statblock && (
                        <div className="p-4 bg-gray-900/50 rounded-lg">
                            <h2 className="text-2xl font-bold text-indigo-300 border-b-2 border-indigo-500/50 pb-2 mb-3">{statblock.name}</h2>
                            <div className="space-y-2 text-sm">
                                {Object.entries(statblock.stats).map(([key, value]) => (
                                    <div key={key}>
                                        <strong className="text-gray-300">{key}:</strong>
                                        <StatValue value={value} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StatblockGenerator;
