import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import type { Project, ProjectArchive, Permissions, StoryBible } from '../types';
import { encryptData, decryptData } from '../services/cryptoService';
import { buildProjectArchive, importProjectArchive, projectRepository } from '../services/repositories/projectRepository';
import { Icon } from './Icon';
import ShareModal from './ShareModal';

type ProjectWithChildren = Project & { children: ProjectWithChildren[] };

const StoryBibleModal: React.FC<{
    onClose: () => void;
    onCreate: (bible: StoryBible) => void;
}> = ({ onClose, onCreate }) => {
    const [bibles, setBibles] = useState<StoryBible[]>([]);
    useEffect(() => {
        projectRepository.getStoryBibles().then(setBibles);
    }, []);

    return (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">Start from a Story Bible</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><Icon name="x" className="h-6 w-6 text-gray-400"/></button>
                </header>
                <div className="p-6 max-h-[60vh] overflow-y-auto">
                    <p className="text-sm text-gray-400 mb-4">Select a pre-made story bible to get a project with rich, interconnected lore, ready for testing all features.</p>
                    <div className="space-y-3">
                        {bibles.map(bible => (
                            <div 
                                key={bible.name}
                                onClick={() => onCreate(bible)}
                                className="p-4 bg-gray-900/50 rounded-lg border border-gray-700 hover:border-[var(--color-primary)] cursor-pointer transition-colors"
                            >
                                <h3 className="font-bold text-[var(--color-primary)]">{bible.name}</h3>
                                <p className="text-xs text-gray-400 mt-1">{bible.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};


const PasswordModal: React.FC<{
    title: string;
    buttonText: string;
    onConfirm: (password: string) => void;
    onClose: () => void;
}> = ({ title, buttonText, onConfirm, onClose }) => {
    const [password, setPassword] = useState('');
    return (
        <div className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-lg font-bold text-white">{title}</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><Icon name="x" className="h-6 w-6 text-gray-400"/></button>
                </header>
                <form onSubmit={(e) => { e.preventDefault(); if (password) onConfirm(password); }}>
                    <div className="p-6">
                        <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2"
                            required
                            autoFocus
                        />
                        <p className="text-xs text-gray-400 mt-2">This password encrypts/decrypts your project file. It is not stored anywhere.</p>
                    </div>
                    <footer className="p-4 border-t border-gray-700 flex justify-end">
                        <button type="submit" className="bg-gradient-to-r from-[var(--color-primary)] to-pink-500 text-white font-semibold py-2 px-4 rounded-lg hover:opacity-90 disabled:opacity-50" disabled={!password}>
                            {buttonText}
                        </button>
                    </footer>
                </form>
            </div>
        </div>
    );
};


const RealmCreationModal: React.FC<{
    parentProject: Project;
    onClose: () => void;
    onCreate: (name: string, description: string) => void;
}> = ({ parentProject, onClose, onCreate }) => {
    const [realmName, setRealmName] = useState(`${parentProject.name} - Realm`);
    const [realmDescription, setRealmDescription] = useState('');
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!realmName.trim() || !realmDescription.trim()) return;
        onCreate(realmName, realmDescription);
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">Fork a New Realm from "{parentProject.name}"</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><Icon name="x" className="h-6 w-6 text-gray-400"/></button>
                </header>
                <form onSubmit={handleSubmit}>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1">Realm Name</label>
                            <input type="text" value={realmName} onChange={e => setRealmName(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2" required />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1">"What If..." Scenario</label>
                            <textarea
                                value={realmDescription}
                                onChange={e => setRealmDescription(e.target.value)}
                                placeholder="e.g., What if magic never existed? What if the Red Hand Guild won the Great War?"
                                rows={4}
                                className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2"
                                required
                            />
                            <p className="text-xs text-gray-400 mt-1">This scenario will be used by the AI to regenerate the entire lore for this new realm.</p>
                        </div>
                    </div>
                    <footer className="p-4 border-t border-gray-700 flex justify-end">
                        <button type="submit" className="flex items-center bg-gradient-to-r from-[var(--color-primary)] to-pink-500 text-white font-semibold py-2 px-4 rounded-lg hover:opacity-90">
                            <Icon name="gitFork" className="h-5 w-5 mr-2" />
                            Create Realm
                        </button>
                    </footer>
                </form>
            </div>
        </div>
    );
};


const ProjectManager: React.FC<{ isOpen?: boolean; onClose?: () => void; }> = ({ isOpen, onClose }) => {
    const { user } = useAuth();
    const { 
        projects, 
        currentProject, 
        createProject,
        createProjectFromBible,
        switchProject, 
        deleteProject,
        createRealm,
        refreshProjects,
        isProjectModalOpen,
        setIsProjectModalOpen,
        updateProject
    } = useProject();
    
    const { runTask } = useTask();
    const [newProjectName, setNewProjectName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    
    const [realmModalState, setRealmModalState] = useState<{ isOpen: boolean; parent: Project | null }>({ isOpen: false, parent: null });
    const [sharingProject, setSharingProject] = useState<Project | null>(null);
    const [isStoryBibleModalOpen, setIsStoryBibleModalOpen] = useState(false);

    // Lore Vault state
    const [exportingProject, setExportingProject] = useState<Project | null>(null);
    const [importingFile, setImportingFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);


    const projectTree = useMemo(() => {
        const projectMap = new Map<string, ProjectWithChildren>();
        const topLevelProjects: ProjectWithChildren[] = [];

        projects.forEach(p => {
            projectMap.set(p.id, { ...p, children: [] });
        });

        projects.forEach(p => {
            const projectNode = projectMap.get(p.id)!;
            if (p.parentProjectId && projectMap.has(p.parentProjectId)) {
                const parentNode = projectMap.get(p.parentProjectId)!;
                parentNode.children.push(projectNode);
            } else {
                topLevelProjects.push(projectNode);
            }
        });

        return topLevelProjects;
    }, [projects]);

    const effectiveIsOpen = isOpen || isProjectModalOpen;

    const handleCreateProject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProjectName.trim()) return;
        setIsCreating(true);
        await createProject(newProjectName);
        setNewProjectName('');
        setIsCreating(false);
        setIsProjectModalOpen(false);
    };
    
    const handleCreateFromBible = async (bible: StoryBible) => {
        setIsStoryBibleModalOpen(false);
        setIsCreating(true);
        await createProjectFromBible(bible.name, bible);
        setIsCreating(false);
        setIsProjectModalOpen(false);
    };
    
    const handleSwitch = (projectId: string) => {
        switchProject(projectId);
        setIsProjectModalOpen(false);
    };

    const handleDelete = (projectId: string) => {
        if (window.confirm("Are you sure you want to delete this project and all its data (including any realms forked from it)? This cannot be undone.")) {
            deleteProject(projectId);
        }
    };
    
    const handleOpenRealmModal = (parentProject: Project) => {
        setRealmModalState({ isOpen: true, parent: parentProject });
    };

    const handleCreateRealm = async (name: string, description: string) => {
        if (!realmModalState.parent) return;
        setRealmModalState({ isOpen: false, parent: null });
        await createRealm(realmModalState.parent, name, description);
        setIsProjectModalOpen(false);
    };

    const handleExport = (password: string) => {
        if (!exportingProject) return;
        const projectToExport = { ...exportingProject }; // Capture state
        setExportingProject(null);

        runTask(`Exporting "${projectToExport.name}"`, async () => {
            const archive = await buildProjectArchive(projectToExport.id);
            const encryptedData = await encryptData(archive, password);
            const blob = new Blob([encryptedData], { type: 'application/octet-stream' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${projectToExport.name.replace(/\s/g, '_')}.chimera`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });
    };

    const handleImport = (password: string) => {
        if (!importingFile) return;
        const fileToImport = importingFile;
        setImportingFile(null);

        runTask(`Importing "${fileToImport.name}"`, async () => {
            const reader = new FileReader();
            const fileContent = await new Promise<string>((resolve, reject) => {
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = () => reject(reader.error);
                reader.readAsText(fileToImport);
            });

            const archive = await decryptData<ProjectArchive>(fileContent, password);
            await importProjectArchive(archive, user?.id);
            await refreshProjects();
        });
        setIsProjectModalOpen(false);
    };
    
    const handleSaveCollaborators = async (project: Project, collaborators: Record<string, Permissions>) => {
        await updateProject({ ...project, collaborators });
    };

    const renderProject = (proj: ProjectWithChildren, isRealm: boolean = false) => (
        <React.Fragment key={proj.id}>
            <li className={`flex items-center justify-between p-3 bg-gray-900/50 rounded-lg ${isRealm ? 'ml-8' : ''}`}>
                <div>
                    <p className="font-semibold text-white">{proj.name}</p>
                    {isRealm ? (
                        <p className="text-xs text-[var(--color-primary)] italic">"{proj.realmDescription}"</p>
                    ) : (
                        <p className="text-xs text-gray-400">Created: {new Date(proj.createdAt).toLocaleDateString()}</p>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {currentProject?.id === proj.id ? (
                        <span className="flex items-center text-green-400 font-semibold text-sm py-2 px-3 rounded-full bg-green-900/50">
                            <Icon name="checkCircle" className="h-4 w-4 mr-2"/>Active
                        </span>
                    ) : (
                        <button onClick={() => handleSwitch(proj.id)} className="bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600">Switch</button>
                    )}
                    {!isRealm && (
                        <>
                        <button onClick={() => setSharingProject(proj)} className="p-2 text-gray-400 hover:text-[var(--color-primary)] hover:bg-purple-900/50 rounded-full" title="Share Project">
                            <Icon name="share2" className="h-5 w-5"/>
                        </button>
                        <button onClick={() => handleOpenRealmModal(proj)} className="p-2 text-gray-400 hover:text-[var(--color-primary)] hover:bg-purple-900/50 rounded-full" title="Fork a new realm from this project">
                            <Icon name="gitFork" className="h-5 w-5"/>
                        </button>
                        <button onClick={() => setExportingProject(proj)} className="p-2 text-gray-400 hover:text-green-400 hover:bg-green-900/50 rounded-full" title="Export Project Vault">
                            <Icon name="download" className="h-5 w-5"/>
                        </button>
                        </>
                    )}
                    <button onClick={() => handleDelete(proj.id)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-900/50 rounded-full" title="Delete Project">
                        <Icon name="trash2" className="h-5 w-5"/>
                    </button>
                </div>
            </li>
            {proj.children.length > 0 && (
                <ul className="space-y-2 mt-2">
                    {proj.children.map(child => renderProject(child, true))}
                </ul>
            )}
        </React.Fragment>
    );

    if (!effectiveIsOpen) return null;

    return (
        <>
            <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
                <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-3xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                    <header className="flex justify-between items-center p-4 border-b border-gray-700">
                        <h2 className="text-xl font-bold text-white">Project & Realm Manager</h2>
                        {currentProject && !isOpen && (
                            <button onClick={() => setIsProjectModalOpen(false)} className="p-1 rounded-full hover:bg-gray-700">
                                <Icon name="x" className="h-6 w-6 text-gray-400"/>
                            </button>
                        )}
                    </header>

                    <div className="p-6 overflow-y-auto">
                        <div className="mb-6 pb-6 border-b border-gray-700">
                            <h3 className="text-lg font-semibold text-[var(--color-primary)] mb-3">Project Actions</h3>
                            <div className="flex gap-4">
                                <form onSubmit={handleCreateProject} className="flex-grow flex gap-2">
                                    <input 
                                        type="text"
                                        value={newProjectName}
                                        onChange={(e) => setNewProjectName(e.target.value)}
                                        placeholder="Enter new project name..."
                                        className="flex-grow bg-gray-700 border border-gray-600 rounded-lg p-2 focus:ring-2 focus:ring-[var(--color-primary)]"
                                        disabled={isCreating}
                                    />
                                    <button type="submit" className="flex items-center bg-gradient-to-r from-[var(--color-primary)] to-pink-500 text-white font-semibold py-2 px-4 rounded-lg hover:opacity-90 disabled:opacity-50" disabled={isCreating || !newProjectName.trim()}>
                                        {isCreating ? <Icon name="loader2" className="animate-spin h-5 w-5 mr-2" /> : <Icon name="plus" className="h-5 w-5 mr-2" />}
                                        Create
                                    </button>
                                </form>
                            </div>
                            <div className="flex gap-4 mt-2">
                                <button onClick={() => setIsStoryBibleModalOpen(true)} className="flex-grow flex items-center justify-center bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600">
                                    <Icon name="bookCopy" className="h-5 w-5 mr-2" />
                                    Start from a Template
                                </button>
                                <input type="file" ref={fileInputRef} className="hidden" accept=".chimera" onChange={(e) => e.target.files && setImportingFile(e.target.files[0])} />
                                <button onClick={() => fileInputRef.current?.click()} className="flex-grow flex items-center justify-center bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-500">
                                    <Icon name="upload" className="h-5 w-5 mr-2" />
                                    Import Vault
                                </button>
                            </div>
                        </div>

                        <div>
                            <h3 className="text-lg font-semibold text-[var(--color-primary)] mb-3">Existing Projects & Realms</h3>
                            <ul className="space-y-4">
                                {projectTree.length > 0 ? projectTree.map(proj => renderProject(proj)) : <p className="text-gray-500 text-center py-4">No projects found. Create one to get started!</p>}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
            {realmModalState.isOpen && realmModalState.parent && (
                <RealmCreationModal 
                    parentProject={realmModalState.parent}
                    onClose={() => setRealmModalState({ isOpen: false, parent: null })}
                    onCreate={handleCreateRealm}
                />
            )}
             {isStoryBibleModalOpen && (
                <StoryBibleModal
                    onClose={() => setIsStoryBibleModalOpen(false)}
                    onCreate={handleCreateFromBible}
                />
            )}
            {exportingProject && (
                <PasswordModal
                    title={`Encrypt Vault for "${exportingProject.name}"`}
                    buttonText="Encrypt & Download"
                    onConfirm={handleExport}
                    onClose={() => setExportingProject(null)}
                />
            )}
            {importingFile && (
                <PasswordModal
                    title={`Decrypt Vault "${importingFile.name}"`}
                    buttonText="Decrypt & Import"
                    onConfirm={handleImport}
                    onClose={() => setImportingFile(null)}
                />
            )}
            {sharingProject && (
                <ShareModal
                    project={sharingProject}
                    onClose={() => setSharingProject(null)}
                    onSave={handleSaveCollaborators}
                />
            )}
        </>
    );
};

export default ProjectManager;
