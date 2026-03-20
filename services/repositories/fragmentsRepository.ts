import { Fragment, FragmentConnection, FragmentDivider, FragmentGroup } from '../../types';
import { dbService } from '../dbService';
import { invokeDesktopCommand, isDesktopRuntime } from '../desktopRuntime';
import { loadDesktopSnapshot, saveDesktopSnapshot } from './desktopProjectStore';

const blobToBase64 = async (blob: Blob): Promise<string> => {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);
};

const base64ToBlob = (base64: string): Blob => {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return new Blob([bytes]);
};

export interface FragmentsRepository {
    getFragments(projectId: string): Promise<{ notes: Fragment[]; groups: FragmentGroup[]; connections: FragmentConnection[]; dividers: FragmentDivider[] }>;
    saveFragment(note: Fragment): Promise<void>;
    saveFragmentGroup(group: FragmentGroup): Promise<void>;
    saveFragmentDivider(divider: FragmentDivider): Promise<void>;
    saveFragmentConnection(connection: FragmentConnection): Promise<void>;
    deleteFragmentConnection(id: string, projectId: string): Promise<void>;
    saveFragmentAsset(id: string, blob: Blob): Promise<void>;
    getFragmentAsset(id: string): Promise<Blob | undefined>;
}

class BrowserFragmentsRepository implements FragmentsRepository {
    async getFragments(projectId: string) {
        return dbService.getFragments(projectId);
    }

    async saveFragment(note: Fragment): Promise<void> {
        await dbService.saveFragment(note);
    }

    async saveFragmentGroup(group: FragmentGroup): Promise<void> {
        await dbService.saveFragmentGroup(group);
    }

    async saveFragmentDivider(divider: FragmentDivider): Promise<void> {
        await dbService.saveFragmentDivider(divider);
    }

    async saveFragmentConnection(connection: FragmentConnection): Promise<void> {
        await dbService.saveFragmentConnection(connection);
    }

    async deleteFragmentConnection(id: string): Promise<void> {
        await dbService.deleteFragmentConnection(id);
    }

    async saveFragmentAsset(id: string, blob: Blob): Promise<void> {
        await dbService.saveFragmentAsset(id, blob);
    }

    async getFragmentAsset(id: string): Promise<Blob | undefined> {
        return dbService.getFragmentAsset(id);
    }
}

class DesktopFragmentsRepository implements FragmentsRepository {
    async getFragments(projectId: string) {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.fragments || { notes: [], groups: [], connections: [], dividers: [] };
    }

    async saveFragment(note: Fragment): Promise<void> {
        const snapshot = await loadDesktopSnapshot(note.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const fragments = snapshot.fragments || { notes: [], groups: [], connections: [], dividers: [] };
        await saveDesktopSnapshot({
            ...snapshot,
            fragments: {
                ...fragments,
                notes: [...fragments.notes.filter(item => item.id !== note.id), note],
            },
        });
    }

    async saveFragmentGroup(group: FragmentGroup): Promise<void> {
        const snapshot = await loadDesktopSnapshot(group.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const fragments = snapshot.fragments || { notes: [], groups: [], connections: [], dividers: [] };
        await saveDesktopSnapshot({
            ...snapshot,
            fragments: {
                ...fragments,
                groups: [...fragments.groups.filter(item => item.id !== group.id), group],
            },
        });
    }

    async saveFragmentDivider(divider: FragmentDivider): Promise<void> {
        const snapshot = await loadDesktopSnapshot(divider.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const fragments = snapshot.fragments || { notes: [], groups: [], connections: [], dividers: [] };
        await saveDesktopSnapshot({
            ...snapshot,
            fragments: {
                ...fragments,
                dividers: [...fragments.dividers.filter(item => item.id !== divider.id), divider],
            },
        });
    }

    async saveFragmentConnection(connection: FragmentConnection): Promise<void> {
        const snapshot = await loadDesktopSnapshot(connection.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const fragments = snapshot.fragments || { notes: [], groups: [], connections: [], dividers: [] };
        await saveDesktopSnapshot({
            ...snapshot,
            fragments: {
                ...fragments,
                connections: [...fragments.connections.filter(item => item.id !== connection.id), connection],
            },
        });
    }

    async deleteFragmentConnection(id: string, projectId: string): Promise<void> {
        const snapshot = await loadDesktopSnapshot(projectId);
        if (!snapshot) {
            return;
        }

        const fragments = snapshot.fragments || { notes: [], groups: [], connections: [], dividers: [] };
        await saveDesktopSnapshot({
            ...snapshot,
            fragments: {
                ...fragments,
                connections: fragments.connections.filter(item => item.id !== id),
            },
        });
    }

    async saveFragmentAsset(id: string, blob: Blob): Promise<void> {
        const base64 = await blobToBase64(blob);
        await invokeDesktopCommand('save_fragment_asset', { mediaId: id, base64Data: base64 });
    }

    async getFragmentAsset(id: string): Promise<Blob | undefined> {
        const base64 = await invokeDesktopCommand<string | null>('get_fragment_asset', { mediaId: id });
        return base64 ? base64ToBlob(base64) : undefined;
    }
}

export const fragmentsRepository: FragmentsRepository = isDesktopRuntime()
    ? new DesktopFragmentsRepository()
    : new BrowserFragmentsRepository();
