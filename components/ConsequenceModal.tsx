import React, { useState } from 'react';
import { Scene, ConsequenceTrigger, ConsequenceNode, LoreEntity } from '../types';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';
import { X, Wand2, Loader2, Share2, CornerDownRight } from 'lucide-react';

const ConsequenceTreeView: React.FC<{ node: ConsequenceNode; level: number }> = ({ node, level }) => (
    <div>
        <p className="flex items-start">
            {level > 0 && <CornerDownRight size={16} className="mr-2 mt-1 flex-shrink-0 text-gray-500" />}
            <span>{node.description}</span>
        </p>
        {node.children.length > 0 && (
            <div className={`pl-${level > 0 ? 6 : 2} mt-1 space-y-1`}>
                {node.children.map((child, i) => <ConsequenceTreeView key={i} node={child} level={level + 1} />)}
            </div>
        )}
    </div>
);

interface ConsequenceModalProps {
  scene: Scene;
  allScenes: Scene[];
  allLore: LoreEntity[];
  onClose: () => void;
  onSave: (sceneId: string, newTrigger: ConsequenceTrigger) => void;
}

const ConsequenceModal: React.FC<ConsequenceModalProps> = ({ scene, allScenes, allLore, onClose, onSave }) => {
    const { runTask, tasks } = useTask();
    const [triggerText, setTriggerText] = useState('');
    const [result, setResult] = useState<Omit<ConsequenceTrigger, 'id'> | null>(null);

    const isGenerating = tasks.some(t => t.name === 'Generating Consequences' && t.status === 'running');
    
    const handleGenerate = () => {
        if (!triggerText.trim()) return;
        setResult(null);

        const logic = () => api.scribe.generateConsequences(triggerText, scene, allScenes, allLore);
        
        runTask('Generating Consequences', logic, (data) => {
            setResult(data);
        });
    };

    const handleSave = () => {
        if (!result) return;
        const newTrigger: ConsequenceTrigger = { ...result, id: `trigger-${Date.now()}` };
        onSave(scene.id, newTrigger);
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-3xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">Consequence Engine</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
                </header>
                <div className="p-6 overflow-y-auto flex-grow">
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-300 mb-2">Key Decision / Action (The "Trigger")</label>
                        <textarea
                            value={triggerText}
                            onChange={e => setTriggerText(e.target.value)}
                            placeholder={`e.g., "The protagonist decides to betray the King." in scene "${scene.title}"`}
                            rows={3}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
                        />
                        <button
                            onClick={handleGenerate}
                            disabled={isGenerating || !triggerText.trim()}
                            className="mt-2 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                        >
                            {isGenerating ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                            Generate Consequences
                        </button>
                    </div>

                    {isGenerating && !result && <div className="text-center py-8"><Loader2 className="h-8 w-8 animate-spin text-indigo-400 mx-auto" /></div>}
                    
                    {result && (
                        <div className="space-y-4 pt-4 border-t border-gray-700">
                            <div className="p-3 bg-gray-900/50 rounded-lg">
                                <h3 className="font-bold text-lg text-indigo-300 mb-2">Immediate Consequences</h3>
                                <div className="text-sm text-gray-300 space-y-1"><ConsequenceTreeView node={result.immediate} level={0} /></div>
                            </div>
                             <div className="p-3 bg-gray-900/50 rounded-lg">
                                <h3 className="font-bold text-lg text-indigo-300 mb-2">Short-Term Consequences</h3>
                                <div className="text-sm text-gray-300 space-y-1"><ConsequenceTreeView node={result.shortTerm} level={0} /></div>
                            </div>
                             <div className="p-3 bg-gray-900/50 rounded-lg">
                                <h3 className="font-bold text-lg text-indigo-300 mb-2">Long-Term Consequences</h3>
                                <div className="text-sm text-gray-300 space-y-1"><ConsequenceTreeView node={result.longTerm} level={0} /></div>
                            </div>
                        </div>
                    )}
                </div>
                {result && (
                    <footer className="p-4 border-t border-gray-700 flex justify-end">
                        <button
                            onClick={handleSave}
                            className="flex items-center bg-green-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-500"
                        >
                            <Share2 className="h-5 w-5 mr-2" />
                            Save Trigger to Scene
                        </button>
                    </footer>
                )}
            </div>
        </div>
    );
};

export default ConsequenceModal;

