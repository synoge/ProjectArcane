import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Image as ImageIcon, Layers3, PenSquare, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '../hooks/useProject';
import { useSymbiont } from '../hooks/useSymbiont';
import { worldRepository } from '../services/repositories/worldRepository';
import { aiStateRepository } from '../services/repositories/aiStateRepository';
import { dbService } from '../services/dbService';
import { getPinnedLinks, PRODUCT_LANGUAGE } from '../services/brand';
import { normalizeLayoutConfig } from '../services/layoutDefaults';
import { Asset, Fragment, LayoutConfig, LoreEntity, Scene, UsageRecord } from '../types';
import { Icon } from '../components/Icon';

type StudioState = {
    lore: LoreEntity[];
    assets: Asset[];
    scenes: Scene[];
    fragments: Fragment[];
    usage: UsageRecord[];
    layout: LayoutConfig;
};

const EMPTY_LAYOUT = normalizeLayoutConfig(undefined);

const studioIcons: Record<string, React.ReactNode> = {
    lore: <BookOpen className="h-5 w-5 text-[var(--color-accent)]" />,
    scribe: <PenSquare className="h-5 w-5 text-[var(--color-accent-secondary)]" />,
    fragments: <Layers3 className="h-5 w-5 text-[var(--atelier-ember)]" />,
    assets: <ImageIcon className="h-5 w-5 text-[var(--color-accent)]" />,
};

const StudioCard: React.FC<{
    title: string;
    subtitle: string;
    stat?: string;
    onClick?: () => void;
    icon?: React.ReactNode;
    accent?: string;
}> = ({ title, subtitle, stat, onClick, icon, accent }) => (
    <button
        type="button"
        onClick={onClick}
        className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-5 text-left shadow-[0_18px_40px_rgba(0,0,0,0.16)] transition-transform hover:-translate-y-0.5"
    >
        <div className="mb-3 flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-black/10">
                {icon}
            </div>
            {stat && <div className="text-2xl font-semibold" style={{ color: accent || 'var(--text-main)' }}>{stat}</div>}
        </div>
        <div className="font-[var(--font-display)] text-3xl leading-none text-[var(--text-main)]">{title}</div>
        <div className="mt-2 text-sm text-[var(--text-muted)]">{subtitle}</div>
    </button>
);

const Dashboard: React.FC = () => {
    const { currentProject } = useProject();
    const { toggleSidebar } = useSymbiont();
    const navigate = useNavigate();
    const [state, setState] = useState<StudioState>({
        lore: [],
        assets: [],
        scenes: [],
        fragments: [],
        usage: [],
        layout: EMPTY_LAYOUT,
    });

    useEffect(() => {
        if (!currentProject) {
            return;
        }

        Promise.all([
            worldRepository.getLore(currentProject.id),
            worldRepository.getAssets(currentProject.id),
            worldRepository.getScribeData(currentProject.id),
            worldRepository.getFragments(currentProject.id),
            aiStateRepository.getUsageRecords(20),
            dbService.getLayoutConfig(),
        ]).then(([lore, assets, scribeData, fragmentData, usage, layout]) => {
            setState({
                lore,
                assets,
                scenes: scribeData?.scenes || [],
                fragments: fragmentData.notes,
                usage,
                layout: normalizeLayoutConfig(layout),
            });
        });
    }, [currentProject]);

    const pinnedLinks = useMemo(() => getPinnedLinks(state.layout), [state.layout]);
    const canonCount = state.lore.filter(entry => entry.canonState === 'canon').length;
    const conflictCount = state.lore.filter(entry => entry.canonState === 'conflicted').length;
    const draftCount = state.lore.filter(entry => !entry.canonState || entry.canonState === 'draft').length;
    const recentLore = useMemo(
        () => [...state.lore].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4),
        [state.lore]
    );
    const recentAssets = useMemo(
        () => [...state.assets].sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()).slice(0, 4),
        [state.assets]
    );
    const lastRoute = localStorage.getItem('archivane-last-route') || '/codex';
    const usageTotal = state.usage.reduce((sum, record) => sum + (record.estimatedCost || 0), 0);
    const usageLatest = state.usage[0];

    return (
        <div className="min-h-full bg-[radial-gradient(circle_at_top_left,rgba(124,130,255,0.2),transparent_28%),radial-gradient(circle_at_top_right,rgba(93,216,255,0.16),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent_30%)] px-8 py-8">
            <div className="mx-auto max-w-7xl">
                <header className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
                    <div className="rounded-[30px] border border-[var(--border-color)] bg-[var(--bg-panel)]/90 p-8 shadow-[0_24px_60px_rgba(0,0,0,0.2)]">
                        <div className="mb-4 flex items-center gap-3 text-[var(--color-accent)]">
                            <Compass className="h-5 w-5" />
                            <span className="text-xs uppercase tracking-[0.3em]">Studio</span>
                        </div>
                        <h1 className="font-[var(--font-display)] text-6xl leading-none text-[var(--text-main)]">Archivane</h1>
                        <p className="mt-4 max-w-2xl text-lg text-[var(--text-muted)]">
                            The project landing room for codex work, prose, fragments, figments, and grounded local-first AI.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <button onClick={() => navigate(lastRoute)} className="rounded-2xl border border-[var(--color-accent)]/35 bg-[linear-gradient(135deg,rgba(124,130,255,0.82),rgba(93,216,255,0.46))] px-5 py-3 font-semibold text-white hover:brightness-110">
                                Continue Where You Left Off
                            </button>
                            <button onClick={() => navigate('/codex')} className="rounded-2xl border border-[var(--border-color)] bg-black/10 px-5 py-3 text-[var(--text-main)] hover:bg-white/5">
                                Open Codex
                            </button>
                            <button onClick={toggleSidebar} className="rounded-2xl border border-[var(--border-color)] bg-black/10 px-5 py-3 text-[var(--text-main)] hover:bg-white/5">
                                Open {PRODUCT_LANGUAGE.symbiont}
                            </button>
                        </div>
                    </div>

                    <div className="grid gap-4">
                        <StudioCard
                            title="Canon"
                            subtitle={`${canonCount} accepted entries, ${conflictCount} conflicts, ${draftCount} drafts awaiting resolution.`}
                            stat={`${canonCount}`}
                            icon={studioIcons.lore}
                            accent="var(--color-accent)"
                            onClick={() => navigate('/codex')}
                        />
                        <StudioCard
                            title="AI Budget"
                            subtitle={usageLatest ? `${usageLatest.provider} / ${usageLatest.model}` : 'No AI activity yet.'}
                            stat={`$${usageTotal.toFixed(2)}`}
                            icon={<Sparkles className="h-5 w-5 text-[var(--color-accent-secondary)]" />}
                            accent="var(--color-accent-secondary)"
                            onClick={() => navigate('/settings')}
                        />
                    </div>
                </header>

                <section className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <StudioCard title="Codex" subtitle="Canon states, lore links, and conflict review." stat={`${state.lore.length}`} icon={studioIcons.lore} accent="var(--color-accent)" onClick={() => navigate('/codex')} />
                    <StudioCard title="Scribe" subtitle="Scenes, manuscripts, and active chapter flow." stat={`${state.scenes.length}`} icon={studioIcons.scribe} accent="var(--color-accent-secondary)" onClick={() => navigate('/scribe')} />
                    <StudioCard title="Fragments" subtitle="Capture boards, loose notes, and board-to-codex moves." stat={`${state.fragments.length}`} icon={studioIcons.fragments} accent="var(--atelier-ember)" onClick={() => navigate('/fragments')} />
                    <StudioCard title="Figments" subtitle="Visual outputs, references, and project asset memory." stat={`${state.assets.length}`} icon={studioIcons.assets} accent="var(--color-accent)" onClick={() => navigate('/forge')} />
                </section>

                <section className="mb-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                    <div className="rounded-[28px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-6">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Recent Work</div>
                                <div className="font-[var(--font-display)] text-4xl text-[var(--text-main)]">Latest material</div>
                            </div>
                            <button onClick={() => navigate('/codex')} className="text-sm text-[var(--color-accent)] hover:text-[var(--text-main)]">View all</button>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                            {recentLore.map(entry => (
                                <button key={entry.id} type="button" onClick={() => navigate('/codex')} className="rounded-2xl border border-[var(--border-color)] bg-black/10 px-4 py-4 text-left hover:bg-white/5">
                                    <div className="mb-1 flex items-center justify-between gap-3">
                                        <div className="truncate font-semibold text-[var(--text-main)]">{entry.name}</div>
                                        <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">{entry.canonState || 'draft'}</span>
                                    </div>
                                    <div className="line-clamp-2 text-sm text-[var(--text-muted)]">{entry.content}</div>
                                </button>
                            ))}
                            {recentLore.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-color)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">No lore entries yet.</div>}
                        </div>
                    </div>

                    <div className="rounded-[28px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-6">
                        <div className="mb-4">
                            <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Pinned Tools</div>
                            <div className="font-[var(--font-display)] text-4xl text-[var(--text-main)]">Fast routes</div>
                        </div>
                        <div className="space-y-3">
                            {pinnedLinks.map(link => (
                                <button
                                    key={link.id}
                                    type="button"
                                    onClick={() => navigate(link.path)}
                                    className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-color)] bg-black/10 px-4 py-4 text-left hover:bg-white/5"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-black/20 text-[var(--color-accent)]">
                                            <Icon name={link.icon} className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <div className="font-medium text-[var(--text-main)]">{link.title}</div>
                                            <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">{link.section}</div>
                                        </div>
                                    </div>
                                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                                </button>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                    <div className="rounded-[28px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-6">
                        <div className="mb-4">
                            <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Recent Figments</div>
                            <div className="font-[var(--font-display)] text-4xl text-[var(--text-main)]">Asset outputs</div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {recentAssets.map(asset => (
                                <button key={asset.id} type="button" onClick={() => navigate('/forge')} className="aspect-square overflow-hidden rounded-2xl border border-[var(--border-color)] bg-black/10">
                                    <img
                                        src={asset.base64.startsWith('http') ? asset.base64 : `data:image/png;base64,${asset.base64}`}
                                        alt={asset.promptConfig.prompt}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            ))}
                            {recentAssets.length === 0 && <div className="col-span-2 rounded-2xl border border-dashed border-[var(--border-color)] px-4 py-10 text-center text-sm text-[var(--text-muted)]">No figments generated yet.</div>}
                        </div>
                    </div>

                    <div className="rounded-[28px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-6">
                        <div className="mb-4">
                            <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">Usage and Signals</div>
                            <div className="font-[var(--font-display)] text-4xl text-[var(--text-main)]">Routing snapshot</div>
                        </div>
                        <div className="space-y-3">
                            {state.usage.slice(0, 6).map(record => (
                                <div key={record.id} className="grid grid-cols-[1.1fr_1fr_auto] items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-black/10 px-4 py-3">
                                    <div>
                                        <div className="font-medium text-[var(--text-main)]">{record.feature}</div>
                                        <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">{record.provider}</div>
                                    </div>
                                    <div className="text-sm text-[var(--text-muted)]">{record.model}</div>
                                    <div className={`text-xs uppercase tracking-[0.2em] ${record.success ? 'text-emerald-400' : 'text-[var(--atelier-ember)]'}`}>
                                        {record.cacheHit ? 'cache' : 'live'}
                                    </div>
                                </div>
                            ))}
                            {state.usage.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-color)] px-4 py-10 text-center text-sm text-[var(--text-muted)]">No AI usage recorded yet.</div>}
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default Dashboard;
