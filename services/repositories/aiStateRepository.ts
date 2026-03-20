import { AiCacheEntry, UsageRecord } from '../../types';
import { dbService } from '../dbService';

export interface AiStateRepository {
    getUsageRecords(limit?: number): Promise<UsageRecord[]>;
    saveUsageRecord(record: UsageRecord): Promise<void>;
    clearUsageRecords(): Promise<void>;
    getCacheEntry(key: string): Promise<AiCacheEntry | undefined>;
    saveCacheEntry(entry: AiCacheEntry): Promise<void>;
}

class BrowserAiStateRepository implements AiStateRepository {
    async getUsageRecords(limit: number = 100): Promise<UsageRecord[]> {
        return dbService.getAiUsageRecords(limit);
    }

    async saveUsageRecord(record: UsageRecord): Promise<void> {
        await dbService.saveAiUsageRecord(record);
    }

    async clearUsageRecords(): Promise<void> {
        await dbService.clearAiUsageRecords();
    }

    async getCacheEntry(key: string): Promise<AiCacheEntry | undefined> {
        return dbService.getAiCacheEntry(key);
    }

    async saveCacheEntry(entry: AiCacheEntry): Promise<void> {
        await dbService.saveAiCacheEntry(entry);
    }
}

export const aiStateRepository: AiStateRepository = new BrowserAiStateRepository();
