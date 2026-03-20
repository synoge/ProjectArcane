import React, { useEffect, useMemo, useState } from 'react';
import { Bell, FolderOpen, Plus, Search, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { useConfig } from '../context/ConfigContext';
import { useSymbiont } from '../hooks/useSymbiont';
import { getProviderBadge } from '../services/brand';
import { fragmentsRepository } from '../services/repositories/fragmentsRepository';
import { Fragment } from '../types';
import CommandPalette from './CommandPalette';
import { Icon } from './Icon';

const ActivityDrawer: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { tasks, clearCompleted } = useTask();

    if (!isOpen) {
        return null;
    }

    return (
        <div className="absolute right-0 top-[calc(100%+0.75rem)] z-50 w-[360px] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
                <div>
                    <div className="font-semibold text-[var(--text-main)]">Activity</div>
                    <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Recent tasks</div>
                </div>
                <button onClick={clearCompleted} className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]">Clear settled</button>
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {tasks.length === 0 && <div className="rounded-xl bg-black/20 px-3 py-4 text-sm text-[var(--text-muted)]">No active tasks.</div>}
                {tasks.map(task => (
                    <div key={task.id} className="rounded-xl border border-[var(--border-color)] bg-black/20 px-3 py-3">
                        <div className="font-medium text-[var(--text-main)]">{task.name}</div>
                        <div className={`mt-1 text-xs uppercase tracking-[0.2em] ${task.status === 'completed' ? 'text-emerald-400' : task.status === 'error' ? 'text-[var(--atelier-ember)]' : 'text-[var(--atelier-copper)]'}`}>
                            {task.status}
                        </div>
                        {task.error && <div className="mt-2 text-xs text-[var(--text-muted)]">{task.error}</div>}
                    </div>
                ))}
            </div>
            <button onClick={onClose} className="mt-3 w-full rounded-xl bg-white/5 px-4 py-2 text-sm text-[var(--text-main)] hover:bg-white/10">Close</button>
        </div>
    );
};

const QuickCaptureModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { currentProject } = useProject();
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');

    useEffect(() => {
        if (!isOpen) {
            setTitle('');
            setContent('');
        }
    }, [isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleSave = async () => {
        if (!currentProject || !content.trim()) {
            return;
        }

        const note: Fragment = {
            id: `fragment-quick-${Date.now()}`,
            projectId: currentProject.id,
            x: 120,
            y: 120,
            width: 280,
            height: 180,
            title: title.trim() || 'Quick Capture',
            content: content.trim(),
            type: 'note',
            color: '#7c82ff',
            backgroundColor: '#11182d',
            textColor: '#edf2ff',
            opacity: 0.92,
            isCollapsed: false,
            zIndex: 50,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        await fragmentsRepository.saveFragment(note);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 px-4" onClick={onClose}>
            <div className="w-full max-w-lg rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-6 shadow-2xl" onClick={event => event.stopPropagation()}>
                <div className="mb-4">
                    <div className="text-2xl font-semibold text-[var(--text-main)]">Quick Capture</div>
                    <div className="text-sm text-[var(--text-muted)]">Drop a note into Fragments without leaving the current workspace.</div>
                </div>
                <div className="space-y-3">
                    <input
                        value={title}
                        onChange={event => setTitle(event.target.value)}
                        placeholder="Title"
                        className="w-full rounded-xl border border-[var(--border-color)] bg-black/20 px-4 py-3 text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)]"
                    />
                    <textarea
                        value={content}
                        onChange={event => setContent(event.target.value)}
                        rows={6}
                        placeholder="What needs to be captured?"
                        className="w-full rounded-xl border border-[var(--border-color)] bg-black/20 px-4 py-3 text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)]"
                    />
                </div>
                <div className="mt-5 flex justify-end gap-3">
                    <button onClick={onClose} className="rounded-xl bg-white/5 px-4 py-2 text-sm text-[var(--text-main)] hover:bg-white/10">Cancel</button>
                    <button onClick={handleSave} className="rounded-xl bg-[linear-gradient(135deg,rgba(124,130,255,0.82),rgba(93,216,255,0.46))] px-4 py-2 text-sm font-semibold text-white hover:brightness-110">Save To Fragments</button>
                </div>
            </div>
        </div>
    );
};

const AppTopBar: React.FC = () => {
    const navigate = useNavigate();
    const { projects, currentProject, switchProject, setIsProjectModalOpen } = useProject();
    const { config } = useConfig();
    const { toggleSidebar } = useSymbiont();
    const { tasks } = useTask();
    const [isPaletteOpen, setIsPaletteOpen] = useState(false);
    const [isActivityOpen, setIsActivityOpen] = useState(false);
    const [isCaptureOpen, setIsCaptureOpen] = useState(false);

    const providerBadge = useMemo(() => getProviderBadge(config), [config]);
    const activeCount = tasks.filter(task => task.status === 'running').length;

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setIsPaletteOpen(true);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <>
            <CommandPalette
                isOpen={isPaletteOpen}
                onClose={() => setIsPaletteOpen(false)}
                onAction={action => {
                    if (action === 'open-projects') setIsProjectModalOpen(true);
                    if (action === 'open-settings') navigate('/settings');
                    if (action === 'toggle-muse') toggleSidebar();
                    if (action === 'quick-capture') setIsCaptureOpen(true);
                }}
            />
            <QuickCaptureModal isOpen={isCaptureOpen} onClose={() => setIsCaptureOpen(false)} />

            <div className="sticky top-0 z-30 border-b border-[var(--border-color)] bg-[var(--bg-app)]/90 px-6 py-4 backdrop-blur">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsProjectModalOpen(true)}
                            className="flex min-w-[220px] items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] px-4 py-3 text-left"
                        >
                            <div className="min-w-0">
                                <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Project</div>
                                <div className="truncate font-semibold text-[var(--text-main)]">{currentProject?.name || 'Select project'}</div>
                            </div>
                            <FolderOpen className="h-4 w-4 text-[var(--color-accent)]" />
                        </button>
                        <select
                            value={currentProject?.id || ''}
                            onChange={event => switchProject(event.target.value)}
                            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] px-4 py-3 text-sm text-[var(--text-main)] outline-none"
                        >
                            {projects.map(project => (
                                <option key={project.id} value={project.id}>{project.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="relative flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsPaletteOpen(true)}
                            className="flex items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] px-4 py-3 text-sm text-[var(--text-main)]"
                        >
                            <Search className="h-4 w-4 text-[var(--text-muted)]" />
                            <span>Search or Command</span>
                            <span className="rounded-md border border-[var(--border-color)] px-2 py-0.5 text-xs text-[var(--text-muted)]">Ctrl K</span>
                        </button>
                        <div className={`rounded-2xl border px-4 py-3 text-sm ${providerBadge.tone === 'local' ? 'border-[var(--color-accent-secondary)]/30 bg-[var(--color-accent-secondary)]/10 text-[var(--text-main)]' : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-main)]'}`}>
                            <div className="text-[10px] uppercase tracking-[0.2em] opacity-80">{providerBadge.label}</div>
                            <div className="font-semibold">{providerBadge.detail}</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsCaptureOpen(true)}
                            className="flex items-center gap-2 rounded-2xl border border-[var(--color-accent)]/35 bg-[linear-gradient(135deg,rgba(124,130,255,0.82),rgba(93,216,255,0.46))] px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(93,216,255,0.16)] hover:brightness-110"
                        >
                            <Plus className="h-4 w-4" />
                            Capture
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsActivityOpen(open => !open)}
                            className="relative rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-3 text-[var(--text-main)]"
                        >
                            <Bell className="h-5 w-5" />
                            {activeCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--atelier-ember)] px-1 text-[10px] font-bold text-white">
                                    {activeCount}
                                </span>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                toggleSidebar();
                                navigate('/dashboard');
                            }}
                            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-3 text-[var(--text-main)]"
                            title="Toggle Muse"
                        >
                            <Icon name="muse-sigil" className="h-5 w-5 text-[var(--color-accent-secondary)]" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/settings')}
                            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-3 text-[var(--text-main)]"
                        >
                            <Settings className="h-5 w-5" />
                        </button>

                        <ActivityDrawer isOpen={isActivityOpen} onClose={() => setIsActivityOpen(false)} />
                    </div>
                </div>
            </div>
        </>
    );
};

export default AppTopBar;
