
export enum DocType {
    CHARACTER = 'Character',
    FACTION = 'Faction',
    LOCATION = 'Location',
    EVENT = 'Event',
    ITEM = 'Item',
    DOCUMENT = 'Document',
    LANGUAGE = 'Language',
    LANGUAGE_DOC = 'Language_Doc',
    ORGANIZATION = 'Organization'
}

export interface LoreEntity {
    id: string;
    projectId: string;
    name: string;
    doc_type: DocType;
    content: string;
    metadata: any;
    canonState?: LoreCanonState;
    parentId?: string;
    tags?: string[];
    notes?: string;
    relatedAssets?: string[];
    createdAt: Date;
    updatedAt: Date;
    history?: LoreVersion[];
}

export interface LoreVersion {
    content: string;
    metadata: any;
    updatedAt: Date;
    reason: string;
}

export interface Character extends LoreEntity {
    doc_type: DocType.CHARACTER;
    // Metadata includes specific character fields dynamically
}

export interface Asset {
    id: string;
    projectId: string;
    base64: string;
    promptConfig: PromptConfig;
    createdAt: Date;
    updatedAt?: Date;
    relatedLore?: string[];
    frames?: string[]; // For animation
    soundscapeLayers?: SoundscapeLayer[];
    npcDetails?: NpcDetails;
    modelUrl?: string; // For 3D models
    imageProviderId?: string;
    imageWorkflowProfile?: ImageWorkflowProfile;
    imageModelLabel?: string;
    sourceReferenceAssetIds?: string[];
}

export interface PromptConfig {
    prompt: string;
    provider?: string;
    theme?: string;
    artStyles?: string[];
    aspectRatio?: AspectRatio;
    assetType?: AssetType;
    negativePrompt?: string;
    numberOfImages?: number;
    characterFraming?: CharacterFraming;
    gender?: string;
    races?: string[];
    classes?: string[];
    genres?: string[];
    stylesAndMoods?: string[];
    features?: string[];
    backgrounds?: string[];
    lightingStyles?: string[];
    artistStyles?: string[];
    sceneDescription?: string;
    evolutionChain?: boolean;
    evolutionChainStages?: string[];
    modelComplexity?: ModelComplexity;
    frameCount?: number;
    backgroundPrompt?: string;
    realismLevels?: string[];
    shotAngles?: string[];
    age?: string;
    bodyType?: string;
}

export type AssetType = 'character' | 'npc' | 'item' | 'environment' | 'icon' | 'creature' | 'vehicle' | 'spell-effect' | 'prop' | 'monster' | 'location' | 'animation' | 'soundscape' | 'video' | '3d-model';
export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type CharacterFraming = 'Full Body' | 'Bust/Portrait' | 'Headshot' | 'Action Pose' | 'Concept Sheet';
export type LightingStyle = 'Soft light' | 'Harsh light' | 'Dramatic lighting' | 'Cinematic lighting' | 'Natural light' | 'Neon lighting';
export type ArtStyle = string;
export type ModelComplexity = 'realistic' | 'cartoon' | 'sculpture';

export interface NpcDetails {
    name: string;
    backstory: string;
    secret: string;
    personality: string;
}

export interface SoundscapeLayer {
    layerName: string;
    description: string;
    audioBase64?: string;
}

export interface Project {
    id: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
    ownerId: string;
    collaborators?: Record<string, Permissions>;
    parentProjectId?: string;
    realmDescription?: string;
}

export enum Permissions {
    VIEW = 'view',
    EDIT = 'edit'
}

export interface ScribeData {
    projectId?: string;
    scenes: Scene[];
    manuscripts?: Manuscript[];
}

export interface Scene {
    id: string;
    title: string;
    timestamp: string;
    mainCharacterId: string;
    perspectives: Record<string, string>; // characterId -> content
    status?: OutlineStatus;
    summary?: string;
    notes?: string;
    povCharacterId?: string;
    label?: string;
    content?: string; // For backward compatibility if used as Section
}

export type OutlineStatus = 'todo' | 'draft' | 'revised' | 'done';

export interface Manuscript {
    id: string;
    projectId: string;
    title: string;
    chapters: Chapter[];
    storylines?: Storyline[];
    createdAt: Date;
    updatedAt: Date;
}

export interface Chapter {
    id: string;
    title: string;
    content: string;
    order: number;
    status?: OutlineStatus;
    sections?: Section[];
    summary?: string;
    label?: string;
    notes?: string;
}

export interface Section {
    id: string;
    title: string;
    content: string;
    order: number;
    status?: OutlineStatus;
    summary?: string;
    label?: string;
}

export interface Storyline {
    id: string;
    title: string;
    color: string;
    events: StorylineEvent[];
}

export interface StorylineEvent {
    id: string;
    title: string;
    description: string;
    chapterId: string;
    order: number;
}

export interface SymbiontData {
    projectId: string;
    chatHistory: SymbiontMessage[];
    styleProfile?: UserStyleProfile;
}

export interface SymbiontMessage {
    role: 'user' | 'model' | 'system';
    content: string;
    citations?: CitationRef[];
    usage?: UsageRecord;
}

export interface UserStyleProfile {
    writingStyle: string;
    commonThemes: string[];
    keyVocabulary: string[];
    analyzedAt: Date;
    freshness?: 'fresh' | 'stale';
    sourceProviderId?: string;
    sourceModelId?: string;
}

export interface AppConfig {
    id: string;
    primaryColor: string;
    themeMode?: 'light' | 'dark';
    fontFamily?: 'sans' | 'serif' | 'mono' | 'atelier';
    borderRadius?: 'none' | 'sm' | 'md' | 'lg';
    brandName?: BrandName;
    brandTheme?: BrandTheme;
    featureFlags: {
        chaosEngine: boolean;
        rodin3d: boolean;
        publicSharing: boolean;
        monetization: boolean;
    };
    experimentalFeatures?: {
        communityHub: boolean;
        monetizationHub: boolean;
        advancedGenerators: boolean;
    };
    aiProvider?: AiProvider;
    ttsProvider?: TtsProvider;
    localLlmConfig?: LocalLlmConfig;
    imageProvider?: ImageProvider;
    localImageConfig?: LocalImageProviderConfig;
    providers?: AiProviderDefinition[];
    routingPolicies?: ProviderRoutingPolicy[];
    cheapMode?: boolean;
    privacy?: {
        warnOnBrowserKeyStorage: boolean;
    };
    localModelSettings?: {
        selectedModelId?: string;
        installedModelIds: string[];
        storageLimitGb: number;
        hardwareProfile?: HardwareProfile;
    };
}

export type AiProvider = 'local';
export type TtsProvider = 'browser';
export type ImageProvider = 'comfyui-local';
export type LocalLlmType = 'ollama' | 'kobold';
export type LoreCanonState = 'draft' | 'canon' | 'deprecated' | 'conflicted';
export type AiCapability = 'chat' | 'structured_text' | 'deep_analysis' | 'image_generation' | 'image_edit' | 'tts' | 'live_audio' | 'embedding_or_rerank';
export type AiAdapterType = 'external-local' | 'openai-compatible' | 'custom-rest' | 'embedded-llama';
export type AiAuthMode = 'api-key' | 'bearer' | 'none';
export type ImageWorkflowProfile = 'character_portrait' | 'character_sheet' | 'environment' | 'img2img_variation';
export type AiFeatureKey =
    | 'symbiont_chat'
    | 'style_analysis'
    | 'inspiration'
    | 'story_import'
    | 'lore_linking'
    | 'manuscript_continue'
    | 'manuscript_edit'
    | 'plot_tree'
    | 'storyline_extract'
    | 'deep_analysis';

export interface LocalLlmConfig {
    endpoint: string;
    modelName: string;
    type: LocalLlmType;
}

export interface LocalImageProviderConfig {
    enabled: boolean;
    endpoint: string;
    defaultWorkflow: ImageWorkflowProfile;
    modelLabel: string;
    workflowProfiles: ImageWorkflowProfile[];
}

export interface AiProviderCredentialRef {
    type: 'env' | 'inline' | 'desktop-secret';
    value: string;
    key?: string;
}

export interface CustomRestAdapterMapping {
    promptPath: string;
    systemInstructionPath?: string;
    messagesPath?: string;
    responseTextPath: string;
}

export interface ModelDescriptor {
    id: string;
    providerId: string;
    capabilities: AiCapability[];
    contextWindow?: number;
    locality: 'cloud' | 'external-local' | 'embedded-local';
    pricing?: {
        inputPer1k?: number;
        outputPer1k?: number;
        imagePerCall?: number;
    };
    recommendedUseCases?: string[];
}

export interface AiProviderDefinition {
    id: string;
    name: string;
    adapterType: AiAdapterType;
    endpoint?: string;
    authMode: AiAuthMode;
    credentialRef?: AiProviderCredentialRef;
    capabilities: AiCapability[];
    enabled: boolean;
    isBuiltIn?: boolean;
    models?: ModelDescriptor[];
    customMapping?: CustomRestAdapterMapping;
}

export interface ProviderRoutingPolicy {
    featureKey: AiFeatureKey;
    preferredProviderIds?: string[];
    preferredLocalModelIds?: string[];
    fallbackProviderIds?: string[];
    maxInputChars: number;
    maxOutputTokens: number;
    allowCloud: boolean;
    cacheable: boolean;
    requiresExplicitConfirmation: boolean;
    allowedCapabilities: AiCapability[];
}

export interface ProviderHealthStatus {
    providerId: string;
    ok: boolean;
    message: string;
    checkedAt: Date;
}

export interface UsageRecord {
    id: string;
    timestamp: Date;
    feature: AiFeatureKey | string;
    provider: string;
    model: string;
    cacheHit: boolean;
    latencyMs: number;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCost: number;
    success: boolean;
    error?: string;
}

export interface CitationRef {
    sourceType: 'lore' | 'scene' | 'fragment' | 'asset';
    sourceId: string;
    label: string;
    snippet: string;
}

export interface LocalModelManifest {
    id: string;
    family: string;
    fileName: string;
    quantization: string;
    minRamGb: number;
    minVramGb?: number;
    diskSizeGb: number;
    recommendedTasks: AiFeatureKey[];
    summary: string;
    recommendedProfile?: 'lightweight_chat' | 'long_form_rewrite' | 'structured_extraction' | 'offline_privacy';
    download?: {
        url: string;
        sha256?: string;
    };
}

export interface LocalModelInstallRecord {
    id: string;
    status: 'queued' | 'installed';
    fileName?: string;
    installedPath?: string;
    updatedAt?: string;
    source?: 'browser' | 'desktop';
}

export interface HardwareProfile {
    os: string;
    arch: string;
    ramGb: number;
    gpuPresent: boolean;
    vramGb?: number;
    accelerationBackends: string[];
}

export interface ImpactReportReference {
    id: string;
    label: string;
}

export interface ImpactReport {
    affectedScenes: ImpactReportReference[];
    affectedFragments: ImpactReportReference[];
    affectedPlots: ImpactReportReference[];
    affectedAssets: ImpactReportReference[];
    conflictRisk: 'low' | 'medium' | 'high';
    summary: string;
}

export interface AiResponseEnvelope {
    text: string;
    citations?: CitationRef[];
    usage?: UsageRecord;
    providerId?: string;
    modelId?: string;
    cached?: boolean;
}

export type ManuscriptAssistAction = 'continue' | 'rewrite_selection' | 'suggest_next_beat' | 'ask_muse' | 'expand_outline';

export interface ManuscriptAssistContext {
    manuscriptId?: string;
    chapterId?: string;
    sectionId?: string;
    currentText: string;
    selectedText?: string;
    nearbySummaries?: string[];
    mentionedLoreIds?: string[];
    includeMuseContext?: boolean;
}

export interface ManuscriptAssistState {
    collapsed: boolean;
    x: number;
    y: number;
    lastAction?: ManuscriptAssistAction;
}

export interface AiCacheEntry {
    key: string;
    response: AiResponseEnvelope;
    createdAt: Date;
}

export interface AssetForgeOptions {
  id: string;
  genres: string[];
  classes: string[];
  races: string[];
  backgrounds: string[];
  stylesAndMoods: string[];
  features: string[];
  characterFraming: string[];
  lightingStyles: string[];
  aspectRatios: string[];
}

export interface StoryBible {
  id: string;
  name: string;
  description: string;
  lore: Omit<LoreEntity, 'projectId' | 'createdAt' | 'updatedAt'>[];
  scribeData?: ScribeData;
  plots?: Omit<Plot, 'projectId' | 'createdAt' | 'updatedAt'>[];
}

export interface Plot {
    id: string;
    projectId: string;
    name: string;
    root: PlotNode;
    createdAt: Date;
    updatedAt: Date;
}

export interface PlotNode {
    id: string;
    text: string;
    children: PlotNode[];
}

export interface HelpContentData {
  id: string;
  title: string;
  content: string;
}

export interface User {
    id: string;
    email: string;
    password?: string;
    role: 'admin' | 'user';
    isActive: boolean;
    createdAt: Date;
}

export type BrandName = 'Archivane';
export type PrimaryWorkspaceId = 'studio' | 'codex' | 'scribe' | 'fragments' | 'figments' | 'observatory';
export type NavSection = 'core' | 'observatory' | 'settings';
export type AppIconId = 'archivane-mark' | 'studio' | 'codex' | 'scribe' | 'fragments' | 'figments' | 'workspace-observatory' | 'muse-sigil';

export interface BrandTheme {
    name: BrandName;
    tone: 'mythic-atelier' | 'mythic-glass';
    palette: {
        obsidian: string;
        ink: string;
        bone: string;
        copper: string;
        verdigris: string;
        ember: string;
    };
    fonts: {
        display: string;
        body: string;
        mono: string;
    };
}

export interface SidebarLinkConfig {
    id: string;
    title: string;
    path: string;
    icon: string;
    section: NavSection;
    workspace?: PrimaryWorkspaceId;
    group?: 'analysis' | 'simulation' | 'generators' | 'maps_graphs';
    badge?: 'experimental' | 'local' | 'cloud' | 'offline' | 'needs_setup' | 'unavailable';
}

export interface LayoutConfig {
    id: string;
    dashboardCards: DashboardCardConfig[];
    sidebarLinks: SidebarLinkConfig[];
    pinnedToolIds?: string[];
    studioCards?: DashboardCardConfig[];
    productLabels?: Partial<Record<'oracle' | 'symbiont' | 'assetForge' | 'dashboard', string>>;
}

export interface DashboardCardConfig {
    id: string;
    title: string;
    description: string;
    icon: string;
    to?: string;
    type?: 'action' | 'widget';
    action?: string;
    size?: CardSize;
    category?: 'continue' | 'summary' | 'workspace' | 'observatory' | 'utility';
}

export type CardSize = 'small' | 'wide' | 'large';

export interface CommandPaletteItem {
    id: string;
    label: string;
    route?: string;
    action?: 'open-projects' | 'open-settings' | 'toggle-muse' | 'quick-capture';
    keywords: string[];
    category: 'workspace' | 'observatory' | 'project' | 'action' | 'search';
}

export type GeneratorAvailability = 'available' | 'needs_setup' | 'unsupported' | 'disabled';

export interface GeneratorAvailabilityMeta {
    availability: GeneratorAvailability;
    availabilityReason?: string;
    badges?: Array<'local' | 'offline' | 'needs_setup' | 'experimental' | 'unavailable'>;
}

export interface Task {
    id: string;
    name: string;
    status: TaskStatus;
    createdAt: Date;
    completedAt?: Date;
    error?: string;
}

export type TaskStatus = 'running' | 'completed' | 'error';

export interface Timeline {
    id?: number;
    projectId: string;
    name: string;
    description: string;
    events: TimelineEvent[];
    groups: TimelineGroup[];
    createdAt?: Date;
    updatedAt?: Date;
}

export interface TimelineEvent {
    id: string;
    content: string;
    start: number;
    end?: number;
    group?: number;
    title?: string;
}

export interface TimelineGroup {
    id: number;
    content: string;
}

export interface WorldEvent {
    year: number;
    event: string;
    affected_entities: string[];
}

export interface GraphNode {
    id: string;
    name: string;
    type: DocType;
}

export interface GraphLink {
    source: string;
    target: string;
    relationship: string;
    sentiment: 'Positive' | 'Negative' | 'Neutral';
}

export type DungeonAlgorithm = 'Digger' | 'Uniform' | 'Rogue' | 'Cellular';
export interface DungeonData {
    layout: number[][];
    rooms: { x: number, y: number, width: number, height: number }[];
}

export type LanguageGenre = 'Fantasy' | 'Sci-Fi' | 'Horror';
export type LanguageComplexity = 'Simple' | 'Intermediate' | 'Advanced';
export type LanguagePhoneticStyle = 'Melodic' | 'Guttural' | 'Eerie' | 'Synthetic' | 'Alien';
export type ScriptType = 'Alphabetic' | 'Syllabic' | 'Logographic' | 'Runes' | 'Glyphs';
export type ScriptStyle = 'Angular' | 'Flowing' | 'Jagged' | 'Minimalist' | 'Ornate';
export type WritingDirection = 'Left-to-Right' | 'Right-to-Left' | 'Top-to-Bottom';

export interface LanguageProfile {
    name: string;
    description: string;
    soundDescription: string;
    samplePhrase: { phrase: string; translation: string; ipaTranscription: string };
    phonology: {
        consonants: { ipa: string; example: string }[];
        vowels: { ipa: string; example: string }[];
        syllableStructure: string;
    };
    grammar: {
        wordOrder: string;
        morphology: string;
        summary: string;
    };
    writingSystem?: {
        name: string;
        type: string;
        style: string;
        direction: string;
        glyphs: { ipa: string; svg: string }[];
    };
    vocabulary: { word: string; translation: string; pronunciation: string; ipaTranscription?: string }[];
}

export type NameType = 'Character' | 'Place' | 'Faction' | 'Tavern' | 'Item' | 'Ship';
export type CharacterRace = 'Human' | 'Elf' | 'Dwarf' | 'Orc' | 'Vampire' | 'Cyborg' | 'Automaton' | 'Cultist';
export type PrebuiltVoice = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type GameSystem = 'D&D 5e' | 'Pathfinder 2e' | 'Generic';

export interface Statblock {
    id?: string;
    projectId?: string;
    name: string;
    gameSystem: GameSystem;
    stats: any;
}

export interface RollTable {
    id: string;
    projectId?: string;
    name: string;
    description: string;
    entries: RollTableEntry[];
    createdAt?: Date;
    updatedAt?: Date;
}

export interface RollTableEntry {
    weight: number;
    value: string;
}

export interface SentimentParagraph {
    text: string;
    sentiment: number;
}
export interface DialogueScanResult {
    is_in_character: boolean;
    reasoning: string;
    suggested_rewrite?: string;
}
export interface ConsequenceTrigger {
    id: string;
    immediate: ConsequenceNode;
    shortTerm: ConsequenceNode;
    longTerm: ConsequenceNode;
}
export interface ConsequenceNode {
    description: string;
    children: ConsequenceNode[];
}
export interface AbandonedThread {
    thread: string;
    origin_scene_title: string;
    suggestion: string;
}
export interface ForeshadowingPattern {
    setup: { text: string; scene_title: string };
    payoff_suggestion: string;
}
export interface SubtextAnalysisReport {
    unspoken_tensions: { description: string; evidence: string; scene_title: string; involved_characters: string[] }[];
    hidden_layers: { layer_type: string; description: string; evidence: { text_quote: string; scene_title: string }[] }[];
    subconscious_themes: { theme: string; description: string; recurring_motifs: string[] }[];
}
export interface CulturalGenome {
    belief_systems: { name: string; type: string; description: string; historical_conflicts: string[] }[];
    social_taboos: { taboo: string; reasoning: string }[];
    ritual_calendar: { name: string; timing: string; function: string }[];
    slang_and_idioms: { expression: string; meaning: string; worldview_relevance: string }[];
}
export interface AntagonistJournalData {
    journal_entries: { event_summary: string; private_thoughts: string; scene_id_reference: string }[];
    empathy_test: { title: string; argument: string };
}
export interface EconomicOverview {
    trade_routes: { route: string; goods: string[]; importance: string }[];
    resource_scarcity: { resource: string; scarcity_level: string; notes: string }[];
    wealth_distribution: string;
    economic_errors: string[];
}
export interface QuestEconomy {
    estimated_cost: string;
    cost_breakdown: { category: string; cost: string; details: string }[];
    funding_suggestions: string[];
}
export interface WarImpact {
    civilian_life_impact: string;
    supply_chain_impacts: string[];
    price_changes: { item: string; change: string; reason: string }[];
}

export interface MetaArcData {
    threads: PlotThread[];
    events: PlotEventNode[];
}
export interface PlotThread {
    id: string;
    name: string;
    color: string;
}
export interface PlotEventNode {
    id: string;
    scene_title: string;
    description: string;
    threads: string[];
    is_convergence_point: boolean;
    is_dangling_thread_end: boolean;
    x?: number;
    y?: number;
}
export interface FamilyTreeData {
    id: string;
    projectId: string;
    nodes: FamilyTreeNode[];
}
export interface FamilyTreeNode {
    id: string;
    firstName: string;
    surnameNow?: string;
    surnameAtBirth?: string;
    gender: 'male' | 'female' | 'other' | 'unknown';
    birthDate?: string;
    deathDate?: string;
    imageUrl?: string;
    biography?: string;
    parentIds: string[];
    partnerIds: string[];
    childrenIds: string[];
}
export interface DiplomacyWebData {
    nodes: { id: string; name: string; type: string }[];
    links: { source: string; target: string; status: string; description: string; sentiment_score: number }[];
}
export interface OrgChartData {
    nodes: { id: string; name: string; title: string }[];
    links: { source: string; target: string }[];
}
export interface MapScene {
    id: string;
    projectId: string;
    name: string;
    width: number;
    height: number;
    layers: MapLayer[];
    createdAt: Date;
    updatedAt: Date;
}
export interface MapLayer {
    id: string;
    name: string;
    objects: MapObject[];
    isVisible: boolean;
}
export interface MapObject {
    id: string;
    name: string;
    src: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    isAiGenerated?: boolean;
}
export interface StarMapData {
    systems: StarSystem[];
    trade_routes: { source_system_id: string; target_system_id: string }[];
    factions: { id: string; name: string; color: string }[];
    sector_name: string;
}
export interface StarSystem {
    id: string;
    name: string;
    x: number;
    y: number;
    faction_id: string;
    description: string;
    stars: Star[];
    planets: StellarBody[];
}
export interface Star {
    id: string;
    name: string;
    spectral_class: SpectralClass;
    mass: number;
    radius: number;
    luminosity: number;
}
export interface StellarBody {
    id: string;
    name: string;
    type: StellarBodyType;
    description: string;
    orbital_period_days: number;
    radius: number;
    gravity: number;
    atmosphere_type: AtmosphereType;
    has_surface_water: boolean;
    has_rings: boolean;
    moons?: StellarBody[];
}
export type SpectralClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M' | 'L' | 'T' | 'Y' | 'D' | 'NS' | 'BH';
export type StellarBodyType = 'Terrestrial' | 'Gas Giant' | 'Ice Giant' | 'Dwarf Planet' | 'Asteroid Belt' | 'Moon';
export type AtmosphereType = 'Breathable' | 'Toxic' | 'None' | 'Corrosive' | 'High Pressure';

export interface StoryAnalysisResult {
    lore: AnalyzedLoreEntity[];
}
export interface AnalyzedLoreEntity {
    name: string;
    doc_type: string;
    content: string;
    metadata: any;
}
export interface WorldGenerationResult {
    worldName: string;
    overview: string;
    geography: string;
    history: string;
    culture: string;
    factions: string[];
    technology: string;
}
export interface SearchResult {
    id: string;
    name: string;
    type: string;
    path: string;
}
export interface UserTask {
    id: string;
    projectId: string;
    title: string;
    completed: boolean;
    createdAt: Date;
}

export interface Fragment {
    id: string;
    projectId: string;
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    content: string;
    type: 'note' | 'image';
    mediaId?: string;
    mediaType?: string;
    color: string;
    backgroundColor: string;
    textColor: string;
    opacity: number;
    isCollapsed: boolean;
    isArchived?: boolean;
    zIndex: number;
    groupId?: string;
    relatedLoreIds?: string[];
    createdAt: Date;
    updatedAt: Date;
}

export interface FragmentGroup {
    id: string;
    projectId: string;
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    color: string;
    backgroundColor: string;
    titleColor: string;
    opacity: number;
    isCollapsed: boolean;
    isArchived?: boolean;
    zIndex: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface FragmentConnection {
    id: string;
    projectId: string;
    fromId: string;
    toId: string;
    style: 'solid' | 'dashed' | 'dotted';
    color?: string;
}

export interface FragmentDivider {
    id: string;
    projectId: string;
    orientation: 'horizontal' | 'vertical';
    position: number;
    label: string;
    color: string;
    zIndex: number;
    isArchived?: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface LayerData {
    id: string;
    name: string;
    isVisible: boolean;
    opacity: number;
    lines: LineData[];
    filters: any[];
    filterValues: any;
}

export interface LineData {
    tool: 'brush' | 'eraser' | 'move';
    points: number[];
    color: string;
    size: number;
    opacity: number;
}

export interface Calendar {
    id: string;
    projectId: string;
    name: string;
    description: string;
    properties: CalendarProperties;
    createdAt: Date;
    updatedAt: Date;
}

export interface CalendarProperties {
    eras: Era[];
    months: MonthDefinition[];
    week: {
        dayNames: string[];
    };
    moons: Moon[];
    seasons: Season[];
}

export interface Era {
    id: string;
    name: string;
    abbreviation: string;
    startYear: number;
    yearLength: number;
    countBackwards: boolean;
}

export interface MonthDefinition {
    id: string;
    name: string;
    length: number;
}

export interface Moon {
    id: string;
    name: string;
    cycle: number;
}

export interface Season {
    id: string;
    name: string;
    startDate: { month: number; day: number };
}

export interface AdminAsset {
    id: string;
    name: string;
    base64: string;
    createdAt: Date;
}

export interface PublicAssetCollection {
    id: string;
    theme: string;
    categories: Record<string, PublicAsset[]>;
}

export interface PublicAsset {
    name: string;
    url: string;
}

export interface AuditLog {
    id: string;
    timestamp: Date;
    action: string;
    adminUser: string;
    details: string;
    targetId?: string;
}

export interface ModerationItem {
    id: string;
    type: string;
    contentSummary: string;
    submittedBy: string;
    submittedAt: Date;
    status: 'pending' | 'approved' | 'rejected';
    imageUrl?: string;
}

export interface Page {
    id: string;
    title: string;
    slug: string;
    content: string;
    status: 'draft' | 'published';
    createdAt: Date;
    updatedAt: Date;
}

export interface ProjectSnapshot {
    project: Project;
    lore: LoreEntity[];
    assets: Asset[];
    timelines: Timeline[];
    plots: Plot[];
    scribeData: ScribeData | null;
    symbiontData: SymbiontData | null;
    fragments?: {
        notes: Fragment[];
        groups: FragmentGroup[];
        connections: FragmentConnection[];
        dividers: FragmentDivider[];
    };
}

export interface LoreConflict {
    summary: string;
    severity: 'low' | 'medium' | 'high';
    entityIds: string[];
    rationale: string;
    suggestedResolution?: string;
}
export interface EvolvedLore {
    content: string;
    metadata?: any;
    canonState?: LoreCanonState;
    rationale?: string;
}
export interface SoundEffectGenre {
    // Placeholder
}
export interface SoundEffectType {
    // Placeholder
}
export interface SoundEffectProfile {
    // Placeholder
}
export interface ChaosSeverity {
    // Placeholder
}
export interface ChaosEvent {
    title: string;
    description: string;
    impacts: { entity_id: string; entity_name: string; impact_description: string }[];
}

export interface TutorialStep {
  elementId: string;
  title: string;
  content: string;
  action: 'navigate' | 'click' | 'type' | 'query';
  actionDetail?: string;
  waitFor?: string;
}

export interface CharacterAttribute {
    id: string;
    key: string;
    value: string;
}

export interface ProjectArchive {
    format: 'project-arcane-vault';
    version: number;
    exportedAt: string;
    source: 'browser' | 'desktop';
    snapshot: ProjectSnapshot;
}
export interface TraitSection {
    id: string;
    name: string;
    items: TraitListItem[];
}
export interface TraitListItem {
    id: string;
    text: string;
}
export interface CharacterStat {
    id: string;
    name: string;
    value: string | number;
}
export interface LoreNode extends LoreEntity {
    children: LoreNode[];
}
export interface IndexCard {
    id: string;
    title: string;
    content: string;
}
