

import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { Character, DocType, LoreEntity } from '../types';
import { Icon } from './Icon';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';

const ScribesDesk: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [prompt, setPrompt] = useState('letter to King Theron regarding their secret alliance and the increased guild activity near the borders.');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('');
  const [generatedContent, setGeneratedContent] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isLoading = tasks.some(t => t.name === 'Generating Artifact' && t.status === 'running');
  const isSaving = tasks.some(t => t.name === 'Saving Artifact to Codex' && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(lore => {
        const chars = lore.filter(e => e.doc_type === DocType.CHARACTER) as Character[];
        setCharacters(chars);
        if (chars.length > 0 && !selectedCharacterId) {
            // Find a specific character to default to, if possible, for consistency
            const elara = chars.find(c => c.name === "Queen Elara");
            setSelectedCharacterId(elara ? elara.id : chars[0].id);
        }
      });
    }
  }, [currentProject, selectedCharacterId]);


  const handleGenerate = useCallback(() => {
    const character = characters.find(c => c.id === selectedCharacterId);
    if (!prompt.trim() || !character) {
      return;
    }
    setGeneratedContent('');
    setSaveSuccess(false);
    
    const generationLogic = () => api.scribe.generateArtifact(prompt, character);

    runTask('Generating Artifact', generationLogic, (content) => {
        setGeneratedContent(content);
    });
  }, [prompt, selectedCharacterId, characters, runTask]);

  const handleSaveToCodex = useCallback(() => {
    const character = characters.find(c => c.id === selectedCharacterId);
    if (!generatedContent || !currentProject || !character) return;

    const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
        id: `doc-artifact-${Date.now()}`,
        projectId: currentProject.id,
        name: `${character.name}'s ${prompt.substring(0, 30)}...`,
        doc_type: DocType.DOCUMENT,
        content: generatedContent,
        metadata: { source: 'Scribe\'s Desk', authorId: character.id },
    };

    const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Scribe's Desk");

    runTask('Saving Artifact to Codex', logic, () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        alert(`Artifact "${newLore.name}" saved to Codex.`);
    });
  }, [generatedContent, currentProject, prompt, characters, selectedCharacterId, runTask]);

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex-none mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
                <label htmlFor="character-voice" className="block text-sm font-medium text-gray-300 mb-2">Voice:</label>
                <select 
                    id="character-voice"
                    value={selectedCharacterId}
                    onChange={(e) => setSelectedCharacterId(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                >
                    {characters.map(char => (
                        <option key={char.id} value={char.id}>{char.name}</option>
                    ))}
                </select>
            </div>
            <div className="md:col-span-2">
                <label htmlFor="artifact-prompt" className="block text-sm font-medium text-gray-300 mb-2">Artifact to Generate:</label>
                <textarea
                    id="artifact-prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., a royal decree, a desperate journal entry, a coded message..."
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                    rows={1}
                />
            </div>
        </div>
        <div className="flex justify-end mt-2">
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
          <h3 className="text-lg font-bold text-white">Generated Artifact</h3>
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
             <Icon name="bookUser" size={32} className="mb-4" />
             <p>Artifact text will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScribesDesk;

