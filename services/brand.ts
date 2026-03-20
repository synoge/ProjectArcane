import { AppConfig, BrandTheme, CommandPaletteItem, LayoutConfig, SidebarLinkConfig } from '../types';

export const ARCHIVANE_THEME: BrandTheme = {
    name: 'Archivane',
    tone: 'mythic-glass',
    palette: {
        obsidian: '#070b16',
        ink: '#10172a',
        bone: '#edf2ff',
        copper: '#7c82ff',
        verdigris: '#5dd8ff',
        ember: '#d16745',
    },
    fonts: {
        display: '"Cormorant Garamond", serif',
        body: '"Manrope", sans-serif',
        mono: '"JetBrains Mono", monospace',
    },
};

export const APP_NAME = 'Archivane';
export const PRODUCT_LANGUAGE = {
    dashboard: 'Studio',
    oracle: 'Observatory',
    symbiont: 'Muse',
    assetForge: 'Figments',
};

export const CORE_NAV_LINKS: SidebarLinkConfig[] = [
    { id: 'link-studio', title: 'Studio', path: '/dashboard', icon: 'workspace-studio', section: 'core', workspace: 'studio' },
    { id: 'link-codex', title: 'Codex', path: '/codex', icon: 'workspace-codex', section: 'core', workspace: 'codex' },
    { id: 'link-scribe', title: 'Scribe', path: '/scribe', icon: 'workspace-scribe', section: 'core', workspace: 'scribe' },
    { id: 'link-fragments', title: 'Fragments', path: '/fragments', icon: 'workspace-fragments', section: 'core', workspace: 'fragments' },
    { id: 'link-figments', title: 'Figments', path: '/forge', icon: 'workspace-figments', section: 'core', workspace: 'figments' },
];

export const OBSERVATORY_NAV_LINKS: SidebarLinkConfig[] = [
    { id: 'obs-web', title: 'Web of Intrigue', path: '/oracle/web', icon: 'share2', section: 'observatory', group: 'analysis' },
    { id: 'obs-meta', title: 'Meta-Arc Visualizer', path: '/oracle/meta-arc', icon: 'network', section: 'observatory', group: 'analysis' },
    { id: 'obs-subtext', title: 'Subtext Archaeologist', path: '/oracle/generators/subtext-archaeologist', icon: 'searchCode', section: 'observatory', group: 'analysis' },
    { id: 'obs-family', title: 'Family Tree', path: '/oracle/family-tree', icon: 'gitBranch', section: 'observatory', group: 'analysis' },
    { id: 'obs-living', title: 'Living World', path: '/oracle/simulator', icon: 'globe2', section: 'observatory', group: 'simulation' },
    { id: 'obs-chaos', title: 'Chaos Engine', path: '/oracle/generators/chaos-engine', icon: 'rollerCoaster', section: 'observatory', group: 'simulation', badge: 'experimental' },
    { id: 'obs-economic', title: 'Economic Simulator', path: '/oracle/generators/economic-simulator', icon: 'banknote', section: 'observatory', group: 'simulation', badge: 'experimental' },
    { id: 'obs-generators', title: 'Generator Library', path: '/oracle/generators', icon: 'appWindow', section: 'observatory', group: 'generators' },
    { id: 'obs-adventure', title: 'Adventure Scribe', path: '/oracle/generators/adventure-scribe', icon: 'scrollText', section: 'observatory', group: 'generators' },
    { id: 'obs-language', title: 'Language Forge', path: '/oracle/generators/language-generator', icon: 'languages', section: 'observatory', group: 'generators' },
    { id: 'obs-map', title: 'Interactive Map', path: '/oracle/generators/interactive-map', icon: 'map', section: 'observatory', group: 'maps_graphs' },
    { id: 'obs-timeline', title: 'Timeline Viewer', path: '/oracle/generators/timeline-viewer', icon: 'history', section: 'observatory', group: 'maps_graphs' },
    { id: 'obs-star', title: 'StarMap Forge', path: '/oracle/generators/starmap-forge', icon: 'orbit', section: 'observatory', group: 'maps_graphs' },
    { id: 'obs-diplomacy', title: 'Diplomacy Web', path: '/oracle/diplomacy-web', icon: 'handshake', section: 'observatory', group: 'maps_graphs' },
    { id: 'obs-org', title: 'Org Chart', path: '/oracle/org-chart', icon: 'users2', section: 'observatory', group: 'maps_graphs' },
];

export const DEFAULT_PINNED_TOOL_IDS = ['link-codex', 'link-scribe', 'link-fragments', 'link-figments', 'obs-generators'];

export const DEFAULT_COMMAND_ITEMS: CommandPaletteItem[] = [
    ...CORE_NAV_LINKS.map(link => ({
        id: `command-${link.id}`,
        label: link.title,
        route: link.path,
        keywords: [link.title.toLowerCase(), link.workspace || ''],
        category: 'workspace' as const,
    })),
    ...OBSERVATORY_NAV_LINKS.map(link => ({
        id: `command-${link.id}`,
        label: link.title,
        route: link.path,
        keywords: [link.title.toLowerCase(), link.group || 'observatory'],
        category: 'observatory' as const,
    })),
    { id: 'command-projects', label: 'Manage Projects', action: 'open-projects', keywords: ['projects', 'switch', 'workspace'], category: 'project' },
    { id: 'command-settings', label: 'Open Settings', action: 'open-settings', keywords: ['settings', 'preferences', 'providers'], category: 'action' },
    { id: 'command-muse', label: 'Toggle Muse', action: 'toggle-muse', keywords: ['muse', 'assistant', 'chat'], category: 'action' },
    { id: 'command-capture', label: 'Quick Capture Fragment', action: 'quick-capture', keywords: ['capture', 'fragment', 'note'], category: 'action' },
];

export const getProviderBadge = (config: AppConfig): { tone: 'local' | 'cloud'; label: string; detail: string } => {
    const embeddedModel = config.localModelSettings?.selectedModelId;
    const externalModel = config.localLlmConfig?.modelName;

    if (embeddedModel) {
        return {
            tone: 'local',
            label: 'Embedded',
            detail: embeddedModel,
        };
    }

    if (externalModel) {
        return {
            tone: 'local',
            label: 'External Local',
            detail: externalModel,
        };
    }

    return {
        tone: 'cloud',
        label: 'Providers',
        detail: (config.providers || []).find(provider => provider.enabled)?.name || 'Not configured',
    };
};

export const hasLocalTextModel = (config: AppConfig): boolean => {
    return Boolean(config.localModelSettings?.selectedModelId || config.localLlmConfig?.modelName);
};

export const getImageProviderBadge = (config: AppConfig): { ready: boolean; label: string; detail: string } => {
    if (config.localImageConfig?.enabled && config.localImageConfig.endpoint) {
        return {
            ready: true,
            label: 'Local Image',
            detail: config.localImageConfig.modelLabel || 'ComfyUI',
        };
    }

    return {
        ready: false,
        label: 'Local Image',
        detail: 'Not configured',
    };
};

export const getPinnedLinks = (layout: LayoutConfig) => {
    const linkMap = new Map([...CORE_NAV_LINKS, ...OBSERVATORY_NAV_LINKS].map(link => [link.id, link]));
    return (layout.pinnedToolIds || DEFAULT_PINNED_TOOL_IDS)
        .map(id => linkMap.get(id))
        .filter((link): link is SidebarLinkConfig => Boolean(link));
};
