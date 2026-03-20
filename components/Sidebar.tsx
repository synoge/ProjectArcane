import React, { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useAuth } from '../hooks/useAuth';
import { useConfig } from '../context/ConfigContext';
import { Icon } from './Icon';
import { APP_NAME, CORE_NAV_LINKS, OBSERVATORY_NAV_LINKS, PRODUCT_LANGUAGE } from '../services/brand';

const GROUP_LABELS = {
    analysis: 'Analysis',
    simulation: 'Simulation',
    generators: 'Generators',
    maps_graphs: 'Maps & Graphs',
} as const;

const Sidebar: React.FC = () => {
    const { currentProject, projects, setIsProjectModalOpen } = useProject();
    const { logout, user } = useAuth();
    const { config } = useConfig();
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
        analysis: true,
        simulation: false,
        generators: false,
        maps_graphs: false,
    });

    const observatoryGroups = useMemo(() => {
        return Object.keys(GROUP_LABELS).map(groupKey => ({
            id: groupKey,
            label: GROUP_LABELS[groupKey as keyof typeof GROUP_LABELS],
            links: OBSERVATORY_NAV_LINKS.filter(link => link.group === groupKey),
        }));
    }, []);

    const navLinkClass = ({ isActive }: { isActive: boolean }) =>
        [
            'group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-colors',
            isActive
                ? 'border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/12 text-[var(--text-main)]'
                : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-main)]',
        ].join(' ');

    const isRealm = currentProject?.parentProjectId;
    const parentProject = isRealm ? projects.find(project => project.id === currentProject.parentProjectId) : null;

    return (
        <aside className="flex w-[290px] flex-col border-r border-[var(--border-color)] bg-[var(--bg-panel)]/95 p-5">
            <div className="mb-6">
                <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/12 text-[var(--color-accent)]">
                        <Icon name="archivane-mark" className="h-7 w-7" />
                    </div>
                    <div>
                        <div className="font-[var(--font-display)] text-3xl leading-none text-[var(--text-main)]">{APP_NAME}</div>
                        <div className="text-xs uppercase tracking-[0.3em] text-[var(--text-muted)]">Mythic Atelier</div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setIsProjectModalOpen(true)}
                    className="w-full rounded-2xl border border-[var(--border-color)] bg-black/10 px-4 py-3 text-left"
                >
                    <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">{isRealm && parentProject ? 'Realm' : 'Project'}</div>
                    <div className="mt-1 truncate font-semibold text-[var(--text-main)]">{currentProject?.name || 'No project selected'}</div>
                    {isRealm && parentProject && (
                        <div className="mt-1 truncate text-xs text-[var(--text-muted)]">Root: {parentProject.name}</div>
                    )}
                </button>
            </div>

            <nav className="flex-1 space-y-6 overflow-y-auto pr-1">
                <div>
                    <div className="mb-2 px-2 text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Core</div>
                    <div className="space-y-2">
                        {CORE_NAV_LINKS.map(link => (
                            <NavLink key={link.id} to={link.path} className={navLinkClass}>
                                <Icon name={link.icon} className="h-5 w-5" />
                                <span className="font-medium">{link.title}</span>
                            </NavLink>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="mb-2 flex items-center gap-2 px-2 text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">
                        <Icon name="workspace-observatory" className="h-4 w-4" />
                        {PRODUCT_LANGUAGE.oracle}
                    </div>
                    <div className="space-y-2 rounded-3xl border border-[var(--border-color)] bg-black/10 p-3">
                        {observatoryGroups.map(group => (
                            <div key={group.id}>
                                <button
                                    type="button"
                                    onClick={() => setOpenGroups(prev => ({ ...prev, [group.id]: !prev[group.id] }))}
                                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-[var(--text-main)] hover:bg-white/5"
                                >
                                    <span>{group.label}</span>
                                    <ChevronDown className={`h-4 w-4 transition-transform ${openGroups[group.id] ? '' : '-rotate-90'}`} />
                                </button>
                                {openGroups[group.id] && (
                                    <div className="mt-1 space-y-1 pl-2">
                                        {group.links.map(link => (
                                            <NavLink key={link.id} to={link.path} className={navLinkClass}>
                                                <Icon name={link.icon} className="h-4 w-4" />
                                                <span className="flex-1">{link.title}</span>
                                                {link.badge && (
                                                    <span className="rounded-full border border-[var(--border-color)] px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                                        {link.badge}
                                                    </span>
                                                )}
                                            </NavLink>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </nav>

            <div className="mt-6 space-y-2 border-t border-[var(--border-color)] pt-4">
                <NavLink to="/settings" className={navLinkClass}>
                    <Settings className="h-5 w-5" />
                    <span>Settings</span>
                </NavLink>
                <button
                    type="button"
                    onClick={() => setIsProjectModalOpen(true)}
                    className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-[var(--text-main)]"
                >
                    <Icon name="folderKanban" className="h-5 w-5" />
                    <span>Manage Projects</span>
                </button>
                <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-[var(--text-main)]"
                >
                    <LogOut className="h-5 w-5" />
                    <span className="truncate">Logout ({user?.email})</span>
                </button>
                {user?.role === 'admin' && (
                    <div className="pt-2 text-center">
                        <Link to="/admin/dashboard" className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] hover:text-[var(--text-main)]">
                            Admin Console
                        </Link>
                    </div>
                )}
                <div className="rounded-2xl border border-[var(--border-color)] bg-black/10 px-4 py-3 text-xs text-[var(--text-muted)]">
                    <div className="mb-1 uppercase tracking-[0.2em]">Mode</div>
                    <div className="text-[var(--text-main)]">{config.cheapMode ? 'Cheap local-first routing' : 'Flexible provider routing'}</div>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
