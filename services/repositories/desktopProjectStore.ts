import {
    Asset,
    Fragment,
    FragmentConnection,
    FragmentDivider,
    FragmentGroup,
    LoreEntity,
    LoreVersion,
    Manuscript,
    Plot,
    Project,
    ProjectSnapshot,
    ScribeData,
    SymbiontData,
    UsageRecord,
    UserStyleProfile,
} from '../../types';
import { invokeDesktopCommand, isDesktopRuntime } from '../desktopRuntime';

const reviveDate = <T>(value: T | string | undefined | null): T | Date | undefined => {
    if (!value) {
        return undefined;
    }
    return value instanceof Date ? value : new Date(value);
};

const reviveLoreVersion = (version: LoreVersion): LoreVersion => ({
    ...version,
    updatedAt: reviveDate(version.updatedAt) as Date,
});

const reviveLore = (entry: LoreEntity): LoreEntity => ({
    ...entry,
    createdAt: reviveDate(entry.createdAt) as Date,
    updatedAt: reviveDate(entry.updatedAt) as Date,
    history: entry.history?.map(reviveLoreVersion),
});

const reviveAsset = (asset: Asset): Asset => ({
    ...asset,
    createdAt: reviveDate(asset.createdAt) as Date,
    updatedAt: reviveDate(asset.updatedAt) as Date | undefined,
});

const revivePlot = (plot: Plot): Plot => ({
    ...plot,
    createdAt: reviveDate(plot.createdAt) as Date,
    updatedAt: reviveDate(plot.updatedAt) as Date,
});

const reviveManuscript = (manuscript: Manuscript): Manuscript => ({
    ...manuscript,
    createdAt: reviveDate(manuscript.createdAt) as Date,
    updatedAt: reviveDate(manuscript.updatedAt) as Date,
});

const reviveUsage = (usage?: UsageRecord): UsageRecord | undefined => (
    usage
        ? {
            ...usage,
            timestamp: reviveDate(usage.timestamp) as Date,
        }
        : undefined
);

const reviveStyleProfile = (profile?: UserStyleProfile): UserStyleProfile | undefined => (
    profile
        ? {
            ...profile,
            analyzedAt: reviveDate(profile.analyzedAt) as Date,
        }
        : undefined
);

const reviveSymbiontData = (data: SymbiontData | null): SymbiontData | null => (
    data
        ? {
            ...data,
            styleProfile: reviveStyleProfile(data.styleProfile),
            chatHistory: data.chatHistory.map(message => ({
                ...message,
                usage: reviveUsage(message.usage),
            })),
        }
        : null
);

const reviveScribeData = (data: ScribeData | null): ScribeData | null => (
    data
        ? {
            ...data,
            manuscripts: data.manuscripts?.map(reviveManuscript) || [],
        }
        : null
);

const reviveFragment = <T extends Fragment | FragmentGroup | FragmentDivider>(item: T): T => ({
    ...item,
    createdAt: reviveDate(item.createdAt) as Date,
    updatedAt: reviveDate(item.updatedAt) as Date,
}) as T;

const reviveProject = (project: Project): Project => ({
    ...project,
    createdAt: reviveDate(project.createdAt) as Date,
    updatedAt: reviveDate(project.updatedAt) as Date,
});

export const normalizeDesktopSnapshot = (snapshot: ProjectSnapshot): ProjectSnapshot => ({
    ...snapshot,
    project: reviveProject(snapshot.project),
    lore: snapshot.lore.map(reviveLore),
    assets: snapshot.assets.map(reviveAsset),
    plots: snapshot.plots.map(revivePlot),
    scribeData: reviveScribeData(snapshot.scribeData),
    symbiontData: reviveSymbiontData(snapshot.symbiontData),
    fragments: snapshot.fragments
        ? {
            notes: snapshot.fragments.notes.map(reviveFragment),
            groups: snapshot.fragments.groups.map(reviveFragment),
            connections: snapshot.fragments.connections as FragmentConnection[],
            dividers: snapshot.fragments.dividers.map(reviveFragment),
        }
        : {
            notes: [],
            groups: [],
            connections: [],
            dividers: [],
        },
});

export const listDesktopProjects = async (ownerId: string): Promise<Project[]> => {
    if (!isDesktopRuntime()) {
        return [];
    }

    const projects = await invokeDesktopCommand<Project[]>('list_desktop_projects', { ownerId });
    return projects.map(reviveProject);
};

export const loadDesktopSnapshot = async (projectId: string): Promise<ProjectSnapshot | null> => {
    if (!isDesktopRuntime()) {
        return null;
    }

    const snapshot = await invokeDesktopCommand<ProjectSnapshot | null>('load_project_snapshot', { projectId });
    return snapshot ? normalizeDesktopSnapshot(snapshot) : null;
};

export const saveDesktopSnapshot = async (snapshot: ProjectSnapshot): Promise<void> => {
    if (!isDesktopRuntime()) {
        throw new Error('Desktop runtime is not available.');
    }

    await invokeDesktopCommand('save_project_snapshot', { snapshot });
};

export const deleteDesktopProject = async (projectId: string): Promise<void> => {
    if (!isDesktopRuntime()) {
        throw new Error('Desktop runtime is not available.');
    }

    await invokeDesktopCommand('delete_project_snapshot', { projectId });
};
