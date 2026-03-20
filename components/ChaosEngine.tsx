import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { useTask } from '../hooks/useTask';
import { useProject } from '../hooks/useProject';
import { LoreEntity, ChaosSeverity, ChaosEvent } from '../types';
import { Wand2, Loader2, Zap, AlertTriangle, Check, ShieldQuestion } from 'lucide-react';

const severities: ChaosSeverity[] = ['Minor Disruption', 'Major Event', 'Cataclysm', 'World-Ending Event'];

const ChaosEngine: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    const [severity, setSeverity] = useState<ChaosSeverity>('Major Event');
    const [quantumDice, setQuantumDice] = useState(false);
    const [generatedEvents, setGeneratedEvents] = useState<ChaosEvent[]>([]);

    const isLoading = tasks.some(t => t.name === 'Generating Chaos Event' && t.status === 'running');
    const isInjecting = tasks.some(t => t.name === 'Injecting Chaos' && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(setAllLore);
        }
    }, [currentProject]);

    const handleGenerate = useCallback(() => {
        setGeneratedEvents([]);
        const generationLogic = quantumDice
            ? () => api.chaos.generateQuantumDiceChain(allLore)
            : () => api.chaos.generateChaosEvent(severity, allLore).then(event => [event]);
        
        runTask('Generating Chaos Event', generationLogic, (events) => {
            setGeneratedEvents(events);
        });
    }, [severity, quantumDice, allLore, runTask]);

    const handleInject = useCallback(() => {
        if (generatedEvents.length === 0 || !currentProject) return;

        const injectionLogic = async () => {
            const allImpacts = generatedEvents.flatMap(e => e.impacts);
            for (const impact of allImpacts) {
                const loreToUpdate = await dbService.getLoreEntity(impact.entity_id);
                if (loreToUpdate) {
                    const updatedContent = `${loreToUpdate.content}\n\n--- Chaos Event: ${generatedEvents.find(e => e.impacts.includes(impact))?.title} ---\n${impact.impact_description}`;
                    await dbService.saveLoreEntity({ ...loreToUpdate, content: updatedContent }, `Chaos Event: ${generatedEvents[0].title}`);
                }
            }
        };

        runTask('Injecting Chaos', injectionLogic, () => {
            // Potentially show a success message or clear the generated events
            setGeneratedEvents([]); 
            alert('Chaos successfully injected into your world lore!');
        });

    }, [generatedEvents, currentProject, runTask]);

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Chaos Parameters</h3>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Event Severity</label>
                        <select
                            value={severity}
                            onChange={e => setSeverity(e.target.value as ChaosSeverity)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
                            disabled={quantumDice}
                        >
                            {severities.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div className="border-t border-gray-700/50 pt-4">
                        <label className="flex items-center justify-between cursor-pointer">
                            <span className="flex items-center">
                                <AlertTriangle className="h-5 w-5 mr-2 text-yellow-400" />
                                <span className="font-semibold">Quantum Dice Mode</span>
                            </span>
                            <div className={`w-12 h-6 flex items-center bg-gray-600 rounded-full p-1 transition duration-300 ${quantumDice ? 'bg-indigo-500' : ''}`}>
                                <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-300 ${quantumDice ? 'translate-x-6' : ''}`}></div>
                                <input type="checkbox" className="hidden" checked={quantumDice} onChange={e => setQuantumDice(e.target.checked)} />
                            </div>
                        </label>
                        <p className="text-xs text-gray-400 mt-2">Generates an escalating chain of 3 catastrophes instead of a single event. Ignores severity setting.</p>
                    </div>
                </div>
                <button
                    onClick={handleGenerate}
                    disabled={isLoading || isInjecting}
                    className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                >
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Unleash Chaos
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-2">
                    <h3 className="text-lg font-semibold text-white">Generated Event(s)</h3>
                    {generatedEvents.length > 0 && (
                        <button onClick={handleInject} disabled={isInjecting || isLoading} className="flex items-center justify-center bg-red-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-500 disabled:bg-red-800">
                             {isInjecting ? <Loader2 className="animate-spin mr-2" /> : <Check className="h-5 w-5 mr-2" />}
                             Inject into Lore
                        </button>
                    )}
                </div>
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                    {isLoading && <div className="h-full flex flex-col items-center justify-center text-gray-400"><Loader2 size={32} className="animate-spin mb-4 text-indigo-400" /><p>Summoning Chaos...</p></div>}
                    {!isLoading && generatedEvents.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <Zap size={48} className="mb-4" />
                            <p>Generated chaos events will appear here.</p>
                        </div>
                    )}
                    {generatedEvents.length > 0 && (
                        <div className="space-y-6">
                            {generatedEvents.map((event, index) => (
                                <div key={event.title + index} className="p-4 bg-gray-900/50 rounded-lg">
                                    <h3 className="text-xl font-semibold text-indigo-300">{event.title}</h3>
                                    {quantumDice && <span className="text-xs font-bold text-yellow-400">CHAIN EVENT #{index + 1}</span>}
                                    <p className="text-sm text-gray-300 mt-2 mb-4">{event.description}</p>
                                    <div className="border-t border-gray-700/50 pt-3 space-y-3">
                                        <h4 className="font-semibold text-gray-200">Impacted Entities:</h4>
                                        {event.impacts.map(impact => (
                                            <div key={impact.entity_id} className="text-sm pl-4 border-l-2 border-gray-700">
                                                <strong className="font-semibold text-gray-300 block">{impact.entity_name}</strong>
                                                <p className="text-gray-400">{impact.impact_description}</p>
                                                {(impact as any).survival_probability && (
                                                    <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><ShieldQuestion size={12}/> Survival Probability: <span className="font-bold">{(impact as any).survival_probability}</span></p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ChaosEngine;
