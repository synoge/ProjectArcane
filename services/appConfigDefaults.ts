import { AppConfig, ModelDescriptor, ProviderRoutingPolicy } from '../types';
import { detectHardwareProfile } from './ai/localModels';
import { APP_NAME, ARCHIVANE_THEME } from './brand';

export const builtinModelCatalog: ModelDescriptor[] = [
    {
        id: 'ollama-default',
        providerId: 'builtin-local',
        capabilities: ['chat', 'structured_text'],
        contextWindow: 4096,
        locality: 'external-local',
        recommendedUseCases: ['Cheap mode', 'Offline brainstorming', 'Rewrites'],
    },
    {
        id: 'embedded-default',
        providerId: 'builtin-embedded',
        capabilities: ['chat', 'structured_text', 'deep_analysis'],
        contextWindow: 4096,
        locality: 'embedded-local',
        recommendedUseCases: ['Offline local chat', 'Draft continuation', 'Deep local analysis'],
    }
];

export const defaultRoutingPolicies: ProviderRoutingPolicy[] = [
    {
        featureKey: 'symbiont_chat',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 12000,
        maxOutputTokens: 1200,
        allowCloud: true,
        cacheable: false,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['chat'],
    },
    {
        featureKey: 'style_analysis',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 24000,
        maxOutputTokens: 800,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['structured_text'],
    },
    {
        featureKey: 'inspiration',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 10000,
        maxOutputTokens: 300,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['chat'],
    },
    {
        featureKey: 'story_import',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 30000,
        maxOutputTokens: 2000,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: true,
        allowedCapabilities: ['structured_text'],
    },
    {
        featureKey: 'lore_linking',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 12000,
        maxOutputTokens: 600,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['structured_text'],
    },
    {
        featureKey: 'manuscript_continue',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 14000,
        maxOutputTokens: 1200,
        allowCloud: true,
        cacheable: false,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['chat'],
    },
    {
        featureKey: 'manuscript_edit',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 14000,
        maxOutputTokens: 1000,
        allowCloud: true,
        cacheable: false,
        requiresExplicitConfirmation: false,
        allowedCapabilities: ['chat'],
    },
    {
        featureKey: 'plot_tree',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 10000,
        maxOutputTokens: 1200,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: true,
        allowedCapabilities: ['structured_text'],
    },
    {
        featureKey: 'storyline_extract',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 18000,
        maxOutputTokens: 1600,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: true,
        allowedCapabilities: ['structured_text'],
    },
    {
        featureKey: 'deep_analysis',
        preferredProviderIds: ['builtin-embedded', 'builtin-local'],
        fallbackProviderIds: ['builtin-local'],
        maxInputChars: 18000,
        maxOutputTokens: 1800,
        allowCloud: true,
        cacheable: true,
        requiresExplicitConfirmation: true,
        allowedCapabilities: ['deep_analysis'],
    },
];

export const createDefaultAppConfig = (): AppConfig => ({
    id: 'main_config',
    primaryColor: ARCHIVANE_THEME.palette.copper,
    themeMode: 'dark',
    fontFamily: 'atelier',
    borderRadius: 'lg',
    brandName: APP_NAME,
    brandTheme: ARCHIVANE_THEME,
    featureFlags: {
        chaosEngine: true,
        rodin3d: true,
        publicSharing: false,
        monetization: false,
    },
    experimentalFeatures: {
        communityHub: false,
        monetizationHub: false,
        advancedGenerators: false,
    },
    aiProvider: 'local',
    ttsProvider: 'browser',
    localLlmConfig: {
        endpoint: 'http://localhost:11434',
        modelName: 'llama3',
        type: 'ollama',
    },
    imageProvider: 'comfyui-local',
    localImageConfig: {
        enabled: false,
        endpoint: 'http://127.0.0.1:8188',
        defaultWorkflow: 'character_portrait',
        modelLabel: 'Local ComfyUI',
        workflowProfiles: ['character_portrait', 'character_sheet', 'environment', 'img2img_variation'],
    },
    providers: [
        {
            id: 'builtin-embedded',
            name: 'Embedded llama.cpp',
            adapterType: 'embedded-llama',
            authMode: 'none',
            capabilities: ['chat', 'structured_text', 'deep_analysis'],
            enabled: true,
            isBuiltIn: true,
            models: builtinModelCatalog.filter(model => model.providerId === 'builtin-embedded'),
        },
        {
            id: 'builtin-local',
            name: 'External Local LLM',
            adapterType: 'external-local',
            endpoint: 'http://localhost:11434',
            authMode: 'none',
            capabilities: ['chat', 'structured_text'],
            enabled: true,
            isBuiltIn: true,
            models: builtinModelCatalog.filter(model => model.providerId === 'builtin-local'),
        },
    ],
    routingPolicies: defaultRoutingPolicies,
    cheapMode: true,
    privacy: {
        warnOnBrowserKeyStorage: true,
    },
    localModelSettings: {
        installedModelIds: [],
        storageLimitGb: 20,
        hardwareProfile: detectHardwareProfile(),
    },
});

export const normalizeAppConfig = (savedConfig: AppConfig | null | undefined): AppConfig => {
    const defaults = createDefaultAppConfig();
    const config = savedConfig || defaults;
    const savedProviders = (config.providers || []).filter(provider =>
        ['external-local', 'openai-compatible', 'custom-rest', 'embedded-llama'].includes(provider.adapterType)
    );
    const defaultProviderIds = new Set((defaults.providers || []).map(provider => provider.id));
    const orderedProviders = [
        ...(defaults.providers || []).map(provider => ({ ...provider, ...(savedProviders.find(saved => saved.id === provider.id) || {}) })),
        ...savedProviders.filter(provider => !defaultProviderIds.has(provider.id)),
    ];
    const providers = orderedProviders.map(provider => {
        if (provider.id === 'builtin-local') {
            const modelId = provider.models?.[0]?.id || config.localLlmConfig?.modelName || defaults.localLlmConfig!.modelName;
            return {
                ...provider,
                endpoint: provider.endpoint || config.localLlmConfig?.endpoint || defaults.localLlmConfig!.endpoint,
                models: provider.models?.length ? provider.models : [{
                    id: modelId,
                    providerId: 'builtin-local',
                    capabilities: ['chat', 'structured_text'],
                    locality: 'external-local',
                }],
            };
        }

        if (provider.id === 'builtin-embedded') {
            const embeddedModelIds = Array.from(new Set([
                config.localModelSettings?.selectedModelId,
                ...(config.localModelSettings?.installedModelIds || []),
            ].filter((value): value is string => Boolean(value))));
            return {
                ...provider,
                models: embeddedModelIds.length ? embeddedModelIds.map(modelId => ({
                    id: modelId,
                    providerId: 'builtin-embedded',
                    capabilities: ['chat', 'structured_text', 'deep_analysis'],
                    contextWindow: 4096,
                    locality: 'embedded-local',
                })) : provider.models,
            };
        }
        return provider;
    });

    return {
        ...defaults,
        ...config,
        featureFlags: { ...defaults.featureFlags, ...config.featureFlags },
        experimentalFeatures: { ...defaults.experimentalFeatures, ...config.experimentalFeatures },
        localLlmConfig: { ...defaults.localLlmConfig, ...config.localLlmConfig },
        localImageConfig: { ...defaults.localImageConfig, ...config.localImageConfig },
        privacy: { ...defaults.privacy, ...config.privacy },
        localModelSettings: {
            ...defaults.localModelSettings,
            ...config.localModelSettings,
            hardwareProfile: config.localModelSettings?.hardwareProfile || defaults.localModelSettings?.hardwareProfile || detectHardwareProfile(),
        },
        providers,
        routingPolicies: config.routingPolicies?.length ? config.routingPolicies : defaults.routingPolicies,
    };
};
