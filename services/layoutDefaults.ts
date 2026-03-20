import { DashboardCardConfig, LayoutConfig } from '../types';
import { CORE_NAV_LINKS, DEFAULT_PINNED_TOOL_IDS, OBSERVATORY_NAV_LINKS, PRODUCT_LANGUAGE } from './brand';

const DEFAULT_STUDIO_CARDS: DashboardCardConfig[] = [
    {
        id: 'studio-summary',
        title: 'World Summary',
        description: 'Track the live shape of your project across lore, prose, fragments, and figments.',
        icon: 'workspace-studio',
        size: 'wide',
        type: 'widget',
        category: 'summary',
    },
    {
        id: 'studio-continue',
        title: 'Continue',
        description: 'Jump back into the last active workspace.',
        icon: 'cornerDownRight',
        size: 'small',
        type: 'widget',
        category: 'continue',
    },
    {
        id: 'studio-codex',
        title: 'Codex Pulse',
        description: 'Review canon, draft, and conflict signals at a glance.',
        icon: 'workspace-codex',
        to: '/codex',
        size: 'wide',
        type: 'widget',
        category: 'workspace',
    },
    {
        id: 'studio-scribe',
        title: 'Scribe Desk',
        description: 'Resume scenes, chapters, and manuscripts.',
        icon: 'workspace-scribe',
        to: '/scribe',
        size: 'wide',
        type: 'widget',
        category: 'workspace',
    },
    {
        id: 'studio-fragments',
        title: 'Fragments Board',
        description: 'Capture loose notes, active boards, and board-to-codex flow.',
        icon: 'workspace-fragments',
        to: '/fragments',
        size: 'small',
        type: 'action',
        category: 'workspace',
    },
    {
        id: 'studio-figments',
        title: 'Figments Output',
        description: 'See the latest visual work and jump back into asset generation.',
        icon: 'workspace-figments',
        to: '/forge',
        size: 'small',
        type: 'action',
        category: 'workspace',
    },
    {
        id: 'studio-observatory',
        title: PRODUCT_LANGUAGE.oracle,
        description: 'Advanced analysis, simulation, and world engines.',
        icon: 'archivane-mark',
        to: '/oracle/generators',
        size: 'small',
        type: 'action',
        category: 'observatory',
    },
    {
        id: 'studio-usage',
        title: 'AI Usage',
        description: 'Review local-first routing, activity, and spend signals.',
        icon: 'activity',
        size: 'small',
        type: 'widget',
        category: 'utility',
    },
];

export const createDefaultLayoutConfig = (): LayoutConfig => ({
    id: 'layout_config',
    dashboardCards: DEFAULT_STUDIO_CARDS,
    studioCards: DEFAULT_STUDIO_CARDS,
    sidebarLinks: [...CORE_NAV_LINKS, ...OBSERVATORY_NAV_LINKS],
    pinnedToolIds: DEFAULT_PINNED_TOOL_IDS,
    productLabels: {
        dashboard: PRODUCT_LANGUAGE.dashboard,
        oracle: PRODUCT_LANGUAGE.oracle,
        symbiont: PRODUCT_LANGUAGE.symbiont,
        assetForge: PRODUCT_LANGUAGE.assetForge,
    },
});

export const normalizeLayoutConfig = (layout?: LayoutConfig | null): LayoutConfig => {
    const defaults = createDefaultLayoutConfig();
    if (!layout) {
        return defaults;
    }

    const existingStudioCards = layout.studioCards?.length ? layout.studioCards : layout.dashboardCards;
    const existingSidebarLinks = layout.sidebarLinks?.length ? layout.sidebarLinks : defaults.sidebarLinks;
    const hasLegacySections = existingSidebarLinks.some(link => link.section === 'main' || link.section === 'publishing');

    return {
        ...defaults,
        ...layout,
        dashboardCards: existingStudioCards?.length ? existingStudioCards : defaults.dashboardCards,
        studioCards: existingStudioCards?.length ? existingStudioCards : defaults.studioCards,
        sidebarLinks: hasLegacySections ? defaults.sidebarLinks : existingSidebarLinks,
        pinnedToolIds: layout.pinnedToolIds?.length ? layout.pinnedToolIds : defaults.pinnedToolIds,
        productLabels: {
            ...defaults.productLabels,
            ...layout.productLabels,
        },
    };
};
