
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Asset } from '../types';
import { Icon } from './Icon';

interface AssetGridProps {
  assets: Asset[];
  onAssetClick: (asset: Asset) => void;
  onSetReference: (asset: Asset, isCharacterLock: boolean) => void;
  onToggleMoodboard: (asset: Asset) => void;
  moodboardIds: Set<string>;
}

// --- Audio Decoding Helpers ---
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


const AssetGrid: React.FC<AssetGridProps> = ({ assets, onAssetClick, onSetReference, onToggleMoodboard, moodboardIds }) => {
  const [hoveredAssetId, setHoveredAssetId] = useState<string | null>(null);
  const [currentFrames, setCurrentFrames] = useState<Record<string, number>>({});
  const intervalsRef = useRef<Record<string, number>>({});
  const [playingSoundscapeId, setPlayingSoundscapeId] = useState<string | null>(null);
  const navigate = useNavigate();
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const [playingSources, setPlayingSources] = useState<Record<string, AudioBufferSourceNode[]>>({});


  useEffect(() => {
    // Cleanup intervals and audio on unmount
    return () => {
      Object.values(intervalsRef.current).forEach(clearInterval);
      // FIX: Cast Object.values to the correct type to resolve the 'unknown' type error.
      (Object.values(playingSources) as AudioBufferSourceNode[][]).forEach((sources) => {
        sources.forEach(source => source.stop());
      });
    };
  }, [playingSources]);
  
  const getAudioContext = () => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    return audioContextRef.current;
  };


  const startAnimation = (asset: Asset) => {
    if (asset.promptConfig.assetType === 'animation' && asset.frames && asset.frames.length > 1) {
      setHoveredAssetId(asset.id);
      intervalsRef.current[asset.id] = window.setInterval(() => {
        setCurrentFrames(prev => ({
          ...prev,
          [asset.id]: ((prev[asset.id] || 0) + 1) % asset.frames!.length,
        }));
      }, 100);
    }
  };

  const stopAnimation = (asset: Asset) => {
    setHoveredAssetId(null);
    if (intervalsRef.current[asset.id]) {
        clearInterval(intervalsRef.current[asset.id]);
        delete intervalsRef.current[asset.id];
    }
    setCurrentFrames(prev => ({...prev, [asset.id]: 0}));
  };

  const handleSoundscapePlay = async (e: React.MouseEvent, asset: Asset) => {
    e.stopPropagation();
    
    // Stop any other soundscape that is playing
    if (playingSoundscapeId && playingSoundscapeId !== asset.id && playingSources[playingSoundscapeId]) {
        playingSources[playingSoundscapeId].forEach(source => source.stop());
        setPlayingSources(s => ({...s, [playingSoundscapeId]: []}));
    }

    if (playingSoundscapeId === asset.id) { // If it's already playing, stop it
        if (playingSources[asset.id]) {
            playingSources[asset.id].forEach(source => source.stop());
        }
        setPlayingSources(s => ({...s, [asset.id]: []}));
        setPlayingSoundscapeId(null);
    } else { // Play the new one
        if (!asset.soundscapeLayers) return;
        const ctx = getAudioContext();
        
        // Resume audio context if suspended (standard browser policy)
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }

        const sources: AudioBufferSourceNode[] = [];
        for (const layer of asset.soundscapeLayers) {
            if (layer.audioBase64) {
                try {
                    const decodedBytes = decode(layer.audioBase64);
                    const audioBuffer = await decodeAudioData(decodedBytes, ctx, 24000, 1);
                    const source = ctx.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(ctx.destination);
                    source.start();
                    sources.push(source);
                } catch(err) {
                    console.error('Failed to play soundscape layer', err);
                }
            }
        }
        setPlayingSources(s => ({...s, [asset.id]: sources}));
        setPlayingSoundscapeId(asset.id);

        if (sources.length > 0) {
            const maxDuration = Math.max(...sources.map(s => s.buffer?.duration || 0));
            setTimeout(() => {
                setPlayingSoundscapeId(currentId => currentId === asset.id ? null : currentId);
            }, maxDuration * 1000 + 200);
        } else {
            setPlayingSoundscapeId(null);
        }
    }
  };

  const handlePossess = (e: React.MouseEvent, asset: Asset) => {
    e.stopPropagation();
    navigate('/scribe', { state: { possessAsset: asset } });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {assets.map(asset => {
        const isAnimation = asset.promptConfig.assetType === 'animation' && asset.frames && asset.frames.length > 0;
        const isSoundscape = asset.promptConfig.assetType === 'soundscape' && asset.soundscapeLayers && asset.soundscapeLayers.length > 0;
        const isVideo = asset.promptConfig.assetType === 'video';
        const isStaticImage = !isAnimation && !isSoundscape && !isVideo;
        const isCharacter = asset.promptConfig.assetType === 'character' || asset.promptConfig.assetType === 'npc';
        
        const isUrl = typeof asset.base64 === 'string' && asset.base64.startsWith('http');
        const imageSrc = isAnimation && hoveredAssetId === asset.id
            ? `data:image/png;base64,${asset.frames![currentFrames[asset.id] || 0]}`
            : (isUrl ? asset.base64 : `data:image/png;base64,${asset.base64}`);


        return (
          <div 
            key={asset.id} 
            className={`group relative aspect-w-3 aspect-h-4 bg-gray-800 rounded-lg overflow-hidden cursor-pointer border-2 hover:border-indigo-500 transition-all duration-300 ${moodboardIds.has(asset.id) ? 'border-indigo-500' : 'border-transparent'}`}
            onClick={() => onAssetClick(asset)}
            onMouseEnter={() => startAnimation(asset)}
            onMouseLeave={() => stopAnimation(asset)}
          >
             {isVideo ? (
              <video 
                src={`data:video/mp4;base64,${asset.base64}`} 
                className="object-cover w-full h-full" 
                autoPlay 
                loop 
                muted 
                playsInline
              />
            ) : (
              <img src={imageSrc} alt="Generated asset" className="object-cover w-full h-full" />
            )}
            
            {isVideo && <div className="absolute top-2 left-2 p-1.5 bg-black/50 rounded-full"><Icon name="video" size={14} className="text-white" /></div>}
            
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-between">
                <div className="p-2 flex justify-between items-start">
                    {isStaticImage && (
                        <input 
                            type="checkbox" 
                            className="form-checkbox h-5 w-5 bg-black/30 border-gray-400 text-indigo-500 rounded focus:ring-indigo-600"
                            checked={moodboardIds.has(asset.id)}
                            onChange={(e) => { e.stopPropagation(); onToggleMoodboard(asset); }}
                            onClick={(e) => e.stopPropagation()}
                            title="Add to Mood Board"
                        />
                    )}
                    <div className="flex flex-col items-end gap-2">
                        {isSoundscape && (<button onClick={(e) => handleSoundscapePlay(e, asset)} className="p-2 bg-black/50 rounded-full text-white hover:bg-indigo-500" title={playingSoundscapeId === asset.id ? 'Stop' : 'Play'}>{playingSoundscapeId === asset.id ? <Icon name="pause" size={16} /> : <Icon name="play" size={16} />}</button>)}
                        {asset.npcDetails && (<button onClick={(e) => handlePossess(e, asset)} className="p-2 bg-black/50 rounded-full text-white hover:bg-indigo-500" title="Possess"><Icon name="bot" size={16} /></button>)}
                        {isStaticImage && (<button onClick={(e) => { e.stopPropagation(); onSetReference(asset, false); }} className="p-2 bg-black/50 rounded-full text-white hover:bg-indigo-500" title="Use as Style Ref"><Icon name="imageIcon" size={16} /></button>)}
                        {isCharacter && (<button onClick={(e) => { e.stopPropagation(); onSetReference(asset, true); }} className="p-2 bg-black/50 rounded-full text-white hover:bg-indigo-500" title="Lock Character"><Icon name="lock" size={16} /></button>)}
                    </div>
                </div>
                <div className="p-3 text-white">
                    {asset.npcDetails ? (
                        <div className="absolute bottom-0 left-0 p-3 text-white">
                            <h4 className="font-bold text-base truncate">{asset.npcDetails.name}</h4>
                        </div>
                    ) : (
                        <div className="absolute bottom-0 left-0 p-3 text-white">
                            <p className="text-xs text-gray-300 line-clamp-2">{asset.promptConfig.prompt || asset.promptConfig.sceneDescription}</p>
                        </div>
                    )}
                </div>
            </div>
          </div>
        );
      })}
      <style>{`
        .line-clamp-2 { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      `}</style>
    </div>
  );
};

export default AssetGrid;
