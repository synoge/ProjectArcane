
import React, { useState, useCallback } from 'react';
import { useTask } from '../hooks/useTask';
import { api } from '../services/aiService';
import { proceduralService, PRESET_TABLES } from '../services/proceduralService';
import { RollTable, RollTableEntry } from '../types';
import { Wand2, Loader2, Dices, RollerCoaster, BookOpen } from 'lucide-react';

const RollTableGenerator: React.FC = () => {
    const { runTask, tasks } = useTask();
    const [prompt, setPrompt] = useState('Random interesting items found in a wizard\'s tower.');
    const [numEntries, setNumEntries] = useState(10);
    const [table, setTable] = useState<Omit<RollTable, 'id' | 'projectId' | 'createdAt' | 'updatedAt'> | null>(null);
    const [rolledResult, setRolledResult] = useState<RollTableEntry | null>(null);
    const [selectedPreset, setSelectedPreset] = useState<string>('');

    const isLoading = tasks.some(t => t.name.startsWith('Generating Roll Table') && t.status === 'running');

    const handleGenerate = useCallback(() => {
        if (!prompt.trim()) return;
        setTable(null);
        setRolledResult(null);
        const logic = () => api.generators.generateRollTable(prompt, numEntries);
        runTask(`Generating Roll Table: ${prompt.substring(0, 20)}...`, logic, setTable);
    }, [prompt, numEntries, runTask]);

    const handleLoadPreset = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const presetKey = e.target.value;
        setSelectedPreset(presetKey);
        if (presetKey && PRESET_TABLES[presetKey]) {
            setTable(PRESET_TABLES[presetKey]);
            setRolledResult(null);
            setPrompt(PRESET_TABLES[presetKey].description); // Update prompt to reflect content
        }
    };

    const handleRoll = () => {
        if (!table || table.entries.length === 0) return;
        const totalWeight = table.entries.reduce((sum, entry) => sum + entry.weight, 0);
        let roll = Math.random() * totalWeight;
        for (const entry of table.entries) {
            roll -= entry.weight;
            if (roll <= 0) {
                setRolledResult(entry);
                return;
            }
        }
    };

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Table Parameters</h3>
                    
                    <div className="bg-gray-700/50 p-3 rounded-lg">
                        <label className="block text-sm font-medium text-green-300 mb-2 flex items-center gap-2"><BookOpen size={14}/> Load Offline Preset</label>
                        <select 
                            value={selectedPreset} 
                            onChange={handleLoadPreset}
                            className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2 text-sm"
                        >
                            <option value="">-- Select a Preset --</option>
                            {Object.keys(PRESET_TABLES).map(key => (
                                <option key={key} value={key}>{PRESET_TABLES[key].name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-purple-300 mb-2">Or Generate via AI</label>
                        <textarea 
                            value={prompt} 
                            onChange={e => setPrompt(e.target.value)} 
                            rows={4} 
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" 
                            placeholder="Describe what kind of table you want..."
                        />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Number of Entries: {numEntries}</label>
                        <input type="range" min="2" max="100" value={numEntries} onChange={e => setNumEntries(Number(e.target.value))} className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                    </div>
                </div>
                <button onClick={handleGenerate} disabled={isLoading} className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Table
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                     {isLoading && !table && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400">
                            <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
                            <p>Rolling the dice...</p>
                        </div>
                    )}
                    {!isLoading && !table && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <Dices size={48} className="mb-4" />
                            <p>Your generated or loaded roll table will appear here.</p>
                        </div>
                    )}
                    {table && (
                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <div>
                                    <h2 className="text-2xl font-bold text-indigo-300">{table.name}</h2>
                                    <p className="text-sm text-gray-400">{table.description}</p>
                                </div>
                                <button onClick={handleRoll} className="flex items-center bg-green-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-500">
                                    <RollerCoaster size={16} className="mr-2" /> Roll
                                </button>
                            </div>
                            {rolledResult && (
                                <div className="mb-4 p-4 bg-green-900/50 border border-green-500/50 rounded-lg">
                                    <h3 className="font-bold text-green-300">Result: <span className="text-white font-normal">{rolledResult.value}</span></h3>
                                </div>
                            )}
                            <table className="w-full text-sm text-left text-gray-300">
                                <thead className="text-xs text-gray-400 uppercase bg-gray-900/50">
                                    <tr>
                                        <th className="px-4 py-2 w-1/4">Roll (d{table.entries.reduce((s, e) => s + e.weight, 0)})</th>
                                        <th className="px-4 py-2">Result</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(() => {
                                        let currentRoll = 1;
                                        return table.entries.map((entry, i) => {
                                            const rollRange = entry.weight > 1 ? `${currentRoll}-${currentRoll + entry.weight - 1}` : `${currentRoll}`;
                                            currentRoll += entry.weight;
                                            return (
                                                <tr key={i} className="border-b border-gray-700/50">
                                                    <td className="px-4 py-2 font-mono">{rollRange}</td>
                                                    <td className="px-4 py-2">{entry.value}</td>
                                                </tr>
                                            );
                                        });
                                    })()}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RollTableGenerator;

