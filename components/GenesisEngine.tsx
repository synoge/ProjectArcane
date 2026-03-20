import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { LoreEntity, WorldGenerationResult, DocType } from '../types';
import LoreSelector from './LoreSelector';
import { Sunrise, Wand2, Loader2, Save } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';

const GenesisEngine: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  
  // Inputs
  const [seedType, setSeedType] = useState<'codex' | 'manual'>('manual');
  const [selectedLore, setSelectedLore] = useState<LoreEntity | null>(null);
  const [manualDescription, setManualDescription] = useState('A grizzled cyborg detective haunted by his past, operating in a rain-soaked, neon-lit metropolis.');
  const [scope, setScope] = useState('City & Hinterlands');
  const [detail, setDetail] = useState('Medium');
  
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [result, setResult] = useState<WorldGenerationResult | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isLoading = tasks.some(t => t.name === 'Generating World with Genesis Engine' && t.status === 'running');
  const isSaving = tasks.some(t => t.name === 'Saving Generated World' && t.status === 'running');

  useEffect(() => {
    if (currentProject) {
      dbService.getLoreForProject(currentProject.id).then(setAllLore);
    }
  }, [currentProject]);

  const handleGenerate = useCallback(() => {
    const seed = seedType === 'codex' ? selectedLore : manualDescription;
    if (!seed || (typeof seed === 'string' && !seed.trim())) return;
    
    setResult(null);
    setSaveSuccess(false);
    
    const generationLogic = () => api.generators.generateWorldFromSeed(seed, scope, detail);
    
    runTask('Generating World with Genesis Engine', generationLogic, setResult);
  }, [seedType, selectedLore, manualDescription, scope, detail, runTask]);
  
  const handleSaveToCodex = useCallback(() => {
    if (!result || !currentProject) return;

    const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
        id: `doc-world-${Date.now()}`,
        projectId: currentProject.id,
        name: `World: ${result.worldName}`,
        doc_type: DocType.DOCUMENT,
        content: `
# ${result.worldName}

## Overview
${result.overview}

## Geography
${result.geography}

## History
${result.history}

## Culture
${result.culture}

## Factions
${result.factions.map(f => `- ${f}`).join('\n')}

## Technology / Magic
${result.technology}
        `.trim(),
        metadata: { source: 'Genesis Engine' },
    };

    const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Genesis Engine");

    runTask('Saving Generated World', logic, () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        alert(`World document "${newLore.name}" saved to Codex.`);
    });
  }, [result, currentProject, runTask]);

  return (
    <div className="p-6 h-full flex flex-col md:flex-row gap-6">
      {isSelectorOpen && (
        <LoreSelector
          allLore={allLore}
          onClose={() => setIsSelectorOpen(false)}
          onSelect={(lore) => {
            // Take the first selected item for single-select behavior
            setSelectedLore(lore[0] || null);
            setIsSelectorOpen(false);
          }}
          initiallySelected={selectedLore ? [selectedLore] : []}
        />
      )}
      {/* Settings Panel */}
      <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
        <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
          <h3 className="text-lg font-semibold text-white">Genesis Seed</h3>
          
          <div className="flex bg-gray-700 p-1 rounded-lg">
            <button onClick={() => setSeedType('manual')} className={`w-1/2 py-1 text-sm rounded-md ${seedType === 'manual' ? 'bg-indigo-600' : ''}`}>Manual</button>
            <button onClick={() => setSeedType('codex')} className={`w-1/2 py-1 text-sm rounded-md ${seedType === 'codex' ? 'bg-indigo-600' : ''}`}>From Codex</button>
          </div>
          
          {seedType === 'manual' ? (
            <textarea
              value={manualDescription}
              onChange={(e) => setManualDescription(e.target.value)}
              placeholder="Describe your character, location, or core concept..."
              className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
              rows={5}
            />
          ) : (
            <button onClick={() => setIsSelectorOpen(true)} className="w-full bg-gray-700 p-3 rounded-lg text-left">
              {selectedLore ? selectedLore.name : 'Select a Lore Entry...'}
            </button>
          )}

          <h3 className="text-lg font-semibold text-white pt-2 border-t border-gray-700">Generation Parameters</h3>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Scope</label>
            <select value={scope} onChange={e => setScope(e.target.value)} className="w-full bg-gray-700 p-2 rounded-md">
              <option>City & Hinterlands</option>
              <option>Region</option>
              <option>Continent</option>
              <option>Planet</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Detail Level</label>
            <select value={detail} onChange={e => setDetail(e.target.value)} className="w-full bg-gray-700 p-2 rounded-md">
              <option>Low (outline)</option>
              <option>Medium (key details)</option>
              <option>High (richly described)</option>
            </select>
          </div>
        </div>
        <button
          onClick={handleGenerate}
          disabled={isLoading || (seedType === 'codex' && !selectedLore) || (seedType === 'manual' && !manualDescription.trim())}
          className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
          Generate World
        </button>
      </div>

      {/* Results Panel */}
      <div className="flex-grow flex flex-col overflow-hidden">
        <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
          <div className="flex justify-end mb-4">
            {result && (
              <button
                onClick={handleSaveToCodex}
                disabled={isSaving || saveSuccess}
                className="flex items-center bg-green-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-green-500 disabled:opacity-50 text-sm"
              >
                {isSaving ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {saveSuccess ? 'Saved!' : 'Save to Codex'}
              </button>
            )}
          </div>
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <Loader2 size={32} className="animate-spin mb-4 text-indigo-400" />
              <p>Forging a new world...</p>
            </div>
          ) : result ? (
            <div className="prose prose-invert max-w-none text-gray-300 prose-headings:text-indigo-300 prose-strong:text-gray-200">
              <h1>{result.worldName}</h1>
              <h2>Overview</h2>
              <p>{result.overview}</p>
              <h2>Geography</h2>
              <p>{result.geography}</p>
              <h2>History</h2>
              <p>{result.history}</p>
              <h2>Culture</h2>
              <p>{result.culture}</p>
              <h2>Factions</h2>
              <ul>{result.factions.map((f, i) => <li key={i}>{f}</li>)}</ul>
              <h2>Technology / Magic</h2>
              <p>{result.technology}</p>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center flex-col text-gray-500">
              <Sunrise size={48} className="mb-4" />
              <p>Your generated world will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GenesisEngine;

