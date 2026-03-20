import { AiCapability, AiProviderDefinition, AppConfig, ModelDescriptor, ProviderHealthStatus, SymbiontMessage } from '../../types';
import { invokeDesktopCommand, isDesktopRuntime } from '../desktopRuntime';

interface ProviderExecutionParams {
  config: AppConfig;
  provider: AiProviderDefinition;
  capability: AiCapability;
  prompt: string;
  systemInstruction?: string;
  messages?: SymbiontMessage[];
  responseFormat?: 'text' | 'json';
}

export interface ProviderExecutionResult {
  text: string;
  providerId: string;
  modelId: string;
}

const getByPath = (source: any, path: string): any =>
  path.split('.').reduce((current, key) => (current == null ? undefined : current[key]), source);

const setByPath = (target: any, path: string, value: unknown) => {
  const keys = path.split('.');
  let current = target;
  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      current[key] = value;
      return;
    }
    if (!current[key] || typeof current[key] !== 'object') {
      current[key] = {};
    }
    current = current[key];
  });
};

const estimateBearerHeader = (provider: AiProviderDefinition): HeadersInit => {
  if (provider.authMode === 'bearer' && provider.credentialRef?.value) {
    return { Authorization: `Bearer ${provider.credentialRef.value}` };
  }
  if (provider.authMode === 'api-key' && provider.credentialRef?.value) {
    return { 'x-api-key': provider.credentialRef.value };
  }
  return {};
};

const resolveModel = (provider: AiProviderDefinition, capability: AiCapability, fallback: string): ModelDescriptor | { id: string } => {
  return provider.models?.find(model => model.capabilities.includes(capability)) || { id: fallback };
};

const resolveEmbeddedModelId = (config: AppConfig, provider: AiProviderDefinition): string | undefined =>
  config.localModelSettings?.selectedModelId
  || provider.models?.[0]?.id
  || config.localModelSettings?.installedModelIds?.[0];

const isEmbeddedProviderReady = (config: AppConfig, provider: AiProviderDefinition): boolean => {
  if (!isDesktopRuntime()) {
    return false;
  }

  const modelId = resolveEmbeddedModelId(config, provider);
  if (!modelId) {
    return false;
  }

  const installed = new Set(config.localModelSettings?.installedModelIds || []);
  return installed.size === 0 || installed.has(modelId);
};

const executeExternalLocal = async ({ config, provider, prompt, systemInstruction, messages, responseFormat }: ProviderExecutionParams): Promise<ProviderExecutionResult> => {
  const endpoint = (provider.endpoint || config.localLlmConfig?.endpoint || '').replace(/\/$/, '');
  const modelName = provider.models?.[0]?.id || config.localLlmConfig?.modelName || 'llama3';
  const type = config.localLlmConfig?.type || 'ollama';

  if (!endpoint) {
    throw new Error('Local provider endpoint is missing.');
  }

  if (type === 'ollama') {
    const payload: any = messages?.length
      ? {
          model: modelName,
          messages: [
            ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
            ...messages.map(message => ({
              role: message.role === 'model' ? 'assistant' : message.role,
              content: message.content,
            })),
          ],
          stream: false,
          format: responseFormat === 'json' ? 'json' : undefined,
        }
      : {
          model: modelName,
          prompt,
          system: systemInstruction,
          stream: false,
          format: responseFormat === 'json' ? 'json' : undefined,
        };

    const response = await fetch(`${endpoint}/${messages?.length ? 'api/chat' : 'api/generate'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Local provider error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      text: data.message?.content || data.response || '',
      providerId: provider.id,
      modelId: modelName,
    };
  }

  const response = await fetch(`${endpoint}/api/v1/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: `${systemInstruction ? `${systemInstruction}\n\n` : ''}${prompt}`,
      max_context_length: 4096,
      max_length: 800,
    }),
  });

  if (!response.ok) {
    throw new Error(`Local provider error: ${response.statusText}`);
  }

  const data = await response.json();
  return {
    text: data.results?.[0]?.text || '',
    providerId: provider.id,
    modelId: modelName,
  };
};

const executeEmbeddedLlama = async ({ config, provider, prompt, systemInstruction, messages }: ProviderExecutionParams): Promise<ProviderExecutionResult> => {
  if (!isDesktopRuntime()) {
    throw new Error('Embedded llama.cpp is only available in the desktop runtime.');
  }

  const modelId = resolveEmbeddedModelId(config, provider);
  if (!modelId) {
    throw new Error('No embedded GGUF model is selected.');
  }

  const response = await invokeDesktopCommand<{
    text: string;
    modelId: string;
  }>('embedded_llama_generate', {
    request: {
      modelId,
      prompt,
      systemInstruction,
      messages,
      maxTokens: 800,
      contextSize: provider.models?.[0]?.contextWindow || 4096,
      temperature: 0.7,
      topP: 0.9,
      topK: 40,
      repeatPenalty: 1.1,
    },
  });

  return {
    text: response.text || '',
    providerId: provider.id,
    modelId: response.modelId || modelId,
  };
};

const executeOpenAiCompatible = async ({ provider, prompt, systemInstruction, messages, responseFormat, capability }: ProviderExecutionParams): Promise<ProviderExecutionResult> => {
  if (!provider.endpoint) {
    throw new Error('Provider endpoint is missing.');
  }

  const model = resolveModel(provider, capability, 'gpt-4o-mini');
  const response = await fetch(`${provider.endpoint.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...estimateBearerHeader(provider),
    },
    body: JSON.stringify({
      model: model.id,
      messages: [
        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
        ...(messages?.length
          ? messages.map(message => ({
              role: message.role === 'model' ? 'assistant' : message.role,
              content: message.content,
            }))
          : [{ role: 'user', content: prompt }]),
      ],
      ...(responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error(`Provider error: ${response.statusText}`);
  }

  const data = await response.json();
  return {
    text: data.choices?.[0]?.message?.content || '',
    providerId: provider.id,
    modelId: model.id,
  };
};

const executeCustomRest = async ({ provider, prompt, systemInstruction, messages }: ProviderExecutionParams): Promise<ProviderExecutionResult> => {
  if (!provider.endpoint || !provider.customMapping) {
    throw new Error('Custom REST provider is incomplete.');
  }

  const payload: Record<string, unknown> = {};
  setByPath(payload, provider.customMapping.promptPath, prompt);
  if (provider.customMapping.systemInstructionPath && systemInstruction) {
    setByPath(payload, provider.customMapping.systemInstructionPath, systemInstruction);
  }
  if (provider.customMapping.messagesPath && messages?.length) {
    setByPath(payload, provider.customMapping.messagesPath, messages);
  }

  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...estimateBearerHeader(provider),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Custom provider error: ${response.statusText}`);
  }

  const data = await response.json();
  const text = getByPath(data, provider.customMapping.responseTextPath);
  if (typeof text !== 'string') {
    throw new Error('Custom provider response mapping did not resolve to text.');
  }

  return {
    text,
    providerId: provider.id,
    modelId: provider.models?.[0]?.id || 'custom-rest',
  };
};

export const getProviders = (config: AppConfig): AiProviderDefinition[] => config.providers || [];

const isLocalProvider = (provider: AiProviderDefinition): boolean =>
  provider.adapterType === 'external-local' || provider.adapterType === 'embedded-llama';

export const selectProviderForCapability = (
  config: AppConfig,
  capability: AiCapability,
  preferredProviderIds?: string[],
  allowCloud: boolean = true,
): AiProviderDefinition => {
  const providers = getProviders(config).filter(provider => {
    if (!provider.enabled || !provider.capabilities.includes(capability)) {
      return false;
    }

    if (provider.adapterType === 'embedded-llama') {
      return isEmbeddedProviderReady(config, provider);
    }

    return true;
  });
  const localOnly = providers.filter(isLocalProvider);
  const candidatePool = config.cheapMode && localOnly.length > 0 ? localOnly : providers;
  const preferred = preferredProviderIds
    ?.map(id => candidatePool.find(provider => provider.id === id))
    .filter((provider): provider is AiProviderDefinition => Boolean(provider));
  const ordered = [...(preferred || []), ...candidatePool.filter(provider => !(preferred || []).some(match => match.id === provider.id))];
  const selected = ordered.find(provider => allowCloud || isLocalProvider(provider));

  if (!selected) {
    throw new Error(`No configured provider supports ${capability}.`);
  }

  return selected;
};

export const selectLocalProviderForCapability = (
  config: AppConfig,
  capability: AiCapability,
  preferredProviderIds?: string[],
): AiProviderDefinition | null => {
  const localProviders = getProviders(config).filter(provider => {
    if (!provider.enabled || !provider.capabilities.includes(capability) || !isLocalProvider(provider)) {
      return false;
    }

    if (provider.adapterType === 'embedded-llama') {
      return isEmbeddedProviderReady(config, provider);
    }

    return true;
  });

  if (localProviders.length === 0) {
    return null;
  }

  const preferred = preferredProviderIds
    ?.map(id => localProviders.find(provider => provider.id === id))
    .find((provider): provider is AiProviderDefinition => Boolean(provider));

  return preferred || localProviders[0];
};

export const executeProvider = async (params: ProviderExecutionParams): Promise<ProviderExecutionResult> => {
  switch (params.provider.adapterType) {
    case 'external-local':
      return executeExternalLocal(params);
    case 'embedded-llama':
      return executeEmbeddedLlama(params);
    case 'openai-compatible':
      return executeOpenAiCompatible(params);
    case 'custom-rest':
      return executeCustomRest(params);
    default:
      throw new Error(`Unsupported provider adapter: ${params.provider.adapterType}`);
  }
};

export const checkProviderHealth = async (config: AppConfig, provider: AiProviderDefinition): Promise<ProviderHealthStatus> => {
  if (provider.adapterType === 'embedded-llama') {
    try {
      const result = await invokeDesktopCommand<{ ok: boolean; message: string }>('embedded_llama_health', {
        modelId: resolveEmbeddedModelId(config, provider),
      });
      return {
        providerId: provider.id,
        ok: result.ok,
        message: result.message,
        checkedAt: new Date(),
      };
    } catch (error) {
      return {
        providerId: provider.id,
        ok: false,
        message: error instanceof Error ? error.message : 'Embedded llama health check failed',
        checkedAt: new Date(),
      };
    }
  }

  try {
    await executeProvider({
      config,
      provider,
      capability: 'chat',
      prompt: 'Respond with the word ok.',
      responseFormat: 'text',
    });

    return {
      providerId: provider.id,
      ok: true,
      message: 'Connection successful',
      checkedAt: new Date(),
    };
  } catch (error) {
    return {
      providerId: provider.id,
      ok: false,
      message: error instanceof Error ? error.message : 'Unknown provider error',
      checkedAt: new Date(),
    };
  }
};
