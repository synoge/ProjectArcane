

import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { Character, DocType, LoreEntity } from '../types';
import { Icon } from './Icon';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';

const CharacterBiographer: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('');
  const [generatedContent, setGeneratedContent] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isLoading = tasks.some(t => t.name === 'Generating Biography' && t.status === 'running');
  const isSaving = tasks.some(t => t.name === 'Saving Biography to Codex' && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(lore => {
        setAllLore(lore);
        const chars = lore.filter(e => e.doc_type === DocType.CHARACTER) as Character[];
        setCharacters(chars);
        
        if (chars.length > 0) {
            const currentSelectionIsValid = chars.some(c => c.id === selectedCharacterId);
            if (!currentSelectionIsValid) {
                setSelectedCharacterId(chars[0].id);
            }
        } else {
            setSelectedCharacterId('');
        }
      });
    } else {
        setAllLore([]);
        setCharacters([]);
        setSelectedCharacterId('');
    }
  }, [currentProject, selectedCharacterId]);

  useEffect(() => {
    setSaveSuccess(false);
  }, [selectedCharacterId]);

  const handleGenerate = useCallback(() => {
    const character = characters.find(c => c.id === selectedCharacterId);
    if (!character) {
      return;
    }
    setGeneratedContent('');
    setSaveSuccess(false);
    
    const generationLogic = () => api.scribe.generateCharacterBiography(character, allLore);
    
    runTask('Generating Biography', generationLogic, (content) => {
        setGeneratedContent(content);
    });
  }, [selectedCharacterId, characters, allLore, runTask]);

  const handleSaveToCodex = useCallback(() => {
    const character = allLore.find(c => c.id === selectedCharacterId);
    if (!character || !generatedContent) return;

    const logic = async () => {
        const updatedCharacter = { ...character, content: generatedContent } as LoreEntity;
        await dbService.saveLoreEntity(updatedCharacter, "Updated with AI-generated biography");
    };
    
    runTask('Saving Biography to Codex', logic, () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
    });
  }, [selectedCharacterId, generatedContent, allLore, runTask]);

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex-none mb-4">
        <div className="flex justify-between items-end gap-4">
            <div className="flex-grow">
                <label htmlFor="character-select" className="block text-sm font-medium text-gray-300 mb-2">Character:</label>
                <select 
                    id="character-select"
                    value={selectedCharacterId}
                    onChange={(e) => setSelectedCharacterId(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                >
                    {characters.map(char => (
                        <option key={char.id} value={char.id}>{char.name}</option>
                    ))}
                </select>
            </div>
          <button
            onClick={handleGenerate}
            disabled={isLoading || !selectedCharacterId}
            className="flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 transition-colors disabled:bg-indigo-800 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Generating...' : <><Icon name="wand2" className="h-5 w-5 mr-2" />Generate Biography</>}
          </button>
        </div>
      </div>

      <div className="flex-grow w-full bg-gray-800/60 rounded-xl p-4 overflow-y-auto">
        <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-bold text-white">Generated Biography</h3>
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
                <svg className="animate-spin h-6 w-6 text-indigo-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p>Generating...</p>
             </div>
        ) : generatedContent ? (
          <pre className="text-gray-300 whitespace-pre-wrap font-sans">{generatedContent}</pre>
        ) : (
          <div className="h-full flex items-center justify-center flex-col text-gray-500">
             <Icon name="user" size={32} className="mb-4" />
             <p>Select a character and generate their detailed biography.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacterBiographer;

