import React, { useState, useCallback, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { api } from '../services/aiService';
import { dbService } from '../services/dbService';
import { Asset, PromptConfig, ModelComplexity } from '../types';
import { Wand2, Loader2, Package, AlertTriangle, RotateCw } from 'lucide-react';

const modelComplexities: ModelComplexity[] = ['realistic', 'cartoon', 'sculpture'];

interface MeshyResult {
    model_url: string;
    thumbnail_url: string;
}

interface ModelStatusResult {
    status: 'IDLE' | 'PENDING' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED';
    progress: number;
    model_url?: string;
    thumbnail_url?: string;
    error?: { message: string };
}

const MESH_API_KEY_STORAGE = 'chimera-meshy-api-key';

const Rodin3dGenerator: React.FC = () => {
    const { currentProject } = useProject();
    const [config, setConfig] = useState<PromptConfig>({
        prompt: 'A high-quality 3D model of a sci-fi helmet',
        provider: 'local-default',
        theme: 'Sci-Fi',
        artStyles: [],
        aspectRatio: '1:1',
        assetType: '3d-model',
        negativePrompt: 'blurry, deformed',
        numberOfImages: 1,
        modelComplexity: 'realistic',
    });
    
    const [meshyApiKey, setMeshyApiKey] = useState<string>('');
    const [taskId, setTaskId] = useState<string | null>(null);
    const [stage, setStage] = useState<'IDLE' | 'PREVIEW' | 'REFINE'>('IDLE');
    const [generationStatus, setGenerationStatus] = useState<'IDLE' | 'PENDING' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED'>('IDLE');
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<MeshyResult | null>(null);

    useEffect(() => {
        const savedKey = localStorage.getItem(MESH_API_KEY_STORAGE);
        if (savedKey) {
            setMeshyApiKey(savedKey);
        }
    }, []);

    const handleApiKeyChange = (key: string) => {
        setMeshyApiKey(key);
        localStorage.setItem(MESH_API_KEY_STORAGE, key);
    };

    const resetState = () => {
        setTaskId(null);
        setStage('IDLE');
        setGenerationStatus('IDLE');
        setProgress(0);
        setError(null);
        setResult(null);
    };

    const handleGenerate = useCallback(async () => {
        if (!currentProject || !config.prompt.trim() || !meshyApiKey.trim() || stage !== 'IDLE') return;
        
        resetState();
        setStage('PREVIEW');
        setGenerationStatus('PENDING');

        try {
            const { taskId: previewTaskId } = await api.assets.generate3dModel(config, meshyApiKey);
            setTaskId(previewTaskId);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to start generation.');
            setGenerationStatus('FAILED');
            setStage('IDLE');
        }
    }, [config, currentProject, stage, meshyApiKey]);

    useEffect(() => {
        if (!taskId || !meshyApiKey || stage === 'IDLE') return;

        const interval = setInterval(async () => {
            try {
                const statusResult = await api.assets.get3dModelStatus(taskId, meshyApiKey) as ModelStatusResult;
                
                setGenerationStatus(statusResult.status);
                setProgress(statusResult.progress);
                
                if (statusResult.status === 'SUCCEEDED') {
                    clearInterval(interval);
                    
                    if (stage === 'PREVIEW') {
                        setStage('REFINE');
                        setGenerationStatus('PENDING');
                        setProgress(0);
                        
                        try {
                            const { taskId: refineTaskId } = await api.assets.generate3dModel(config, meshyApiKey, taskId);
                            setTaskId(refineTaskId);
                        } catch (e) {
                            setError(e instanceof Error ? e.message : 'Failed to start refinement.');
                            setGenerationStatus('FAILED');
                            setStage('IDLE');
                        }

                    } else if (stage === 'REFINE') {
                        const finalResult = {
                            model_url: statusResult.model_url!,
                            thumbnail_url: statusResult.thumbnail_url!,
                        };
                        setResult(finalResult);
                        
                        if (currentProject) {
                            const newAsset: Asset = {
                                id: `asset-3d-${Date.now()}`,
                                projectId: currentProject.id,
                                base64: finalResult.thumbnail_url,
                                promptConfig: config,
                                createdAt: new Date(),
                                modelUrl: finalResult.model_url,
                            };
                            await dbService.saveAsset(newAsset);
                        }
                    }
                } else if (statusResult.status === 'FAILED') {
                    clearInterval(interval);
                    setError(statusResult.error?.message || `Generation failed during ${stage.toLowerCase()} stage.`);
                    setStage('IDLE');
                }
            } catch (e) {
                clearInterval(interval);
                setError(e instanceof Error ? e.message : 'Failed to poll for status.');
                setGenerationStatus('FAILED');
                setStage('IDLE');
            }
        }, 5000);

        return () => clearInterval(interval);
    }, [taskId, meshyApiKey, stage, config, currentProject]);


    const isLoading = generationStatus === 'PENDING' || generationStatus === 'IN_PROGRESS';
    
    const renderError = (errorMessage: string) => {
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        const parts = errorMessage.split(urlRegex);
        return (
            <div className="text-sm mt-2 text-red-400">
                {parts.map((part, index) => {
                    if (part.match(urlRegex)) {
                        return <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline hover:text-red-300">{part}</a>;
                    }
                    return <span key={index}>{part}</span>;
                })}
            </div>
        );
    };

    const renderResult = () => {
        if (stage === 'IDLE' && generationStatus === 'IDLE') {
            return (
                 <div className="text-center text-gray-500">
                    <Package size={48} className="mx-auto mb-4" />
                    <p>Your generated 3D model will appear here.</p>
                </div>
            );
        }
        if (isLoading) {
            return (
                <div className="text-center text-gray-400 w-full max-w-sm">
                    <Loader2 size={32} className="animate-spin mb-4 text-indigo-400 mx-auto" />
                    <p className="font-semibold">{stage === 'PREVIEW' ? 'Generating preview...' : 'Refining model...'}</p>
                    <div className="w-full bg-gray-700 rounded-full h-2.5 mt-2">
                        <div className="bg-indigo-500 h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
                    </div>
                    <p className="text-xs mt-1">{progress}%</p>
                </div>
            );
        }
        if (generationStatus === 'FAILED') {
            return (
                 <div className="text-center text-red-400">
                    <AlertTriangle size={48} className="mx-auto mb-4" />
                    <p className="font-bold">Generation Failed</p>
                    {error && renderError(error)}
                </div>
            );
        }
        if (generationStatus === 'SUCCEEDED' && result) {
            return (
                <div className="w-full h-full flex flex-col items-center justify-center">
                    {/* Replaced JSX with React.createElement to support the 'model-viewer' custom element and its kebab-case attributes, resolving JSX type errors. */}
                    {React.createElement('model-viewer', {
                        src: result.model_url,
                        poster: result.thumbnail_url,
                        alt: config.prompt,
                        ar: true,
                        'ar-modes': "webxr scene-viewer quick-look",
                        'camera-controls': true,
                        'auto-rotate': true,
                        'shadow-intensity': "1",
                        'environment-image': "neutral",
                    })}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                 <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Rodin 3D Modeler</h3>
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Meshy API Key</label>
                        <input 
                            type="password" 
                            value={meshyApiKey}
                            onChange={e => handleApiKeyChange(e.target.value)}
                            placeholder="Enter your Meshy API key"
                            className="w-full bg-gray-700 border border-gray-600 p-2 rounded-md"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Prompt</label>
                        <textarea 
                            value={config.prompt} 
                            onChange={e => setConfig(c => ({...c, prompt: e.target.value}))} 
                            rows={4} 
                            className="w-full bg-gray-700 border border-gray-600 p-2 rounded-md"
                            disabled={stage !== 'IDLE'}
                        />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Art Style</label>
                        <select 
                            value={config.modelComplexity} 
                            onChange={e => setConfig(c => ({...c, modelComplexity: e.target.value as ModelComplexity}))}
                            className="w-full bg-gray-700 border border-gray-600 p-2 rounded-md"
                            disabled={stage !== 'IDLE'}
                        >
                            {modelComplexities.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Negative Prompt</label>
                        <textarea 
                            value={config.negativePrompt} 
                            onChange={e => setConfig(c => ({...c, negativePrompt: e.target.value}))} 
                            rows={2} 
                            className="w-full bg-gray-700 border border-gray-600 p-2 rounded-md"
                            disabled={stage !== 'IDLE'}
                        />
                    </div>
                 </div>
                 <button onClick={handleGenerate} disabled={isLoading || !meshyApiKey || stage !== 'IDLE'} className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Model
                </button>
                {!meshyApiKey && <p className="text-xs text-yellow-400 mt-2 text-center">A Meshy API key is required to generate 3D models.</p>}
                {stage !== 'IDLE' && (
                     <button onClick={resetState} className="mt-2 w-full flex items-center justify-center text-sm text-gray-400 hover:text-white py-2">
                        <RotateCw size={14} className="mr-2" /> Reset
                    </button>
                )}
            </div>
            {/* Results */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-2 flex items-center justify-center">
                   {renderResult()}
                </div>
            </div>
        </div>
    );
};

export default Rodin3dGenerator;

