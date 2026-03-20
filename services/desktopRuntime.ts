declare global {
    interface Window {
        __TAURI__?: {
            core?: {
                invoke?: <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
            };
        };
        __TAURI_INTERNALS__?: {
            invoke?: <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
        };
    }
}

type InvokeFn = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

const getInvoke = (): InvokeFn | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    return window.__TAURI__?.core?.invoke || window.__TAURI_INTERNALS__?.invoke || null;
};

export const isDesktopRuntime = (): boolean => Boolean(getInvoke());

export const invokeDesktopCommand = async <T>(command: string, args?: Record<string, unknown>): Promise<T> => {
    const invoke = getInvoke();
    if (!invoke) {
        throw new Error('Desktop runtime is not available.');
    }
    return invoke<T>(command, args);
};
