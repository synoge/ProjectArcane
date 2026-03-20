import { AppConfig } from '../../types';
import { normalizeAppConfig } from '../appConfigDefaults';
import { dbService } from '../dbService';
import { invokeDesktopCommand, isDesktopRuntime } from '../desktopRuntime';

export interface AppConfigRepository {
    getConfig(): Promise<AppConfig>;
    saveConfig(config: AppConfig): Promise<void>;
}

const secretKeyForProvider = (providerId: string) => `provider:${providerId}`;

const hydrateDesktopSecrets = async (config: AppConfig): Promise<AppConfig> => {
    if (!isDesktopRuntime() || !config.providers?.length) {
        return config;
    }

    const providers = await Promise.all(config.providers.map(async provider => {
        if (provider.authMode === 'none') {
            return provider;
        }

        const secretKey = provider.credentialRef?.key || (provider.credentialRef?.type === 'desktop-secret' ? secretKeyForProvider(provider.id) : undefined);
        if (!secretKey) {
            return provider;
        }

        try {
            const secret = await invokeDesktopCommand<string | null>('load_provider_secret', { secretKey });
            return {
                ...provider,
                credentialRef: {
                    type: 'desktop-secret',
                    key: secretKey,
                    value: secret || '',
                },
            };
        } catch {
            return provider;
        }
    }));

    return { ...config, providers };
};

const persistDesktopSecrets = async (config: AppConfig): Promise<AppConfig> => {
    if (!isDesktopRuntime() || !config.providers?.length) {
        return config;
    }

    const providers = await Promise.all(config.providers.map(async provider => {
        if (provider.authMode === 'none') {
            return { ...provider, credentialRef: undefined };
        }

        const value = provider.credentialRef?.value?.trim() || '';
        const secretKey = provider.credentialRef?.key || secretKeyForProvider(provider.id);

        if (!value) {
            try {
                await invokeDesktopCommand('delete_provider_secret', { secretKey });
            } catch {
                // Ignore missing-secret cleanup failures.
            }

            return { ...provider, credentialRef: undefined };
        }

        await invokeDesktopCommand('store_provider_secret', { secretKey, secret: value });
        return {
            ...provider,
            credentialRef: {
                type: 'desktop-secret',
                key: secretKey,
                value: '',
            },
        };
    }));

    return { ...config, providers };
};

class BrowserAppConfigRepository implements AppConfigRepository {
    async getConfig(): Promise<AppConfig> {
        const config = normalizeAppConfig(await dbService.getAppConfig());
        return normalizeAppConfig(await hydrateDesktopSecrets(config));
    }

    async saveConfig(config: AppConfig): Promise<void> {
        const normalized = normalizeAppConfig(config);
        const persisted = normalizeAppConfig(await persistDesktopSecrets(normalized));
        await dbService.saveAppConfig(persisted);
    }
}

export const appConfigRepository: AppConfigRepository = new BrowserAppConfigRepository();
