
import React, { useState, useCallback, useEffect } from 'react';
import { api } from '../services/aiService';
import { proceduralService } from '../services/proceduralService';
import { useTask } from '../hooks/useTask';
import { NameType, CharacterRace, PrebuiltVoice } from '../types';
import { Icon } from './Icon';
import { ToggleLeft, ToggleRight } from 'lucide-react';

const nameTypes: NameType[] = ['Character', 'Place', 'Faction', 'Tavern', 'Item', 'Ship'];
const characterRaces: CharacterRace[] = ['Human', 'Elf', 'Dwarf', 'Orc', 'Vampire', 'Cyborg', 'Automaton', 'Cultist'];
const allVoices: PrebuiltVoice[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

const raceToVoiceMap: Record<CharacterRace, PrebuiltVoice> = {
  'Human': 'Kore',
  'Elf': 'Zephyr',
  'Dwarf': 'Fenrir',
  'Orc': 'Fenrir',
  'Vampire': 'Charon',
  'Cyborg': 'Puck',
  'Automaton': 'Puck',
  'Cultist': 'Charon',
};

interface GeneratedName {
  value: string;
  pronunciation: string;
  isFavorite: boolean;
}

export const NameGenerator: React.FC = () => {
  const { runTask, tasks } = useTask();
  const [nameType, setNameType] = useState<NameType>('Character');
  const [characterRace, setCharacterRace] = useState<CharacterRace>('Human');
  const [voice, setVoice] = useState<PrebuiltVoice>('Kore');
  const [batchSize, setBatchSize] = useState<number>(10);
  const [generatedNames, setGeneratedNames] = useState<GeneratedName[]>([]);
  const [copiedName, setCopiedName] = useState<string | null>(null);
  const [playingName, setPlayingName] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [mode, setMode] = useState<'ai' | 'procedural'>('procedural');

  const isLoading = tasks.some(t => t.name === 'Generating Names' && t.status === 'running');

  useEffect(() => {
    if (nameType === 'Character') {
        setVoice(raceToVoiceMap[characterRace]);
    } else {
        setVoice('Kore'); // Default for non-characters
    }
  }, [nameType, characterRace]);

  const handleGenerate = useCallback(() => {
    setGeneratedNames([]);
    setAudioError(null);
    
    if (mode === 'procedural') {
        const names: GeneratedName[] = [];
        for (let i = 0; i < batchSize; i++) {
            const name = proceduralService.generateName(nameType, nameType === 'Character' ? characterRace : undefined);
            names.push({ value: name, pronunciation: '', isFavorite: false });
        }
        setGeneratedNames(names);
        return;
    }

    const generationLogic = () => {
        return api.generators.generateNames(
            nameType,
            batchSize,
            nameType === 'Character' ? characterRace : undefined
        );
    };

    runTask('Generating Names', generationLogic, (namesData) => {
        if (!Array.isArray(namesData)) {
            console.error("Expected array of names, got:", namesData);
            alert("Error: AI returned invalid name format.");
            return;
        }
        setGeneratedNames(namesData.map(item => ({ value: item.name, pronunciation: item.pronunciation, isFavorite: false })));
    });

  }, [nameType, batchSize, characterRace, runTask, mode]);

  const toggleFavorite = (index: number) => {
    setGeneratedNames(prev =>
      prev.map((name, i) => (i === index ? { ...name, isFavorite: !name.isFavorite } : name))
    );
  };
  
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedName(text);
    setTimeout(() => setCopiedName(null), 1500);
  };

  const handlePlayPronunciation = async (name: string) => {
    if (playingName) return;
    setPlayingName(name);
    setAudioError(null);
    
    try {
        await api.tts.speak(name, voice);
    } catch (e: any) {
        console.error("Failed to play audio", e);
        setAudioError(`Playback failed: ${e.message}`);
    } finally {
        setPlayingName(null);
    }
  };

  const favorites = generatedNames.filter(name => name.isFavorite);

  return (
    <div className="p-6 h-full flex flex-col md:flex-row gap-6">
      {/* Settings Panel */}
      <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
        <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
          <div className="flex items-center justify-between mb-2 bg-gray-700 p-2 rounded-lg">
             <span className="text-sm font-medium text-gray-300">Mode</span>
             <button onClick={() => setMode(mode === 'ai' ? 'procedural' : 'ai')} className="flex items-center gap-2 text-sm text-white focus:outline-none">
                <span className={mode === 'procedural' ? 'font-bold text-green-400' : 'text-gray-400'}>Instant</span>
                {mode === 'ai' ? <ToggleRight size={24} className="text-purple-400"/> : <ToggleLeft size={24} className="text-green-400"/>}
                <span className={mode === 'ai' ? 'font-bold text-purple-400' : 'text-gray-400'}>AI</span>
             </button>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Name Type</label>
            <select
              value={nameType}
              onChange={(e) => setNameType(e.target.value as NameType)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500"
            >
              {nameTypes.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>

          {nameType === 'Character' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Character Race</label>
              <select
                value={characterRace}
                onChange={(e) => setCharacterRace(e.target.value as CharacterRace)}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500"
              >
                {characterRaces.map(race => <option key={race} value={race}>{race}</option>)}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Voice</label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value as PrebuiltVoice)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500"
            >
              {allVoices.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Count: {batchSize}</label>
            <input
              type="range"
              min="1"
              max="50"
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>
        <button
          onClick={handleGenerate}
          disabled={isLoading}
          className={`mt-6 w-full flex items-center justify-center text-white font-semibold py-3 px-6 rounded-lg transition-colors ${mode === 'ai' ? 'bg-purple-600 hover:bg-purple-500' : 'bg-green-600 hover:bg-green-500'}`}
        >
          {isLoading ? 'Generating...' : <><Icon name="wand2" className="h-5 w-5 mr-2" />Generate Names</>}
        </button>
        
        {audioError && (
            <div className="mt-4 p-3 bg-red-900/50 border border-red-700/50 rounded-lg text-sm text-red-200">
                <strong>Error:</strong> {audioError}
            </div>
        )}
      </div>

      {/* Results Panel */}
      <div className="flex-grow flex flex-col overflow-hidden">
        <h3 className="text-lg font-semibold text-white mb-2">Generated Names</h3>
        <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-gray-500">
              <svg className="animate-spin h-6 w-6 text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            </div>
          ) : generatedNames.length > 0 ? (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {generatedNames.map((name, index) => (
                <div key={`${name.value}-${index}`} className="group flex items-center justify-between bg-gray-900/50 p-2 rounded-md hover:bg-gray-700/80">
                  <div className="truncate">
                    <span className="text-gray-300">{name.value}</span>
                    {name.pronunciation && <span className="text-gray-400 text-xs ml-2 italic">({name.pronunciation})</span>}
                  </div>
                  <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 pl-2">
                    <button onClick={() => handlePlayPronunciation(name.value)} className="p-1 text-gray-400 hover:text-white" title="Play pronunciation" disabled={!!playingName}>
                        {playingName === name.value ? <Icon name="loader2" size={16} className="animate-spin" /> : <Icon name="volume2" size={16} />}
                    </button>
                    <button onClick={() => copyToClipboard(name.value)} className="p-1 text-gray-400 hover:text-white" title="Copy">
                      {copiedName === name.value ? <Icon name="check" size={16} className="text-green-400" /> : <Icon name="clipboard" size={16} />}
                    </button>
                    <button onClick={() => toggleFavorite(index)} className="p-1 text-gray-400 hover:text-yellow-400" title="Favorite">
                      <Icon name="star" size={16} className={name.isFavorite ? 'text-yellow-400' : ''} fill={name.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              <p>Generated names will appear here.</p>
            </div>
          )}
        </div>

        {favorites.length > 0 && (
          <div className="flex-shrink-0 mt-4">
            <h3 className="text-lg font-semibold text-white mb-2">Favorites</h3>
            <div className="bg-gray-800/60 rounded-xl p-2 flex flex-wrap gap-2">
              {favorites.map((name, i) => (
                <span key={i} className="bg-yellow-900/50 text-yellow-300 text-sm px-3 py-1 rounded-full">{name.value}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

