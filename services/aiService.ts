import { Character, GraphLink, GraphNode, LoreEntity, NpcDetails, PromptConfig, WorldEvent, NameType, CharacterRace, PrebuiltVoice, DungeonAlgorithm, DungeonData, TimelineEvent, TimelineGroup, LanguageProfile, ScriptType, ScriptStyle, WritingDirection, SoundEffectGenre, SoundEffectType, SoundEffectProfile, LoreConflict, EvolvedLore, PlotNode, SoundscapeLayer, DocType, UserStyleProfile, SymbiontMessage, ChaosSeverity, ChaosEvent, Scene, SentimentParagraph, DialogueScanResult, LanguageGenre, LanguageComplexity, LanguagePhoneticStyle, Asset, ConsequenceTrigger, AbandonedThread, ForeshadowingPattern, SubtextAnalysisReport, CulturalGenome, AntagonistJournalData, EconomicOverview, QuestEconomy, WarImpact, MetaArcData, StoryAnalysisResult, AnalyzedLoreEntity, GameSystem, Statblock, RollTable, RollTableEntry, FamilyTreeData, DiplomacyWebData, OrgChartData, FamilyTreeNode, StarMapData, ModelComplexity, Plot, ScribeData, WorldGenerationResult, AspectRatio, Storyline, Chapter, LocalLlmConfig, AiResponseEnvelope, Fragment, ManuscriptAssistAction, ManuscriptAssistContext } from '../types';
import { dbService } from './dbService';
import { executeAiFeature } from './ai/orchestrator';
import { executeProvider, selectProviderForCapability } from './ai/providerRegistry';
import { normalizeAppConfig } from './appConfigDefaults';
import { appConfigRepository } from './repositories/appConfigRepository';
import { generateLocalImage } from './ai/localImageProvider';

const Modality = {
    TEXT: 'TEXT',
    AUDIO: 'AUDIO',
    IMAGE: 'IMAGE',
} as const;

const Type = {
    OBJECT: 'object',
    ARRAY: 'array',
    STRING: 'string',
    INTEGER: 'integer',
} as const;

type Part = {
    text?: string;
    inlineData?: {
        data: string;
        mimeType: string;
    };
};

type GenerateContentResponse = {
    text: string;
    candidates?: Array<{
        content?: {
            parts?: Part[];
        };
        finishReason?: string;
    }>;
    promptFeedback?: {
        blockReason?: string;
    };
};

type GenAIBlob = {
    data: string;
    mimeType: string;
};

type LiveServerMessage = {
    serverContent?: {
        interrupted?: boolean;
        modelTurn?: {
            parts: Part[];
        };
    };
};

const unsupportedFeature = (message: string): never => {
    throw new Error(message);
};

const collectContentParts = (contents: unknown): Part[] => {
    if (typeof contents === 'string') {
        return [{ text: contents }];
    }

    if (Array.isArray(contents)) {
        return contents.flatMap(item => collectContentParts(item));
    }

    if (contents && typeof contents === 'object') {
        const value = contents as Record<string, unknown>;
        if (typeof value.text === 'string') {
            return [{ text: value.text }];
        }
        if (value.inlineData && typeof value.inlineData === 'object') {
            const inlineData = value.inlineData as { data?: string; mimeType?: string };
            if (inlineData.data && inlineData.mimeType) {
                return [{ inlineData: { data: inlineData.data, mimeType: inlineData.mimeType } }];
            }
        }
        if (Array.isArray(value.parts)) {
            return value.parts.flatMap(item => collectContentParts(item));
        }
        if (typeof value.content === 'string') {
            return [{ text: value.content }];
        }
    }

    return [];
};

const extractJsonText = (rawText: string): string => {
    const trimmed = rawText.trim();
    if (!trimmed) {
        return trimmed;
    }

    try {
        JSON.parse(trimmed);
        return trimmed;
    } catch {
        // continue
    }

    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch?.[1]) {
        const candidate = fencedMatch[1].trim();
        JSON.parse(candidate);
        return candidate;
    }

    const firstBrace = Math.min(
        ...[trimmed.indexOf('{'), trimmed.indexOf('[')].filter(index => index >= 0)
    );
    const lastBrace = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'));
    if (Number.isFinite(firstBrace) && firstBrace >= 0 && lastBrace > firstBrace) {
        const candidate = trimmed.slice(firstBrace, lastBrace + 1);
        JSON.parse(candidate);
        return candidate;
    }

    return trimmed;
};

const buildSchemaInstruction = (schema: unknown): string => {
    if (!schema) {
        return 'Return valid JSON only. Do not include markdown fences or commentary.';
    }
    return `Return valid JSON only. Match this schema intent exactly: ${JSON.stringify(schema)}. Do not include markdown fences or commentary.`;
};

const runLegacyTextRequest = async (request: {
    model?: string;
    contents: unknown;
    config?: {
        responseMimeType?: string;
        responseSchema?: unknown;
        responseModalities?: string[];
        systemInstruction?: string;
    };
}): Promise<GenerateContentResponse> => {
    if (request.config?.responseModalities?.includes(Modality.AUDIO)) {
        unsupportedFeature('Built-in audio generation was removed. Use browser TTS or add another provider.');
    }

    if (request.config?.responseModalities?.includes(Modality.IMAGE)) {
        unsupportedFeature('Built-in image editing/compositing was removed. Use the local ComfyUI image path or another provider.');
    }

    const parts = collectContentParts(request.contents);
    if (parts.some(part => part.inlineData)) {
        unsupportedFeature('Image-conditioned generation is not available in the current local runtime.');
    }

    const prompt = parts.map(part => part.text || '').join('\n').trim();
    const wantsJson = request.config?.responseMimeType === 'application/json';
    const config = normalizeAppConfig(await appConfigRepository.getConfig());
    const capability = wantsJson ? 'structured_text' : 'chat';
    const provider = selectProviderForCapability(config, capability, ['builtin-embedded', 'builtin-local'], true);
    const systemInstruction = [
        request.config?.systemInstruction,
        wantsJson ? buildSchemaInstruction(request.config?.responseSchema) : '',
    ].filter(Boolean).join('\n\n');
    const result = await executeProvider({
        config,
        provider,
        capability,
        prompt,
        systemInstruction: systemInstruction || undefined,
        responseFormat: wantsJson ? 'json' : 'text',
    });

    return {
        text: wantsJson ? extractJsonText(result.text) : result.text,
    };
};

const getAi = () => ({
    models: {
        generateContent: runLegacyTextRequest,
        generateImages: async (request: { prompt: string }): Promise<{ generatedImages: Array<{ image: { imageBytes: string } }> }> => {
            const config = normalizeAppConfig(await appConfigRepository.getConfig());
            const result = await generateLocalImage(config, { prompt: request.prompt, numberOfImages: 1 });
            const images = result.images;
            return {
                generatedImages: images.map(imageBytes => ({
                    image: { imageBytes },
                })),
            };
        },
        generateVideos: async () => unsupportedFeature('Built-in video generation was removed. Add a provider that supports video if you need it.'),
    },
    operations: {
        getVideosOperation: async () => unsupportedFeature('Built-in video generation was removed. Add a provider that supports video if you need it.'),
    },
    live: {
        connect: async ({ callbacks }: {
            callbacks: {
                onerror?: (event: ErrorEvent) => void;
                onclose?: (event: CloseEvent) => void;
            };
        }) => {
            queueMicrotask(() => {
                callbacks.onerror?.(new ErrorEvent('error', { message: 'Live audio is not available with the current provider setup.' }));
            });
            return {
                sendRealtimeInput: (_input: unknown) => undefined,
                close: () => callbacks.onclose?.(new CloseEvent('close')),
            };
        },
    },
});

// --- Local LLM Helpers ---

async function generateLocal(prompt: string, systemInstruction: string | undefined, config: LocalLlmConfig, jsonMode: boolean = false): Promise<string> {
    if (config.type === 'ollama') {
        const payload: any = {
            model: config.modelName,
            prompt: prompt,
            stream: false,
            system: systemInstruction,
            options: {
                num_ctx: 4096 // Default context window
            }
        };
        if (jsonMode) payload.format = 'json';

        try {
            // Ensure endpoint doesn't end with slash
            const endpoint = config.endpoint.replace(/\/$/, '');
            const res = await fetch(`${endpoint}/api/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            if (!res.ok) {
                throw new Error(`Ollama Error: ${res.statusText}`);
            }

            const data = await res.json();
            return data.response;
        } catch (e: any) {
            throw new Error(`Local LLM Connection Failed: ${e.message}. Is Ollama running at ${config.endpoint}?`);
        }
    } else if (config.type === 'kobold') {
        // KoboldCPP / United API
         const payload: any = {
            prompt: (systemInstruction ? `${systemInstruction}\n\n` : '') + prompt,
            max_context_length: 4096,
            max_length: 512,
        };

        try {
             const endpoint = config.endpoint.replace(/\/$/, '');
             const res = await fetch(`${endpoint}/api/v1/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error(`Kobold Error: ${res.statusText}`);
            
            const data = await res.json();
            return data.results?.[0]?.text || "";
        } catch (e: any) {
             throw new Error(`Local LLM Connection Failed: ${e.message}. Is Kobold running at ${config.endpoint}?`);
        }
    }
    return "";
}

async function chatLocal(messages: SymbiontMessage[], config: LocalLlmConfig, systemInstruction?: string): Promise<string> {
    if (config.type === 'ollama') {
        const ollamaMessages = [];
        if (systemInstruction) {
            ollamaMessages.push({ role: 'system', content: systemInstruction });
        }
        messages.forEach(m => {
             if (m.role === 'model') ollamaMessages.push({ role: 'assistant', content: m.content });
             else if (m.role === 'user') ollamaMessages.push({ role: 'user', content: m.content });
             // Handle 'system' roles in history if any
             else if (m.role === 'system') ollamaMessages.push({ role: 'system', content: m.content });
        });

        const payload = {
            model: config.modelName,
            messages: ollamaMessages,
            stream: false
        };
        
        try {
             const endpoint = config.endpoint.replace(/\/$/, '');
             const res = await fetch(`${endpoint}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error(`Ollama Chat Error: ${res.statusText}`);

            const data = await res.json();
            return data.message.content;
        } catch (e: any) {
             throw new Error(`Local LLM Chat Failed: ${e.message}`);
        }
    } else {
        // Fallback for Kobold (no native chat API usually, just text completion)
        // Simple prompt construction
        const prompt = messages.map(m => `${m.role === 'user' ? 'User' : 'AI'}: ${m.content}`).join('\n') + '\nAI:';
        return generateLocal(prompt, systemInstruction, config);
    }
}

const formatManuscriptError = (error: unknown): Error => {
    const message = error instanceof Error ? error.message : 'Unknown AI error';

    if (message.includes('No configured provider supports')) {
        return new Error('No local text model is configured. Set an embedded or external local model in Settings.');
    }
    if (message.includes('timed out')) {
        return new Error('The local model timed out. Try a shorter context window or a smaller model.');
    }
    if (message.includes('context')) {
        return new Error('The manuscript context was too large and had to be trimmed. Try again after narrowing the scene.');
    }
    if (message.includes('Connection Failed') || message.includes('Local provider error')) {
        return new Error('The selected local text provider is unavailable. Check the model runtime in Settings.');
    }

    return new Error(message || 'An unknown manuscript AI error occurred.');
};


// --- Audio Processing Helpers ---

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

function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// --- Context Formatting ---
const formatContext = (lore: LoreEntity[]): string => {
    if (!lore || lore.length === 0) {
        return "No specific lore context provided.";
    }
    return lore.map(item => `
---
Type: ${item.doc_type}
ID: ${item.id}
Name: ${item.name}
${Object.entries(item.metadata).map(([key, value]) => `${key.charAt(0).toUpperCase() + key.slice(1)}: ${value}`).join('\n')}
Content: ${item.content}
---
    `).join('\n\n');
};

const formatScribeContext = (scribeData: ScribeData | null): string => {
    if (!scribeData || !scribeData.scenes || scribeData.scenes.length === 0) {
        return "No scenes have written yet.";
    }
    return scribeData.scenes.map(scene => 
        `Scene: ${scene.title} (${scene.timestamp})\n` +
        Object.values(scene.perspectives).map(content => content).join('\n\n')
    ).join('\n\n---\n\n');
};


export const constructPromptFromConfig = (config: PromptConfig): string => {
  const parts: string[] = [];
  const subjectParts = new Set<string>();
  if (config.characterFraming) subjectParts.add(config.characterFraming);

  const characterDescriptors = new Set<string>();
  if (config.age) characterDescriptors.add(config.age);
  if (config.gender && config.gender !== 'None') characterDescriptors.add(config.gender);
  if (config.bodyType) characterDescriptors.add(config.bodyType);
  if (config.races?.length) config.races.forEach(r => characterDescriptors.add(r));
  if (config.classes?.length) config.classes.forEach(c => characterDescriptors.add(c));
  if (config.stylesAndMoods?.length) config.stylesAndMoods.forEach(s => characterDescriptors.add(s));
  
  const mainPromptWithDescriptors = `${Array.from(characterDescriptors).join(' ')} ${config.prompt}`.trim();
  subjectParts.add(mainPromptWithDescriptors);

  if (config.features?.length) {
    subjectParts.add(`with features like ${config.features.join(', ')}`);
  }
  parts.push(Array.from(subjectParts).join(' '));
  const settingParts = new Set<string>();
  if (config.backgroundPrompt) settingParts.add(config.backgroundPrompt);
  if (config.backgrounds?.length) config.backgrounds.forEach(b => settingParts.add(b));
  if (settingParts.size > 0) {
    parts.push(`in a setting of ${Array.from(settingParts).join(', ')}`);
  }
  const styleParts = new Set<string>();
  if (config.genres?.length) config.genres.forEach(g => styleParts.add(g));
  if (config.theme) styleParts.add(config.theme);
  if (config.artStyles?.length) config.artStyles.forEach(s => styleParts.add(s));
  if (config.artistStyles && config.artistStyles.length > 0) {
    if (config.artistStyles.length === 1) {
        styleParts.add(`in the style of ${config.artistStyles[0]}`);
    } else if (config.artistStyles.length > 1) {
        const artists = config.artistStyles.join(', ');
        styleParts.add(`in a blended style inspired by ${artists}`);
    }
  }
  if (config.lightingStyles?.length) config.lightingStyles.forEach(l => styleParts.add(l));
  if (config.realismLevels?.length) config.realismLevels.forEach(r => styleParts.add(r));
  if (config.shotAngles?.length) config.shotAngles.forEach(a => styleParts.add(a));
  if (styleParts.size > 0) {
    parts.push(Array.from(styleParts).join(', '));
  }
  let finalPrompt = parts.filter(p => p && p.trim()).join(', ');
  if (config.negativePrompt) {
    finalPrompt += ` --no ${config.negativePrompt}`;
  }
  return finalPrompt.replace(/, ,/g, ',').replace(/, /g, ', ');
};

const textGeneration = async (prompt: string, systemInstruction?: string): Promise<string> => {
    const response = await getAi().models.generateContent({
        model: 'default-text',
        contents: prompt,
        config: systemInstruction ? { systemInstruction } : undefined
    });
    return response.text;
};

// --- Internal Helper Functions to avoid reference errors ---

const _generateImage = async (config: PromptConfig): Promise<string[]> => {
    const appConfig = normalizeAppConfig(await appConfigRepository.getConfig());
    const result = await generateLocalImage(appConfig, {
        ...config,
        prompt: constructPromptFromConfig(config),
    });
    return result.images;
};

const _generateSpeech = async (text: string, voice: PrebuiltVoice): Promise<string> => {
    try {
        const response = await getAi().models.generateContent({
            model: 'default-tts',
            contents: [{ parts: [{ text: text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: voice },
                    },
                },
            },
        });

        if (response.promptFeedback?.blockReason) {
            throw new Error(`Request blocked: ${response.promptFeedback.blockReason}`);
        }

        const candidate = response.candidates?.[0];
        if (!candidate) throw new Error("No candidates returned from TTS model.");

        if (!candidate.content) {
             if (candidate.finishReason) {
                 throw new Error(`TTS generation failed with finish reason: ${candidate.finishReason}`);
             }
             throw new Error("No content returned from TTS model.");
        }

        const part = candidate.content.parts?.[0];
        
        if (!part) throw new Error("No content parts returned from TTS model.");

        const base64Audio = part.inlineData?.data;

        if (!base64Audio) {
            if (part.text) {
                throw new Error(`TTS Model returned text instead of audio (likely safety refusal): "${part.text}"`);
            }
            throw new Error("TTS generation failed to produce audio data (missing inlineData).");
        }
        return base64Audio;
    } catch (e: any) {
        console.error("TTS Generation Error:", e);
        throw new Error(`TTS Generation failed: ${e.message}`);
    }
};


// --- API Modules ---

// TTS Module
const tts = {
    speak: async (text: string, voice: PrebuiltVoice = 'Kore'): Promise<void> => {
        const config = await appConfigRepository.getConfig();
        if (config?.ttsProvider === 'browser') {
            return new Promise((resolve, reject) => {
                const utterance = new SpeechSynthesisUtterance(text);
                
                // Try to map PrebuiltVoice to a suitable browser voice
                const voices = window.speechSynthesis.getVoices();
                let selectedVoice = null;
                
                if (['Kore', 'Zephyr'].includes(voice)) {
                    selectedVoice = voices.find(v => v.name.includes('Female') || v.name.includes('Zira') || v.name.includes('Google US English'));
                } else if (['Puck', 'Charon', 'Fenrir'].includes(voice)) {
                    selectedVoice = voices.find(v => v.name.includes('Male') || v.name.includes('David') || v.name.includes('Google UK English Male'));
                }

                if (selectedVoice) {
                    utterance.voice = selectedVoice;
                }
                
                utterance.onend = () => resolve();
                utterance.onerror = (e) => {
                    console.error("Browser TTS error", e);
                    // Resolve anyway to avoid hanging UI, or handle error
                    resolve(); 
                };
                
                // Handle browser TTS requiring user interaction on some browsers or loading voices async
                if (voices.length === 0) {
                     window.speechSynthesis.onvoiceschanged = () => {
                        const newVoices = window.speechSynthesis.getVoices();
                        if (newVoices.length > 0) {
                             window.speechSynthesis.speak(utterance);
                        } else {
                            resolve(); // Give up
                        }
                     };
                } else {
                    window.speechSynthesis.speak(utterance);
                }
            });
        } else {
            const base64 = await _generateSpeech(text, voice);
             // Decode and play
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const buffer = await decodeAudioData(decode(base64), ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start();
            return new Promise(resolve => {
                source.onended = () => {
                    // Optionally close context to free resources
                    // ctx.close(); 
                    resolve();
                }
            });
        }
    }
};

const assets = {
    generateImage: _generateImage,
    editImage: async (): Promise<string> => {
        throw new Error('Local image editing is not enabled in this build yet. Use Figments reference variation instead.');
    },
    generateVideoFromImage: async (_base64ImageData: string, _mimeType: string, _prompt: string, _config: { resolution: '720p' | '1080p', aspectRatio: '16:9' | '9:16' }): Promise<string> => {
        throw new Error('Built-in video generation was removed. Add a provider with video support to re-enable this feature.');
    },
    generateAnimationFrames: async (config: PromptConfig): Promise<string[]> => {
        const frameCount = config.frameCount || 12;
        const framePromises: Promise<string[]>[] = [];

        for (let i = 0; i < frameCount; i++) {
            const frameConfig: PromptConfig = {
                ...config,
                prompt: `${config.prompt}, frame ${i + 1} of ${frameCount}, cinematic animation sequence`,
                numberOfImages: 1,
            };
            framePromises.push(_generateImage(frameConfig));
        }

        const frameResults = await Promise.all(framePromises);
        const frames = frameResults.flat().filter(Boolean);

        if (frames.length !== frameCount) {
            console.warn(`Animation generation: Expected ${frameCount} frames, but got ${frames.length}.`);
        }
        return frames;
    },
    generateSoundscape: async (config: PromptConfig): Promise<{ imageBase64: string, layers: SoundscapeLayer[] }> => {
        const imageConfig = {
            ...config,
            prompt: `A beautiful, atmospheric scene representing: ${config.prompt}`,
            numberOfImages: 1,
            aspectRatio: '1:1' as AspectRatio,
        };
        const images = await _generateImage(imageConfig);
        const imageBase64 = images[0] || "";

        const layerGenPrompt = `
        You are a sound designer. Based on the following scene description, create a list of 3-5 distinct sound layers.
        Scene: "${config.prompt}"
        Respond with a JSON object containing a single key "layers", which is an array of objects, each with "layerName" and "description" keys.
        `;
        
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: layerGenPrompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT, properties: {
                        layers: {
                            type: Type.ARRAY, items: {
                                type: Type.OBJECT, properties: {
                                    layerName: { type: Type.STRING },
                                    description: { type: Type.STRING }
                                }, required: ['layerName', 'description']
                            }
                        }
                    }, required: ['layers']
                }
            }
        });
        
        let soundLayers: Omit<SoundscapeLayer, 'audioBase64'>[] = [];
        try {
            soundLayers = JSON.parse(response.text).layers;
        } catch (e) {
            soundLayers = [{ layerName: 'Ambiance', description: 'Sounds related to the scene.' }];
        }

        const layersWithAudio: SoundscapeLayer[] = await Promise.all(
            soundLayers.map(async (layer) => {
                try {
                    const audioBase64 = await _generateSpeech(layer.description, 'Zephyr');
                    return { ...layer, audioBase64 };
                } catch (audioError) {
                    console.error(`Failed to generate TTS for layer "${layer.layerName}":`, audioError);
                    return { ...layer, audioBase64: '' };
                }
            })
        );
        
        return { imageBase64, layers: layersWithAudio };
    },
    generateNpcDetails: async (config: PromptConfig): Promise<NpcDetails> => {
        const fullPrompt = constructPromptFromConfig(config);
        const generationPrompt = `
        Based on the character description: "${fullPrompt}", generate a JSON object with four keys: "name", "backstory", "secret", and "personality".
        - "name": A fitting name.
        - "backstory": A one-paragraph summary of their history.
        - "secret": A hidden piece of information they keep.
        - "personality": A few sentences describing their traits.
        Respond ONLY with the JSON object.
        `;
        
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: generationPrompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT, properties: {
                        name: { type: Type.STRING },
                        backstory: { type: Type.STRING },
                        secret: { type: Type.STRING },
                        personality: { type: Type.STRING },
                    }, required: ['name', 'backstory', 'secret', 'personality']
                }
            }
        });

        try {
            return JSON.parse(response.text);
        } catch (e) {
            console.error("Failed to parse NPC details:", e);
            throw new Error("AI returned malformed JSON for NPC details.");
        }
    },
    generate3dModel: async (config: PromptConfig, meshyApiKey: string, previewTaskId?: string): Promise<{ taskId: string }> => {
        const payload: { [key: string]: any } = {};

        if (previewTaskId) {
            payload.mode = 'refine';
            payload.preview_task_id = previewTaskId;
        } else {
            payload.mode = 'preview';
            payload.prompt = config.prompt;
            payload.art_style = config.modelComplexity;
            payload.negative_prompt = config.negativePrompt;
        }

        const response = await fetch('https://api-inference.meshy.ai/v2/text-to-3d', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${meshyApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Meshy API Error: ${errorData.message || response.statusText}`);
        }
        const data = await response.json();
        return { taskId: data.result };
    },
    get3dModelStatus: async (taskId: string, meshyApiKey: string): Promise<unknown> => {
        const response = await fetch(`https://api-inference.meshy.ai/v2/text-to-3d/${taskId}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${meshyApiKey}` },
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Meshy API Error: ${errorData.message || response.statusText}`);
        }
        return response.json();
    },
    generateEvolutionChain: async (config: PromptConfig): Promise<{ stage: string; base64: string; }[]> => {
        const stages = config.evolutionChainStages?.length ? config.evolutionChainStages : ['Young', 'Adult', 'Veteran'];
        const evolutionPromises = stages.map(async (stage) => {
            const stageConfig: PromptConfig = {
                ...config,
                prompt: `${stage} version of ${config.prompt}`,
                numberOfImages: 1,
                evolutionChain: false, // Prevent recursion
            };
            const images = await _generateImage(stageConfig);
            return { stage, base64: images[0] || '' };
        });

        const results = await Promise.all(evolutionPromises);
        return results.filter(r => r.base64);
    },
    generateWithReference: async (config: PromptConfig, reference: Asset): Promise<string[]> => {
        const appConfig = normalizeAppConfig(await appConfigRepository.getConfig());
        const result = await generateLocalImage(appConfig, {
            ...config,
            prompt: constructPromptFromConfig(config),
        }, reference);
        return result.images;
    },
    composeFromMoodboard: async (config: PromptConfig, moodboard: Asset[]): Promise<string[]> => {
        if (moodboard.length === 0) {
            throw new Error('Select at least one reference before composing from a moodboard.');
        }
        throw new Error('Moodboard composition is not supported by the current local image workflow. Use standard generation or single-reference variation.');
    },
     createPromptFromLore: async (lore: LoreEntity): Promise<{prompt: string, settings: Partial<PromptConfig>}> => {
        const truncatedContent = lore.content.length > 4000 ? lore.content.substring(0, 4000) + '...' : lore.content;
        const generationPrompt = `
        You are an expert prompt engineer for an image generation AI. Your task is to take a lore document about a character and convert it into a detailed, descriptive prompt for generating a portrait or a full-body image. You should also extract relevant settings.

        Here is the lore document:
        ---
        Type: ${lore.doc_type}
        Name: ${lore.name}
        Metadata: ${JSON.stringify(lore.metadata)}
        Content:
        ${truncatedContent}
        ---

        Based on this, generate a JSON object with two keys: "prompt" and "settings".

        - "prompt": A string. This should be a rich, descriptive paragraph for an image generation model. Include details about appearance, clothing, mood, and setting if available in the lore.
        - "settings": An object. This should contain suggested settings based on the lore. Extract relevant information for the following keys if possible:
            - "characterFraming": (e.g., "Full Body", "Bust/Portrait")
            - "gender": (e.g., "Male", "Female")
            - "races": (array of strings, e.g., ["Elf", "Human"])
            - "classes": (array of strings, e.g., ["Warrior", "Mage"])
            - "genres": (array of strings, e.g., ["High Fantasy", "Cyberpunk"])
            - "stylesAndMoods": (array of strings, e.g., ["Stoic", "Elegant", "Grimdark"])
            - "features": (array of strings, e.g., ["glowing tattoos", "cybernetic arm"])
            - "backgrounds": (array of strings, e.g., ["Noble", "Soldier"])
            - "lightingStyles": (array of strings, e.g., ["Cinematic lighting"])

        Only include settings you can confidently infer from the text. The prompt string should be the main output.

        Respond ONLY with the JSON object. Do not include any other text or markdown formatting.
        `;

        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: generationPrompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        prompt: { type: Type.STRING },
                        settings: {
                            type: Type.OBJECT,
                            properties: {
                                characterFraming: { type: Type.STRING },
                                gender: { type: Type.STRING },
                                races: { type: Type.ARRAY, items: { type: Type.STRING } },
                                classes: { type: Type.ARRAY, items: { type: Type.STRING } },
                                genres: { type: Type.ARRAY, items: { type: Type.STRING } },
                                stylesAndMoods: { type: Type.ARRAY, items: { type: Type.STRING } },
                                features: { type: Type.ARRAY, items: { type: Type.STRING } },
                                backgrounds: { type: Type.ARRAY, items: { type: Type.STRING } },
                                lightingStyles: { type: Type.ARRAY, items: { type: Type.STRING } },
                            },
                        }
                    },
                    required: ['prompt'],
                }
            }
        });

        if (response.promptFeedback?.blockReason) {
            throw new Error(`Prompt generation was blocked: ${response.promptFeedback.blockReason} - ${response.promptFeedback.blockReasonMessage || 'No details provided.'}`);
        }
        
        try {
            const result = JSON.parse(response.text);
            const cleanSettings: Partial<PromptConfig> = {};
            if (result.settings) {
                for (const key in result.settings) {
                    const value = result.settings[key];
                    if (value === null || value === undefined) continue;
                    if (typeof value === 'string' && value.trim() === '') continue;
                    if (Array.isArray(value) && value.length === 0) continue;
                    (cleanSettings as any)[key] = value;
                }
            }
            return { prompt: result.prompt, settings: cleanSettings };
        } catch (e) {
            console.error("Failed to parse prompt generation response:", e);
            console.error("Raw AI response:", response.text);
            throw new Error("AI returned malformed JSON for prompt generation.");
        }
    },
    describeAsset: async (asset: Asset): Promise<string> => {
        if (asset.promptConfig.assetType === 'soundscape' || asset.promptConfig.assetType === 'animation') {
             return asset.promptConfig.prompt; // Skip describing complex types for now
        }
        
        const prompt = `Describe this image in a single, concise paragraph suitable for inserting into a story. Focus on visual details, mood, and atmosphere.`;
        const response = await getAi().models.generateContent({
            model: 'default-image',
            contents: {
                parts: [
                    { inlineData: { data: asset.base64, mimeType: 'image/png' } },
                    { text: prompt },
                ],
            },
            config: {
                responseModalities: [Modality.TEXT],
            },
        });
        return response.text;
    },
    searchPexels: async (apiKey: string, query: string): Promise<{photos: any[]}> => {
        const cleanKey = apiKey.trim();
        const cleanQuery = query.trim();

        if (!cleanKey) {
            throw new Error('Pexels API key is required.');
        }

        if (!cleanQuery) {
            return { photos: [] };
        }

        const response = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(cleanQuery)}&per_page=12`, {
            headers: {
                Authorization: cleanKey,
            },
        });

        if (!response.ok) {
            throw new Error(`Pexels API error: ${response.statusText}`);
        }

        return response.json();
    },
    extractStyleKeywords: async (prompt: string): Promise<string> => {
        const normalized = prompt
            .toLowerCase()
            .replace(/[^a-z0-9,\s-]/g, ' ')
            .split(/[\s,]+/)
            .map(token => token.trim())
            .filter(token => token.length > 2);

        const stopWords = new Set(['with', 'from', 'into', 'over', 'that', 'this', 'then', 'than', 'your', 'their', 'about', 'while', 'where', 'when', 'which', 'would', 'there', 'have', 'has', 'been', 'were', 'will', 'shall', 'could', 'should', 'very', 'more', 'most', 'some', 'only', 'just', 'like']);
        const unique = [...new Set(normalized.filter(token => !stopWords.has(token)))];

        return unique.slice(0, 12).join(', ');
    }
};

const symbiont = {
    chatDetailed: async (
        history: SymbiontMessage[],
        styleProfile?: UserStyleProfile,
        lore?: LoreEntity[],
        scenes: Scene[] = [],
        fragments: Fragment[] = []
    ): Promise<AiResponseEnvelope> => {
        if (history.filter(msg => msg.role === 'user' || msg.role === 'model').length === 0) {
            return { text: "How can I help you today? Do you have a question, or something you'd like to discuss?" };
        }

        const styleContext = styleProfile
            ? `The user's writing style is: ${styleProfile.writingStyle}. Key themes: ${styleProfile.commonThemes.join(', ')}. Vocabulary anchors: ${styleProfile.keyVocabulary.join(', ')}.`
            : "The user's writing style has not been analyzed.";

        const systemMessagesFromHistory = history.filter(msg => msg.role === 'system').map(msg => msg.content).join('\n');
        const fullSystemInstruction = [
            `You are the Symbiont, a grounded creative AI partner for a world-builder. Answer directly, stay consistent with the cited project material, and do not invent canon when the source material is thin.`,
            styleContext,
            systemMessagesFromHistory,
        ].filter(Boolean).join('\n\n');

        return executeAiFeature({
            featureKey: 'symbiont_chat',
            capability: 'chat',
            prompt: history.filter(msg => msg.role === 'user').slice(-1)[0]?.content || '',
            systemInstruction: fullSystemInstruction,
            messages: history,
            retrievalInput: { lore, scenes, fragments },
        });
    },
    chat: async (history: SymbiontMessage[], styleProfile?: UserStyleProfile, lore?: LoreEntity[]): Promise<string> => {
        const response = await symbiont.chatDetailed(history, styleProfile, lore);
        return response.text;
    },
    analyzeUserStyle: async (docs: {content: string}[]): Promise<UserStyleProfile> => {
        const corpus = docs.map(doc => doc.content).join('\n\n---\n\n').slice(0, 24000);
        const response = await executeAiFeature({
            featureKey: 'style_analysis',
            capability: 'structured_text',
            prompt: `Analyze the following writing corpus. Return JSON with keys: writingStyle (string), commonThemes (string[]), keyVocabulary (string[]). Corpus:\n\n${corpus}`,
            responseFormat: 'json',
        });
        const parsed = JSON.parse(response.text);
        return {
            writingStyle: parsed.writingStyle || 'adaptive',
            commonThemes: Array.isArray(parsed.commonThemes) ? parsed.commonThemes.slice(0, 6) : [],
            keyVocabulary: Array.isArray(parsed.keyVocabulary) ? parsed.keyVocabulary.slice(0, 10) : [],
            analyzedAt: new Date(),
            freshness: 'fresh',
            sourceProviderId: response.providerId,
            sourceModelId: response.modelId,
        };
    },
    generateInspirationSpark: async (lore: LoreEntity[], scribeData: ScribeData | null): Promise<string> => {
        const response = await executeAiFeature({
            featureKey: 'inspiration',
            capability: 'chat',
            prompt: `Generate one concise "what if" question or plot hook that could challenge the current narrative. Return only the sentence.`,
            retrievalInput: {
                lore,
                scenes: scribeData?.scenes || [],
            },
        });
        return response.text;
    },
    
    // --- New Deep Analysis Method ---
    analyzeTextDeep: async (content: string): Promise<string> => {
        const response = await executeAiFeature({
            featureKey: 'deep_analysis',
            capability: 'deep_analysis',
            prompt: `Please provide a deep analysis and critique of the following text. Consider tone, pacing, character voice, and thematic consistency. Suggest specific improvements.\n\n${content}`,
        });
        return response.text;
    },

    live: {
        createBlob(data: Float32Array): GenAIBlob {
            const l = data.length;
            const int16 = new Int16Array(l);
            for (let i = 0; i < l; i++) {
                int16[i] = data[i] * 32768;
            }
            return {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
            };
        },
        decode: decode,
        decodeAudioData: decodeAudioData,

        connect: (
            callbacks: {
                onopen: () => void;
                onmessage: (message: LiveServerMessage) => Promise<void>;
                onerror: (e: ErrorEvent) => void;
                onclose: (e: CloseEvent) => void;
            },
            styleProfile?: UserStyleProfile,
            lore?: LoreEntity[]
        ) => {
            const loreContext = formatContext(lore || []);
            const styleContext = styleProfile ? `The user's writing style is: ${styleProfile.writingStyle}. Key themes: ${styleProfile.commonThemes.join(', ')}.` : "The user's writing style has not been analyzed.";
            const systemInstruction = `You are the Symbiont, a creative AI partner for a world-builder. Your personality is helpful, imaginative, and slightly mysterious. Use the provided lore context to stay consistent with the user's world. Adapt your responses to their writing style.
--- LORE CONTEXT ---
${loreContext}
--- WRITING STYLE ---
${styleContext}
`;
            
            const ai = getAi();
            return ai.live.connect({
                model: 'default-live-audio',
                callbacks,
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                    },
                    systemInstruction,
                },
            });
        }
    }
};

const fragments = {
    linkToCodex: async (content: string, allLore: LoreEntity[]): Promise<string[]> => {
        if (!content.trim() || allLore.length === 0) {
            return [];
        }

        const loreContext = allLore.map(l => `ID: "${l.id}", Name: "${l.name}", Type: "${l.doc_type}"`).join('\n');
        const prompt = `
        Analyze the following text. From the provided list of lore entities (Characters, Factions, Locations),
        identify which ones are mentioned or clearly referenced in the text.
        
        Respond with a JSON array containing only the string IDs of the matched entities. Do not include entities that are not mentioned.
        If no entities are mentioned, return an empty array.

        TEXT TO ANALYZE:
        ---
        ${content}
        ---

        AVAILABLE LORE ENTITIES:
        ---
        ${loreContext}
        ---

        Respond ONLY with the JSON array of matching IDs.
        `;

        const response = await executeAiFeature({
            featureKey: 'lore_linking',
            capability: 'structured_text',
            prompt,
            responseFormat: 'json',
            retrievalInput: { lore: allLore },
        });

        try {
            const result = JSON.parse(response.text);
            return Array.isArray(result) ? result : [];
        } catch (e) {
            console.error("Failed to parse lore linking response:", e);
            console.error("Raw AI response:", response.text);
            return [];
        }
    }
};

// --- Generator Implementations ---

const graph = {
    generateGraphData: async (lore: LoreEntity[]): Promise<{ nodes: GraphNode[], links: GraphLink[] }> => {
        if (!lore.length) return { nodes: [], links: [] };
        const context = formatContext(lore);
        const prompt = `
        Analyze the provided lore entities and extract relationships between them.
        Return a JSON object with two arrays:
        1. "nodes": { id: string, name: string, type: DocType }
        2. "links": { source: string (id), target: string (id), relationship: string, sentiment: 'Positive'|'Negative'|'Neutral' }
        
        Use the entity IDs provided in the text.
        
        Lore Context:
        ${context}
        `;
        
        // Structured data requirement for local/provider routing
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        nodes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: {type: Type.STRING}, name: {type: Type.STRING}, type: {type: Type.STRING} } } },
                        links: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { source: {type: Type.STRING}, target: {type: Type.STRING}, relationship: {type: Type.STRING}, sentiment: {type: Type.STRING} } } }
                    }
                }
            }
        });
        
        return JSON.parse(response.text);
    },
    generateFamilyTreeData: async (lore: LoreEntity[], projectId: string): Promise<FamilyTreeData> => {
        const context = formatContext(lore.filter(l => l.doc_type === DocType.CHARACTER));
        const prompt = `
        Analyze the provided character lore and infer family relationships. Construct a family tree.
        Return a JSON object with a "nodes" array containing FamilyTreeNode objects.
        Each node should have: id, firstName, gender, parentIds (array of strings), partnerIds (array of strings), childrenIds (array of strings).
        Use existing IDs where possible or generate new ones for mentioned relatives not in the lore.
        `;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        const result = JSON.parse(response.text);
        return { id: projectId, projectId, nodes: result.nodes || [] };
    },
    generateDiplomacyWebData: async (lore: LoreEntity[]): Promise<DiplomacyWebData> => {
        const context = formatContext(lore.filter(l => l.doc_type === DocType.FACTION || l.doc_type === DocType.ORGANIZATION));
        const prompt = `
        Analyze the provided faction/organization lore and infer diplomatic relationships.
        Return a JSON object with "nodes" and "links".
        Nodes: { id, name, type }
        Links: { source, target, status (allied, war, tense, neutral), description, sentiment_score (-1 to 1) }
        `;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateOrgChartData: async (root: LoreEntity, lore: LoreEntity[]): Promise<OrgChartData> => {
        const context = formatContext(lore);
        const prompt = `
        Generate an organizational chart for the faction: ${root.name}.
        Use the provided lore to identify members and their roles/ranks.
        Return a JSON object with "nodes" ({id, name, title}) and "links" ({source, target}).
        The links represent reporting lines (source reports to target).
        `;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
};

const simulator = {
    runSimulation: async (scenario: string, lore: LoreEntity[], options: { eventFrequency: 'Low' | 'Medium' | 'High' }): Promise<WorldEvent[]> => {
        const context = formatContext(lore);
        const frequencyInstruction = {
            'Low': 'Generate a few significant events over a decade.',
            'Medium': 'Generate a moderate number of events, about one or two per year, over a decade.',
            'High': 'Generate a dense timeline of events, several per year, over a decade.'
        }[options.eventFrequency];

        const prompt = `
        World Context:
        ${context}

        Initial Scenario: "${scenario}"

        Task: Simulate the next 10 years of world events based on the scenario. ${frequencyInstruction} For each event, provide the year (starting from year 1), a description of the event, and a list of entities (characters, factions, locations) primarily affected.

        Respond with a JSON array of objects, where each object has the following structure: { "year": number, "event": string, "affected_entities": string[] }. Do not include any text outside of the JSON array.
        `;
        
        // Complex logic simulation, usually better on cloud models, but could be local if model is smart enough
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            year: { type: Type.INTEGER, description: 'The year the event occurs.' },
                            event: { type: Type.STRING, description: 'A description of what happened.' },
                            affected_entities: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                                description: 'List of names of entities involved.'
                            }
                        }
                    }
                }
            }
        });

        try {
            return JSON.parse(response.text);
        } catch (e) {
            console.error("Failed to parse simulation response:", e);
            throw new Error("AI returned malformed JSON for simulation events.");
        }
    },
    injectEvent: async (prompt: string, lore: LoreEntity[], currentYear: number): Promise<WorldEvent> => {
        const context = formatContext(lore);
        const injectionPrompt = `
        World Context:
        ${context}

        Current Year: ${currentYear}
        
        Event to Inject: "${prompt}"

        Task: Formulate this event into a structured WorldEvent object. Determine a logical year for this event to occur (at or after the current year), write a concise event description, and identify the most relevant affected entities from the context.

        Respond with a single JSON object with the following structure: { "year": number, "event": string, "affected_entities": string[] }. Do not include any text outside of the JSON object.
        `;

        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: injectionPrompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        year: { type: Type.INTEGER },
                        event: { type: Type.STRING },
                        affected_entities: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING }
                        }
                    }
                }
            }
        });
        try {
            return JSON.parse(response.text);
        } catch (e) {
            console.error("Failed to parse injected event response:", e);
            throw new Error("AI returned malformed JSON for injected event.");
        }
    },
    suggestScenarios: async (lore: LoreEntity[], scribe: ScribeData | null): Promise<string[]> => {
        const context = formatContext(lore);
        const prompt = `Based on the lore, suggest 3 interesting "what if" scenarios for a simulation. Return JSON string array.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
};

const scribe = {
    generateQuest: (prompt: string, lore: LoreEntity[], allLore: LoreEntity[]): Promise<string> => textGeneration(prompt),
    suggestQuestPrompts: async (lore: LoreEntity[]): Promise<string[]> => {
        const context = formatContext(lore);
        const prompt = `Suggest 3 quest prompts based on the lore. Return JSON string array.`;
        // JSON structure required
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateArtifact: (prompt: string, char: Character): Promise<string> => textGeneration(prompt),
    generateCharacterBiography: (char: Character, lore: LoreEntity[]): Promise<string> => textGeneration(`Bio for ${char.name}`),
    generatePlotTree: async (text: string, lore: LoreEntity[]): Promise<PlotNode> => {
        const response = await executeAiFeature({
            featureKey: 'plot_tree',
            capability: 'structured_text',
            prompt: `Generate a branching plot tree from the following seed. Return JSON with shape { id, text, children[] }.\n\nSeed:\n${text}`,
            responseFormat: 'json',
            retrievalInput: { lore },
        });
        return JSON.parse(response.text);
    },
    findAbandonedThreads: async (scenes: Scene[], lore: LoreEntity[]): Promise<AbandonedThread[]> => {
        const prompt = `Analyze the scenes and lore. Identify unresolved plot threads. Return JSON array of AbandonedThread objects.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    detectForeshadowing: async (scenes: Scene[]): Promise<ForeshadowingPattern[]> => {
        const prompt = `Analyze scenes for foreshadowing. Return JSON array of ForeshadowingPattern objects.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateParallelPerspective: (text: string, source: string, target: Character, lore: LoreEntity[]): Promise<string> => textGeneration(text),
    generateConsequences: async (triggerText: string, scene: Scene, allScenes: Scene[], allLore: LoreEntity[]): Promise<Omit<ConsequenceTrigger, 'id'>> => {
        const prompt = `Analyze the trigger: "${triggerText}" in scene "${scene.title}". Predict immediate, short-term, and long-term consequences. Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    continueManuscript: async (textSoFar: string, lore: LoreEntity[], styleProfile?: UserStyleProfile): Promise<string> => {
        try {
            const styleContext = styleProfile ? `Writing Style: ${styleProfile.writingStyle}` : '';
            const response = await executeAiFeature({
                featureKey: 'manuscript_continue',
                capability: 'chat',
                prompt: `
            You are a co-author assisting with a novel.
            Continue the story from the provided text. Maintain the tone and style. Use the provided lore for context.
            
            ${styleContext}
            
            STORY SO FAR:
            ${textSoFar.slice(-2000)} 
            
            Write the next few paragraphs. Do not repeat the last sentence.
            `,
                retrievalInput: { lore },
            });
            return response.text;
        } catch (error) {
            throw formatManuscriptError(error);
        }
    },
    processSelection: async (selection: string, instruction: string, lore: LoreEntity[]): Promise<string> => {
        try {
            const response = await executeAiFeature({
                featureKey: 'manuscript_edit',
                capability: 'chat',
                prompt: `
            You are an expert editor and co-author.
            Task: ${instruction}
            
            Selected Text to Process:
            "${selection}"
            
            Return ONLY the processed text replacement. Maintain the original formatting style if possible (e.g. paragraphs). Do not add conversational filler.
            `,
                retrievalInput: { lore },
            });
            return response.text;
        } catch (error) {
            throw formatManuscriptError(error);
        }
    },
    assistManuscript: async (action: ManuscriptAssistAction, context: ManuscriptAssistContext, lore: LoreEntity[]): Promise<string> => {
        const loreSlice = lore.filter(item => context.mentionedLoreIds?.includes(item.id));
        const contextText = [
            `Current chapter text:`,
            context.currentText.slice(-2800),
            context.nearbySummaries?.length ? `Nearby scene summaries:\n${context.nearbySummaries.join('\n')}` : '',
            context.selectedText ? `Selected text:\n${context.selectedText}` : '',
        ].filter(Boolean).join('\n\n');

        const promptByAction: Record<ManuscriptAssistAction, string> = {
            continue: `Continue this manuscript naturally from the ending. Return only new prose.\n\n${contextText}`,
            rewrite_selection: `Rewrite the selected passage for clarity, rhythm, and stronger prose. Return only the replacement text.\n\n${contextText}`,
            suggest_next_beat: `Suggest the next dramatic beat for this manuscript. Return 3 concise options as bullet points.\n\n${contextText}`,
            ask_muse: `Act as a writing muse. Answer the author's implied question about the scene with direct, practical guidance.\n\n${contextText}`,
            expand_outline: `Expand the current manuscript material into the next chapter or scene beats. Return a concise outline.\n\n${contextText}`,
        };

        try {
            const response = await executeAiFeature({
                featureKey: action === 'continue' ? 'manuscript_continue' : 'manuscript_edit',
                capability: 'chat',
                prompt: promptByAction[action],
                retrievalInput: { lore: loreSlice.length > 0 ? loreSlice : lore },
            });
            return response.text;
        } catch (error) {
            throw formatManuscriptError(error);
        }
    },
    extractStorylines: async (chapters: Chapter[]): Promise<Storyline[]> => {
        const response = await executeAiFeature({
            featureKey: 'storyline_extract',
            capability: 'structured_text',
            prompt: `
        Analyze the following chapters. Identify distinct plot threads and extract key events for each thread.
        For each event, specify the chapter ID it belongs to.
        
        CHAPTERS:
        ${chapters.map(c => `ID: ${c.id}, Title: ${c.title}, Content: ${c.content.substring(0, 1000)}...`).join('\n')}

        Return a JSON array of Storyline objects. Each Storyline has a 'title', 'color' (hex), and 'events'.
        Each event has 'id', 'title', 'description', 'chapterId', and 'order'.
        `,
            responseFormat: 'json',
        });
        return JSON.parse(response.text);
    },
    generateBookOutline: async (premise: string, lore: LoreEntity[]): Promise<Chapter[]> => {
        const loreContext = formatContext(lore);
        const prompt = `
        Based on the premise: "${premise}"
        And the following lore context:
        ${loreContext}

        Create a detailed book outline. Divide the story into chapters, and for each chapter, outline the key scenes.
        Return a JSON array of Chapter objects.
        Each Chapter object should have: "title", "summary" (a brief synopsis), and "sections" (an array of Scene objects).
        Each Scene object in "sections" should have: "title", "content" (a summary of the scene), and "order".
        `;
        
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            summary: { type: Type.STRING },
                            sections: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        title: { type: Type.STRING },
                                        content: { type: Type.STRING },
                                        order: { type: Type.INTEGER }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });
        const rawChapters = JSON.parse(response.text);
        
        // Map to internal structure with IDs
        return rawChapters.map((c: any, index: number) => ({
            id: `chap-${Date.now()}-${index}`,
            title: c.title,
            summary: c.summary,
            content: '', // Content starts empty or with summary as placeholder
            order: index,
            sections: c.sections?.map((s: any, sIndex: number) => ({
                id: `sec-${Date.now()}-${index}-${sIndex}`,
                title: s.title,
                content: s.content || '', // Initial content is the summary
                order: sIndex
            })) || []
        }));
    },
    summarizeScene: async (content: string): Promise<string> => {
        if (!content.trim()) return "";
        const prompt = `Summarize the following scene in one or two sentences:
        "${content.substring(0, 5000)}"`; // Limit input size
        return textGeneration(prompt);
    },
};

const generators = {
    generateNames: async (type: NameType, count: number, race?: CharacterRace): Promise<{name: string, pronunciation: string}[]> => {
        const prompt = `Generate ${count} ${race || ''} ${type} names. For each name, provide a pronunciation guide. Respond with a JSON array of objects.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            name: { type: Type.STRING },
                            pronunciation: { type: Type.STRING }
                        }
                    }
                }
            }
        });
        return JSON.parse(response.text);
    },
    generateSpeech: _generateSpeech, // Deprecated but kept for compatibility
    generateLanguage: async (genre: LanguageGenre, complexity: LanguageComplexity, phoneticStyle: LanguagePhoneticStyle, context: string, genScript: boolean, scriptType: ScriptType, scriptStyle: ScriptStyle, direction: WritingDirection): Promise<LanguageProfile> => {
        const prompt = `Create a ${complexity} ${genre} language with a ${phoneticStyle} phonetic style. Context: ${context}.
        Include phonology, grammar rules, and a vocabulary list.
        Also generate a description of the writing system (${scriptType}, ${scriptStyle}, ${direction}).
        
        CRITICAL: You MUST generate a complete set of glyphs for the writing system.
        Provide exactly 26 glyphs mapped to the standard English lowercase alphabet ('a' through 'z') to allow for full transliteration.
        The 'ipa' field for these glyphs should be the letter (e.g. 'a', 'b', 'c').
        
        For the 'svg' field of each glyph, provide ONLY the SVG path data string (e.g. "M10 10 L90 90...") that represents the character. 
        Do NOT wrap it in <svg> tags. Assume a 100x100 viewBox. Keep paths simple and strokable or fillable.
        `;
        
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        name: { type: Type.STRING },
                        description: { type: Type.STRING },
                        soundDescription: { type: Type.STRING },
                        samplePhrase: {
                            type: Type.OBJECT,
                            properties: {
                                phrase: { type: Type.STRING },
                                translation: { type: Type.STRING },
                                ipaTranscription: { type: Type.STRING }
                            },
                            required: ['phrase', 'translation', 'ipaTranscription']
                        },
                        phonology: {
                            type: Type.OBJECT,
                            properties: {
                                consonants: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { ipa: {type: Type.STRING}, example: {type: Type.STRING} } } },
                                vowels: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { ipa: {type: Type.STRING}, example: {type: Type.STRING} } } },
                                syllableStructure: { type: Type.STRING }
                            },
                            required: ['consonants', 'vowels', 'syllableStructure']
                        },
                        grammar: {
                            type: Type.OBJECT,
                            properties: {
                                wordOrder: { type: Type.STRING },
                                morphology: { type: Type.STRING },
                                summary: { type: Type.STRING }
                            },
                            required: ['wordOrder', 'morphology', 'summary']
                        },
                        writingSystem: {
                            type: Type.OBJECT,
                            properties: {
                                name: { type: Type.STRING },
                                type: { type: Type.STRING },
                                style: { type: Type.STRING },
                                direction: { type: Type.STRING },
                                glyphs: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            ipa: { type: Type.STRING },
                                            svg: { type: Type.STRING, description: "The SVG path data string." }
                                        }
                                    }
                                }
                            }
                        },
                        vocabulary: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    word: { type: Type.STRING },
                                    translation: { type: Type.STRING },
                                    pronunciation: { type: Type.STRING },
                                    ipaTranscription: { type: Type.STRING }
                                }
                            }
                        }
                    },
                    required: ['name', 'description', 'soundDescription', 'samplePhrase', 'phonology', 'grammar', 'vocabulary']
                }
            }
        });
        return JSON.parse(response.text);
    },
    generateSoundscape: (config: PromptConfig) => assets.generateSoundscape(config),
    generateStarMap: async (sectorName: string, density: string, numFactions: number): Promise<StarMapData> => {
        const prompt = `Generate a 2D star map for a sci-fi sector named "${sectorName}". Density: ${density}. Factions: ${numFactions}. Return JSON data for systems, stars, planets, and trade routes.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateInteractiveMap: async (prompt: string): Promise<string> => {
        const images = await _generateImage({
            prompt: `Top down map texture of ${prompt}, seamless pattern, game asset style`,
            numberOfImages: 1,
            aspectRatio: '1:1' as AspectRatio
        } as PromptConfig);
        return images[0];
    },
    generateTimelineEvents: async (prompt: string, lore: LoreEntity[]): Promise<{ events: TimelineEvent[], groups: TimelineGroup[] }> => {
        const context = formatContext(lore);
        const fullPrompt = `Generate a timeline based on: "${prompt}". Use lore context: ${context}. Return JSON with events and groups.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateStatblock: async (prompt: string, system: GameSystem): Promise<Statblock> => {
        const fullPrompt = `Generate a ${system} statblock for: "${prompt}". Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt,
            config: { responseMimeType: 'application/json' }
        });
        const result = JSON.parse(response.text);
        // Ensure result has required fields, or wrap it
        return {
            name: result.name || 'Unknown',
            gameSystem: system,
            stats: result
        } as Statblock;
    },
    generateRollTable: async (prompt: string, numEntries: number): Promise<RollTable> => {
        const fullPrompt = `Generate a random table with ${numEntries} entries for: "${prompt}". Return JSON with name, description, and entries (weight, value).`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateWorldFromSeed: async (seed: any, scope: string, detail: string): Promise<WorldGenerationResult> => {
        const seedText = typeof seed === 'string' ? seed : JSON.stringify(seed);
        const prompt = `Generate a world based on this seed: "${seedText}". Scope: ${scope}. Detail: ${detail}. Return JSON with worldName, overview, geography, history, culture, factions, technology.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const chaos = {
    generateChaosEvent: async (severity: ChaosSeverity, lore: LoreEntity[]): Promise<ChaosEvent> => {
        const context = formatContext(lore);
        const prompt = `Generate a chaotic event of severity "${severity}" based on this lore. Return JSON with title, description, and impacts on specific entities.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nLore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    generateQuantumDiceChain: async (lore: LoreEntity[]): Promise<ChaosEvent[]> => {
        const context = formatContext(lore);
        const prompt = `Generate a chain of 3 escalating chaotic events based on this lore. Return JSON array of ChaosEvent objects.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nLore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const subtext = {
    analyzeSubtext: async (scenes: Scene[], lore: LoreEntity[]): Promise<SubtextAnalysisReport> => {
        const sceneText = scenes.map(s => s.title + ": " + Object.values(s.perspectives).join("\n")).join("\n\n");
        const prompt = `Analyze the subtext of these scenes. Identify unspoken tensions, hidden layers of meaning, and subconscious themes. Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nScenes:\n" + sceneText,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const culturalGenome = {
    generateCulturalGenome: async (prompt: string): Promise<CulturalGenome> => {
        const fullPrompt = `Generate a cultural genome based on: "${prompt}". Include belief systems, social taboos, rituals, and slang. Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const antagonist = {
    generateAntagonistJournal: async (character: Character, scenes: Scene[], lore: LoreEntity[]): Promise<AntagonistJournalData> => {
        const context = formatContext([...lore, character]);
        const sceneContext = scenes.map(s => s.title + ": " + Object.values(s.perspectives).join("\n")).join("\n");
        const prompt = `Write a private journal for the antagonist ${character.name}. React to recent events. Include an 'empathy_test' argument defending their actions. Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nContext:\n" + context + "\n\nScenes:\n" + sceneContext,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const economy = {
    generateEconomicOverview: async (lore: LoreEntity[]): Promise<EconomicOverview> => {
        const context = formatContext(lore);
        const prompt = `Analyze the economic situation based on this lore. Return JSON with trade routes, resource scarcity, wealth distribution, and economic errors.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nLore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    calculateQuestEconomy: async (prompt: string, lore: LoreEntity[]): Promise<QuestEconomy> => {
        const context = formatContext(lore);
        const fullPrompt = `Calculate the economic cost and requirements for this quest: "${prompt}". Use lore context. Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt + "\n\nLore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    },
    calculateWarImpact: async (prompt: string, lore: LoreEntity[]): Promise<WarImpact> => {
        const context = formatContext(lore);
        const fullPrompt = `Analyze the economic impact of this war scenario: "${prompt}". Return JSON.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: fullPrompt + "\n\nLore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const metaArc = {
    visualizePlot: async (scenes: Scene[], lore: LoreEntity[]): Promise<MetaArcData> => {
        const sceneText = scenes.map(s => `ID: ${s.id}, Title: ${s.title}, Content: ${Object.values(s.perspectives).join("\n").substring(0, 500)}...`).join("\n");
        const prompt = `Analyze the plot structure of these scenes. Identify plot threads and how scenes connect. Return JSON with 'threads' and 'events' (nodes).`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nScenes:\n" + sceneText,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

const importer = {
    analyzeStoryForLore: async (text: string): Promise<StoryAnalysisResult> => {
        const response = await executeAiFeature({
            featureKey: 'story_import',
            capability: 'structured_text',
            prompt: `Analyze this story text and extract key lore entities (Characters, Factions, Locations). Return JSON with a 'lore' array.\n\nText:\n${text.substring(0, 30000)}`,
            responseFormat: 'json',
        });
        return JSON.parse(response.text);
    }
};

const codex = {
    evolveLore: async (entry: LoreEntity, scenario: string, projectLore: LoreEntity[]): Promise<EvolvedLore> => {
        const response = await executeAiFeature({
            featureKey: 'manuscript_edit',
            capability: 'chat',
            prompt: [
                `You are revising a codex entry under a counterfactual scenario.`,
                `Entry name: ${entry.name}`,
                `Entry type: ${entry.doc_type}`,
                `Scenario: ${scenario}`,
                `Rewrite the entry so it stays internally consistent with the scenario.`,
                `Return JSON with keys: content (string), metadata (object, optional), canonState (draft|canon|deprecated|conflicted, optional), rationale (string, optional).`,
                `Original entry:`,
                entry.content,
            ].join('\n\n'),
            responseFormat: 'json',
            retrievalInput: { lore: projectLore },
        });

        const parsed = JSON.parse(response.text);
        return {
            content: parsed.content || entry.content,
            metadata: parsed.metadata,
            canonState: parsed.canonState,
            rationale: parsed.rationale,
        };
    },
    scanForConflicts: async (projectLore: LoreEntity[]): Promise<LoreConflict[]> => {
        const response = await executeAiFeature({
            featureKey: 'deep_analysis',
            capability: 'structured_text',
            prompt: [
                `Review this codex for canon conflicts, contradictions, or deprecated lore that still appears active.`,
                `Return JSON with a top-level "conflicts" array.`,
                `Each conflict object must include: summary (string), severity (low|medium|high), entityIds (string[]), rationale (string), suggestedResolution (string).`,
                `If there are no material conflicts, return {"conflicts":[]}.`,
                `Codex context:`,
                formatContext(projectLore),
            ].join('\n\n'),
            responseFormat: 'json',
            retrievalInput: { lore: projectLore },
        });

        const parsed = JSON.parse(response.text);
        return Array.isArray(parsed.conflicts) ? parsed.conflicts : [];
    },
};

const realms = {
    regenerateLoreForRealm: async (lore: LoreEntity[], description: string): Promise<LoreEntity[]> => {
        const context = formatContext(lore);
        const prompt = `Regenerate the following lore based on this "What If" scenario: "${description}". Update the content of each entity to reflect the changes. Return JSON array of LoreEntity objects.`;
        const response = await getAi().models.generateContent({
            model: 'default-text',
            contents: prompt + "\n\nOriginal Lore:\n" + context,
            config: { responseMimeType: 'application/json' }
        });
        return JSON.parse(response.text);
    }
};

export const api = {
    tts,
    assets,
    symbiont,
    fragments,
    graph,
    simulator,
    scribe,
    generators,
    chaos,
    subtext,
    culturalGenome,
    antagonist,
    economy,
    metaArc,
    importer,
    codex,
    realms
};

