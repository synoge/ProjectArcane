import { AiCapability, AiFeatureKey, AiResponseEnvelope, AppConfig, CitationRef, ProviderRoutingPolicy, UsageRecord } from '../../types';
import { normalizeAppConfig } from '../appConfigDefaults';
import { aiStateRepository } from '../repositories/aiStateRepository';
import { appConfigRepository } from '../repositories/appConfigRepository';
import { buildCacheKey, getCachedResponse, saveCachedResponse } from './cacheService';
import { executeProvider, getProviders, selectProviderForCapability, selectLocalProviderForCapability, checkProviderHealth } from './providerRegistry';
import { RetrievalInput, retrieveRelevantContext } from './retrieval';

interface ExecuteAiFeatureParams {
  featureKey: AiFeatureKey;
  capability: AiCapability;
  prompt: string;
  systemInstruction?: string;
  responseFormat?: 'text' | 'json';
  retrievalInput?: RetrievalInput;
  messages?: Array<{ role: 'user' | 'model' | 'system'; content: string }>;
}

const estimateTokens = (value: string): number => Math.ceil(value.length / 4);

const getPolicy = (config: AppConfig, featureKey: AiFeatureKey): ProviderRoutingPolicy => {
  const policy = config.routingPolicies?.find(item => item.featureKey === featureKey);
  if (!policy) {
    return {
      featureKey,
      maxInputChars: 12000,
      maxOutputTokens: 1200,
      allowCloud: true,
      cacheable: false,
      requiresExplicitConfirmation: false,
      allowedCapabilities: ['chat'],
    };
  }
  return policy;
};

const clampInput = (input: string, maxInputChars: number): string =>
  input.length > maxInputChars ? `${input.slice(0, maxInputChars)}...` : input;

const isCloudAuthError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error || '');
  const normalized = message.toLowerCase();
  return normalized.includes('api key not valid')
    || normalized.includes('api key is not configured')
    || normalized.includes('provider error: unauthorized')
    || normalized.includes('provider error: forbidden')
    || normalized.includes('401')
    || normalized.includes('403');
};

const buildUsageRecord = (
  featureKey: AiFeatureKey,
  envelope: { providerId: string; modelId: string; responseText: string; prompt: string; latencyMs: number; cacheHit: boolean; success: boolean; error?: string; estimatedCost?: number }
): UsageRecord => ({
  id: `usage-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  timestamp: new Date(),
  feature: featureKey,
  provider: envelope.providerId,
  model: envelope.modelId,
  cacheHit: envelope.cacheHit,
  latencyMs: envelope.latencyMs,
  estimatedInputTokens: estimateTokens(envelope.prompt),
  estimatedOutputTokens: estimateTokens(envelope.responseText),
  estimatedCost: envelope.estimatedCost || 0,
  success: envelope.success,
  error: envelope.error,
});

export const executeAiFeature = async ({
  featureKey,
  capability,
  prompt,
  systemInstruction,
  responseFormat = 'text',
  retrievalInput,
  messages,
}: ExecuteAiFeatureParams): Promise<AiResponseEnvelope> => {
  const config = normalizeAppConfig(await appConfigRepository.getConfig());
  const policy = getPolicy(config, featureKey);
  const preparedPrompt = clampInput(prompt, policy.maxInputChars);
  const retrieval = retrievalInput ? retrieveRelevantContext(preparedPrompt, retrievalInput) : { contextText: '', citations: [] as CitationRef[] };
  const provider = selectProviderForCapability(config, capability, policy.preferredProviderIds, policy.allowCloud);
  const cacheKey = buildCacheKey([
    featureKey,
    provider.id,
    preparedPrompt,
    retrieval.citations.map(item => item.sourceId).join(','),
    responseFormat,
  ]);

  if (policy.cacheable) {
    const cached = await getCachedResponse(cacheKey);
    if (cached) {
      const usage = buildUsageRecord(featureKey, {
        providerId: cached.providerId || provider.id,
        modelId: cached.modelId || provider.models?.[0]?.id || provider.id,
        responseText: cached.text,
        prompt: preparedPrompt,
        latencyMs: 0,
        cacheHit: true,
        success: true,
      });
      await aiStateRepository.saveUsageRecord(usage);
      return { ...cached, citations: cached.citations || retrieval.citations, usage, cached: true };
    }
  }

  const contextualPrompt = retrieval.contextText
    ? `${preparedPrompt}\n\nGrounding context:\n${retrieval.contextText}`
    : preparedPrompt;

  const startedAt = performance.now();

  try {
    const result = await executeProvider({
      config,
      provider,
      capability,
      prompt: contextualPrompt,
      systemInstruction,
      responseFormat,
      messages: messages as any,
    });
    const latencyMs = Math.round(performance.now() - startedAt);
    const usage = buildUsageRecord(featureKey, {
      providerId: result.providerId,
      modelId: result.modelId,
      responseText: result.text,
      prompt: contextualPrompt,
      latencyMs,
      cacheHit: false,
      success: true,
    });
    const envelope: AiResponseEnvelope = {
      text: result.text,
      citations: retrieval.citations,
      usage,
      providerId: result.providerId,
      modelId: result.modelId,
    };

    await aiStateRepository.saveUsageRecord(usage);
    if (policy.cacheable) {
      await saveCachedResponse(cacheKey, envelope);
    }

    return envelope;
  } catch (error) {
    const fallbackProvider = isCloudAuthError(error)
      ? selectLocalProviderForCapability(
          config,
          capability,
          [
            ...(policy.preferredProviderIds || []),
            ...(policy.fallbackProviderIds || []),
          ],
        )
      : null;

    if (fallbackProvider && fallbackProvider.id !== provider.id) {
      const result = await executeProvider({
        config,
        provider: fallbackProvider,
        capability,
        prompt: contextualPrompt,
        systemInstruction,
        responseFormat,
        messages: messages as any,
      });
      const latencyMs = Math.round(performance.now() - startedAt);
      const usage = buildUsageRecord(featureKey, {
        providerId: result.providerId,
        modelId: result.modelId,
        responseText: result.text,
        prompt: contextualPrompt,
        latencyMs,
        cacheHit: false,
        success: true,
      });
      const envelope: AiResponseEnvelope = {
        text: result.text,
        citations: retrieval.citations,
        usage,
        providerId: result.providerId,
        modelId: result.modelId,
      };

      await aiStateRepository.saveUsageRecord(usage);
      if (policy.cacheable) {
        await saveCachedResponse(cacheKey, envelope);
      }

      return envelope;
    }

    const latencyMs = Math.round(performance.now() - startedAt);
    const usage = buildUsageRecord(featureKey, {
      providerId: provider.id,
      modelId: provider.models?.[0]?.id || provider.id,
      responseText: '',
      prompt: contextualPrompt,
      latencyMs,
      cacheHit: false,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown AI error',
    });
    await aiStateRepository.saveUsageRecord(usage);
    throw error;
  }
};

export const getProviderHealthStatusesForConfig = async (rawConfig: AppConfig) => {
  const config = normalizeAppConfig(rawConfig);
  const providers = getProviders(config);
  return Promise.all(providers.map(provider => checkProviderHealth(config, provider)));
};

export const getProviderHealthStatuses = async () => {
  const config = normalizeAppConfig(await appConfigRepository.getConfig());
  return getProviderHealthStatusesForConfig(config);
};
