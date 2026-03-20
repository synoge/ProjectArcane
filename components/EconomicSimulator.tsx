import React, { useState, useCallback, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { dbService } from '../services/dbService';
import { api } from '../services/aiService';
import { EconomicOverview, QuestEconomy, WarImpact, LoreEntity } from '../types';
import { Landmark, Loader2, Wand2, AlertTriangle } from 'lucide-react';

type Tab = 'overview' | 'quest' | 'war';

const EconomicSimulator: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask, tasks } = useTask();
    const [activeTab, setActiveTab] = useState<Tab>('overview');
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);

    // Inputs
    const [questInput, setQuestInput] = useState('A three-month journey from the capital to the northern mountains to retrieve a lost artifact.');
    const [warInput, setWarInput] = useState('A prolonged border conflict between the Kingdom of Eldoria and the Red Hand Guild.');

    // Results
    const [overviewResult, setOverviewResult] = useState<EconomicOverview | null>(null);
    const [questResult, setQuestResult] = useState<QuestEconomy | null>(null);
    const [warResult, setWarResult] = useState<WarImpact | null>(null);

    const isOverviewLoading = tasks.some(t => t.name === 'Analyzing World Economy' && t.status === 'running');
    const isQuestLoading = tasks.some(t => t.name === 'Calculating Quest Economy' && t.status === 'running');
    const isWarLoading = tasks.some(t => t.name === 'Calculating War Impact' && t.status === 'running');

    useEffect(() => {
        if (currentProject) {
            dbService.getLoreForProject(currentProject.id).then(setAllLore);
        }
    }, [currentProject]);

    const handleGenerateOverview = useCallback(() => {
        setOverviewResult(null);
        runTask('Analyzing World Economy', () => api.economy.generateEconomicOverview(allLore), setOverviewResult);
    }, [allLore, runTask]);

    const handleGenerateQuest = useCallback(() => {
        if (!questInput.trim()) return;
        setQuestResult(null);
        runTask('Calculating Quest Economy', () => api.economy.calculateQuestEconomy(questInput, allLore), setQuestResult);
    }, [questInput, allLore, runTask]);

    const handleGenerateWar = useCallback(() => {
        if (!warInput.trim()) return;
        setWarResult(null);
        runTask('Calculating War Impact', () => api.economy.calculateWarImpact(warInput, allLore), setWarResult);
    }, [warInput, allLore, runTask]);

    const renderTabs = () => (
        <div className="flex border-b border-gray-700 mb-6">
            {(['overview', 'quest', 'war'] as Tab[]).map(tab => (
                <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === tab ? 'border-b-2 border-indigo-500 text-white' : 'text-gray-400 hover:text-white'}`}
                >
                    {tab.charAt(0).toUpperCase() + tab.slice(1).replace('-', ' ')}
                </button>
            ))}
        </div>
    );

    const renderContent = () => {
        switch (activeTab) {
            case 'overview':
                return (
                    <div>
                        <button onClick={handleGenerateOverview} disabled={isOverviewLoading} className="w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800 mb-4">
                            {isOverviewLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                            Analyze World Economy
                        </button>
                        {isOverviewLoading && !overviewResult && <div className="text-center p-8"><Loader2 size={24} className="animate-spin text-indigo-400 mx-auto" /></div>}
                        {overviewResult && (
                            <div className="space-y-4">
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Economic Errors & Inconsistencies</h4>
                                    {overviewResult.economic_errors.length > 0 ? (
                                        <ul className="list-disc list-inside text-red-300/80 text-sm space-y-1 mt-2">
                                            {overviewResult.economic_errors.map((error, i) => <li key={i}>{error}</li>)}
                                        </ul>
                                    ) : <p className="text-sm text-gray-400">No major economic inconsistencies found.</p>}
                                </div>
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Wealth Distribution</h4>
                                    <p className="text-sm text-gray-300">{overviewResult.wealth_distribution}</p>
                                </div>
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Trade Routes</h4>
                                    {overviewResult.trade_routes.map((route, i) => <p key={i} className="text-sm text-gray-300 mt-1"><strong>{route.route}:</strong> {route.importance} (Carries: {route.goods.join(', ')})</p>)}
                                </div>
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Resource Scarcity</h4>
                                    {overviewResult.resource_scarcity.map((res, i) => <p key={i} className="text-sm text-gray-300 mt-1"><strong>{res.resource} ({res.scarcity_level}):</strong> {res.notes}</p>)}
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'quest':
                return (
                     <div>
                        <textarea value={questInput} onChange={e => setQuestInput(e.target.value)} rows={3} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
                        <button onClick={handleGenerateQuest} disabled={isQuestLoading} className="w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800 mt-2 mb-4">
                            {isQuestLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                            Calculate Quest Economy
                        </button>
                        {isQuestLoading && !questResult && <div className="text-center p-8"><Loader2 size={24} className="animate-spin text-indigo-400 mx-auto" /></div>}
                        {questResult && (
                             <div className="space-y-4">
                                <p className="text-lg"><strong>Estimated Cost:</strong> <span className="text-indigo-300">{questResult.estimated_cost}</span></p>
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Cost Breakdown</h4>
                                    {questResult.cost_breakdown.map((item, i) => <p key={i} className="text-sm text-gray-300 mt-1"><strong>{item.category} ({item.cost}):</strong> {item.details}</p>)}
                                </div>
                                 <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Funding Suggestions</h4>
                                    <ul className="list-disc list-inside text-gray-300 text-sm space-y-1 mt-2">
                                        {questResult.funding_suggestions.map((s, i) => <li key={i}>{s}</li>)}
                                    </ul>
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'war':
                return (
                     <div>
                        <textarea value={warInput} onChange={e => setWarInput(e.target.value)} rows={3} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
                        <button onClick={handleGenerateWar} disabled={isWarLoading} className="w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800 mt-2 mb-4">
                            {isWarLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                            Calculate War Impact
                        </button>
                        {isWarLoading && !warResult && <div className="text-center p-8"><Loader2 size={24} className="animate-spin text-indigo-400 mx-auto" /></div>}
                        {warResult && (
                             <div className="space-y-4">
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Civilian Life Impact</h4>
                                    <p className="text-sm text-gray-300">{warResult.civilian_life_impact}</p>
                                </div>
                                <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Supply Chain Impacts</h4>
                                    <ul className="list-disc list-inside text-gray-300 text-sm space-y-1 mt-2">
                                        {warResult.supply_chain_impacts.map((s, i) => <li key={i}>{s}</li>)}
                                    </ul>
                                </div>
                                 <div>
                                    <h4 className="font-bold text-lg text-indigo-300">Price Changes</h4>
                                    {warResult.price_changes.map((item, i) => <p key={i} className="text-sm text-gray-300 mt-1"><strong>{item.item}:</strong> <span className="text-red-300">{item.change}</span> - {item.reason}</p>)}
                                </div>
                            </div>
                        )}
                    </div>
                );
        }
    };

    return (
        <div className="p-6 h-full flex flex-col">
            <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                {renderTabs()}
                <div className="min-h-[400px]">
                    {!tasks.some(t => t.status === 'running' && t.name.includes('conomy')) && !overviewResult && !questResult && !warResult && (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500 pt-16">
                            <Landmark size={48} className="mb-4" />
                            <p>Simulate your world's economy.</p>
                        </div>
                    )}
                    {renderContent()}
                </div>
            </div>
        </div>
    );
};

export default EconomicSimulator;
