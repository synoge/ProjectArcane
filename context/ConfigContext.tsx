
import React, { createContext, useContext, useState, useEffect } from 'react';
import { AppConfig } from '../types';
import { createDefaultAppConfig, normalizeAppConfig } from '../services/appConfigDefaults';
import { appConfigRepository } from '../services/repositories/appConfigRepository';
import { ARCHIVANE_THEME } from '../services/brand';

const defaultConfig: AppConfig = createDefaultAppConfig();

const ConfigContext = createContext<{
  config: AppConfig;
  updateConfig: (newConfig: Partial<AppConfig>) => void;
}>({
  config: defaultConfig,
  updateConfig: () => {},
});

export const useConfig = () => useContext(ConfigContext);

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [config, setConfig] = useState<AppConfig>(defaultConfig);

    const applyStyles = (configToApply: AppConfig) => {
        const root = document.documentElement;
        root.style.setProperty('--color-primary', configToApply.primaryColor);
        const brandTheme = configToApply.brandTheme || ARCHIVANE_THEME;
        root.style.setProperty('--font-display', brandTheme.fonts.display);
        root.style.setProperty('--font-body', brandTheme.fonts.body);
        root.style.setProperty('--font-mono', brandTheme.fonts.mono);
        root.style.setProperty('--atelier-obsidian', brandTheme.palette.obsidian);
        root.style.setProperty('--atelier-ink', brandTheme.palette.ink);
        root.style.setProperty('--atelier-bone', brandTheme.palette.bone);
        root.style.setProperty('--atelier-copper', brandTheme.palette.copper);
        root.style.setProperty('--atelier-verdigris', brandTheme.palette.verdigris);
        root.style.setProperty('--atelier-ember', brandTheme.palette.ember);
        root.style.setProperty('--color-accent', brandTheme.palette.copper);
        root.style.setProperty('--color-accent-soft', `${brandTheme.palette.copper}33`);
        root.style.setProperty('--color-accent-secondary', brandTheme.palette.verdigris);

        const fontFamilies = {
            sans: brandTheme.fonts.body,
            serif: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
            mono: brandTheme.fonts.mono,
            atelier: brandTheme.fonts.body,
        };
        document.body.style.fontFamily = fontFamilies[configToApply.fontFamily || 'sans'];
        
        const radii = { none: '0px', sm: '0.125rem', md: '0.375rem', lg: '0.5rem' };
        root.style.setProperty('--border-radius', radii[configToApply.borderRadius || 'lg']);

        // Theme Mode
        const isDark = configToApply.themeMode === 'dark';
        if (isDark) {
            root.classList.add('dark');
            root.classList.remove('light');
            root.style.setProperty('--bg-app', brandTheme.palette.obsidian);
            root.style.setProperty('--bg-panel', brandTheme.palette.ink);
            root.style.setProperty('--bg-panel-elevated', '#17203a');
            root.style.setProperty('--text-main', brandTheme.palette.bone);
            root.style.setProperty('--text-muted', '#9ba7cb');
            root.style.setProperty('--border-color', '#2a3557');
        } else {
            root.classList.add('light');
            root.classList.remove('dark');
            root.style.setProperty('--bg-app', '#f9fafb'); // gray-50
            root.style.setProperty('--bg-panel', '#ffffff');
            root.style.setProperty('--text-main', '#1f2937'); // gray-800
            root.style.setProperty('--border-color', '#e5e7eb'); // gray-200
        }
    };

    const loadConfig = async () => {
        const initialConfig = normalizeAppConfig(await appConfigRepository.getConfig());
        setConfig(initialConfig);
        applyStyles(initialConfig);
    };

    useEffect(() => {
        loadConfig();

        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === 'app-config-updated') {
                loadConfig();
            }
        };
        
        // Listen for local changes
        const handleLocalChange = () => loadConfig();

        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('app-config-updated', handleLocalChange);
        
        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('app-config-updated', handleLocalChange);
        };
    }, []);

    const updateConfig = async (newConfig: Partial<AppConfig>) => {
        const updated = normalizeAppConfig({ ...config, ...newConfig } as AppConfig);
        setConfig(updated);
        applyStyles(updated);
        await appConfigRepository.saveConfig(updated);
    };

    return (
        <ConfigContext.Provider value={{ config, updateConfig }}>
            {children}
        </ConfigContext.Provider>
    );
};
