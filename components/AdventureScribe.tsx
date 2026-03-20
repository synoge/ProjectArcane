

import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { DocType, LoreEntity } from '../types';
import LoreSelector from './LoreSelector';
import { Icon } from './Icon';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';

const AdventureScribe: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [prompt, setPrompt] = useState('A quest involving Sir Kellen, the Whispering Caves, and the growing tensions with the Red Hand Guild.');
  const [selectedLore, setSelectedLore] = useState<LoreEntity[]>([]);
  const [generatedContent, setGeneratedContent] = useState<string>('');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isLoading = tasks.some(t => t.name === 'Generating Quest' && t.status === 'running');
  const isSuggesting = tasks.some(t => t.name === 'Suggesting Quests' && t.status === 'running');
  const isSaving = tasks.some(t => t.name === 'Saving Quest to Codex' && t.status === 'running');


  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(setAllLore);
    }
  }, [currentProject]);

  const handleGenerate = useCallback(() => {
    if (!prompt.trim()) {
      return;
    }
    setGeneratedContent('');
    setSaveSuccess(false);
    
    const generationLogic = () => api.scribe.generateQuest(prompt, selectedLore, allLore);
    
    runTask('Generating Quest', generationLogic, (content) => {
        setGeneratedContent(content);
    });
  }, [prompt, selectedLore, allLore, runTask]);
  
  const handleSuggest = useCallback(() => {
    setSuggestions([]);
    const logic = () => api.scribe.suggestQuestPrompts(allLore);
    runTask('Suggesting Quests', logic, setSuggestions);
  }, [allLore, runTask]);

  const handleSaveToCodex = useCallback(() => {
    if (!generatedContent || !currentProject) return;

    const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
        id: `doc-quest-${Date.now()}`,
        projectId: currentProject.id,
        name: `Quest: ${prompt.substring(0, 40)}...`,
        doc_type: DocType.DOCUMENT,
        content: generatedContent,
        metadata: { source: 'Adventure Scribe' },
    };

    const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Adventure Scribe");

    runTask('Saving Quest to Codex', logic, () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        alert(`Quest "${newLore.name}" saved to Codex.`);
    });
  }, [generatedContent, currentProject, prompt, runTask]);

  return (
    <div className="p-6 h-full flex flex-col">
      {isSelectorOpen && (
        <LoreSelector
          allLore={allLore}
          onClose={() => setIsSelectorOpen(false)}
          onSelect={(lore) => {
            setSelectedLore(lore);
            setIsSelectorOpen(false);
          }}
          initiallySelected={selectedLore}
        />
      )}
      <div className="flex-none mb-4">
        <label htmlFor="quest-prompt" className="block text-sm font-medium text-gray-300 mb-2">Quest Prompt</label>
        <textarea
          id="quest-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the quest you want to generate..."
          className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
          rows={3}
        />
        {suggestions.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-gray-700 pt-4">
                <h4 className="text-sm font-semibold text-gray-300 mb-1">Suggestions:</h4>
                <div className="flex flex-wrap gap-2">
                    {suggestions.map((s, i) => (
                        <button key={i} onClick={() => setPrompt(s)} className="text-xs bg-purple-900/50 text-purple-300 px-3 py-1 rounded-full hover:bg-purple-800/70">
                            {s}
                        </button>
                    ))}
                </div>
            </div>
        )}
        <div className="flex justify-between items-center mt-4">
          <div className="flex gap-2">
            <button onClick={() => setIsSelectorOpen(true)} className="bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 transition-colors">
                Include Lore ({selectedLore.length})
            </button>
             <button onClick={handleSuggest} disabled={isSuggesting} className="bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-500 transition-colors disabled:bg-gray-800 flex items-center justify-center">
                {isSuggesting ? <Icon name="loader2" className="animate-spin h-5 w-5" /> : <Icon name="lightbulb" className="h-5 w-5" />}
            </button>
          </div>
          <button
            onClick={handleGenerate}
            disabled={isLoading}
            className="flex items-center justify-center bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Generating...' : <><Icon name="wand2" className="h-5 w-5 mr-2" />Generate</>}
          </button>
        </div>
      </div>

      <div className="flex-grow w-full bg-gray-900/60 rounded-xl p-4 overflow-y-auto">
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-lg font-bold text-white">Generated Quest</h3>
          <button
            onClick={handleSaveToCodex}
            disabled={isLoading || isSaving || !generatedContent || saveSuccess}
            className="flex items-center justify-center bg-green-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-green-500 transition-colors disabled:bg-green-800 disabled:cursor-not-allowed text-sm"
          >
            {isSaving ? <Icon name="loader2" className="animate-spin h-4 w-4 mr-2" /> : <Icon name="save" className="h-4 w-4 mr-2" />}
            {saveSuccess ? 'Saved!' : 'Save to Codex'}
          </button>
        </div>
        {isLoading && !generatedContent ? (
             <div className="h-full flex items-center justify-center flex-col text-gray-500">
                <svg className="animate-spin h-6 w-6 text-purple-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p>Generating...</p>
             </div>
        ) : generatedContent ? (
          <pre className="text-gray-300 whitespace-pre-wrap font-sans">{generatedContent}</pre>
        ) : (
          <div className="h-full flex items-center justify-center flex-col text-gray-500">
             <Icon name="scrollText" size={32} className="mb-4" />
             <p>Quest details will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdventureScribe;

