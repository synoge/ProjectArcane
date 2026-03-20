import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useProject } from './hooks/useProject';
import ProjectManager from './components/ProjectManager';
import TaskRunner from './components/TaskRunner';
import SymbiontSidebar from './components/SymbiontSidebar';
import AppTopBar from './components/AppTopBar';
import { useSymbiont } from './hooks/useSymbiont';
import { useConfig } from './context/ConfigContext';
import { useAuth } from './hooks/useAuth';
import ProtectedRoute from './components/ProtectedRoute';
import AdminProtectedRoute from './components/AdminProtectedRoute';
import { useTutorial } from './hooks/useTutorial';

const Sidebar = lazy(() => import('./components/Sidebar'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const WebOfIntrigue = lazy(() => import('./pages/WebOfIntrigue'));
const LivingWorldSimulator = lazy(() => import('./pages/LivingWorldSimulator'));
const Generators = lazy(() => import('./pages/Generators'));
const TheScribe = lazy(() => import('./pages/TheScribe'));
const Codex = lazy(() => import('./pages/Codex'));
const AssetForge = lazy(() => import('./pages/AssetForge'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const CommunityHub = lazy(() => import('./pages/CommunityHub'));
const Monetization = lazy(() => import('./pages/Monetization'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const GeneratorPage = lazy(() => import('./components/GeneratorPage'));
const AdventureScribe = lazy(() => import('./components/AdventureScribe'));
const ScribesDesk = lazy(() => import('./components/ScribesDesk'));
const CharacterBiographer = lazy(() => import('./components/CharacterBiographer'));
const DungeonGenerator = lazy(() => import('./components/DungeonGenerator'));
const LanguageGenerator = lazy(() => import('./components/LanguageGenerator'));
const SoundEffectsGenerator = lazy(() => import('./components/SoundEffectsGenerator'));
const InteractiveMap = lazy(() => import('./components/InteractiveMap'));
const TimelineViewer = lazy(() => import('./components/TimelineViewer'));
const ChaosEngine = lazy(() => import('./components/ChaosEngine'));
const SubtextArchaeologist = lazy(() => import('./components/SubtextArchaeologist'));
const CulturalGenomeBuilder = lazy(() => import('./components/CulturalGenomeBuilder'));
const AntagonistJournal = lazy(() => import('./components/AntagonistJournal'));
const EconomicSimulator = lazy(() => import('./components/EconomicSimulator'));
const MetaArcVisualizer = lazy(() => import('./pages/MetaArcVisualizer'));
const Fragments = lazy(() => import('./pages/Fragments'));
const StatblockGenerator = lazy(() => import('./components/StatblockGenerator'));
const RollTableGenerator = lazy(() => import('./components/RollTableGenerator'));
const FamilyTreeVisualizer = lazy(() => import('./pages/FamilyTreeVisualizer'));
const DiplomacyWebVisualizer = lazy(() => import('./pages/DiplomacyWebVisualizer'));
const OrgChartVisualizer = lazy(() => import('./pages/OrgChartVisualizer'));
const StarMapForge = lazy(() => import('./pages/StarMapForge'));
const Rodin3dGenerator = lazy(() => import('./components/Rodin3dGenerator'));
const TutorialOverlay = lazy(() => import('./components/TutorialOverlay'));
const NewProjectTutorialModal = lazy(() => import('./components/NewProjectTutorialModal'));
const GenesisEngine = lazy(() => import('./components/GenesisEngine'));
const DynamicPage = lazy(() => import('./components/DynamicPage'));
const AssetEditor = lazy(() => import('./pages/AssetEditor'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Settings = lazy(() => import('./pages/Settings'));

const loadingFallback = (
    <div className="flex h-screen w-full items-center justify-center bg-black">
        <div className="text-white">Loading...</div>
    </div>
);

const shellSidebarFallback = (
    <aside className="flex w-[290px] flex-col border-r border-[var(--border-color)] bg-[var(--bg-panel)]/95 p-5">
        <div className="h-16 rounded-3xl border border-[var(--border-color)] bg-white/5" />
        <div className="mt-6 space-y-3">
            <div className="h-12 rounded-2xl bg-white/5" />
            <div className="h-12 rounded-2xl bg-white/5" />
            <div className="h-12 rounded-2xl bg-white/5" />
        </div>
    </aside>
);

const routeFallback = (
    <div className="h-full p-8">
        <div className="mb-6 h-10 w-56 rounded-2xl bg-white/5" />
        <div className="mb-4 h-6 w-80 rounded-xl bg-white/5" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="h-40 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-panel)]/70" />
            <div className="h-40 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-panel)]/70" />
            <div className="h-40 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-panel)]/70" />
        </div>
    </div>
);

const generatorPages = [
    { path: 'adventure-scribe', title: 'Adventure Scribe', description: 'Generate multi-step quest outlines grounded in your world lore.', Component: AdventureScribe, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'scribes-desk', title: 'Scribe\'s Desk', description: 'Write in-world artifacts like letters or journals in a character\'s voice.', Component: ScribesDesk, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'character-biographer', title: 'Character Biographer', description: 'Create detailed and compelling biographies for your characters.', Component: CharacterBiographer, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'dungeon-generator', title: 'Dungeon Generator', description: 'Generate VTT-ready dungeon maps from a seed.', Component: DungeonGenerator, experimental: false, aiMode: 'none' as const, availabilityLabel: 'Procedural tool' },
    { path: 'language-generator', title: 'Language & Name Generator', description: 'Construct a unique language from scratch and generate consistent names.', Component: LanguageGenerator, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'sound-effects', title: 'Sound Effects Designer', description: 'Design layered sound effect recipes and ambient concepts.', Component: SoundEffectsGenerator, experimental: true, aiMode: 'hybrid' as const, availabilityLabel: 'Experimental local workflow' },
    { path: 'starmap-forge', title: 'StarMap Forge', description: 'Generate interactive 2D stellar maps for your sci-fi worlds.', Component: StarMapForge, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'interactive-map', title: 'Interactive Map', description: 'A full-featured, layer-based map builder with an asset library.', Component: InteractiveMap, experimental: false, aiMode: 'image' as const, availabilityLabel: 'Local image model' },
    { path: 'timeline-viewer', title: 'Timeline Viewer', description: 'Generate and visualize a sequence of historical events for your world.', Component: TimelineViewer, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'subtext-archaeologist', title: 'Subtext Archaeologist', description: 'Analyze your writing for unspoken tensions, hidden themes, and subtext.', Component: SubtextArchaeologist, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'cultural-genome-builder', title: 'Cultural Genome Builder', description: 'Generate belief systems, taboos, rituals, and slang.', Component: CulturalGenomeBuilder, experimental: true, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'antagonist-journal', title: 'Antagonist\'s Journal', description: 'Generate a private journal from your villain\'s perspective.', Component: AntagonistJournal, experimental: true, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'economic-simulator', title: 'Economic Simulator', description: 'Model trade routes, scarcity, and war impacts.', Component: EconomicSimulator, experimental: true, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'statblock-generator', title: 'Statblock Generator', description: 'Create and manage TTRPG statblocks.', Component: StatblockGenerator, experimental: true, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'roll-table-generator', title: 'Roll Table Generator', description: 'Build sortable and rollable tables for random generation.', Component: RollTableGenerator, experimental: true, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'genesis-engine', title: 'Genesis Engine', description: 'Generate an entire world based on a single character, location, or idea.', Component: GenesisEngine, experimental: false, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'calendar', title: 'Calendar Weaver', description: 'Design custom calendars with unique eras and cycles.', Component: Calendar, experimental: false, aiMode: 'none' as const, availabilityLabel: 'Manual tool' },
    { path: 'chaos-engine', title: 'Chaos Engine', description: 'Inject random disruptive events into your world.', Component: ChaosEngine, experimental: true, requiresFlag: 'chaosEngine' as const, aiMode: 'text' as const, availabilityLabel: 'Local text model' },
    { path: 'rodin-3d', title: 'Rodin 3D Modeler', description: 'Generate 3D models from text prompts.', Component: Rodin3dGenerator, experimental: true, requiresFlag: 'rodin3d' as const, aiMode: 'none' as const, availabilityLabel: 'Unsupported in desktop build' },
];

const MainApp: React.FC = () => {
    const { projects, currentProject, isLoading } = useProject();
    const { isSidebarOpen } = useSymbiont();
    const { startTutorial } = useTutorial();
    const location = useLocation();
    const [showTutorialModal, setShowTutorialModal] = useState(false);
    const { config } = useConfig();

    useEffect(() => {
        if (projects.length === 1 && currentProject?.id === projects[0].id) {
            const timeSinceCreation = Date.now() - new Date(projects[0].createdAt).getTime();
            if (timeSinceCreation < 5000) {
                setShowTutorialModal(true);
            }
        }
    }, [projects, currentProject]);

    const availableGeneratorPages = useMemo(() => (
        generatorPages.filter(page => {
            if (page.requiresFlag && !config.featureFlags[page.requiresFlag]) {
                return false;
            }
            return config.experimentalFeatures?.advancedGenerators ? true : !page.experimental;
        })
    ), [config]);

    useEffect(() => {
        if (!location.pathname.startsWith('/dashboard')) {
            localStorage.setItem('archivane-last-route', location.pathname);
        }
    }, [location.pathname]);

    useEffect(() => {
        const preload = () => {
            void import('./pages/Dashboard');
            void import('./pages/Codex');
            void import('./pages/TheScribe');
            void import('./pages/AssetForge');
            void import('./pages/Fragments');
            void import('./pages/Settings');
            void import('./pages/Generators');
        };

        if ('requestIdleCallback' in window) {
            const idleId = (window as Window & { requestIdleCallback: (callback: IdleRequestCallback) => number; cancelIdleCallback: (handle: number) => void; }).requestIdleCallback(() => preload());
            return () => (window as Window & { cancelIdleCallback: (handle: number) => void; }).cancelIdleCallback(idleId);
        }

        const timeoutId = window.setTimeout(preload, 250);
        return () => window.clearTimeout(timeoutId);
    }, []);

    if (isLoading) {
        return loadingFallback;
    }

    if (!currentProject) {
        return <ProjectManager isOpen={true} onClose={() => {}} />;
    }

    return (
        <div className="flex h-screen bg-[var(--bg-app)] text-[var(--text-main)]">
            <Suspense fallback={shellSidebarFallback}>
                <Sidebar />
            </Suspense>
            <ProjectManager />
            {showTutorialModal && <NewProjectTutorialModal onStart={() => { setShowTutorialModal(false); startTutorial(); }} onClose={() => setShowTutorialModal(false)} />}
            <div className={`flex min-w-0 flex-1 flex-col transition-all duration-300 ${isSidebarOpen ? 'mr-96' : 'mr-0'}`}>
                <AppTopBar />
                <main className="flex-1 overflow-y-auto">
                    <Suspense fallback={routeFallback}>
                        <Routes>
                            <Route path="/dashboard" element={<Dashboard />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="/scribe" element={<TheScribe />} />
                            <Route path="/scribe/:tab" element={<TheScribe />} />
                            <Route path="/forge" element={<AssetForge />} />
                            <Route path="/codex" element={<Codex />} />
                            <Route path="/fragments" element={<Fragments />} />
                            <Route path="/oracle/web" element={<WebOfIntrigue />} />
                            <Route path="/oracle/simulator" element={<LivingWorldSimulator />} />
                            <Route path="/oracle/generators" element={<Generators />} />
                            <Route path="/oracle/meta-arc" element={<MetaArcVisualizer />} />
                            <Route path="/oracle/family-tree" element={<FamilyTreeVisualizer />} />
                            <Route path="/oracle/diplomacy-web" element={<DiplomacyWebVisualizer />} />
                            <Route path="/oracle/org-chart" element={<OrgChartVisualizer />} />
                            <Route path="/asset-editor" element={<AssetEditor />} />
                            <Route path="/p/:slug" element={<DynamicPage />} />
                            {config.featureFlags.publicSharing && config.experimentalFeatures?.communityHub && <Route path="/community" element={<CommunityHub />} />}
                            {config.featureFlags.monetization && config.experimentalFeatures?.monetizationHub && <Route path="/monetization" element={<Monetization />} />}
                            {availableGeneratorPages.map((page) => (
                                <Route
                                    key={page.path}
                                    path={`/oracle/generators/${page.path}`}
                                    element={
                                        <GeneratorPage title={page.title} description={page.description} aiMode={page.aiMode} availabilityLabel={page.availabilityLabel}>
                                            <page.Component />
                                        </GeneratorPage>
                                    }
                                />
                            ))}
                            <Route path="*" element={<Navigate to="/dashboard" />} />
                        </Routes>
                    </Suspense>
                </main>
            </div>
            <SymbiontSidebar />
            <TaskRunner />
            <TutorialOverlay />
        </div>
    );
};

const App: React.FC = () => {
    const { isLoading: isAuthLoading } = useAuth();

    if (isAuthLoading) {
        return loadingFallback;
    }

    return (
        <HashRouter>
            <Suspense fallback={loadingFallback}>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/admin/login" element={<AdminLogin />} />
                    <Route
                        path="/admin/dashboard"
                        element={
                            <AdminProtectedRoute>
                                <AdminDashboard />
                            </AdminProtectedRoute>
                        }
                    />
                    <Route
                        path="/*"
                        element={
                            <ProtectedRoute>
                                <MainApp />
                            </ProtectedRoute>
                        }
                    />
                </Routes>
            </Suspense>
        </HashRouter>
    );
};

export default App;
