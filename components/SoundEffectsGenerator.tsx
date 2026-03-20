import React, { useState, useCallback, useRef } from 'react';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';
import { SoundscapeLayer } from '../types';
import { Wand2, Loader2, Music, Play, Pause } from 'lucide-react';

// Audio Decoding Helpers
function decode(base64: string): Uint8Array {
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


const SoundEffectsGenerator: React.FC = () => {
    const { runTask, tasks } = useTask();
    const [prompt, setPrompt] = useState('A tranquil, mystical forest at night, with glowing flora, a gentle stream, and distant magical chimes.');
    const [result, setResult] = useState<{ imageBase64: string, layers: SoundscapeLayer[] } | null>(null);

    const [playingLayer, setPlayingLayer] = useState<string | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceRef = useRef<AudioBufferSourceNode | null>(null);
    
    const isLoading = tasks.some(t => t.name === 'Generating Soundscape' && t.status === 'running');
    
    const handleGenerate = useCallback(() => {
        if (!prompt.trim()) return;
        setResult(null);
        if (sourceRef.current) {
            sourceRef.current.stop();
            setPlayingLayer(null);
        }
        const logic = () => api.assets.generateSoundscape({ prompt } as any);
        runTask('Generating Soundscape', logic, (res) => {
            setResult(res);
        });
    }, [prompt, runTask]);

    const getAudioContext = () => {
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        return audioContextRef.current;
    };
    
    const handlePlayLayer = async (layer: SoundscapeLayer) => {
        if (sourceRef.current) {
            sourceRef.current.stop();
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }

        if (playingLayer === layer.layerName) {
            setPlayingLayer(null);
            return;
        }
    
        setPlayingLayer(layer.layerName);
    
        const ctx = getAudioContext();
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
        
        try {
            if (!layer.audioBase64) throw new Error("Audio data is missing for this layer.");
            const decodedBytes = decode(layer.audioBase64);
            const audioBuffer = await decodeAudioData(decodedBytes, ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.start();
            source.onended = () => {
                if (playingLayer === layer.layerName) {
                    setPlayingLayer(null);
                }
                sourceRef.current = null;
            };
            sourceRef.current = source;
        } catch (e) {
            console.error("Failed to play audio", e);
            setPlayingLayer(null);
            alert(`Failed to play audio: ${e instanceof Error ? e.message : 'Unknown error'}`);
        }
    };


    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Soundscape Prompt</h3>
                     <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Describe the scene you want to hear:</label>
                        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={5} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
                    </div>
                </div>
                <button onClick={handleGenerate} disabled={isLoading} className="mt-6 w-full flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Soundscape
                </button>
            </div>
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
                    {isLoading ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400"><Loader2 size={32} className="animate-spin mb-4 text-indigo-400" /><p>Composing soundscape...</p></div>
                    ) : !result ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500">
                            <Music size={48} className="mb-4" />
                            <p>Your generated soundscape will appear here.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-2xl font-bold text-white mb-4">Generated Scene</h3>
                                <div className="aspect-video bg-black rounded-lg overflow-hidden">
                                    <img src={`data:image/png;base64,${result.imageBase64}`} alt="Generated scene for soundscape" className="w-full h-full object-cover" />
                                </div>
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white mb-4">Sound Layers</h3>
                                <div className="space-y-3">
                                    {result.layers.map(layer => (
                                        <div key={layer.layerName} className="p-3 bg-gray-900/50 rounded-lg flex items-center justify-between">
                                            <div>
                                                <h4 className="font-semibold text-indigo-300">{layer.layerName}</h4>
                                                <p className="text-sm text-gray-400">{layer.description}</p>
                                            </div>
                                            <button 
                                                onClick={() => handlePlayLayer(layer)}
                                                disabled={!layer.audioBase64}
                                                className="p-3 rounded-full bg-gray-700 hover:bg-indigo-600 disabled:bg-gray-800 disabled:text-gray-500"
                                            >
                                                {playingLayer === layer.layerName ? <Pause size={18} /> : <Play size={18} />}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
export default SoundEffectsGenerator;

