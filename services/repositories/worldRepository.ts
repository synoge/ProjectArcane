import { Asset, DocType, Fragment, FragmentConnection, FragmentDivider, FragmentGroup, LoreEntity, LoreVersion, Plot, ScribeData, StoryAnalysisResult, SymbiontData } from '../../types';
import { dbService } from '../dbService';
import { isDesktopRuntime } from '../desktopRuntime';
import { loadDesktopSnapshot, saveDesktopSnapshot } from './desktopProjectStore';

export interface WorldRepository {
    getLore(projectId: string): Promise<LoreEntity[]>;
    getAssets(projectId: string): Promise<Asset[]>;
    getScribeData(projectId: string): Promise<ScribeData | null>;
    getPlots(projectId: string): Promise<Plot[]>;
    getFragments(projectId: string): Promise<{ notes: Fragment[]; groups: FragmentGroup[]; connections: FragmentConnection[]; dividers: FragmentDivider[] }>;
    getSymbiontData(projectId: string): Promise<SymbiontData | null>;
    saveLore(entry: LoreEntity, reason?: string): Promise<void>;
    batchAddGeneratedLore(projectId: string, analysis: StoryAnalysisResult): Promise<void>;
    saveAsset(asset: Asset): Promise<void>;
    deleteAsset(assetId: string, projectId?: string): Promise<void>;
    saveScribeData(projectId: string, data: ScribeData): Promise<void>;
    addPlot(plot: Plot): Promise<void>;
    saveFragment(note: Fragment): Promise<void>;
    saveSymbiontData(data: SymbiontData): Promise<void>;
}

class BrowserWorldRepository implements WorldRepository {
    async getLore(projectId: string): Promise<LoreEntity[]> {
        return dbService.getLoreForProject(projectId);
    }

    async getAssets(projectId: string): Promise<Asset[]> {
        return dbService.getAssetsForProject(projectId);
    }

    async getScribeData(projectId: string): Promise<ScribeData | null> {
        return dbService.getScribeData(projectId);
    }

    async getPlots(projectId: string): Promise<Plot[]> {
        return dbService.getPlotsForProject(projectId);
    }

    async getFragments(projectId: string) {
        return dbService.getFragments(projectId);
    }

    async getSymbiontData(projectId: string): Promise<SymbiontData | null> {
        return dbService.getSymbiontData(projectId);
    }

    async saveLore(entry: LoreEntity, reason?: string): Promise<void> {
        await dbService.saveLoreEntity(entry, reason);
    }

    async batchAddGeneratedLore(projectId: string, analysis: StoryAnalysisResult): Promise<void> {
        await dbService.batchAddGeneratedLore(projectId, analysis);
    }

    async saveAsset(asset: Asset): Promise<void> {
        await dbService.saveAsset(asset);
    }

    async deleteAsset(assetId: string): Promise<void> {
        await dbService.deleteAsset(assetId);
    }

    async saveScribeData(projectId: string, data: ScribeData): Promise<void> {
        await dbService.saveScribeData(projectId, data);
    }

    async addPlot(plot: Plot): Promise<void> {
        await dbService.addPlot(plot);
    }

    async saveFragment(note: Fragment): Promise<void> {
        await dbService.saveFragment(note);
    }

    async saveSymbiontData(data: SymbiontData): Promise<void> {
        await dbService.saveSymbiontData(data);
    }
}

class DesktopWorldRepository implements WorldRepository {
    async getLore(projectId: string): Promise<LoreEntity[]> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.lore || [];
    }

    async getAssets(projectId: string): Promise<Asset[]> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.assets || [];
    }

    async getScribeData(projectId: string): Promise<ScribeData | null> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.scribeData || null;
    }

    async getPlots(projectId: string): Promise<Plot[]> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.plots || [];
    }

    async getFragments(projectId: string) {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.fragments || { notes: [], groups: [], connections: [], dividers: [] };
    }

    async getSymbiontData(projectId: string): Promise<SymbiontData | null> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.symbiontData || null;
    }

    async saveLore(entry: LoreEntity, reason: string = 'Manual update'): Promise<void> {
        const snapshot = await loadDesktopSnapshot(entry.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const now = new Date();
        const existing = snapshot.lore.find(item => item.id === entry.id);
        let history: LoreVersion[] = entry.history || [];

        if (existing && (existing.content !== entry.content || JSON.stringify(existing.metadata) !== JSON.stringify(entry.metadata))) {
            history = [{
                content: existing.content,
                metadata: existing.metadata,
                updatedAt: existing.updatedAt || existing.createdAt || now,
                reason,
            }, ...(existing.history || [])];
        }

        const oldAssetIds = new Set(existing?.relatedAssets || []);
        const newAssetIds = new Set(entry.relatedAssets || []);
        const nextAssets = snapshot.assets.map(asset => {
            if (newAssetIds.has(asset.id)) {
                return { ...asset, relatedLore: [...new Set([...(asset.relatedLore || []), entry.id])] };
            }
            if (oldAssetIds.has(asset.id) && !newAssetIds.has(asset.id)) {
                return { ...asset, relatedLore: (asset.relatedLore || []).filter(id => id !== entry.id) };
            }
            return asset;
        });

        const entityToSave: LoreEntity = {
            ...entry,
            canonState: entry.canonState || existing?.canonState || 'draft',
            history,
            createdAt: existing?.createdAt || entry.createdAt || now,
            updatedAt: now,
        };

        await saveDesktopSnapshot({
            ...snapshot,
            assets: nextAssets,
            lore: [...snapshot.lore.filter(item => item.id !== entry.id), entityToSave],
        });
    }

    async batchAddGeneratedLore(projectId: string, analysis: StoryAnalysisResult): Promise<void> {
        const snapshot = await loadDesktopSnapshot(projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        const now = new Date();
        const newEntries = analysis.lore.map(item => ({
            id: `${item.doc_type.toLowerCase().substring(0, 4)}-${item.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now() % 10000}`,
            projectId,
            name: item.name,
            doc_type: item.doc_type as DocType,
            content: item.content,
            metadata: item.metadata,
            canonState: 'draft',
            relatedAssets: [],
            createdAt: now,
            updatedAt: now,
        })) as LoreEntity[];

        await saveDesktopSnapshot({
            ...snapshot,
            lore: [...snapshot.lore, ...newEntries],
        });
    }

    async saveAsset(asset: Asset): Promise<void> {
        const snapshot = await loadDesktopSnapshot(asset.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        await saveDesktopSnapshot({
            ...snapshot,
            assets: [
                ...snapshot.assets.filter(item => item.id !== asset.id),
                { ...asset, updatedAt: new Date() },
            ],
        });
    }

    async deleteAsset(assetId: string, projectId?: string): Promise<void> {
        if (!projectId) {
            throw new Error('Project id is required to delete desktop assets.');
        }
        const snapshot = await loadDesktopSnapshot(projectId);
        if (!snapshot) {
            return;
        }

        await saveDesktopSnapshot({
            ...snapshot,
            assets: snapshot.assets.filter(asset => asset.id !== assetId),
            lore: snapshot.lore.map(entry => ({
                ...entry,
                relatedAssets: (entry.relatedAssets || []).filter(id => id !== assetId),
            })),
        });
    }

    async saveScribeData(projectId: string, data: ScribeData): Promise<void> {
        const snapshot = await loadDesktopSnapshot(projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        await saveDesktopSnapshot({
            ...snapshot,
            scribeData: {
                ...data,
                projectId,
            },
        });
    }

    async addPlot(plot: Plot): Promise<void> {
        const snapshot = await loadDesktopSnapshot(plot.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        await saveDesktopSnapshot({
            ...snapshot,
            plots: [...snapshot.plots.filter(item => item.id !== plot.id), plot],
        });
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

    async saveSymbiontData(data: SymbiontData): Promise<void> {
        const snapshot = await loadDesktopSnapshot(data.projectId);
        if (!snapshot) {
            throw new Error('Project snapshot not found.');
        }

        await saveDesktopSnapshot({
            ...snapshot,
            symbiontData: data,
        });
    }
}

export const worldRepository: WorldRepository = isDesktopRuntime()
    ? new DesktopWorldRepository()
    : new BrowserWorldRepository();
