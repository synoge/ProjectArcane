import { Asset, CitationRef, Fragment, LoreEntity, Scene } from '../../types';

interface RetrievalSource {
  id: string;
  label: string;
  text: string;
  sourceType: CitationRef['sourceType'];
}

export interface RetrievalInput {
  lore?: LoreEntity[];
  scenes?: Scene[];
  fragments?: Fragment[];
  assets?: Asset[];
}

export interface RetrievalResult {
  contextText: string;
  citations: CitationRef[];
}

const normalize = (value: string): string[] =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 2);

const scoreText = (queryTokens: string[], text: string): number => {
  const haystack = text.toLowerCase();
  return queryTokens.reduce((score, token) => score + (haystack.includes(token) ? 1 : 0), 0);
};

const truncate = (value: string, maxLength: number) =>
  value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;

export const retrieveRelevantContext = (query: string, input: RetrievalInput, maxItems: number = 6): RetrievalResult => {
  const queryTokens = normalize(query);
  const sources: RetrievalSource[] = [
    ...(input.lore || []).map(item => ({
      id: item.id,
      label: item.name,
      text: `${item.name}\n${item.content}\n${JSON.stringify(item.metadata || {})}`,
      sourceType: 'lore' as const,
    })),
    ...(input.scenes || []).map(scene => ({
      id: scene.id,
      label: scene.title,
      text: `${scene.title}\n${Object.values(scene.perspectives || {}).join('\n')}`,
      sourceType: 'scene' as const,
    })),
    ...(input.fragments || []).map(fragment => ({
      id: fragment.id,
      label: fragment.title,
      text: `${fragment.title}\n${fragment.content}`,
      sourceType: 'fragment' as const,
    })),
    ...(input.assets || []).map(asset => ({
      id: asset.id,
      label: asset.promptConfig.prompt,
      text: asset.promptConfig.prompt,
      sourceType: 'asset' as const,
    })),
  ];

  const ranked = sources
    .map(source => ({ source, score: scoreText(queryTokens, source.text) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map(item => item.source);

  return {
    contextText: ranked
      .map(source => `[${source.sourceType.toUpperCase()}] ${source.label}\n${truncate(source.text, 900)}`)
      .join('\n\n---\n\n'),
    citations: ranked.map(source => ({
      sourceType: source.sourceType,
      sourceId: source.id,
      label: source.label,
      snippet: truncate(source.text.replace(/\s+/g, ' '), 180),
    })),
  };
};
