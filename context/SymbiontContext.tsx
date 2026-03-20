import React, { createContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { SymbiontData, SymbiontMessage, UserStyleProfile, LoreEntity, DocType, Character, ScribeData, Fragment } from '../types';
import { api } from '../services/aiService';
import { worldRepository } from '../services/repositories/worldRepository';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
type LiveServerMessage = {
  serverContent?: {
    interrupted?: boolean;
    modelTurn?: {
      parts: Array<{ inlineData?: { data: string } }>;
    };
  };
};

interface SymbiontContextType {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  isLoading: boolean;
  isThinking: boolean;
  chatHistory: SymbiontMessage[];
  sendMessage: (message: string) => void;
  styleProfile?: UserStyleProfile;
  analyzeStyle: () => void;
  allLore: LoreEntity[];
  
  // New Features
  getInspirationSpark: () => Promise<string>;
  inspirationSpark: string | null;
  clearInspirationSpark: () => void;

  possessedCharacter: Character | null;
  possessCharacter: (characterId: string) => void;
  releasePossession: () => void;
  
  // Mind Meld
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
  browserSupportsSpeech: boolean;
}

export const SymbiontContext = createContext<SymbiontContextType | undefined>(undefined);

export const SymbiontProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { currentProject } = useProject();
  const { runTask } = useTask();
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [data, setData] = useState<SymbiontData | null>(null);
  const [allLore, setAllLore] = useState<LoreEntity[]>([]);
  const [scribeData, setScribeData] = useState<ScribeData | null>(null);
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isThinking, setIsThinking] = useState(false);
  
  const [possessedCharacter, setPossessedCharacter] = useState<Character | null>(null);
  const [inspirationSpark, setInspirationSpark] = useState<string | null>(null);

  // --- Mind Meld State ---
  const [isListening, setIsListening] = useState(false);
  const sessionPromiseRef = useRef<ReturnType<typeof api.symbiont.live.connect> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioResourcesRef = useRef<{
    inputAudioContext: AudioContext;
    outputAudioContext: AudioContext;
    scriptProcessor: ScriptProcessorNode;
    source: MediaStreamAudioSourceNode;
    outputGain: GainNode;
    sources: Set<AudioBufferSourceNode>;
  } | null>(null);

  // Load and save data
  useEffect(() => {
    if (currentProject) {
      setIsLoading(true);
      Promise.all([
        worldRepository.getSymbiontData(currentProject.id),
        worldRepository.getLore(currentProject.id),
        worldRepository.getScribeData(currentProject.id),
        worldRepository.getFragments(currentProject.id)
      ]).then(([savedData, lore, scribe, fragmentData]) => {
        setData(savedData || { projectId: currentProject.id, chatHistory: [] });
        setAllLore(lore);
        setScribeData(scribe);
        setFragments(fragmentData.notes);
        setIsLoading(false);
      });
    }
  }, [currentProject]);

  const saveData = useCallback((updatedData: SymbiontData) => {
    setData(updatedData);
    worldRepository.saveSymbiontData(updatedData);
  }, []);
  
  const toggleSidebar = () => setIsSidebarOpen(prev => !prev);
  
  const analyzeStyle = useCallback(() => {
    if (!currentProject) return;
    const taskLogic = async () => {
        const scribe = await worldRepository.getScribeData(currentProject.id);
        const scribeContent = scribe?.scenes.flatMap(s => Object.values(s.perspectives)).join('\n\n') || '';
        const allDocs = [...allLore, { content: scribeContent }];
        return api.symbiont.analyzeUserStyle(allDocs);
    };
    runTask('Analyzing Writing Style', taskLogic, (profile) => {
        if (data) {
            saveData({ ...data, styleProfile: profile });
        }
    });
  }, [currentProject, data, saveData, runTask, allLore]);

  const sendMessage = useCallback(async (message: string) => {
    if (!data || isThinking || isListening) return;
    const newMessage: SymbiontMessage = { role: 'user', content: message };
    const updatedHistory = [...data.chatHistory, newMessage];
    saveData({ ...data, chatHistory: updatedHistory });
    setIsThinking(true);

    try {
        let responseMessage: SymbiontMessage;
        if(possessedCharacter) {
             const systemMessage: SymbiontMessage = { role: 'system', content: `(Role-playing as ${possessedCharacter.name}. Respond in-character.)` };
             const response = await api.symbiont.chatDetailed([systemMessage, ...updatedHistory], undefined, [possessedCharacter], scribeData?.scenes || [], fragments);
             responseMessage = { role: 'model', content: response.text, citations: response.citations, usage: response.usage };
        } else {
             const response = await api.symbiont.chatDetailed(updatedHistory, data.styleProfile, allLore, scribeData?.scenes || [], fragments);
             responseMessage = { role: 'model', content: response.text, citations: response.citations, usage: response.usage };
        }

        saveData({ ...data, chatHistory: [...updatedHistory, responseMessage] });
    } catch (e) {
        const errorMessage: SymbiontMessage = { role: 'model', content: "Sorry, an error occurred." };
        saveData({ ...data, chatHistory: [...updatedHistory, errorMessage] });
    } finally {
        setIsThinking(false);
    }
  }, [data, saveData, isThinking, possessedCharacter, allLore, isListening, scribeData, fragments]);

  const clearInspirationSpark = useCallback(() => setInspirationSpark(null), []);

  // --- New Feature Handlers ---
  const getInspirationSpark = useCallback(async (): Promise<string> => {
    if (!currentProject) return "No project is currently loaded.";
    const spark = await api.symbiont.generateInspirationSpark(allLore, scribeData);
    setInspirationSpark(spark);
    return spark;
  }, [currentProject, allLore, scribeData]);

  const possessCharacter = useCallback((characterId: string) => {
    if (!currentProject) return;
    const characterToPossess = allLore.find(l => l.id === characterId && l.doc_type === DocType.CHARACTER) as Character | undefined;

    if (characterToPossess) {
        setPossessedCharacter(characterToPossess);
        if (data) {
             const systemMessage: SymbiontMessage = { role: 'system', content: `Now possessing ${characterToPossess.name}.` };
             saveData({ ...data, chatHistory: [...data.chatHistory, systemMessage]});
        }
    }
  }, [currentProject, data, saveData, allLore]);

  const releasePossession = () => {
      if(data && possessedCharacter) {
          const systemMessage: SymbiontMessage = { role: 'system', content: `Released possession of ${possessedCharacter.name}.` };
          saveData({ ...data, chatHistory: [...data.chatHistory, systemMessage]});
      }
      setPossessedCharacter(null);
  };
  
  // --- Mind Meld Handlers ---
  const stopListening = useCallback(() => {
    if (!isListening) return;

    console.log("Stopping Mind Meld...");
    sessionPromiseRef.current?.then(session => session.close());
    sessionPromiseRef.current = null;
    
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    
    if (audioResourcesRef.current) {
        const { scriptProcessor, source, inputAudioContext, outputAudioContext, sources } = audioResourcesRef.current;
        scriptProcessor?.disconnect();
        source?.disconnect();
        sources.forEach(s => s.disconnect());
        if (inputAudioContext.state !== 'closed') inputAudioContext.close();
        if (outputAudioContext.state !== 'closed') outputAudioContext.close();
        audioResourcesRef.current = null;
    }

    setIsListening(false);
  }, [isListening]);
  
  const startListening = useCallback(async () => {
    if (isListening) return;

    try {
        console.log("Starting Mind Meld...");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        setIsListening(true);
        
        const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const outputGain = outputAudioContext.createGain();
        outputGain.connect(outputAudioContext.destination);

        const sources = new Set<AudioBufferSourceNode>();
        let nextStartTime = 0;

        const sessionPromise = api.symbiont.live.connect({
            onopen: () => {
                console.log("Live session opened.");
                const source = inputAudioContext.createMediaStreamSource(stream);
                const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                
                scriptProcessor.onaudioprocess = (audioProcessingEvent: AudioProcessingEvent) => {
                    const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                    const pcmBlob = api.symbiont.live.createBlob(inputData);
                    
                    sessionPromiseRef.current?.then((session) => {
                        if (session) session.sendRealtimeInput({ media: pcmBlob });
                    });
                };
                
                source.connect(scriptProcessor);
                scriptProcessor.connect(inputAudioContext.destination);

                audioResourcesRef.current = { ...audioResourcesRef.current!, scriptProcessor, source };
            },
            onmessage: async (message: LiveServerMessage) => {
                const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                if (base64EncodedAudioString) {
                    nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                    const audioBuffer = await api.symbiont.live.decodeAudioData(
                        api.symbiont.live.decode(base64EncodedAudioString),
                        outputAudioContext, 24000, 1
                    );
                    const sourceNode = outputAudioContext.createBufferSource();
                    sourceNode.buffer = audioBuffer;
                    sourceNode.connect(outputGain);
                    sourceNode.addEventListener('ended', () => { sources.delete(sourceNode); });

                    sourceNode.start(nextStartTime);
                    nextStartTime += audioBuffer.duration;
                    sources.add(sourceNode);
                }

                if (message.serverContent?.interrupted) {
                    sources.forEach(sourceNode => {
                        sourceNode.stop();
                        sources.delete(sourceNode);
                    });
                    nextStartTime = 0;
                }
            },
            onerror: (e: ErrorEvent) => {
                console.error('Live session error:', e);
                stopListening();
            },
            onclose: (e: CloseEvent) => {
                console.log('Live session closed.');
                stopListening();
            },
        }, data?.styleProfile, allLore);
        
        sessionPromiseRef.current = sessionPromise;
        audioResourcesRef.current = {
            inputAudioContext, outputAudioContext, outputGain, sources,
            scriptProcessor: null!, source: null! // Set in onopen
        };

    } catch (err) {
        console.error('Failed to start listening:', err);
        alert('Could not access microphone. Please check permissions.');
        setIsListening(false);
    }
  }, [isListening, data, allLore, stopListening]);
  
  useEffect(() => {
    // Cleanup on unmount
    return () => {
      stopListening();
    };
  }, [stopListening]);


  const value = {
    isSidebarOpen,
    toggleSidebar,
    isLoading,
    isThinking,
    chatHistory: data?.chatHistory || [],
    sendMessage,
    styleProfile: data?.styleProfile,
    analyzeStyle,
    allLore,
    getInspirationSpark,
    inspirationSpark,
    clearInspirationSpark,
    possessedCharacter,
    possessCharacter,
    releasePossession,
    isListening,
    startListening,
    stopListening,
    browserSupportsSpeech: !!navigator.mediaDevices?.getUserMedia && !!(window.AudioContext || (window as any).webkitAudioContext),
  };

  return <SymbiontContext.Provider value={value}>{children}</SymbiontContext.Provider>;
};

