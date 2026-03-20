import React, { useState, useCallback, useEffect, useRef } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { WorldEvent, LoreEntity, ScribeData } from '../types';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { Icon } from '../components/Icon';
import HelpModal from '../components/HelpModal';


const LivingWorldSimulator: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [scribeData, setScribeData] = useState<ScribeData | null>(null);
  const [scenario, setScenario] = useState<string>('A severe famine hits the northern provinces.');
  const [eventLog, setEventLog] = useState<WorldEvent[] | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  
  // New state for enhanced simulation
  const [simulationSpeed, setSimulationSpeed] = useState(500); // ms delay
  const [eventFrequency, setEventFrequency] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [eventToInject, setEventToInject] = useState<string>('');
  const [animatedEventLog, setAnimatedEventLog] = useState<WorldEvent[]>([]);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const isSimulating = tasks.some(t => t.name === 'Running Simulation' && t.status === 'running');
  const isSuggesting = tasks.some(t => t.name === 'Suggesting Scenarios' && t.status === 'running');
  const isInjecting = tasks.some(t => t.name === 'Injecting Event' && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(setAllLore);
      dbService.getScribeData(currentProject.id).then(setScribeData);
    }
  }, [currentProject]);

  const handleSimulate = useCallback(() => {
    if (!scenario.trim()) return;
    
    setEventLog(null);
    animationTimeoutRef.current.forEach(clearTimeout);
    setAnimatedEventLog([]);
    
    const simulationLogic = () => api.simulator.runSimulation(scenario, allLore, { eventFrequency });
    
    runTask('Running Simulation', simulationLogic, (log) => {
        setEventLog(log);
    });
  }, [scenario, allLore, runTask, eventFrequency]);
  
  const handleSuggest = useCallback(() => {
    setSuggestions([]);
    const suggestionLogic = () => api.simulator.suggestScenarios(allLore, scribeData);
    runTask('Suggesting Scenarios', suggestionLogic, setSuggestions);
  }, [allLore, scribeData, runTask]);

  const handleInjectEvent = useCallback(() => {
    if (!eventToInject.trim()) return;
    const currentYear = animatedEventLog.length > 0 ? Math.max(...animatedEventLog.map(e => e.year)) : 1;
    const logic = () => api.simulator.injectEvent(eventToInject, allLore, currentYear);
    runTask('Injecting Event', logic, (newEvent) => {
        const newLog = [...(eventLog || []), newEvent].sort((a, b) => a.year - b.year);
        setEventLog(newLog); // This will re-trigger the animation useEffect
        setEventToInject('');
    });
  }, [eventToInject, allLore, eventLog, animatedEventLog, runTask]);


  useEffect(() => {
    animationTimeoutRef.current.forEach(clearTimeout);
    animationTimeoutRef.current = [];
    setAnimatedEventLog([]);

    if (eventLog) {
        eventLog.forEach((event, index) => {
            const timeout = setTimeout(() => {
                setAnimatedEventLog(prev => [...prev, event].sort((a, b) => a.year - b.year || a.event.localeCompare(b.event)));
            }, index * (1000 - simulationSpeed)); // Inverted speed mapping
            animationTimeoutRef.current.push(timeout);
        });
    }
    return () => {
        animationTimeoutRef.current.forEach(clearTimeout);
    };
  }, [eventLog, simulationSpeed]);


  const groupedEvents = animatedEventLog.reduce((acc, event) => {
    const year = String(event.year);
    if (!acc[year]) {
        acc[year] = [];
    }
    acc[year].push(event);
    return acc;
  }, {} as Record<string, WorldEvent[]>);

  return (
    <div className="p-8 h-full flex flex-col bg-black">
      <style>{`
        @keyframes event-fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .event-item {
          animation: event-fade-in 0.5s ease-out forwards;
        }
      `}</style>
      {isHelpOpen && <HelpModal contentKey="LIVING_WORLD" onClose={() => setIsHelpOpen(false)} />}
      <header className="mb-6 flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-extrabold text-white tracking-tight">Living World Simulator</h1>
          <p className="mt-2 text-lg text-gray-400">Press 'play' on your world. Define a high-level event and see how your agents react.</p>
        </div>
        <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full">
            <Icon name="helpCircle" />
        </button>
      </header>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-gray-900 p-6 rounded-xl border border-gray-800/50">
            <label htmlFor="scenario" className="block text-sm font-medium text-gray-300 mb-2">Simulation Event</label>
            <textarea
            id="scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="e.g., A new, charismatic leader emerges in the Red Hand Guild."
            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
            rows={3}
            />
            <div className="grid grid-cols-2 gap-4 mt-4">
                <div>
                    <label className="block text-xs text-gray-400 mb-1">Event Frequency</label>
                    <select value={eventFrequency} onChange={e => setEventFrequency(e.target.value as any)} className="w-full bg-gray-800 border border-gray-700 rounded-md p-2 text-sm">
                        <option>Low</option>
                        <option>Medium</option>
                        <option>High</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs text-gray-400 mb-1">Animation Speed</label>
                    <input type="range" min="0" max="950" value={simulationSpeed} onChange={e => setSimulationSpeed(Number(e.target.value))} className="w-full mt-2 accent-purple-500" />
                </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
                <button
                onClick={handleSimulate}
                disabled={isSimulating}
                className="flex items-center justify-center bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                {isSimulating ? (
                    <><Icon name="loader2" className="animate-spin -ml-1 mr-3 h-5 w-5" />Simulating...</>
                ) : (
                    <><Icon name="sparkles" className="h-5 w-5 mr-2" />Run Simulation</>
                )}
                </button>
                <button
                    onClick={handleSuggest}
                    disabled={isSuggesting}
                    className="flex items-center justify-center bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors disabled:bg-gray-800"
                >
                    {isSuggesting ? (
                        <><Icon name="loader2" className="animate-spin -ml-1 mr-3 h-5 w-5" />Suggesting...</>
                    ) : (
                        <><Icon name="lightbulb" className="h-5 w-5 mr-2" />Suggest Scenarios</>
                    )}
                </button>
            </div>
            {suggestions.length > 0 && (
                <div className="mt-4 border-t border-gray-700 pt-4">
                    <h4 className="text-sm font-semibold text-gray-300 mb-2">Suggestions:</h4>
                    <div className="flex flex-wrap gap-2">
                        {suggestions.map((s, i) => (
                            <button key={i} onClick={() => setScenario(s)} className="text-xs bg-purple-900/50 text-purple-300 px-3 py-1 rounded-full hover:bg-purple-800/70">
                                {s}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
        <div className="bg-gray-900 p-6 rounded-xl border border-gray-800/50 flex flex-col">
            <label htmlFor="inject-event" className="block text-sm font-medium text-gray-300 mb-2">Inject Event</label>
            <textarea
                id="inject-event"
                value={eventToInject}
                onChange={e => setEventToInject(e.target.value)}
                placeholder="e.g., A key character is assassinated."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors flex-grow"
                rows={3}
            />
            <button
                onClick={handleInjectEvent}
                disabled={isInjecting}
                className="flex items-center justify-center mt-4 bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
                {isInjecting ? (
                    <><Icon name="loader2" className="animate-spin h-5 w-5 mr-2" />Injecting...</>
                ) : (
                    <><Icon name="send" className="h-5 w-5 mr-2" />Inject Event</>
                )}
            </button>
        </div>
      </div>

      <div className="flex-grow w-full bg-gray-900 rounded-xl border border-gray-800/50 p-6 overflow-y-auto">
        <h2 className="text-2xl font-bold text-white mb-6">Simulation Results</h2>
        {animatedEventLog.length > 0 ? (
          <div className="relative px-2">
            <div className="space-y-10">
              {Object.entries(groupedEvents).map(([year, events], yearIndex) => (
                <div key={year} className="relative">
                  {yearIndex < Object.keys(groupedEvents).length - 1 &&
                    <div className="absolute top-5 left-5 h-full w-0.5 bg-gray-700"></div>
                  }
                  <div className="absolute top-0 left-0 w-10 h-10 rounded-full bg-gray-900 border-2 border-purple-500 flex items-center justify-center font-bold text-purple-300 z-10">
                    {year}
                  </div>
                  <div className="ml-16 space-y-4">
                    {(events as WorldEvent[]).map((event, index) => (
                      <div key={index} className="bg-gray-800/60 p-4 rounded-lg border border-transparent hover:border-gray-700 transition-colors event-item">
                        <p className="text-gray-300">{event.event}</p>
                        <div className="mt-3 text-xs text-gray-500">
                          <span className="font-semibold">Affected:</span> {event.affected_entities.join(', ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
           <div className="h-full flex items-center justify-center flex-col text-gray-500">
             {isSimulating ? (
                <>
                  <Icon name="loader2" className="animate-spin h-8 w-8 text-purple-400 mb-4" />
                  <p className='text-lg font-semibold text-gray-400'>Simulation in progress...</p>
                  <p className="text-sm mt-1">Check the Task Runner for progress.</p>
                </>
             ) : eventLog === null ? (
                <>
                  <Icon name="calendarDays" size={48} className="mb-4" />
                  <p>Simulation results will appear here.</p>
                </>
             ) : (
                <>
                  <Icon name="calendarDays" size={48} className="mb-4" />
                  <p>Simulation complete.</p>
                  <p className="text-sm mt-1">No significant events were generated.</p>
                </>
             )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LivingWorldSimulator;
