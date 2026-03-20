import React, { useMemo, useState, useRef, useEffect } from 'react';
// FIX: Changed FigmentsOptions to AssetForgeOptions for consistency.
import { PromptConfig, ArtStyle, CharacterFraming, Asset, LoreEntity, DocType, LightingStyle, AspectRatio, AssetType, AssetForgeOptions } from '../types';
import { Icon } from './Icon';
import { constructPromptFromConfig } from '../services/aiService';
import { PexelsStyleSeeker } from './PexelsStyleSeeker';
import { dbService } from '../services/dbService';

const assetTypes: AssetType[] = ['character', 'npc', 'item', 'environment', 'icon', 'creature', 'vehicle', 'spell-effect', 'prop', 'monster', 'location', 'animation', 'soundscape'];

interface AssetSettingsPanelProps {
  config: PromptConfig;
  setConfig: React.Dispatch<React.SetStateAction<PromptConfig>>;
  onGenerate: () => void;
  isLoading: boolean;
  referenceAsset: Asset | null;
  isCharacterLock: boolean;
  clearReference: () => void;
  moodboardAssets: Asset[];
  clearMoodboard: () => void;
  allLore: LoreEntity[];
  isGeneratingPrompt: boolean;
  onGeneratePromptFromLore: (loreId: string) => void;
}

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean }> = ({ title, children, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-t border-gray-700/50 pt-3 mt-3">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center text-left">
                <h3 className="text-md font-semibold">{title}</h3>
                {isOpen ? <Icon name="chevronDown" size={18} /> : <Icon name="chevronRight" size={18} />}
            </button>
            {isOpen && <div className="mt-3 space-y-3">{children}</div>}
        </div>
    );
};

const MultiSelectDropdown: React.FC<{
    label: string;
    options: string[];
    selectedOptions: string[];
    onChange: (selected: string[]) => void;
}> = ({ label, options, selectedOptions, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleToggleOption = (option: string) => {
        const newSelected = selectedOptions.includes(option)
            ? selectedOptions.filter(item => item !== option)
            : [...selectedOptions, option];
        onChange(newSelected);
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <label>{label}</label>
            <button onClick={() => setIsOpen(!isOpen)} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 text-left flex justify-between items-center">
                <span className="truncate">{selectedOptions.length > 0 ? selectedOptions.join(', ') : `Select ${label}...`}</span>
                <Icon name="chevronDown" size={16} />
            </button>
            {isOpen && (
                <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-600 rounded-md z-10 max-h-48 overflow-y-auto">
                    {options.map(option => (
                        <label key={option} className="flex items-center p-2 hover:bg-gray-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={selectedOptions.includes(option)}
                                onChange={() => handleToggleOption(option)}
                                className="h-4 w-4 rounded bg-gray-700 border-gray-500 text-purple-500 focus:ring-purple-600"
                            />
                            <span className="ml-2">{option}</span>
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
};


const AssetSettingsPanel: React.FC<AssetSettingsPanelProps> = ({
  config,
  setConfig,
  onGenerate,
  isLoading,
  referenceAsset,
  isCharacterLock,
  clearReference,
  moodboardAssets,
  clearMoodboard,
  allLore,
  isGeneratingPrompt,
  onGeneratePromptFromLore,
}) => {
    
    const [selectedLoreId, setSelectedLoreId] = useState<string>('');
    // FIX: Changed type from FigmentsOptions to AssetForgeOptions.
    const [forgeOptions, setForgeOptions] = useState<AssetForgeOptions | null>(null);

    useEffect(() => {
        const loadOptions = async () => {
            // FIX: Changed method call from getFigmentsOptions to getAssetForgeOptions.
            const options = await dbService.getAssetForgeOptions();
            if (options) {
                setForgeOptions(options);
            }
        };
        loadOptions();

        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === 'app-config-updated') { // Re-use this event for simplicity or add new one
                loadOptions();
            }
        };
        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
    }, []);


    const updateConfig = (key: keyof PromptConfig, value: any) => {
        setConfig(prev => ({ ...prev, [key]: value }));
    };

    const handleStyleToggle = (style: string) => {
        const currentStyles = config.artistStyles || [];
        const newStyles = currentStyles.includes(style)
            ? currentStyles.filter(name => name !== style)
            : [...currentStyles, style];
        updateConfig('artistStyles', newStyles);
    };

    const finalPrompt = useMemo(() => constructPromptFromConfig(config), [config]);
    const isCharacterAsset = config.assetType === 'character' || config.assetType === 'npc';
    const characters = useMemo(() => allLore.filter(l => l.doc_type === DocType.CHARACTER), [allLore]);

    return (
        <div className="flex flex-col h-full text-sm">
            <h2 className="text-2xl font-bold text-white mb-4">Asset Settings</h2>

            <div className="flex-grow overflow-y-auto pr-2 -mr-4 space-y-4">
                {/* Status indicators */}
                {referenceAsset && (
                    <div className="p-3 bg-indigo-900/50 rounded-lg flex items-center justify-between">
                        <div>
                            <p className="font-bold text-indigo-300">{isCharacterLock ? "Character Locked" : "Style Reference"}</p>
                            <p className="text-xs truncate">{referenceAsset.promptConfig.prompt}</p>
                        </div>
                        <button onClick={clearReference} className="p-1 rounded-full hover:bg-indigo-700"><Icon name="x" size={16} /></button>
                    </div>
                )}
                {moodboardAssets.length > 0 && (
                     <div className="p-3 bg-indigo-900/50 rounded-lg flex items-center justify-between">
                        <div>
                            <p className="font-bold text-indigo-300">Mood Board</p>
                            <p className="text-xs">{moodboardAssets.length} assets selected</p>
                        </div>
                        <button onClick={clearMoodboard} className="p-1 rounded-full hover:bg-indigo-700"><Icon name="x" size={16} /></button>
                    </div>
                )}

                <CollapsibleSection title="Generation Type" defaultOpen={true}>
                    <div>
                        <label>Asset Type</label>
                        <select value={config.assetType} onChange={e => updateConfig('assetType', e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500">
                           {assetTypes.map(type => (
                               <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</option>
                           ))}
                        </select>
                    </div>
                    {config.assetType === 'animation' && (
                        <div className="grid grid-cols-2 gap-4 pt-2">
                             <div>
                                <label>Number of Frames</label>
                                <input 
                                    type="number" 
                                    value={config.frameCount || 12} 
                                    onChange={e => updateConfig('frameCount', parseInt(e.target.value, 10))} 
                                    min="2" max="60" 
                                    className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500"
                                />
                            </div>
                            <div>
                                <label>Duration (at 12fps)</label>
                                <p className="p-2 mt-1 text-gray-400 font-mono bg-gray-900/50 rounded-md">{((config.frameCount || 12) / 12).toFixed(1)}s</p>
                            </div>
                        </div>
                    )}
                </CollapsibleSection>

                <div>
                    <label className="font-semibold">Main Prompt</label>
                    <textarea value={config.prompt} onChange={e => updateConfig('prompt', e.target.value)} rows={4} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500" />
                </div>
                {isCharacterAsset && (
                    <div>
                        <label className="font-semibold">Generate Prompt from Lore</label>
                        <div className="flex gap-2 mt-1">
                            <select 
                                value={selectedLoreId} 
                                onChange={e => setSelectedLoreId(e.target.value)} 
                                className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 focus:ring-purple-500 focus:border-purple-500"
                            >
                                <option value="">Select a character...</option>
                                {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <button 
                                onClick={() => { if(selectedLoreId) onGeneratePromptFromLore(selectedLoreId); }}
                                disabled={!selectedLoreId || isGeneratingPrompt || isLoading}
                                className="flex-shrink-0 flex items-center justify-center p-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50"
                                title="Generate prompt from selected character"
                            >
                                {isGeneratingPrompt ? (
                                    <Icon name="loader2" className="animate-spin h-5 w-5" />
                                ) : (
                                    <Icon name="brainCircuit" className="h-5 w-5" />
                                )}
                            </button>
                        </div>
                    </div>
                )}
                {isCharacterAsset && (
                    <CollapsibleSection title="Character Details" defaultOpen={true}>
                        <div>
                            <label>Gender</label>
                            <select value={config.gender || 'None'} onChange={e => updateConfig('gender', e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500">
                                <option>None</option>
                                <option>Male</option>
                                <option>Female</option>
                            </select>
                        </div>
                        <div>
                            <label>Age</label>
                            <input value={config.age || ''} onChange={e => updateConfig('age', e.target.value)} placeholder="e.g., young adult, ancient" className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500" />
                        </div>
                        <div>
                            <label>Body Type</label>
                            <input value={config.bodyType || ''} onChange={e => updateConfig('bodyType', e.target.value)} placeholder="e.g., athletic, slim" className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:ring-purple-500 focus:border-purple-500" />
                        </div>
                    </CollapsibleSection>
                )}
                {isCharacterAsset && forgeOptions && (
                    <CollapsibleSection title="Characterization" defaultOpen={true}>
                        <MultiSelectDropdown label="Genres" options={forgeOptions.genres} selectedOptions={config.genres || []} onChange={v => updateConfig('genres', v)} />
                        <MultiSelectDropdown label="Classes" options={forgeOptions.classes} selectedOptions={config.classes || []} onChange={v => updateConfig('classes', v)} />
                        <MultiSelectDropdown label="Races" options={forgeOptions.races} selectedOptions={config.races || []} onChange={v => updateConfig('races', v)} />
                        <MultiSelectDropdown label="Backgrounds" options={forgeOptions.backgrounds} selectedOptions={config.backgrounds || []} onChange={v => updateConfig('backgrounds', v)} />
                        <MultiSelectDropdown label="Styles & Moods" options={forgeOptions.stylesAndMoods} selectedOptions={config.stylesAndMoods || []} onChange={v => updateConfig('stylesAndMoods', v)} />
                        <MultiSelectDropdown label="Special Features" options={forgeOptions.features} selectedOptions={config.features || []} onChange={v => updateConfig('features', v)} />
                    </CollapsibleSection>
                )}

                <CollapsibleSection title="Art Style">
                     <PexelsStyleSeeker 
                        prompt={config.prompt}
                        selectedStyles={config.artistStyles || []}
                        onStyleToggle={handleStyleToggle}
                    />
                    <div>
                        <label>Base Art Style(s)</label>
                        <input value={(config.artStyles || []).join(', ')} onChange={e => updateConfig('artStyles', e.target.value.split(',').map(s=>s.trim() as ArtStyle))} placeholder="Photorealistic, Anime..." className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500" />
                    </div>
                </CollapsibleSection>
                
                {forgeOptions && (
                <CollapsibleSection title="Framing & Composition">
                     {isCharacterAsset && (
                        <div>
                            <label>Framing</label>
                            <select value={config.characterFraming || 'Full Body'} onChange={e => updateConfig('characterFraming', e.target.value as CharacterFraming)} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500">
                                {forgeOptions.characterFraming.map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                        </div>
                     )}
                     <div>
                        <label>Lighting</label>
                         <select value={config.lightingStyles?.[0] || 'Natural light'} onChange={e => updateConfig('lightingStyles', [e.target.value as LightingStyle])} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500">
                            {forgeOptions.lightingStyles.map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                    </div>
                     <div>
                        <label>Aspect Ratio</label>
                        <select value={config.aspectRatio} onChange={e => updateConfig('aspectRatio', e.target.value as AspectRatio)} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500">
                            {forgeOptions.aspectRatios.map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                    </div>
                     <div>
                        <label>Background</label>
                        <textarea value={config.backgroundPrompt || ''} onChange={e => updateConfig('backgroundPrompt', e.target.value)} rows={2} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Describe the scene..." />
                    </div>
                </CollapsibleSection>
                )}

                 <CollapsibleSection title="Advanced">
                     <div>
                        <label>Negative Prompt</label>
                        <textarea value={config.negativePrompt} onChange={e => updateConfig('negativePrompt', e.target.value)} rows={2} className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1 focus:outline-none focus:ring-2 focus:ring-purple-500" />
                    </div>
                     <div className="flex items-center justify-between">
                         <label>Evolution Chain</label>
                         <input type="checkbox" checked={!!config.evolutionChain} onChange={e => updateConfig('evolutionChain', e.target.checked)} className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-purple-500 focus:ring-purple-500" />
                     </div>
                      {config.evolutionChain && (
                         <div>
                             <label>Evolution Stages</label>
                             <input
                                 type="text"
                                 value={(config.evolutionChainStages || ['Young', 'Adult', 'Veteran']).join(', ')}
                                 onChange={e => updateConfig('evolutionChainStages', e.target.value.split(',').map(s => s.trim()))}
                                 placeholder="e.g., Young, Adult, Veteran"
                                 className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1"
                             />
                         </div>
                     )}
                 </CollapsibleSection>

                 <div className="p-2 bg-gray-900/50 rounded-md mt-4">
                    <p className="text-xs font-bold text-gray-400">Final Generated Prompt:</p>
                    <p className="text-xs text-gray-300 mt-1">{finalPrompt}</p>
                </div>
            </div>
            
            <div className="flex-shrink-0 mt-6">
                <button onClick={onGenerate} disabled={isLoading} className="w-full flex items-center justify-center bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-3 px-4 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50">
                    {isLoading ? <Icon name="loader2" className="animate-spin mr-2 h-5 w-5" /> : <Icon name="wand2" className="h-5 w-5 mr-2" />}
                    Generate
                </button>
            </div>
        </div>
    );
};

export default AssetSettingsPanel;
