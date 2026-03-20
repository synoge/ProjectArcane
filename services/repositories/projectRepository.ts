import { LoreEntity, Plot, Project, ProjectArchive, ProjectSnapshot, ScribeData, StoryBible } from '../../types';
import { dbService } from '../dbService';
import { isDesktopRuntime } from '../desktopRuntime';
import { deleteDesktopProject, listDesktopProjects, loadDesktopSnapshot, saveDesktopSnapshot } from './desktopProjectStore';

export interface ProjectRepository {
    getProjects(ownerId: string): Promise<Project[]>;
    getLoreForProject(projectId: string): Promise<LoreEntity[]>;
    addProject(name: string, ownerId: string): Promise<Project>;
    addProjectFromStoryBible(name: string, ownerId: string, bible: StoryBible): Promise<Project>;
    updateProject(project: Project): Promise<void>;
    deleteProject(projectId: string): Promise<void>;
    createRealm(parentProject: Project, realmName: string, realmDescription: string, lore: Omit<LoreEntity, 'id' | 'projectId'>[]): Promise<Project>;
    exportProjectData(projectId: string): Promise<ProjectSnapshot>;
    importProjectData(snapshot: ProjectSnapshot, ownerId?: string): Promise<Project>;
    getStoryBibles(): Promise<StoryBible[]>;
}

class BrowserProjectRepository implements ProjectRepository {
    async getProjects(ownerId: string): Promise<Project[]> {
        return dbService.getProjects(ownerId);
    }

    async getLoreForProject(projectId: string): Promise<LoreEntity[]> {
        return dbService.getLoreForProject(projectId);
    }

    async addProject(name: string, ownerId: string): Promise<Project> {
        return dbService.addProject(name, ownerId);
    }

    async addProjectFromStoryBible(name: string, ownerId: string, bible: StoryBible): Promise<Project> {
        return dbService.addProjectFromStoryBible(name, ownerId, bible);
    }

    async updateProject(project: Project): Promise<void> {
        await dbService.updateProject(project);
    }

    async deleteProject(projectId: string): Promise<void> {
        await dbService.deleteProject(projectId);
    }

    async createRealm(parentProject: Project, realmName: string, realmDescription: string, lore: Omit<LoreEntity, 'id' | 'projectId'>[]): Promise<Project> {
        return dbService.createRealmInDB(parentProject, realmName, realmDescription, lore);
    }

    async exportProjectData(projectId: string): Promise<ProjectSnapshot> {
        return dbService.exportProjectData(projectId);
    }

    async importProjectData(snapshot: ProjectSnapshot, ownerId?: string): Promise<Project> {
        return dbService.importProjectData(snapshot, ownerId);
    }

    async getStoryBibles(): Promise<StoryBible[]> {
        return dbService.getStoryBibles();
    }
}

class DesktopProjectRepository implements ProjectRepository {
    async getProjects(ownerId: string): Promise<Project[]> {
        return listDesktopProjects(ownerId);
    }

    async getLoreForProject(projectId: string): Promise<LoreEntity[]> {
        const snapshot = await loadDesktopSnapshot(projectId);
        return snapshot?.lore || [];
    }

    async addProject(name: string, ownerId: string): Promise<Project> {
        const now = new Date();
        const project: Project = {
            id: `proj-${Date.now()}`,
            name,
            ownerId,
            collaborators: {},
            createdAt: now,
            updatedAt: now,
        };

        const snapshot: ProjectSnapshot = {
            project,
            lore: [],
            assets: [],
            timelines: [],
            plots: [],
            scribeData: { projectId: project.id, scenes: [], manuscripts: [] },
            symbiontData: { projectId: project.id, chatHistory: [] },
            fragments: { notes: [], groups: [], connections: [], dividers: [] },
        };

        await saveDesktopSnapshot(snapshot);
        return project;
    }

    async addProjectFromStoryBible(name: string, ownerId: string, bible: StoryBible): Promise<Project> {
        const now = new Date();
        const project: Project = {
            id: `proj-${Date.now()}`,
            name,
            ownerId,
            collaborators: {},
            createdAt: now,
            updatedAt: now,
        };

        const lore = bible.lore.map(item => ({
            ...item,
            projectId: project.id,
            canonState: item.canonState || 'draft',
            relatedAssets: item.relatedAssets || [],
            createdAt: now,
            updatedAt: now,
        })) as LoreEntity[];

        const plots = (bible.plots || []).map(plot => ({
            ...plot,
            projectId: project.id,
            createdAt: now,
            updatedAt: now,
        })) as Plot[];

        const scribeData: ScribeData | null = bible.scribeData
            ? {
                ...bible.scribeData,
                projectId: project.id,
                manuscripts: bible.scribeData.manuscripts?.map(manuscript => ({
                    ...manuscript,
                    projectId: project.id,
                    createdAt: now,
                    updatedAt: now,
                })) || [],
            }
            : { projectId: project.id, scenes: [], manuscripts: [] };

        await saveDesktopSnapshot({
            project,
            lore,
            assets: [],
            timelines: [],
            plots,
            scribeData,
            symbiontData: { projectId: project.id, chatHistory: [] },
            fragments: { notes: [], groups: [], connections: [], dividers: [] },
        });

        return project;
    }

    async updateProject(project: Project): Promise<void> {
        const snapshot = await loadDesktopSnapshot(project.id);
        if (!snapshot) {
            throw new Error('Project not found.');
        }

        await saveDesktopSnapshot({
            ...snapshot,
            project: {
                ...snapshot.project,
                ...project,
                updatedAt: new Date(),
            },
        });
    }

    async deleteProject(projectId: string): Promise<void> {
        await deleteDesktopProject(projectId);
    }

    async createRealm(parentProject: Project, realmName: string, realmDescription: string, lore: Omit<LoreEntity, 'id' | 'projectId'>[]): Promise<Project> {
        const now = new Date();
        const realm: Project = {
            id: `realm-${Date.now()}`,
            name: realmName,
            ownerId: parentProject.ownerId,
            collaborators: parentProject.collaborators,
            parentProjectId: parentProject.id,
            realmDescription,
            createdAt: now,
            updatedAt: now,
        };

        const realmLore = lore.map(item => ({
            ...item,
            id: `${item.doc_type.toLowerCase()}-${item.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now() % 10000}`,
            projectId: realm.id,
            relatedAssets: [],
            createdAt: now,
            updatedAt: now,
        })) as LoreEntity[];

        await saveDesktopSnapshot({
            project: realm,
            lore: realmLore,
            assets: [],
            timelines: [],
            plots: [],
            scribeData: { projectId: realm.id, scenes: [], manuscripts: [] },
            symbiontData: { projectId: realm.id, chatHistory: [] },
            fragments: { notes: [], groups: [], connections: [], dividers: [] },
        });

        return realm;
    }

    async exportProjectData(projectId: string): Promise<ProjectSnapshot> {
        const snapshot = await loadDesktopSnapshot(projectId);
        if (!snapshot) {
            throw new Error('Project not found.');
        }
        return snapshot;
    }

    async importProjectData(snapshot: ProjectSnapshot, ownerId?: string): Promise<Project> {
        const now = new Date();
        const newProjectId = `proj-imported-${Date.now()}`;
        const importedProject: Project = {
            ...snapshot.project,
            id: newProjectId,
            ownerId: ownerId || snapshot.project.ownerId,
            name: `${snapshot.project.name} (Imported)`,
            parentProjectId: undefined,
            realmDescription: undefined,
            collaborators: {},
            createdAt: now,
            updatedAt: now,
        };

        const importedSnapshot: ProjectSnapshot = {
            ...snapshot,
            project: importedProject,
            lore: snapshot.lore.map(item => ({ ...item, projectId: newProjectId })),
            assets: snapshot.assets.map(item => ({ ...item, projectId: newProjectId })),
            timelines: snapshot.timelines.map(item => ({ ...item, projectId: newProjectId })),
            plots: snapshot.plots.map(item => ({ ...item, projectId: newProjectId })),
            scribeData: snapshot.scribeData ? { ...snapshot.scribeData, projectId: newProjectId } : null,
            symbiontData: snapshot.symbiontData ? { ...snapshot.symbiontData, projectId: newProjectId } : null,
            fragments: {
                notes: snapshot.fragments?.notes.map(item => ({ ...item, projectId: newProjectId })) || [],
                groups: snapshot.fragments?.groups.map(item => ({ ...item, projectId: newProjectId })) || [],
                connections: snapshot.fragments?.connections.map(item => ({ ...item, projectId: newProjectId })) || [],
                dividers: snapshot.fragments?.dividers.map(item => ({ ...item, projectId: newProjectId })) || [],
            },
        };

        await saveDesktopSnapshot(importedSnapshot);
        return importedProject;
    }

    async getStoryBibles(): Promise<StoryBible[]> {
        return dbService.getStoryBibles();
    }
}

export const projectRepository: ProjectRepository = isDesktopRuntime()
    ? new DesktopProjectRepository()
    : new BrowserProjectRepository();

export const buildProjectArchive = async (projectId: string, source: 'browser' | 'desktop' = 'browser'): Promise<ProjectArchive> => ({
    format: 'project-arcane-vault',
    version: 1,
    exportedAt: new Date().toISOString(),
    source,
    snapshot: await projectRepository.exportProjectData(projectId),
});

export const importProjectArchive = async (archive: ProjectArchive | ProjectSnapshot, ownerId?: string): Promise<Project> => {
    const snapshot = (archive as ProjectArchive).format === 'project-arcane-vault'
        ? (archive as ProjectArchive).snapshot
        : archive as ProjectSnapshot;
    return projectRepository.importProjectData(snapshot, ownerId);
};
