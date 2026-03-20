import { AiCacheEntry, AiResponseEnvelope } from '../../types';
import { aiStateRepository } from '../repositories/aiStateRepository';

const normalize = (value: string): string => value.replace(/\s+/g, ' ').trim().toLowerCase();

export const buildCacheKey = (parts: Array<string | undefined>): string =>
  parts.filter(Boolean).map(part => normalize(part || '')).join('::');

export const getCachedResponse = async (key: string): Promise<AiResponseEnvelope | null> => {
  const cached = await aiStateRepository.getCacheEntry(key);
  return cached?.response || null;
};

export const saveCachedResponse = async (key: string, response: AiResponseEnvelope): Promise<void> => {
  const entry: AiCacheEntry = {
    key,
    response,
    createdAt: new Date(),
  };
  await aiStateRepository.saveCacheEntry(entry);
};
