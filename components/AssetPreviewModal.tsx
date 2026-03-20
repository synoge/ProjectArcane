
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Asset, LoreEntity } from '../types';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';
import { useProject } from '../hooks/useProject';
import { X, Wand2, Save, Loader2, Download, Trash2, Video, Link as LinkIcon, Brush } from 'lucide-react';
import LoreSelector from './LoreSelector';

interface AssetPreviewModalProps {
  asset: Asset;
  allLore: LoreEntity[];
  onClose: () => void;
  onSave: (newAsset: Asset) => void;
  onUpdate: (updatedAsset: Asset) => void;
  onDelete: (assetId: string) => void;
}

const AssetPreviewModal: React.FC<AssetPreviewModalProps> = ({ asset, allLore, onClose, onSave, onUpdate, onDelete }) => {
  const { runTask, tasks } = useTask();
  const { currentProject } = useProject();
  const navigate = useNavigate();

  const [localAsset, setLocalAsset] = useState<Asset>(asset);
  const [prompt, setPrompt] = useState('');
  const [editedBase64, setEditedBase64] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoreSelectorOpen, setIsLoreSelectorOpen] = useState(false);
  
  // Video generation state
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoResolution, setVideoResolution] = useState<'720p' | '1080p'>('720p');
  const [videoAspectRatio, setVideoAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideoBase64, setGeneratedVideoBase64] = useState<string | null>(null);
  
  const isGeneratingVideo = tasks.some(t => t.name.startsWith('Generating Video') && t.status === 'running');

  const hasChanges = useMemo(() => JSON.stringify(localAsset) !== JSON.stringify(asset), [localAsset, asset]);

  const handleEdit = async () => {
    if (!prompt.trim()) return;
    setIsEditing(true);
    setError(null);
    setEditedBase64(null);
    try {
      const result = await api.assets.editImage(asset.base64, 'image/png', prompt);
      setEditedBase64(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to edit image.");
    } finally {
      setIsEditing(false);
    }
  };

  const handleSaveNew = () => {
    if (!editedBase64) return;
    const newAsset: Asset = {
      ...asset,
      id: `asset-edited-${Date.now()}`,
      base64: editedBase64,
      promptConfig: {
        ...asset.promptConfig,
        prompt: `Edited from original. Edit prompt: "${prompt}"`,
      },
      createdAt: new Date(),
    };
    onSave(newAsset);
    onClose();
  };
  
  const handleUpdate = () => {
    onUpdate(localAsset);
    onClose();
  };

  const handleGenerateVideo = () => {
    if (!currentProject || !videoPrompt.trim()) return;
    const taskName = `Generating Video: ${videoPrompt.substring(0, 20)}...`;
    
    const generationLogic = async () => {
      const videoBase64 = await api.assets.generateVideoFromImage(
        asset.base64, 
        'image/png', // Assuming png for all image assets for now
        videoPrompt, 
        { resolution: videoResolution, aspectRatio: videoAspectRatio }
      );
      return videoBase64;
    };

    runTask(taskName, generationLogic, (videoBase64) => {
      setGeneratedVideoBase64(videoBase64);
    }, (e) => {
      setError(e.message);
    });
  };

  const handleSaveVideo = () => {
    if (!generatedVideoBase64 || !currentProject) return;

    const newAsset: Asset = {
      ...asset,
      id: `asset-video-${Date.now()}`,
      base64: generatedVideoBase64,
      promptConfig: {
        ...asset.promptConfig,
        assetType: 'video',
        prompt: `Video from image. Prompt: "${videoPrompt}"`,
      },
      createdAt: new Date(),
      frames: [],
      soundscapeLayers: [],
    };
    onSave(newAsset);
    onClose();
  };

  const handleExport = () => {
    const base64ToExport = editedBase64 || asset.base64;
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${base64ToExport}`;
    link.download = `asset-${asset.id.substring(0, 8)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to permanently delete this asset?")) {
      onDelete(asset.id);
      onClose();
    }
  };

  const linkedLore = useMemo(() => {
    const linkedIds = new Set(localAsset.relatedLore || []);
    return allLore.filter(l => linkedIds.has(l.id));
  }, [localAsset.relatedLore, allLore]);

  return (
    <>
      {isLoreSelectorOpen && (
        <LoreSelector 
          allLore={allLore}
          initiallySelected={linkedLore}
          onClose={() => setIsLoreSelectorOpen(false)}
          onSelect={(selected) => {
            setLocalAsset(prev => ({ ...prev, relatedLore: selected.map(l => l.id) }));
            setIsLoreSelectorOpen(false);
          }}
        />
      )}
      <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
        <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
          <header className="flex justify-between items-center p-4 border-b border-gray-700">
            <h2 className="text-xl font-bold text-white truncate pr-4">
              Asset Preview: {asset.npcDetails?.name || asset.promptConfig.prompt.substring(0, 40)}...
            </h2>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700 flex-shrink-0"><X className="h-6 w-6 text-gray-400"/></button>
          </header>
          <div className="p-6 overflow-y-auto flex-grow grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Image Viewer */}
            <div className="flex flex-col space-y-4">
              <div className="flex-grow flex items-center justify-center bg-gray-900/50 rounded-lg p-2">
                <img src={`data:image/png;base64,${editedBase64 || asset.base64}`} alt="Asset Preview" className="max-w-full max-h-full object-contain" />
              </div>
              <div className="flex-shrink-0 grid grid-cols-2 gap-2">
                  <button
                      onClick={handleExport}
                      className="w-full flex items-center justify-center bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-500"
                  >
                      <Download className="h-5 w-5 mr-2" /> Export
                  </button>
                  <button
                      onClick={handleDelete}
                      className="w-full flex items-center justify-center bg-red-800 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-700"
                  >
                      <Trash2 className="h-5 w-5 mr-2" /> Delete
                  </button>
              </div>
            </div>
            {/* Controls */}
            <div className="flex flex-col overflow-y-auto pr-2 space-y-4">
              <div className="p-4 bg-gray-900/50 rounded-lg">
                  <h4 className="font-semibold mb-2 flex items-center gap-2"><LinkIcon size={16}/> Linked Lore</h4>
                  <div className="flex flex-wrap gap-2 mb-2">
                      {linkedLore.length > 0 ? linkedLore.map(l => (
                          <span key={l.id} className="text-xs bg-gray-700 text-gray-300 px-2 py-1 rounded-full">{l.name}</span>
                      )) : <p className="text-xs text-gray-500">Not linked to any lore.</p>}
                  </div>
                  <button onClick={() => setIsLoreSelectorOpen(true)} className="text-sm w-full bg-gray-700 p-2 rounded-md hover:bg-gray-600">Manage Lore Links</button>
              </div>

              <div>
                  <h3 className="text-lg font-semibold mb-2">Edit with Nano Banana</h3>
                  <textarea
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  placeholder="e.g., 'add a hat', 'make the background a cyberpunk city'"
                  rows={2}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                  onClick={handleEdit}
                  disabled={isEditing || !prompt.trim()}
                  className="mt-2 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800"
                  >
                  {isEditing ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                  Apply Edit
                  </button>
                  
                  {editedBase64 && (
                      <div className="mt-2 p-4 bg-gray-900/50 rounded-lg flex flex-col items-center">
                          <h4 className="font-semibold mb-2">Edited Version Preview</h4>
                          <div className="w-32 h-32 flex items-center justify-center bg-gray-900 rounded-lg">
                              <img src={`data:image/png;base64,${editedBase64}`} alt="Edited Asset Thumbnail" className="max-w-full max-h-full object-contain rounded-lg" />
                          </div>
                          <button
                              onClick={handleSaveNew}
                              className="mt-2 w-full flex items-center justify-center bg-green-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-600"
                          >
                              <Save className="h-5 w-5 mr-2" />
                              Save as New Asset
                          </button>
                      </div>
                  )}
              </div>
              
               <div className="border-t border-gray-700 pt-4">
                <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Brush /> Advanced Editor</h3>
                <p className="text-sm text-gray-400 mb-3">Open the full-page editor for layer-based editing, drawing, and more fine-grained control.</p>
                <button
                    onClick={() => {
                        onClose();
                        navigate(`/asset-editor?assetId=${asset.id}`);
                    }}
                    className="w-full flex items-center justify-center bg-gray-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-gray-500"
                >
                    <Brush className="h-5 w-5 mr-2" />
                    Open Advanced Editor
                </button>
              </div>

              <div className="border-t border-gray-700 pt-4">
                <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Video /> Generate Video with Veo</h3>
                <textarea
                    value={videoPrompt}
                    onChange={e => setVideoPrompt(e.target.value)}
                    placeholder="e.g., 'the character looks around, surprised'"
                    rows={2}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500"
                />
                <div className="grid grid-cols-2 gap-4 mt-2">
                    <div>
                        <label className="text-xs text-gray-400">Resolution</label>
                        <select value={videoResolution} onChange={e => setVideoResolution(e.target.value as any)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 mt-1">
                            <option value="720p">720p</option>
                            <option value="1080p">1080p</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-xs text-gray-400">Aspect Ratio</label>
                        <select value={videoAspectRatio} onChange={e => setVideoAspectRatio(e.target.value as any)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 mt-1">
                            <option value="16:9">16:9 (Landscape)</option>
                            <option value="9:16">9:16 (Portrait)</option>
                        </select>
                    </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">Video generation can take several minutes. You can track progress in the Task Runner.</p>
                <p className="text-xs text-gray-500 mt-2">Built-in video generation has been removed from the local runtime.</p>
                
                <button
                    onClick={handleGenerateVideo}
                    disabled={isGeneratingVideo || !videoPrompt.trim()}
                    className="mt-4 w-full flex items-center justify-center bg-green-700 text-white font-semibold py-3 px-4 rounded-lg hover:bg-green-600 disabled:bg-green-900"
                >
                    {isGeneratingVideo ? <Loader2 className="animate-spin mr-2" /> : <Video className="h-5 w-5 mr-2" />}
                    Generate Video
                </button>
              </div>
              
              {error && <p className="text-red-400 text-sm p-4 mt-4 bg-red-900/50 rounded">{error}</p>}
              
              {generatedVideoBase64 && (
                <div className="mt-4 p-4 bg-gray-900/50 rounded-lg flex flex-col items-center">
                    <h4 className="font-semibold mb-2">Generated Video</h4>
                    <video
                        src={`data:video/mp4;base64,${generatedVideoBase64}`}
                        controls
                        autoPlay
                        loop
                        className="w-full rounded-lg"
                    />
                    <button
                        onClick={handleSaveVideo}
                        className="mt-4 w-full flex items-center justify-center bg-green-700 text-white font-semibold py-3 px-4 rounded-lg hover:bg-green-600"
                    >
                        <Save className="h-5 w-5 mr-2" />
                        Save Video to Library
                    </button>
                </div>
              )}
              <div className="mt-4 p-4 bg-gray-900/50 rounded-lg">
                  <h4 className="font-semibold mb-2">Original Prompt</h4>
                  <p className="text-sm text-gray-400 break-words">{asset.promptConfig.prompt}</p>
              </div>
            </div>
          </div>
          {hasChanges && (
            <footer className="p-4 border-t border-gray-700 flex justify-end">
                <button onClick={handleUpdate} className="bg-green-600 text-white font-semibold py-2 px-6 rounded-lg hover:bg-green-500">
                    Save Changes
                </button>
            </footer>
          )}
        </div>
      </div>
    </>
  );
};

export default AssetPreviewModal;

