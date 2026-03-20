import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Asset, PromptConfig, LoreEntity, Task } from '../types';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { worldRepository } from '../services/repositories/worldRepository';
import { api } from '../services/aiService';
import { useConfig } from '../context/ConfigContext';
import { isLocalImageConfigured } from '../services/ai/localImageProvider';
import AssetSettingsPanel from '../components/AssetSettingsPanel';
import AssetGrid from '../components/AssetGrid';
import AssetPreviewModal from '../components/AssetPreviewModal';
import { Icon } from '../components/Icon';
import HelpModal from '../components/HelpModal';
import PageHeader from '../components/PageHeader';
import AiSurfaceBadge from '../components/AiSurfaceBadge';
import { useNavigate } from 'react-router-dom';


const defaultPromptConfig: PromptConfig = {
  prompt: 'A stoic female elf ranger, wearing leather armor, holding a longbow, in a misty forest.',
  provider: 'local-default',
  theme: 'Classic Fantasy',
  artStyles: ['Fantasy Illustration'],
  aspectRatio: '3:4',
  assetType: 'character',
  negativePrompt: 'blurry, deformed, ugly, disfigured',
  numberOfImages: 1,
  characterFraming: 'Full Body',
  gender: 'Female',
  races: ['Elf'],
  classes: ['Ranger'],
  genres: ['High Fantasy'],
  stylesAndMoods: ['Stoic', 'Elegant'],
  features: [],
  backgrounds: [],
  lightingStyles: ['Cinematic lighting'],
  artistStyles: [],
};

const Figments: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const { config: appConfig } = useConfig();
  const navigate = useNavigate();
  const [config, setConfig] = useState<PromptConfig>(defaultPromptConfig);
  const [libraryAssets, setLibraryAssets] = useState<Asset[]>([]);
  const [previewingAsset, setPreviewingAsset] = useState<Asset | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);


  // New state for advanced features
  const [referenceAsset, setReferenceAsset] = useState<Asset | null>(null);
  const [moodboard, setMoodboard] = useState<Asset[]>([]);
  const [isCharacterLock, setIsCharacterLock] = useState(false);

  // New state for collapsible panel
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const prevTasksRef = useRef<Task[]>([]);

  // NEW STATE for prompt generation
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const imageSetupReady = isLocalImageConfigured(appConfig);
  const selectedWorkflow = referenceAsset
    ? 'img2img_variation'
    : config.assetType === 'environment' || config.assetType === 'location'
      ? 'environment'
      : config.characterFraming === 'Concept Sheet'
        ? 'character_sheet'
        : 'character_portrait';
  const workflowSupported = appConfig.localImageConfig?.workflowProfiles?.includes(selectedWorkflow as any) ?? false;

  useEffect(() => {
    const prevTasks = prevTasksRef.current;
    // Find a task that was running and is now completed
    const generationTaskJustCompleted = tasks.some(currentTask => {
        const prevTask = prevTasks.find(pt => pt.id === currentTask.id);
        if (!prevTask) return false;

        const isGenerationTask = currentTask.name.startsWith('Generating') || currentTask.name.startsWith('Composing');

        return (
            isGenerationTask &&
            prevTask.status === 'running' &&
            currentTask.status === 'completed'
        );
    });

    if (generationTaskJustCompleted) {
        setIsPanelOpen(true);
    }

    // Update ref for next render
    prevTasksRef.current = tasks;
}, [tasks]);


  const refreshLibrary = useCallback(() => {
    if (currentProject) {
      worldRepository.getAssets(currentProject.id).then(assets => {
        setLibraryAssets(assets);
      });
    }
  }, [currentProject]);

  useEffect(() => {
    refreshLibrary();
    if (currentProject) {
      worldRepository.getLore(currentProject.id).then(setAllLore);
    }
    const handleStorageUpdate = (e: StorageEvent) => {
        if (e.key === 'chimera-assets-updated') {
            refreshLibrary();
        }
    }
    window.addEventListener('storage', handleStorageUpdate);
    return () => {
        window.removeEventListener('storage', handleStorageUpdate);
    };
  }, [refreshLibrary, currentProject]);

  const handleGenerate = () => {
    if (!currentProject) return;
    if (!imageSetupReady) {
        alert('Local image generation is not configured. Open Settings and connect ComfyUI.');
        navigate('/settings');
        return;
    }
    if (!workflowSupported) {
        alert(`The current local image setup does not support ${selectedWorkflow.replace(/_/g, ' ')}.`);
        return;
    }

    // Dispatcher for different generation modes
    if (moodboard.length > 0) {
        handleComposeFromMoodboard();
    } else if (referenceAsset) {
        handleGenerateWithReference();
    } else if (config.evolutionChain) {
        handleGenerateEvolutionChain();
    } else {
        handleGenerateStandard();
    }
  };
  
  const handleGenerateStandard = () => {
    if (!currentProject) return;
    const taskName = `Generating Asset: ${ (config.prompt || config.sceneDescription || 'New Asset').substring(0, 20)}...`;
    const generationLogic = async () => {
      let newAssets: Asset[] = [];
      if (config.assetType === 'animation') {
          const frames = await api.assets.generateAnimationFrames(config);
          if (frames.length > 0) newAssets.push({
            id: `asset-${Date.now()}`,
            projectId: currentProject.id,
            base64: frames[0],
            promptConfig: { ...config },
            createdAt: new Date(),
            frames: frames,
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: selectedWorkflow as any,
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
            sourceReferenceAssetIds: referenceAsset ? [referenceAsset.id] : undefined,
          });
      } else if (config.assetType === 'soundscape') {
          const { imageBase64, layers } = await api.assets.generateSoundscape(config);
          newAssets.push({
            id: `asset-${Date.now()}`,
            projectId: currentProject.id,
            base64: imageBase64,
            promptConfig: { ...config },
            createdAt: new Date(),
            soundscapeLayers: layers,
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: 'environment',
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
          });
      } else {
          const isNpc = config.assetType === 'npc';
          const imagePromise = api.assets.generateImage(config);
          const npcDetailsPromise = isNpc ? api.assets.generateNpcDetails(config) : Promise.resolve(null);
          const [images, npcDetails] = await Promise.all([imagePromise, npcDetailsPromise]);
          newAssets = images.map(base64 => ({
            id: `asset-${Date.now()}-${Math.random()}`,
            projectId: currentProject.id,
            base64,
            promptConfig: { ...config },
            createdAt: new Date(),
            npcDetails: npcDetails || undefined,
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: selectedWorkflow as any,
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
            sourceReferenceAssetIds: referenceAsset ? [referenceAsset.id] : undefined,
          }));
      }
      if (newAssets.length === 0) throw new Error("Generation failed to produce any assets.");
      for (const asset of newAssets) await worldRepository.saveAsset(asset);
      return newAssets;
    };
    runTask(taskName, generationLogic, refreshLibrary);
  };
  
  const handleGenerateEvolutionChain = () => {
    if (!currentProject) return;
    const taskName = `Generating Evolution Chain: ${config.prompt.substring(0, 20)}...`;
    const generationLogic = async () => {
        const results = await api.assets.generateEvolutionChain(config);
        const newAssets: Asset[] = results.map(({ stage, base64 }) => ({
            id: `asset-evo-${Date.now()}-${Math.random()}`,
            projectId: currentProject.id,
            base64,
            promptConfig: { ...config, prompt: `${stage}: ${config.prompt}` },
            createdAt: new Date(),
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: selectedWorkflow as any,
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
        }));
        for (const asset of newAssets) await worldRepository.saveAsset(asset);
        return newAssets;
    };
    runTask(taskName, generationLogic, refreshLibrary);
  };
  
  const handleGenerateWithReference = () => {
    if (!currentProject || !referenceAsset) return;
    const taskName = isCharacterLock ? "Generating with Character Lock" : "Generating with Style Transfer";
    const generationLogic = async () => {
        const images = await api.assets.generateWithReference(config, referenceAsset);
        const newAssets: Asset[] = images.map(base64 => ({
            id: `asset-ref-${Date.now()}-${Math.random()}`,
            projectId: currentProject.id,
            base64,
            promptConfig: { ...config },
            createdAt: new Date(),
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: 'img2img_variation',
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
            sourceReferenceAssetIds: [referenceAsset.id],
        }));
        for (const asset of newAssets) await worldRepository.saveAsset(asset);
        return newAssets;
    };
    runTask(taskName, generationLogic, refreshLibrary);
  };
  
  const handleComposeFromMoodboard = () => {
    if (!currentProject || moodboard.length === 0) return;
    const taskName = "Composing from Mood Board";
    const generationLogic = async () => {
        const images = await api.assets.composeFromMoodboard(config, moodboard);
        const newAssets: Asset[] = images.map(base64 => ({
            id: `asset-mood-${Date.now()}-${Math.random()}`,
            projectId: currentProject.id,
            base64,
            promptConfig: { ...config },
            createdAt: new Date(),
            imageProviderId: 'local-comfyui',
            imageWorkflowProfile: 'img2img_variation',
            imageModelLabel: appConfig.localImageConfig?.modelLabel,
            sourceReferenceAssetIds: moodboard.map(asset => asset.id),
        }));
        for (const asset of newAssets) await worldRepository.saveAsset(asset);
        return newAssets;
    };
    runTask(taskName, generationLogic, refreshLibrary);
  };

  const handleOpenPreview = (asset: Asset) => setPreviewingAsset(asset);
  
  const handleSaveEditedAsset = async (newAsset: Asset) => {
    await worldRepository.saveAsset(newAsset);
    refreshLibrary();
  };
  
  const handleDeleteAsset = async (assetId: string) => {
    await worldRepository.deleteAsset(assetId, currentProject?.id);
    refreshLibrary();
  };
  
  const handleUpdateAsset = async (updatedAsset: Asset) => {
    await worldRepository.saveAsset(updatedAsset);
    refreshLibrary();
  };

  const handleSetReference = (asset: Asset, isLock: boolean) => {
    setReferenceAsset(asset);
    setIsCharacterLock(isLock);
    setMoodboard([]);
  };

  const handleToggleMoodboard = (asset: Asset) => {
    setMoodboard(prev => {
        const exists = prev.some(a => a.id === asset.id);
        if (exists) return prev.filter(a => a.id !== asset.id);
        return [...prev, asset];
    });
    setReferenceAsset(null);
  };

  const handleGeneratePromptFromLore = useCallback(async (loreId: string) => {
    const selectedLore = allLore.find(l => l.id === loreId);
    if (!selectedLore) return;

    setIsGeneratingPrompt(true);
    try {
        const result = await api.assets.createPromptFromLore(selectedLore);
        setConfig(prev => ({
            ...prev,
            ...result.settings,
            prompt: result.prompt,
        }));
    } catch (error) {
        console.error("Failed to generate prompt from lore:", error);
        // Optionally, show an error message to the user here
    } finally {
        setIsGeneratingPrompt(false);
    }
  }, [allLore]);


  return (
    <div className="h-full relative overflow-hidden bg-[var(--bg-app)]">
      {isHelpOpen && <HelpModal contentKey="ASSET_FORGE" onClose={() => setIsHelpOpen(false)} />}
      
      <main className={`h-full transition-all duration-300 ease-in-out ${isPanelOpen ? 'mr-[420px]' : 'mr-14'}`}>
        <div className="h-full flex flex-col p-8">
            <PageHeader
                eyebrow="Figments"
                title="Visual workshop"
                description="Generate project-linked concept art, references, soundscapes, and visual packs."
                actions={
                    <>
                        <AiSurfaceBadge label="Render Route" />
                        <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full">
                            <Icon name="helpCircle" />
                        </button>
                    </>
                }
            />

            <div className="flex-grow overflow-hidden -mr-6 pr-6">
                {!imageSetupReady && (
                    <div className="mb-6 flex items-center justify-between rounded-3xl border border-cyan-400/20 bg-cyan-500/10 px-5 py-4">
                        <div>
                            <div className="text-sm font-semibold text-white">Local image generation needs setup</div>
                            <div className="text-sm text-gray-300">Configure a local ComfyUI endpoint and checkpoint in Settings before generating figments.</div>
                        </div>
                        <button onClick={() => navigate('/settings')} className="rounded-2xl bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white hover:brightness-110">
                            Open Settings
                        </button>
                    </div>
                )}
                {imageSetupReady && !workflowSupported && (
                    <div className="mb-6 rounded-3xl border border-[var(--atelier-ember)]/30 bg-[var(--atelier-ember)]/10 px-5 py-4 text-sm text-gray-200">
                        The selected local image provider is online, but the active workflow for this generation mode is disabled. Enable <span className="font-semibold text-white">{selectedWorkflow.replace(/_/g, ' ')}</span> in Settings.
                    </div>
                )}
                <AssetSettingsPanel 
                    config={config} 
                    setConfig={setConfig} 
                    onGenerate={handleGenerate} 
                    isLoading={tasks.some(t => t.name.startsWith('Generating') && t.status === 'running')}
                    referenceAsset={referenceAsset}
                    isCharacterLock={isCharacterLock}
                    clearReference={() => setReferenceAsset(null)}
                    moodboardAssets={moodboard}
                    clearMoodboard={() => setMoodboard([])}
                    allLore={allLore}
                    isGeneratingPrompt={isGeneratingPrompt}
                    onGeneratePromptFromLore={handleGeneratePromptFromLore}
                />
            </div>
        </div>
      </main>

       <button 
        onClick={() => setIsPanelOpen(!isPanelOpen)}
        className="fixed top-1/2 -translate-y-1/2 z-30 rounded-l-lg border-y border-l border-[var(--border-color)] bg-[var(--bg-panel)] p-3 text-white transition-all duration-300 ease-in-out hover:bg-[var(--color-accent)]"
        style={{ right: isPanelOpen ? '420px' : '0px' }}
        title={isPanelOpen ? "Hide Library" : "Show Library"}
      >
        {isPanelOpen ? <Icon name="chevronRight" size={20} /> : <Icon name="chevronLeft" size={20} />}
      </button>

      <aside className={`fixed top-0 right-0 h-full w-[420px] bg-[var(--bg-panel)] z-20 transition-transform duration-300 ease-in-out border-l border-[var(--border-color)] ${isPanelOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="h-full flex flex-col p-6">
            <div className="mb-4 flex-shrink-0">
              <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Library</div>
              <h2 className="font-[var(--font-display)] text-4xl text-white">Recent figments</h2>
            </div>
            <div className="flex-grow overflow-y-auto">
              {libraryAssets.length > 0 ? (
                <AssetGrid 
                    assets={libraryAssets} 
                    onAssetClick={handleOpenPreview}
                    onSetReference={handleSetReference}
                    onToggleMoodboard={handleToggleMoodboard}
                    moodboardIds={new Set(moodboard.map(a => a.id))}
                />
              ) : (
                <p className="text-gray-500 text-center mt-8">Your project's asset library is empty.</p>
              )}
            </div>
        </div>
      </aside>
      
      {previewingAsset && (
        <AssetPreviewModal
          asset={previewingAsset}
          allLore={allLore}
          onClose={() => setPreviewingAsset(null)}
          onSave={handleSaveEditedAsset}
          onUpdate={handleUpdateAsset}
          onDelete={handleDeleteAsset}
        />
      )}
    </div>
  );
};

export default Figments;

