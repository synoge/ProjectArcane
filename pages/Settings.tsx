import React, { useEffect, useMemo, useState } from 'react';
import { Cpu, DollarSign, HardDrive, Image, Lock, Plus, Save, Server, Sparkles, TestTube2 } from 'lucide-react';
import { useConfig } from '../context/ConfigContext';
import { normalizeAppConfig } from '../services/appConfigDefaults';
import { isDesktopRuntime } from '../services/desktopRuntime';
import { getProviderHealthStatusesForConfig } from '../services/ai/orchestrator';
import { checkLocalImageProviderHealth } from '../services/ai/localImageProvider';
import { getHardwareProfile, installLocalModel, listLocalModelInstalls, localModelCatalog, removeLocalModelInstall } from '../services/ai/localModels';
import { aiStateRepository } from '../services/repositories/aiStateRepository';
import { AiCapability, AiProviderDefinition, AppConfig, ImageWorkflowProfile, LocalModelInstallRecord, ProviderHealthStatus, UsageRecord } from '../types';

const capabilityOptions: AiCapability[] = ['chat', 'structured_text', 'deep_analysis', 'image_generation', 'image_edit', 'tts', 'live_audio', 'embedding_or_rerank'];

const createCustomProvider = (): AiProviderDefinition => ({
    id: `provider-${Date.now()}`,
    name: 'New Provider',
    adapterType: 'openai-compatible',
    endpoint: '',
    authMode: 'bearer',
    credentialRef: { type: 'inline', value: '' },
    capabilities: ['chat', 'structured_text'],
    enabled: true,
    models: [],
});

const syncProviderModels = (provider: AiProviderDefinition, modelIds?: string): AiProviderDefinition => {
    const ids = (modelIds ?? provider.models?.map(model => model.id).join(', ') ?? '')
        .split(',')
        .map(value => value.trim())
        .filter(Boolean);

    return {
        ...provider,
        models: ids.map(modelId => ({
            id: modelId,
            providerId: provider.id,
            capabilities: provider.capabilities,
            locality: provider.adapterType === 'openai-compatible' || provider.adapterType === 'custom-rest'
                ? 'cloud'
                : provider.adapterType === 'external-local'
                    ? 'external-local'
                    : 'embedded-local',
        })),
    };
};

const ProviderEditor: React.FC<{
    provider: AiProviderDefinition;
    onChange: (provider: AiProviderDefinition) => void;
    onRemove: () => void;
    health?: ProviderHealthStatus;
    onTest: () => void;
}> = ({ provider, onChange, onRemove, health, onTest }) => {
    const modelIds = (provider.models || []).map(model => model.id).join(', ');

    const toggleCapability = (capability: AiCapability) => {
        const nextCapabilities = provider.capabilities.includes(capability)
            ? provider.capabilities.filter(value => value !== capability)
            : [...provider.capabilities, capability];
        onChange(syncProviderModels({ ...provider, capabilities: nextCapabilities }));
    };

    return (
        <div className="rounded-xl border border-gray-700 bg-gray-900/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
                <input
                    value={provider.name}
                    onChange={event => onChange({ ...provider, name: event.target.value })}
                    className="bg-transparent text-lg font-semibold text-white focus:outline-none"
                />
                {!provider.isBuiltIn && (
                    <button onClick={onRemove} className="text-xs text-red-400 hover:text-red-300">Remove</button>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <select
                    value={provider.adapterType}
                    onChange={event => onChange(syncProviderModels({ ...provider, adapterType: event.target.value as AiProviderDefinition['adapterType'] }))}
                    className="bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                    disabled={provider.isBuiltIn}
                >
                    <option value="external-local">External Local</option>
                    <option value="openai-compatible">OpenAI-Compatible</option>
                    <option value="custom-rest">Custom REST</option>
                    <option value="embedded-llama">Embedded llama.cpp</option>
                </select>
                <input
                    value={provider.endpoint || ''}
                    onChange={event => onChange({ ...provider, endpoint: event.target.value })}
                    placeholder="Endpoint URL"
                    className="bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                />
                <select
                    value={provider.authMode}
                    onChange={event => onChange({ ...provider, authMode: event.target.value as AiProviderDefinition['authMode'] })}
                    className="bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                >
                    <option value="bearer">Bearer Token</option>
                    <option value="api-key">API Key Header</option>
                    <option value="none">No Auth</option>
                </select>
            </div>

            {provider.authMode !== 'none' && (
                <div className="space-y-2">
                    <input
                        type="password"
                        value={provider.credentialRef?.value || ''}
                        onChange={event => onChange({
                            ...provider,
                            credentialRef: {
                                type: 'inline',
                                key: provider.credentialRef?.key,
                                value: event.target.value,
                            },
                        })}
                        placeholder={provider.authMode === 'env' ? 'Optional override key' : 'Credential'}
                        className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                    />
                    {isDesktopRuntime() && (
                        <p className="text-xs text-gray-500">
                            Desktop stores provider secrets in the OS credential vault.
                        </p>
                    )}
                </div>
            )}

            <input
                value={modelIds}
                onChange={event => onChange(syncProviderModels(provider, event.target.value))}
                placeholder="Model IDs, comma separated"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
            />

            <div className="flex flex-wrap gap-2">
                {capabilityOptions.map(capability => {
                    const isActive = provider.capabilities.includes(capability);
                    return (
                        <button
                            key={capability}
                            type="button"
                            onClick={() => toggleCapability(capability)}
                            className={`rounded-full border px-3 py-1 text-xs ${isActive ? 'border-indigo-500 bg-indigo-500/20 text-white' : 'border-gray-700 text-gray-400'}`}
                        >
                            {capability}
                        </button>
                    );
                })}
            </div>

            {provider.adapterType === 'custom-rest' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                        value={provider.customMapping?.promptPath || ''}
                        onChange={event => onChange({
                            ...provider,
                            customMapping: {
                                promptPath: event.target.value,
                                systemInstructionPath: provider.customMapping?.systemInstructionPath,
                                messagesPath: provider.customMapping?.messagesPath,
                                responseTextPath: provider.customMapping?.responseTextPath || 'data.text',
                            },
                        })}
                        placeholder="Prompt path (e.g. input.prompt)"
                        className="bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                    />
                    <input
                        value={provider.customMapping?.responseTextPath || ''}
                        onChange={event => onChange({
                            ...provider,
                            customMapping: {
                                promptPath: provider.customMapping?.promptPath || 'input.prompt',
                                systemInstructionPath: provider.customMapping?.systemInstructionPath,
                                messagesPath: provider.customMapping?.messagesPath,
                                responseTextPath: event.target.value,
                            },
                        })}
                        placeholder="Response path (e.g. result.text)"
                        className="bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                    />
                </div>
            )}

            <div className="flex items-center justify-between text-xs text-gray-400">
                <label className="flex items-center gap-2">
                    <input
                        type="checkbox"
                        checked={provider.enabled}
                        onChange={event => onChange({ ...provider, enabled: event.target.checked })}
                    />
                    Enabled
                </label>
                <div className="flex items-center gap-3">
                    {health && <span className={health.ok ? 'text-green-400' : 'text-red-400'}>{health.message}</span>}
                    <button onClick={onTest} className="flex items-center gap-1 text-indigo-300 hover:text-white">
                        <TestTube2 size={14} /> Test
                    </button>
                </div>
            </div>
        </div>
    );
};

const Settings: React.FC = () => {
    const { config, updateConfig } = useConfig();
    const [draft, setDraft] = useState<AppConfig>(config);
    const [usage, setUsage] = useState<UsageRecord[]>([]);
    const [healthStatuses, setHealthStatuses] = useState<Record<string, ProviderHealthStatus>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [runtimeMode, setRuntimeMode] = useState<'desktop' | 'browser'>(isDesktopRuntime() ? 'desktop' : 'browser');
    const [installRecords, setInstallRecords] = useState<Record<string, LocalModelInstallRecord>>({});
    const [modelActionId, setModelActionId] = useState<string | null>(null);
    const [imageHealth, setImageHealth] = useState<{ ok: boolean; message: string } | null>(null);

    useEffect(() => {
        setDraft(config);
    }, [config]);

    useEffect(() => {
        aiStateRepository.getUsageRecords(30).then(setUsage);
    }, [config]);

    useEffect(() => {
        let cancelled = false;

        setRuntimeMode(isDesktopRuntime() ? 'desktop' : 'browser');

        getHardwareProfile().then(profile => {
            if (cancelled) {
                return;
            }

            setDraft(prev => normalizeAppConfig({
                ...prev,
                localModelSettings: {
                    ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                    hardwareProfile: profile,
                },
            }));
        }).catch(() => undefined);

        listLocalModelInstalls().then(records => {
            if (cancelled) {
                return;
            }

            const nextRecords = Object.fromEntries(records.map(record => [record.id, record]));
            setInstallRecords(nextRecords);

            const installedIds = records
                .filter(record => record.status === 'installed')
                .map(record => record.id);

            if (installedIds.length > 0) {
                setDraft(prev => normalizeAppConfig({
                    ...prev,
                    localModelSettings: {
                        ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                        installedModelIds: [...new Set([...(prev.localModelSettings?.installedModelIds || []), ...installedIds])],
                    },
                }));
            }
        }).catch(() => undefined);

        return () => {
            cancelled = true;
        };
    }, []);

    const selectedLocalModels = useMemo(
        () => new Set([
            ...(draft.localModelSettings?.installedModelIds || []),
            ...Object.values(installRecords).filter(record => record.status === 'installed').map(record => record.id),
        ]),
        [draft.localModelSettings?.installedModelIds, installRecords]
    );

    const handleProviderChange = (providerId: string, nextProvider: AiProviderDefinition) => {
        setDraft(prev => ({
            ...prev,
            providers: (prev.providers || []).map(provider => provider.id === providerId ? nextProvider : provider),
        }));
    };

    const handleSave = async () => {
        setIsSaving(true);
        const localProvider = (draft.providers || []).find(provider => provider.id === 'builtin-local');
        await updateConfig(normalizeAppConfig({
            ...draft,
            localLlmConfig: localProvider ? {
                ...(draft.localLlmConfig || { endpoint: 'http://localhost:11434', modelName: 'llama3', type: 'ollama' }),
                endpoint: localProvider.endpoint || draft.localLlmConfig?.endpoint || 'http://localhost:11434',
                modelName: localProvider.models?.[0]?.id || draft.localLlmConfig?.modelName || 'llama3',
            } : draft.localLlmConfig,
        }));
        setIsSaving(false);
    };

    const handleSelectEmbeddedModel = (modelId: string) => {
        setDraft(prev => normalizeAppConfig({
            ...prev,
            localModelSettings: {
                ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                installedModelIds: [...new Set([...(prev.localModelSettings?.installedModelIds || []), modelId])],
                selectedModelId: modelId,
            },
        }));
    };

    const refreshHealth = async (providerId: string) => {
        const results = await getProviderHealthStatusesForConfig(draft);
        const nextStatuses = Object.fromEntries(results.map(result => [result.providerId, result]));
        setHealthStatuses(prev => ({ ...prev, ...nextStatuses }));
        return nextStatuses[providerId];
    };

    const refreshImageHealth = async () => {
        const result = await checkLocalImageProviderHealth(draft);
        setImageHealth(result);
        return result;
    };

    const handleLocalModelAction = async (modelId: string) => {
        const model = localModelCatalog.find(item => item.id === modelId);
        if (!model) {
            return;
        }

        if (runtimeMode === 'browser') {
            setDraft(prev => normalizeAppConfig({
                ...prev,
                localModelSettings: {
                    ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                    installedModelIds: selectedLocalModels.has(modelId)
                        ? (prev.localModelSettings?.installedModelIds || []).filter(id => id !== modelId)
                        : [...new Set([...(prev.localModelSettings?.installedModelIds || []), modelId])],
                    selectedModelId: selectedLocalModels.has(modelId)
                        ? (prev.localModelSettings?.selectedModelId === modelId
                            ? (prev.localModelSettings?.installedModelIds || []).find(id => id !== modelId)
                            : prev.localModelSettings?.selectedModelId)
                        : (prev.localModelSettings?.selectedModelId || modelId),
                },
            }));
            return;
        }

        setModelActionId(modelId);
        try {
            const existing = installRecords[modelId];
            if (existing) {
                await removeLocalModelInstall(modelId);
                setInstallRecords(prev => {
                    const next = { ...prev };
                    delete next[modelId];
                    return next;
                });
                setDraft(prev => normalizeAppConfig({
                    ...prev,
                    localModelSettings: {
                        ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                        installedModelIds: (prev.localModelSettings?.installedModelIds || []).filter(id => id !== modelId),
                        selectedModelId: prev.localModelSettings?.selectedModelId === modelId
                            ? (prev.localModelSettings?.installedModelIds || []).find(id => id !== modelId)
                            : prev.localModelSettings?.selectedModelId,
                    },
                }));
            } else {
                const record = await installLocalModel(model);
                setInstallRecords(prev => ({ ...prev, [modelId]: record }));
                setDraft(prev => normalizeAppConfig({
                    ...prev,
                    localModelSettings: {
                        ...(prev.localModelSettings || { installedModelIds: [], storageLimitGb: 20 }),
                        installedModelIds: [...new Set([...(prev.localModelSettings?.installedModelIds || []), modelId])],
                        selectedModelId: prev.localModelSettings?.selectedModelId || modelId,
                    },
                }));
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'The desktop model action failed.';
            alert(message);
        } finally {
            setModelActionId(null);
        }
    };

    return (
        <div className="p-8 h-full overflow-y-auto bg-[var(--bg-app)] text-gray-200">
            <header className="mb-8">
                <h1 className="font-[var(--font-display)] text-5xl tracking-tight text-white">Archivane Settings</h1>
                <p className="mt-2 text-lg text-gray-400">AI providers, local models, routing budgets, privacy, and experimental surfaces.</p>
            </header>

            <div className="space-y-8 max-w-6xl">
                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Server className="text-indigo-400" />
                        <h2 className="text-2xl font-bold text-white">AI Providers</h2>
                    </div>
                    <p className="text-sm text-gray-400 mb-6">Add built-in, OpenAI-compatible, or custom REST providers. Browser mode stores credentials locally, so keep sensitive keys on desktop when possible.</p>
                    <div className="space-y-4">
                        {(draft.providers || []).map(provider => (
                            <ProviderEditor
                                key={provider.id}
                                provider={provider}
                                onChange={nextProvider => handleProviderChange(provider.id, nextProvider)}
                                onRemove={() => setDraft(prev => ({ ...prev, providers: (prev.providers || []).filter(item => item.id !== provider.id) }))}
                                health={healthStatuses[provider.id]}
                                onTest={() => refreshHealth(provider.id)}
                            />
                        ))}
                    </div>
                    <button
                        onClick={() => setDraft(prev => ({ ...prev, providers: [...(prev.providers || []), createCustomProvider()] }))}
                        className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-gray-700 px-4 py-3 text-sm text-gray-300 hover:border-indigo-400 hover:text-white"
                    >
                        <Plus size={16} /> Add Provider
                    </button>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Image className="text-cyan-300" />
                        <h2 className="text-2xl font-bold text-white">Local Image Provider</h2>
                    </div>
                    <p className="mb-6 text-sm text-gray-400">Figments and character generation use a local ComfyUI server. No cloud fallback is attempted for image generation.</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="rounded-xl bg-gray-900/70 p-4">
                            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-gray-500">Endpoint</div>
                            <input
                                value={draft.localImageConfig?.endpoint || ''}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    localImageConfig: {
                                        ...(prev.localImageConfig || { enabled: false, endpoint: '', defaultWorkflow: 'character_portrait', modelLabel: '', workflowProfiles: ['character_portrait', 'character_sheet', 'environment', 'img2img_variation'] }),
                                        endpoint: event.target.value,
                                    },
                                }))}
                                placeholder="http://127.0.0.1:8188"
                                className="w-full rounded-lg border border-gray-700 bg-gray-800 p-3 text-sm text-white"
                            />
                        </label>
                        <label className="rounded-xl bg-gray-900/70 p-4">
                            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-gray-500">Checkpoint / Model Label</div>
                            <input
                                value={draft.localImageConfig?.modelLabel || ''}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    localImageConfig: {
                                        ...(prev.localImageConfig || { enabled: false, endpoint: '', defaultWorkflow: 'character_portrait', modelLabel: '', workflowProfiles: ['character_portrait', 'character_sheet', 'environment', 'img2img_variation'] }),
                                        modelLabel: event.target.value,
                                    },
                                }))}
                                placeholder="sdxl.safetensors"
                                className="w-full rounded-lg border border-gray-700 bg-gray-800 p-3 text-sm text-white"
                            />
                        </label>
                    </div>
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="rounded-xl bg-gray-900/70 p-4">
                            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-gray-500">Default Workflow</div>
                            <select
                                value={draft.localImageConfig?.defaultWorkflow || 'character_portrait'}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    imageProvider: 'comfyui-local',
                                    localImageConfig: {
                                        ...(prev.localImageConfig || { enabled: false, endpoint: '', defaultWorkflow: 'character_portrait', modelLabel: '', workflowProfiles: ['character_portrait', 'character_sheet', 'environment', 'img2img_variation'] }),
                                        defaultWorkflow: event.target.value as ImageWorkflowProfile,
                                    },
                                }))}
                                className="w-full rounded-lg border border-gray-700 bg-gray-800 p-3 text-sm text-white"
                            >
                                <option value="character_portrait">Character Portrait</option>
                                <option value="character_sheet">Full-body Character Sheet</option>
                                <option value="environment">Environment / Concept Art</option>
                                <option value="img2img_variation">Reference Variation</option>
                            </select>
                        </label>
                        <div className="rounded-xl bg-gray-900/70 p-4">
                            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-gray-500">Availability</div>
                            <div className="flex flex-wrap gap-2">
                                {['character_portrait', 'character_sheet', 'environment', 'img2img_variation'].map(profile => {
                                    const enabled = draft.localImageConfig?.workflowProfiles?.includes(profile as any);
                                    return (
                                        <button
                                            key={profile}
                                            type="button"
                                            onClick={() => setDraft(prev => {
                                                const current = new Set(prev.localImageConfig?.workflowProfiles || []);
                                                if (current.has(profile as any)) {
                                                    current.delete(profile as any);
                                                } else {
                                                    current.add(profile as any);
                                                }
                                                return {
                                                    ...prev,
                                                    localImageConfig: {
                                                        ...(prev.localImageConfig || { enabled: false, endpoint: '', defaultWorkflow: 'character_portrait', modelLabel: '', workflowProfiles: [] }),
                                                        workflowProfiles: Array.from(current) as any,
                                                    },
                                                };
                                            })}
                                            className={`rounded-full border px-3 py-1 text-xs ${enabled ? 'border-cyan-400/40 bg-cyan-500/15 text-white' : 'border-gray-700 text-gray-400'}`}
                                        >
                                            {profile.replace(/_/g, ' ')}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-900/50 p-4 text-sm">
                        <label className="flex items-center gap-2 text-white">
                            <input
                                type="checkbox"
                                checked={draft.localImageConfig?.enabled || false}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    imageProvider: 'comfyui-local',
                                    localImageConfig: {
                                        ...(prev.localImageConfig || { enabled: false, endpoint: '', defaultWorkflow: 'character_portrait', modelLabel: '', workflowProfiles: ['character_portrait', 'character_sheet', 'environment', 'img2img_variation'] }),
                                        enabled: event.target.checked,
                                    },
                                }))}
                            />
                            Enable local image generation
                        </label>
                        <div className="flex items-center gap-3">
                            {imageHealth && <span className={imageHealth.ok ? 'text-green-400' : 'text-red-400'}>{imageHealth.message}</span>}
                            <button onClick={refreshImageHealth} className="flex items-center gap-1 text-cyan-300 hover:text-white">
                                <TestTube2 size={14} /> Test ComfyUI
                            </button>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <HardDrive className="text-emerald-400" />
                        <h2 className="text-2xl font-bold text-white">Local Models</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div className="rounded-xl bg-gray-900/70 p-4">
                            <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-2">Runtime</div>
                            <div className="text-white font-semibold">{runtimeMode === 'desktop' ? 'Tauri desktop runtime' : 'Browser compatibility mode'}</div>
                            <div className="text-sm text-gray-400 mt-2">
                                {runtimeMode === 'desktop'
                                    ? 'Desktop commands are available for local model actions.'
                                    : 'Embedded llama.cpp downloads are not available here. You can still configure routing and queue model choices.'}
                            </div>
                        </div>
                        <div className="rounded-xl bg-gray-900/70 p-4">
                            <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-2">Detected Hardware</div>
                            <div className="text-white font-semibold">{draft.localModelSettings?.hardwareProfile?.ramGb || 8} GB RAM</div>
                            <div className="text-sm text-gray-400 mt-2">{draft.localModelSettings?.hardwareProfile?.arch || 'x64'} / {draft.localModelSettings?.hardwareProfile?.accelerationBackends.join(', ') || 'cpu'}</div>
                        </div>
                        <div className="rounded-xl bg-gray-900/70 p-4">
                            <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-2">Storage Budget</div>
                            <input
                                type="number"
                                value={draft.localModelSettings?.storageLimitGb || 20}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    localModelSettings: {
                                        ...(prev.localModelSettings || { installedModelIds: [] }),
                                        storageLimitGb: Number(event.target.value) || 20,
                                    },
                                }))}
                                className="mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {localModelCatalog.map(model => {
                            const installed = selectedLocalModels.has(model.id);
                            const installStatus = installRecords[model.id]?.status;
                            const isWorking = modelActionId === model.id;
                            return (
                                <div key={model.id} className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="font-semibold text-white">{model.family}</h3>
                                        <span className="text-xs text-gray-500">{model.quantization}</span>
                                    </div>
                                    <p className="text-sm text-gray-400 mb-4">{model.summary}</p>
                                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-2">
                                        {model.recommendedProfile ? model.recommendedProfile.replace(/_/g, ' ') : 'custom profile'}
                                    </div>
                                    <div className="text-xs text-gray-500 mb-3">{model.minRamGb} GB RAM / {model.diskSizeGb} GB disk</div>
                                    {installed && (
                                        <button
                                            type="button"
                                            onClick={() => handleSelectEmbeddedModel(model.id)}
                                            className={`mb-3 w-full rounded-lg px-4 py-2 text-xs font-medium ${draft.localModelSettings?.selectedModelId === model.id ? 'border border-indigo-500/40 bg-indigo-500/20 text-indigo-200' : 'bg-gray-800 text-gray-200 hover:bg-gray-700'}`}
                                        >
                                            {draft.localModelSettings?.selectedModelId === model.id ? 'Selected For Embedded AI' : 'Use For Embedded AI'}
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleLocalModelAction(model.id)}
                                        disabled={isWorking}
                                        className={`w-full rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60 ${installed ? 'bg-gray-800 text-white' : 'bg-emerald-600 text-white hover:bg-emerald-500'}`}
                                    >
                                        {isWorking
                                            ? 'Working...'
                                            : runtimeMode === 'desktop'
                                                ? installStatus === 'installed'
                                                    ? 'Remove From Desktop'
                                                    : installStatus === 'queued'
                                                        ? 'Remove Queue'
                                                        : 'Install In Desktop'
                                                : installed
                                                    ? 'Marked For Desktop Install'
                                                    : 'Mark For Desktop Install'}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <DollarSign className="text-yellow-400" />
                        <h2 className="text-2xl font-bold text-white">Routing and Budgets</h2>
                    </div>
                    <label className="flex items-center justify-between rounded-xl bg-gray-900/70 p-4 mb-6">
                        <div>
                            <div className="font-semibold text-white">Cheap Mode</div>
                            <div className="text-sm text-gray-400">Prefer local or external-local providers for core text tasks and keep cloud use explicit.</div>
                        </div>
                        <input
                            type="checkbox"
                            checked={draft.cheapMode || false}
                            onChange={event => setDraft(prev => ({ ...prev, cheapMode: event.target.checked }))}
                        />
                    </label>

                    <div className="space-y-3">
                        {(draft.routingPolicies || []).map(policy => (
                            <div key={policy.featureKey} className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-gray-800 bg-gray-900/40 p-4 text-sm">
                                <div>
                                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-1">Feature</div>
                                    <div className="text-white font-medium">{policy.featureKey}</div>
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-1">Preferred Providers</div>
                                    <div className="text-gray-300">{(policy.preferredProviderIds || []).join(', ') || 'auto'}</div>
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-1">Input / Output Caps</div>
                                    <div className="text-gray-300">{policy.maxInputChars} chars / {policy.maxOutputTokens} tokens</div>
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-1">Behavior</div>
                                    <div className="text-gray-300">{policy.cacheable ? 'cacheable' : 'no cache'} / {policy.allowCloud ? 'cloud ok' : 'local only'}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Lock className="text-cyan-400" />
                        <h2 className="text-2xl font-bold text-white">Privacy and Storage</h2>
                    </div>
                    <label className="flex items-center justify-between rounded-xl bg-gray-900/70 p-4">
                        <div>
                            <div className="font-semibold text-white">Warn When Storing Browser Keys</div>
                            <div className="text-sm text-gray-400">Keep BYOK possible in browser mode, but show that desktop secure storage is preferred.</div>
                        </div>
                        <input
                            type="checkbox"
                            checked={draft.privacy?.warnOnBrowserKeyStorage || false}
                            onChange={event => setDraft(prev => ({
                                ...prev,
                                privacy: {
                                    ...(prev.privacy || { warnOnBrowserKeyStorage: true }),
                                    warnOnBrowserKeyStorage: event.target.checked,
                                },
                            }))}
                        />
                    </label>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="text-fuchsia-400" />
                        <h2 className="text-2xl font-bold text-white">Experimental Features</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <label className="rounded-xl bg-gray-900/70 p-4 flex items-center justify-between">
                            <span className="text-sm text-white">Community Hub</span>
                            <input
                                type="checkbox"
                                checked={draft.experimentalFeatures?.communityHub || false}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    experimentalFeatures: { ...(prev.experimentalFeatures || { communityHub: false, monetizationHub: false, advancedGenerators: false }), communityHub: event.target.checked },
                                }))}
                            />
                        </label>
                        <label className="rounded-xl bg-gray-900/70 p-4 flex items-center justify-between">
                            <span className="text-sm text-white">Monetization Hub</span>
                            <input
                                type="checkbox"
                                checked={draft.experimentalFeatures?.monetizationHub || false}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    experimentalFeatures: { ...(prev.experimentalFeatures || { communityHub: false, monetizationHub: false, advancedGenerators: false }), monetizationHub: event.target.checked },
                                }))}
                            />
                        </label>
                        <label className="rounded-xl bg-gray-900/70 p-4 flex items-center justify-between">
                            <span className="text-sm text-white">Advanced Generators</span>
                            <input
                                type="checkbox"
                                checked={draft.experimentalFeatures?.advancedGenerators || false}
                                onChange={event => setDraft(prev => ({
                                    ...prev,
                                    experimentalFeatures: { ...(prev.experimentalFeatures || { communityHub: false, monetizationHub: false, advancedGenerators: false }), advancedGenerators: event.target.checked },
                                }))}
                            />
                        </label>
                    </div>
                </section>

                <section className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Cpu className="text-orange-400" />
                        <h2 className="text-2xl font-bold text-white">Usage History</h2>
                    </div>
                    <div className="space-y-3">
                        {usage.length === 0 && <div className="text-sm text-gray-500">No AI usage recorded yet.</div>}
                        {usage.map(record => (
                            <div key={record.id} className="grid grid-cols-1 md:grid-cols-5 gap-3 rounded-xl border border-gray-800 bg-gray-900/40 p-4 text-sm">
                                <div className="text-white">{record.feature}</div>
                                <div className="text-gray-300">{record.provider}</div>
                                <div className="text-gray-300">{record.model}</div>
                                <div className="text-gray-400">{record.latencyMs} ms / {record.cacheHit ? 'cache' : 'live'}</div>
                                <div className={record.success ? 'text-green-400' : 'text-red-400'}>
                                    {record.success ? 'ok' : record.error || 'failed'}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <div className="flex justify-end">
                    <button onClick={handleSave} disabled={isSaving} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
                        <Save size={18} /> {isSaving ? 'Saving...' : 'Save Settings'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Settings;
