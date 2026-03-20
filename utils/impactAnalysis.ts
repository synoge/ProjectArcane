import { Asset, Fragment, ImpactReport, LoreEntity, Plot, Scene } from '../types';

const truncate = (value: string, maxLength: number = 120) =>
  value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;

const containsReference = (haystack: string, needle: string): boolean =>
  haystack.toLowerCase().includes(needle.toLowerCase());

export const buildImpactReport = (
  lore: LoreEntity,
  scenes: Scene[],
  fragments: Fragment[],
  plots: Plot[],
  assets: Asset[],
): ImpactReport => {
  const affectedScenes = scenes
    .filter(scene =>
      scene.mainCharacterId === lore.id ||
      scene.povCharacterId === lore.id ||
      Object.values(scene.perspectives || {}).some(content => containsReference(content, lore.name))
    )
    .map(scene => ({ id: scene.id, label: scene.title }));

  const affectedFragments = fragments
    .filter(fragment =>
      fragment.relatedLoreIds?.includes(lore.id) ||
      containsReference(fragment.title, lore.name) ||
      containsReference(fragment.content, lore.name)
    )
    .map(fragment => ({ id: fragment.id, label: fragment.title }));

  const affectedPlots = plots
    .filter(plot => containsReference(JSON.stringify(plot.root), lore.name))
    .map(plot => ({ id: plot.id, label: plot.name }));

  const affectedAssets = assets
    .filter(asset => asset.relatedLore?.includes(lore.id) || containsReference(asset.promptConfig.prompt, lore.name))
    .map(asset => ({ id: asset.id, label: truncate(asset.promptConfig.prompt) }));

  const totalImpacts = affectedScenes.length + affectedFragments.length + affectedPlots.length + affectedAssets.length;
  const conflictRisk =
    lore.canonState === 'deprecated' || lore.canonState === 'conflicted'
      ? totalImpacts > 0 ? 'high' : 'medium'
      : totalImpacts > 6
        ? 'high'
        : totalImpacts > 2
          ? 'medium'
          : 'low';

  return {
    affectedScenes,
    affectedFragments,
    affectedPlots,
    affectedAssets,
    conflictRisk,
    summary:
      totalImpacts === 0
        ? 'No downstream references were found in scenes, fragments, plots, or assets.'
        : `${totalImpacts} downstream references may need review if this entry changes.`,
  };
};
