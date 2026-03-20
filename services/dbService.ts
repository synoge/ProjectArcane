
import { Character, DocType, LoreEntity, Asset, Timeline, LoreVersion, Plot, SymbiontData, Project, ProjectSnapshot, ScribeData, Scene, StoryAnalysisResult, AnalyzedLoreEntity, UserTask, Statblock, RollTable, SearchResult, Permissions, FamilyTreeData, MapScene, StarMapData, AdminAsset, AppConfig, StoryBible, PublicAssetCollection, HelpContentData, User, AssetForgeOptions, AuditLog, ModerationItem, LayoutConfig, Page, Fragment, FragmentGroup, FragmentConnection, FragmentDivider, Calendar, AiCacheEntry, UsageRecord } from '../types';
import { createDefaultAppConfig } from './appConfigDefaults';
import { createDefaultLayoutConfig, normalizeLayoutConfig } from './layoutDefaults';

const DB_NAME = 'ProjectChimeraDB';
const DB_VERSION = 25; // Incremented DB version for AI cache/usage support
const LORE_STORE = 'lore';
const PROJECT_STORE = 'projects';
const SCRIBE_STORE = 'scribe';
const ASSET_STORE = 'assets';
const TIMELINE_STORE = 'timelines';
const PLOT_STORE = 'plots';
const SYMBIONT_STORE = 'symbiontStore';
const USER_TASK_STORE = 'userTasks';
const STATBLOCK_STORE = 'statblocks';
const ROLL_TABLE_STORE = 'rollTables';
const USER_STORE = 'users';
const FAMILY_TREE_STORE = 'familyTrees';
const MAP_STORE = 'maps';
const STAR_MAP_STORE = 'starMaps';
const ADMIN_ASSETS_STORE = 'admin_assets';
const APP_CONFIG_STORE = 'app_config';
const STORY_BIBLE_STORE = 'story_bibles';
const PUBLIC_ASSETS_STORE = 'public_assets';
const HELP_CONTENT_STORE = 'help_content';
const AUDIT_LOG_STORE = 'audit_logs';
const MODERATION_QUEUE_STORE = 'moderation_queue';
const LAYOUT_CONFIG_STORE = 'layout_config';
const PAGES_STORE = 'pages';
const FRAGMENTS_STORE = 'fragments';
const FRAGMENT_GROUPS_STORE = 'fragment_groups';
const FRAGMENT_CONNECTIONS_STORE = 'fragment_connections';
const FRAGMENT_ASSETS_STORE = 'fragment_assets';
const FRAGMENT_DIVIDERS_STORE = 'fragment_dividers';
const CALENDAR_STORE = 'calendars';
const AI_USAGE_STORE = 'ai_usage';
const AI_CACHE_STORE = 'ai_cache';

const SEED_HELP_CONTENT: HelpContentData[] = [
    { id: 'DASHBOARD', title: 'Dashboard Help', content: `<h4>What it is:</h4><p>The Dashboard is your project's command center. It gives you a high-level overview and provides quick access to all the major tools in Project Chimera.</p><h4>How to use it:</h4><ul><li><strong>Project Overview:</strong> See at-a-glance stats for your total lore entries, generated assets, and forked Echo Realms.</li><li><strong>Quick Actions:</strong> Jump directly into the three main creative hubs: The Scribe (writing), Asset Forge (visuals), and Symbiont AI (brainstorming).</li><li><strong>Tools & AI Oracles:</strong> Navigate to any of the specialized tools for analysis, simulation, and content generation.</li></ul><h4>How it connects:</h4><p>The Dashboard is your main entry point. The stats it displays are pulled directly from the data you create in other sections like the Codex and the Asset Forge.</p>` },
    { id: 'SCRIBE', title: 'The Scribe Help', content: `<h4>What it is:</h4><p>The Scribe is your AI-enhanced writing environment. It's designed for both long-form writing and interactive brainstorming with an AI that understands your world.</p><h4>How to use it:</h4><ul><li><strong>Author's Co-Pilot:</strong> Ask questions about your own lore in the chat sidebar. The AI uses your Codex as its single source of truth to provide lore-consistent answers.</li><li><strong>Multi-POV Writing:</strong> Write scenes from multiple character perspectives side-by-side. The AI can even generate how another character would experience the same event, including "memory disagreements".</li><li><strong>Advanced Tools (per scene):</strong> Use the tools on each scene card to analyze emotional pacing (Heatmap), check for out-of-character dialogue (Dialogue Scan), or generate an alternative version of your scene (Shadow Draft).</li><li><strong>Consequence Engine:</strong> Mark key decisions in your scenes as "Triggers" to have the AI generate a tree of potential consequences. Use the header buttons to find unresolved "Abandoned Threads" or "Foreshadowing" opportunities across your entire project.</li></ul><h4>How it connects:</h4><p>The Scribe is the narrative heart of your project. It reads from the <strong>Codex</strong> for context. The plots you create here can be viewed in the <strong>Plot Weaver</strong>. Its content is analyzed by the <strong>Meta-Arc Visualizer</strong>, <strong>Subtext Archaeologist</strong>, and <strong>Antagonist's Journal</strong>.</p>` },
    { id: 'ASSET_FORGE', title: 'Asset Forge Help', content: `<h4>What it is:</h4><p>The Asset Forge is a powerful multi-modal AI generation tool for creating visuals and audio for your world.</p><h4>How to use it:</h4><ul><li><strong>Generate Assets:</strong> Use the settings panel to construct a detailed prompt. You can create character portraits, environments, items, animations, and even ambient soundscapes.</li><li><strong>Edit Images:</strong> Click any generated asset to open the preview modal, where you can use the "Edit with Nano Banana" feature to modify it with a text prompt.</li><li><strong>Evolution Chains:</strong> Generate a character or location at different life/era stages (e.g., Child, Adult, Elder) with a single click.</li><li><strong>Style Transfer & Character Lock:</strong> Use any image as a "Style Reference" to maintain a consistent look. "Lock" a character to generate new images of them in different poses or scenes while preserving their features.</li><li><strong>Mood Board Compositor:</strong> Select multiple assets to create a mood board, then write a prompt to have the AI blend them into a single, unified scene.</li><li><strong>Asset Possession:</strong> Click the "Possess" button on any generated NPC to start a chat with them in The Scribe, where the AI will role-play as that character.</li>
            </ul><h4>How it connects:</h4><p>Assets are stored in your project's library. They can be linked to lore entries in the <strong>Codex</strong> to provide visual references.</p>` },
    { id: 'CODEX', title: 'Codex Help', content: `<h4>What it is:</h4><p>The Codex is your project's single source of truth. It's a database of all your established characters, factions, and locations.</p><h4>How to use it:</h4><ul><li><strong>Browse Lore:</strong> View all your created lore, organized by type.</li><li><strong>Import Story:</strong> Upload a text file of your story or notes. The AI will read it, identify all key entities, and automatically populate your Codex with new, detailed lore entries.</li><li><strong>Evolve Lore:</strong> Use the "Evolve" button on any entry to have the AI rewrite its content based on a scenario you provide (e.g., "This faction wins the war"). All previous versions are saved in a history.</li><li><strong>Scan for Conflicts:</strong> Have the AI read your entire Codex and flag any logical or narrative inconsistencies it finds.</li></ul><h4>How it connects:</h4><p>The Codex is the foundational layer of your world. Its content is used as the primary context for almost all other AI tools, including <strong>The Scribe</strong>, <strong>Web of Intrigue</strong>, the <strong>Living World Simulator</strong>, and many of the <strong>Generators</strong>.</p>` },
    { id: 'WEB_OF_INTRIGUE', title: 'Web of Intrigue Help', content: `<h4>What it is:</h4><p>The Web of Intrigue is an AI-powered analysis tool that visualizes the complex web of relationships between your lore entities.</p><h4>How to use it:</h4><ol><li>Click the "Analyze & Generate Graph" button.</li><li>The AI will read your entire <strong>Codex</strong> and infer the relationships (e.g., "Ally of," "Enemy of," "Protects") between characters, factions, and locations.</li><li>An interactive graph is generated. Click and drag nodes to rearrange them. Click on a node to highlight its direct connections and view its details in a side panel.</li></ol><h4>How it connects:</h4><p>This tool is a direct visual representation of the narrative and political connections defined in your <strong>Codex</strong>. A well-detailed Codex results in a richer, more insightful graph.</p>` },
    { id: 'META_ARC_VISUALIZER', title: 'Meta-Arc Visualizer Help', content: `<h4>What it is:</h4><p>The Meta-Arc Visualizer is a high-level plot analysis tool. It reads all of your scenes from The Scribe and generates an interactive graph of your story's structure.</p><h4>How to use it:</h4><ul><li>Click "Analyze Plot". The AI identifies all major plotlines (main plots, subplots, character arcs) and renders them as colored threads.</li><li>The visualization shows scenes as nodes. The AI connects scenes that share a common plot thread.</li><li>The visualizer automatically highlights key "Convergence Points" where plotlines intersect, and flags "Dangling Threads" (in red) that are never resolved.</li><li>Hover over any event node to see its details. You can drag nodes and pan/zoom the canvas.</li></ul><h4>How it connects:</h4><p>This tool reads its data directly from the scenes you write in <strong>The Scribe</strong>. The more you write, the more detailed and insightful your plot visualization will be.</p>` },
    { id: 'LIVING_WORLD', title: 'Living World Simulator Help', content: `<h4>What it is:</h4><p>The Living World Simulator is a generative AI engine that predicts how your world might evolve over time in response to a major event.</p><h4>How to use it:</h4><ol><li>Define a high-level "Simulation Event" in the text box (e.g., "A magical plague sweeps the land.").</li><li>Click "Run Simulation".</li><li>The AI will use all the lore from your <strong>Codex</strong> to generate a chronological log of consequences, showing how your characters and factions would likely react over several years.</li></ol><h4>How it connects:</h4><p>The simulator's predictions are entirely dependent on the motivations, goals, and relationships you've established in your <strong>Codex</strong>. A detailed Codex leads to a more realistic and surprising simulation.</p>` },
    { id: 'GENERATORS', title: 'Generator Hub Help', content: `<h4>What it is:</h4><p>The Generator Hub is a collection of specialized, single-purpose AI tools designed to create specific types of content for your world.</p><h4>How to use it:</h4><p>Click on any card to navigate to that tool's dedicated page. Each generator has its own unique interface and controls tailored to its function.</p><h4>How it connects:</h4><p>Many generators (like the Adventure Scribe or Antagonist's Journal) use your <strong>Codex</strong> and <strong>Scribe</strong> documents for context to ensure their outputs are thematically consistent with your world.</p>` },
    { id: 'PLOT_WEAVER', title: 'Plot Weaver Help', content: `<h4>What it is:</h4><p>The Plot Weaver is a visualization tool for viewing the branching narratives you can create with the AI Co-Pilot.</p><h4>How to use it:</h4><ol><li>Go to <strong>The Scribe</strong> and interact with the Author's Co-Pilot.</li><li>Find an AI response that you'd like to turn into a branching plot. A button will appear on the message.</li><li>Clicking this button uses the AI to generate a "choose-your-own-adventure" style tree from that starting point, which is then saved.</li><li>Return here to view all your saved plot trees in an organized, nested format.</li></ol><h4>How it connects:</h4><p>This tool is purely for visualizing data created in <strong>The Scribe</strong>. All plot generation happens there.</p>` },
    { id: 'FAMILY_TREE_VISUALIZER', title: 'Family Tree Visualizer Help', content: `<h4>What it is:</h4><p>The Family Tree Visualizer is a full-featured editor for creating and managing genealogical webs for your characters. It supports both manual creation and AI-powered generation.</p><h4>How to use it:</h4><ul><li><strong>Generate with AI:</strong> Use the "Generate with AI" button to have the AI analyze your Character lore and create a starting point.</li><li><strong>Manual Editing:</strong> Use the editor panel on the left to manage details. When no one is selected, you can add a new person. When someone is selected, you can edit their details and add relatives.</li><li><strong>Navigation:</strong> Use the toolbar on the canvas to zoom in, out, and reset the view. Click and drag the background to pan.</li><li><strong>Saving:</strong> Changes are saved automatically, but you can use the Save icon for an immediate save.</li></ul><h4>How it connects:</h4><p>The AI generation reads from your <strong>Codex</strong>. The more detailed your character backstories, the more accurate the initial tree will be. All manual changes are saved to your project.</p>` },
    { id: 'DIPLOMACY_WEB', title: 'Diplomacy Web Visualizer Help', content: `<h4>What it is:</h4><p>The Diplomacy Web visualizes the political relationships between the Factions and Organizations in your world.</p><h4>How to use it:</h4><ol><li>Detail the relationships, alliances, and conflicts between your factions in their Codex entries.</li><li>Click the "Analyze Diplomacy" button.</li><li>The AI will generate an interactive graph where link colors represent the diplomatic status (e.g., Allied, At War).</li><li>Hover over links to see a description of the relationship.</li></ol><h4>How it connects:</h4><p>This tool reads directly from your <strong>Codex</strong> entries for Factions and Organizations. The richer the political detail in your lore, the more accurate the web.</p>` },
    { id: 'ORG_CHART', title: 'Organizational Chart Help', content: `<h4>What it is:</h4><p>The Organizational Chart visualizer maps the internal hierarchy of a specific faction or organization.</p><h4>How to use it:</h4><ol><li>Select a Faction or Organization from the dropdown. Ensure its lore entry and related Character entries mention roles, titles, and reporting structures.</li><li>Click the "Generate Chart" button.</li><li>The AI will generate a hierarchical tree showing who reports to whom within that group.</li></ol><h4>How it connects:</h4><p>This tool is highly dependent on detailed lore in your <strong>Codex</strong>. It analyzes the selected organization and all characters to infer the command structure.</p>` },
];

const HELP_CONTENT_OVERRIDES: Record<string, Partial<HelpContentData>> = {
    DASHBOARD: {
        title: 'Studio Help',
        content: `<h4>What it is:</h4><p>Studio is Archivane's landing room. It surfaces project health, canon state, recent work, pinned tools, and AI activity without forcing you through every subsystem first.</p><h4>How to use it:</h4><ul><li><strong>Continue:</strong> Jump back into the last workspace you touched.</li><li><strong>Canon Pulse:</strong> Review accepted canon, drafts, and conflicts before you change lore.</li><li><strong>Pinned Tools:</strong> Keep your core routes to Codex, Scribe, Fragments, Figments, and Observatory in one place.</li></ul><h4>How it connects:</h4><p>Studio reads live project data from Codex, The Scribe, Fragments, Figments, and AI usage tracking.</p>`,
    },
    SCRIBE: {
        content: `<h4>What it is:</h4><p>The Scribe is Archivane's long-form writing workspace. It keeps scenes, manuscripts, and lore-aware drafting in one place.</p><h4>How to use it:</h4><ul><li><strong>Scene Cards:</strong> Track scene state and move between chapters quickly.</li><li><strong>Manuscript:</strong> Draft chapters and sections with grounded AI help.</li><li><strong>Muse:</strong> Use the right-hand assistant to brainstorm with citations from your project.</li></ul><h4>How it connects:</h4><p>The Scribe reads from the Codex, pushes ideas into Plot Weaver, and can send material into Fragments.</p>`,
    },
    ASSET_FORGE: {
        title: 'Figments Help',
        content: `<h4>What it is:</h4><p>Figments is Archivane's visual workshop for concept art, references, and project-linked assets.</p><h4>How to use it:</h4><ul><li><strong>Generate:</strong> Build image prompts from project lore and generate new visual work.</li><li><strong>Reference Packs:</strong> Use reference images, mood boards, and locked character prompts to keep style continuity.</li><li><strong>Link Back:</strong> Attach outputs to codex entries so visuals stay grounded in canon.</li></ul><h4>How it connects:</h4><p>Figments stores assets in the project library and feeds those references back into Codex and Scribe.</p>`,
    },
    CODEX: {
        content: `<h4>What it is:</h4><p>Codex is Archivane's source of truth. It holds lore entities, canon state, history, linked assets, and conflict review.</p><h4>How to use it:</h4><ul><li><strong>Canon States:</strong> Mark entries as draft, canon, deprecated, or conflicted.</li><li><strong>Impact Review:</strong> Check what scenes, fragments, plots, and assets a change will touch before saving.</li><li><strong>Import and Scan:</strong> Pull in external writing, extract lore, and scan for contradictions.</li></ul><h4>How it connects:</h4><p>Codex grounds AI responses across the product and gives Scribe, Fragments, and Observatory their world context.</p>`,
    },
    GENERATORS: {
        title: 'Observatory Help',
        content: `<h4>What it is:</h4><p>Observatory is the advanced tool wing of Archivane. It groups analysis, simulation, generators, and map or graph tools without treating them as the core identity of the product.</p><h4>How to use it:</h4><p>Start from the grouped Observatory navigation to pick the right tool for analysis, simulation, generation, or mapping.</p><h4>How it connects:</h4><p>Most Observatory tools work best when your Codex and Scribe data are already in shape.</p>`,
    },
};

const SEED_ASSET_FORGE_OPTIONS: AssetForgeOptions = {
    id: 'asset_forge_options',
    genres: ['Fantasy', 'Sci-Fi', 'Steampunk', 'Cyberpunk', 'Post-Apocalyptic', 'Medieval', 'Modern', 'Futuristic', 'Urban Fantasy', 'High Fantasy', 'Dark Fantasy', 'Space Opera', 'Dieselpunk', 'Lovecraftian', 'Mythological', 'Superhero', 'Horror', 'Western', 'Pirate', 'Victorian', 'Ancient', 'Fairy Tale', 'Anime/Manga', 'Cartoon/Comic'],
    classes: ['Mage', 'Wizard', 'Sorcerer', 'Warrior', 'Knight', 'Paladin', 'Rogue', 'Thief', 'Assassin', 'Ranger', 'Archer', 'Hunter', 'Cleric', 'Priest', 'Healer', 'Bard', 'Minstrel', 'Druid', 'Shaman', 'Necromancer', 'Monk', 'Alchemist', 'Gunslinger', 'Engineer', 'Summoner', 'Beastmaster', 'Elementalist', 'Illusionist', 'Artificer', 'Psion'],
    races: ['Human', 'Elf', 'Dwarf', 'Orc', 'Goblin', 'Halfling', 'Gnome', 'Dragonborn', 'Tiefling', 'Angel', 'Demon', 'Undead', 'Werewolf', 'Fairy', 'Merfolk', 'Giant', 'Construct', 'Alien', 'Beastfolk', 'Hybrid'],
    backgrounds: ['Noble', 'Commoner', 'Outlaw', 'Merchant', 'Scholar', 'Explorer', 'Cultist', 'Gladiator', 'Pirate', 'Soldier', 'Spy', 'Inventor', 'Mystic', 'Hermit'],
    stylesAndMoods: ['Heroic', 'Villainous', 'Mysterious', 'Cute / Chibi', 'Grimdark', 'Whimsical', 'Epic', 'Tragic', 'Comedic', 'Stoic', 'Elegant', 'Savage', 'Ancient', 'Futuristic', 'Rustic', 'Ornate', 'Minimalist'],
    features: ['Steampunk', 'Cyberpunk', 'Mage', 'Knight', 'Assassin', 'Pirate', 'Vampire', 'Werewolf', 'Angel', 'Demon', 'Robot', 'Alien', 'Fairy', 'Samurai', 'Ninja', 'Gladiator', 'Gunslinger', 'Druid', 'Bard', 'Necromancer'],
    characterFraming: ['Full Body', 'Bust/Portrait', 'Headshot', 'Action Pose', 'Concept Sheet'],
    lightingStyles: ['Soft light', 'Harsh light', 'Dramatic lighting', 'Cinematic lighting', 'Natural light', 'Neon lighting'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'],
};

const placeholderSvg = (color: string) => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" fill="${color}"/></svg>`)}`;

const SEED_PUBLIC_ASSETS: PublicAssetCollection[] = [
    {
      id: 'Fantasy',
      theme: 'Fantasy',
      categories: {
        'Flooring': [
            { name: 'Cobblestone', url: placeholderSvg('#795548') },
            { name: 'Wooden Planks', url: placeholderSvg('#8d6e63') },
            { name: 'Dungeon Stone', url: placeholderSvg('#616161') },
            { name: 'Grass', url: placeholderSvg('#4caf50') },
        ],
        'Walls': [
            { name: 'Stone Wall', url: placeholderSvg('#9e9e9e') },
            { name: 'Wooden Wall', url: placeholderSvg('#a1887f') },
            { name: 'Cave Wall', url: placeholderSvg('#6d4c41') },
        ],
        'Props': [
            { name: 'Barrel', url: placeholderSvg('#795548') },
            { name: 'Crate', url: placeholderSvg('#a1887f') },
            { name: 'Table', url: placeholderSvg('#5d4037') },
            { name: 'Chair', url: placeholderSvg('#6d4c41') },
            { name: 'Chest', url: placeholderSvg('#bcaaa4') },
        ]
      }
    },
    {
        id: 'Sci-Fi',
        theme: 'Sci-Fi',
        categories: {
             'Flooring': [
                { name: 'Metal Grid', url: placeholderSvg('#90a4ae') },
                { name: 'Tech Hex', url: placeholderSvg('#546e7a') },
                { name: 'Ship Deck', url: placeholderSvg('#78909c') },
            ],
            'Walls': [
                { name: 'Bulkhead', url: placeholderSvg('#b0bec5') },
                { name: 'Corridor Wall', url: placeholderSvg('#607d8b') },
            ],
            'Props': [
                { name: 'Cryo Pod', url: placeholderSvg('#4fc3f7') },
                { name: 'Computer Terminal', url: placeholderSvg('#81c784') },
                { name: 'Sci-Fi Crate', url: placeholderSvg('#7986cb') },
                { name: 'Server Rack', url: placeholderSvg('#e0e0e0') },
            ]
        }
    }
];

const SEED_STORY_BIBLES: StoryBible[] = [
    {
      id: 'The Last Confession',
      name: 'The Last Confession',
      description: 'A sci-fi horror story about a priest investigating a murder in a world where everyone is immortal.',
      lore: [
        { id: 'char-kaelen', name: 'Father Kaelen', doc_type: DocType.CHARACTER, metadata: { title: 'Investigative Priest' }, content: "A priest of the anachronistic Church of the Final Word. In a world that has conquered death, his role has become largely ceremonial. He is thoughtful, weary, and possesses a sharp, analytical mind. He is reluctantly partnered with Detective Aris Thorne in the investigation of Dr. Elara Vance's death, which he believes was a murder, not an accident." },
        { id: 'char-aris', name: 'Detective Aris Thorne', doc_type: DocType.CHARACTER, metadata: { title: 'Cynical City Detective' }, content: "A cybernetically-enhanced detective for the Aethelburg Police Department. He is pragmatic, cynical, and trusts data more than people. He is assigned to work with Father Kaelen on the Vance case, a partnership he finds alternately frustrating and insightful. He harbors a deep suspicion of Alistair Finch and Vitae Corporation, believing they are hiding something about the incident." },
        { id: 'char-vance', name: 'Dr. Elara Vance', doc_type: DocType.CHARACTER, metadata: { title: 'Lead Researcher, Vitae Corp' }, content: "The brilliant and controversial mind behind the latest iteration of the Amrita Protocol. Her work pushed the boundaries of biological immortality, but she was known to be privately troubled by its ethical implications. Her death, ruled an accident, is the catalyst for the story." },
        { id: 'char-finch', name: 'Alistair Finch', doc_type: DocType.CHARACTER, metadata: { title: 'CEO, Vitae Corporation' }, content: "The charismatic and ruthless CEO of Vitae Corporation. He presents a public face of benevolence, but is fiercely protective of Vitae's secrets and its monopoly on immortality. He views Dr. Vance's death as a tragic but manageable corporate incident." },
        { id: 'fac-vitae', name: 'Vitae Corporation', doc_type: DocType.FACTION, metadata: { goal: 'To maintain control of immortality and guide human evolution.' }, content: "The monolithic corporation that holds the patent on the Amrita Protocol. Vitae controls the health and longevity of nearly every citizen. They operate with the authority of a world government, managing everything from healthcare to law enforcement in matters related to immortality." },
        { id: 'loc-aethelburg', name: 'Aethelburg', doc_type: DocType.LOCATION, metadata: { region: 'Vitae Prime Sector' }, content: "The gleaming capital city, a testament to Vitae's vision. A sterile, perfectly controlled metropolis of towering chrome spires, maglev transport tubes, and rooftop gardens. There are no cemeteries." },
        { id: 'doc-amrita', name: 'The Amrita Protocol', doc_type: DocType.DOCUMENT, metadata: {}, content: "The proprietary bio-nanite technology that grants functional immortality. It continuously repairs cellular degradation. The protocol requires a 'Vitae-Link' implant and regular, costly 'synchronization' sessions, ensuring Vitae's complete control over the population's longevity." },
      ],
      scribeData: {
        scenes: [
          { id: 'scene-1689022800000', title: 'The Anomaly in Spire 7', timestamp: 'Year 2342, Day 1', mainCharacterId: 'char-kaelen', perspectives: { 'char-kaelen': "The call came on the chime of the third hour. Thorne. His voice was always like static on a clean frequency. 'We have a cessation, Father. Spire Seven. Top floor.' A cessation. The sterile word for an event that no longer held terror for humanity." } },
          { id: 'scene-1689022900000', title: 'The Glass Room', timestamp: 'Year 2342, Day 1', mainCharacterId: 'char-aris', perspectives: { 
                'char-aris': "The lab was sterile, even for a Vitae facility. Dr. Vance lay on the floor, a single, dark stain on the pristine white. The official report said 'containment failure.' My cyber-optics scanned the room, flagging micro-fractures in the plasteel walls. Containment failures don't leave micro-fractures. They leave puddles.",
                'char-kaelen': "Thorne saw data points. I saw a desecration. A life, however long, had been ended here. The air hummed with machinery, a soulless dirge. 'They say her own experiment consumed her,' Thorne stated, his voice flat. But there was no sign of struggle, no chaos. Only a chilling, deliberate stillness."
            } },
          { id: 'scene-1689023000000', title: "The CEO's Tower", timestamp: 'Year 2342, Day 2', mainCharacterId: 'char-kaelen', perspectives: { 
                'char-kaelen': "Alistair Finch's office was a shrine to progress, overlooking the city he believed he had perfected. 'Dr. Vance was a pioneer,' he said, his voice a smooth, practiced balm. 'Pioneers sometimes face risks.' I studied the man, his perfect composure. He was not grieving a colleague; he was managing an asset."
            } }
        ]
      }
    },
    {
      id: "The Sundered Crown",
      name: "The Sundered Crown",
      description: "A high fantasy epic about a fractured kingdom, a lost heir, and an ancient evil reawakening.",
      lore: [
        { id: 'char-kaelen-f', name: 'Kaelen', doc_type: DocType.CHARACTER, metadata: { title: "Blacksmith's Son" }, content: "An unassuming but strong-willed young man from a small village, unaware of his hidden royal lineage. He is haunted by his father's cryptic last words and possesses an innate, untrained connection to the ancient magic of the land." },
        { id: 'char-lyra-f', name: 'Lyra', doc_type: DocType.CHARACTER, metadata: { title: 'Sorceress of the Weave' }, content: "A sharp-witted and powerful sorceress from a secretive order dedicated to maintaining the balance of magic. She is on a quest to find the heir of the old kingdom to prevent a catastrophic prophecy from coming to pass." },
        { id: 'char-malakor-f', name: 'Lord Malakor', doc_type: DocType.CHARACTER, metadata: { title: 'The Usurper King' }, content: "A charismatic and ruthless noble who seized the throne of Aethelgard through treachery. He is obsessed with unlocking the secrets of a forbidden, darker form of magic to cement his rule and expand his power." },
        { id: 'fac-iron-grasp', name: "Malakor's Iron Grasp", doc_type: DocType.FACTION, metadata: { goal: 'Consolidate power and eradicate old magic.' }, content: "The military and political regime established by Lord Malakor. They rule through fear and suppress any mention of the old royal family or the ancient magic they practiced." },
        { id: 'fac-silver-hand', name: 'The Silver Hand', doc_type: DocType.FACTION, metadata: { goal: 'Restore the rightful heir to the throne.' }, content: "A clandestine network of loyalists, spies, and former knights who remember the reign of the true king. They work from the shadows to undermine Malakor and find the lost heir." },
        { id: 'loc-aethelgard', name: 'Aethelgard', doc_type: DocType.LOCATION, metadata: { region: 'Central Kingdom' }, content: "The grand capital of Aethelgard, now under the iron fist of Lord Malakor. Its once-gleaming white towers are now adorned with his black iron banners." },
      ],
      scribeData: {
          scenes: []
      }
    }
];

interface StoreConfig {
    name: string;
    options: IDBObjectStoreParameters;
    indices?: {
        name: string;
        key: string | string[];
        options?: IDBIndexParameters;
    }[];
}

class DBService {
  private db: IDBDatabase | null = null;

  private sanitizeUser(user: User): User {
    const { password, ...safeUser } = user;
    return safeUser as User;
  }

  constructor() {
    this.initDB();
  }

  private initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.db) {
        resolve();
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(new Error("Failed to open database."));
      
      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        
        // Don't await this, let it run in the background
        this.seedInitialData();

        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        const storesToCreate: StoreConfig[] = [
            { name: PROJECT_STORE, options: { keyPath: 'id' } },
            { name: LORE_STORE, options: { keyPath: 'id' }, indices: [{ name: 'projectId', key: 'projectId', options: {} }] },
            { name: SCRIBE_STORE, options: { keyPath: 'projectId' } },
            { name: ASSET_STORE, options: { keyPath: 'id' }, indices: [{ name: 'projectId', key: 'projectId', options: {} }] },
            { name: TIMELINE_STORE, options: { keyPath: 'id', autoIncrement: true }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: PLOT_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: SYMBIONT_STORE, options: { keyPath: 'projectId' } },
            { name: USER_TASK_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: STATBLOCK_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: ROLL_TABLE_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: USER_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byEmail', key: 'email', options: { unique: true } }] },
            { name: FAMILY_TREE_STORE, options: { keyPath: 'id' } },
            { name: MAP_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: STAR_MAP_STORE, options: { keyPath: 'projectId' } },
            { name: ADMIN_ASSETS_STORE, options: { keyPath: 'id', autoIncrement: true } },
            { name: APP_CONFIG_STORE, options: { keyPath: 'id' } },
            { name: STORY_BIBLE_STORE, options: { keyPath: 'id' } },
            { name: PUBLIC_ASSETS_STORE, options: { keyPath: 'id' } },
            { name: HELP_CONTENT_STORE, options: { keyPath: 'id' } },
            { name: AUDIT_LOG_STORE, options: { keyPath: 'id' } },
            { name: MODERATION_QUEUE_STORE, options: { keyPath: 'id' } },
            { name: LAYOUT_CONFIG_STORE, options: { keyPath: 'id' } },
            { name: PAGES_STORE, options: { keyPath: 'id' }, indices: [{ name: 'bySlug', key: 'slug', options: { unique: true } }] },
            { name: FRAGMENTS_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: FRAGMENT_GROUPS_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: FRAGMENT_CONNECTIONS_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: FRAGMENT_ASSETS_STORE, options: { keyPath: 'id' } },
            { name: FRAGMENT_DIVIDERS_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: CALENDAR_STORE, options: { keyPath: 'id' }, indices: [{ name: 'byProjectId', key: 'projectId', options: {} }] },
            { name: AI_USAGE_STORE, options: { keyPath: 'id' } },
            { name: AI_CACHE_STORE, options: { keyPath: 'key' } },
        ];

        storesToCreate.forEach(s => {
            if (!db.objectStoreNames.contains(s.name)) {
                const store = db.createObjectStore(s.name, s.options);
                s.indices?.forEach(idx => store.createIndex(idx.name, idx.key, idx.options));
            }
        });

      };
    });
  }
  
   private async seedInitialData(): Promise<void> {
        if (!this.db) await this.initDB();
        
        const tx = this.db!.transaction([APP_CONFIG_STORE, STORY_BIBLE_STORE, PUBLIC_ASSETS_STORE, HELP_CONTENT_STORE, MODERATION_QUEUE_STORE, AUDIT_LOG_STORE, LAYOUT_CONFIG_STORE, USER_STORE, PAGES_STORE], 'readwrite');
        
        // Seed config
        const configStore = tx.objectStore(APP_CONFIG_STORE);
        const configReq = configStore.count('main_config');
        configReq.onsuccess = () => {
            if (configReq.result === 0) {
                configStore.add(createDefaultAppConfig());
            }
        };

        const assetForgeReq = configStore.count('asset_forge_options');
        assetForgeReq.onsuccess = () => {
            if (assetForgeReq.result === 0) {
                configStore.add(SEED_ASSET_FORGE_OPTIONS);
            }
        };

        // Seed story bibles
        const bibleStore = tx.objectStore(STORY_BIBLE_STORE);
        SEED_STORY_BIBLES.forEach(bible => {
            const req = bibleStore.get(bible.id);
            req.onsuccess = () => {
                if (!req.result) {
                    bibleStore.add(bible);
                } else {
                    // Always update the story bible on load to push fixes
                    bibleStore.put(bible);
                }
            };
        });

        // Seed public assets
        const assetsStore = tx.objectStore(PUBLIC_ASSETS_STORE);
        SEED_PUBLIC_ASSETS.forEach(assetCollection => {
             const req = assetsStore.get(assetCollection.id);
             req.onsuccess = () => {
                if (!req.result) {
                    assetsStore.add(assetCollection);
                }
            };
        });

        // Seed help content
        const helpStore = tx.objectStore(HELP_CONTENT_STORE);
        SEED_HELP_CONTENT.forEach(content => {
            const req = helpStore.get(content.id);
            req.onsuccess = () => {
                const mergedContent = { ...content, ...(HELP_CONTENT_OVERRIDES[content.id] || {}) };
                if (!req.result) {
                    helpStore.add(mergedContent);
                } else {
                    helpStore.put({ ...req.result, ...mergedContent });
                }
            };
        });
        
        // Seed default layout config
        const layoutStore = tx.objectStore(LAYOUT_CONFIG_STORE);
        const layoutReq = layoutStore.get('layout_config');
        layoutReq.onsuccess = () => {
            const normalizedLayout = normalizeLayoutConfig(layoutReq.result || createDefaultLayoutConfig());
            if (!layoutReq.result) {
                layoutStore.add(normalizedLayout);
            } else {
                layoutStore.put(normalizedLayout);
            }
        }
        
        // Seed default admin user
        const userStore = tx.objectStore(USER_STORE);
        const adminReq = userStore.index('byEmail').get('admin@archivane.app');
        adminReq.onsuccess = () => {
            if (!adminReq.result) {
                const adminUser: User = {
                    id: 'user-admin',
                    email: 'admin@archivane.app',
                    password: 'password', // Default password
                    role: 'admin',
                    isActive: true,
                    createdAt: new Date()
                };
                userStore.add(adminUser);
            }
        };
        
        // Seed default demo user
        const demoReq = userStore.index('byEmail').get('demo@archivane.app');
        demoReq.onsuccess = () => {
            if (!demoReq.result) {
                const demoUser: User = {
                    id: 'user-demo',
                    email: 'demo@archivane.app',
                    password: 'password',
                    role: 'user',
                    isActive: true,
                    createdAt: new Date()
                };
                userStore.add(demoUser);
            }
        };

        // Seed sample page
        const pagesStore = tx.objectStore(PAGES_STORE);
        const pageReq = pagesStore.index('bySlug').get('about-us');
        pageReq.onsuccess = () => {
            if (!pageReq.result) {
                const samplePage: Page = {
                    id: 'page-sample',
                    title: 'About Us',
                    slug: 'about-us',
                    content: '<h2>Welcome to Archivane</h2><p>This is a sample page for the Archivane shell. You can edit it in the admin console.</p>',
                    status: 'published',
                    createdAt: new Date(),
                    updatedAt: new Date()
                };
                pagesStore.add(samplePage);
            }
        }


        return new Promise(resolve => {
            tx.oncomplete = () => resolve();
        });
    }

  private async getStore(storeName: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
    if (!this.db) {
      await this.initDB();
    }
    const transaction = this.db!.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  private requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private notifyChange(eventName: string) {
      // Trigger cross-tab sync
      localStorage.setItem(eventName, Date.now().toString());
      // Trigger same-tab sync
      window.dispatchEvent(new Event(eventName));
  }

  // --- New Admin/Config Methods ---
  async getAdminAssets(): Promise<AdminAsset[]> {
    const store = await this.getStore(ADMIN_ASSETS_STORE, 'readonly');
    return this.requestToPromise(store.getAll());
  }

  async saveAdminAsset(asset: Omit<AdminAsset, 'id'>): Promise<void> {
    const store = await this.getStore(ADMIN_ASSETS_STORE, 'readwrite');
    await this.requestToPromise(store.add(asset));
  }

  async deleteAdminAsset(id: string): Promise<void> {
    const store = await this.getStore(ADMIN_ASSETS_STORE, 'readwrite');
    await this.requestToPromise(store.delete(Number(id)));
  }

  async getAppConfig(): Promise<AppConfig | null> {
      const store = await this.getStore(APP_CONFIG_STORE, 'readonly');
      return this.requestToPromise(store.get('main_config'));
  }
  
  async saveAppConfig(config: AppConfig): Promise<void> {
      const store = await this.getStore(APP_CONFIG_STORE, 'readwrite');
      await this.requestToPromise(store.put(config));
      this.notifyChange('app-config-updated');
  }

  async getAiUsageRecords(limit: number = 100): Promise<UsageRecord[]> {
      const store = await this.getStore(AI_USAGE_STORE, 'readonly');
      const records = await this.requestToPromise(store.getAll()) as UsageRecord[];
      return records
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit);
  }

  async saveAiUsageRecord(record: UsageRecord): Promise<void> {
      const store = await this.getStore(AI_USAGE_STORE, 'readwrite');
      await this.requestToPromise(store.put(record));
  }

  async clearAiUsageRecords(): Promise<void> {
      const store = await this.getStore(AI_USAGE_STORE, 'readwrite');
      await this.requestToPromise(store.clear());
  }

  async getAiCacheEntry(key: string): Promise<AiCacheEntry | undefined> {
      const store = await this.getStore(AI_CACHE_STORE, 'readonly');
      return this.requestToPromise(store.get(key));
  }

  async saveAiCacheEntry(entry: AiCacheEntry): Promise<void> {
      const store = await this.getStore(AI_CACHE_STORE, 'readwrite');
      await this.requestToPromise(store.put(entry));
  }
  
  async getAssetForgeOptions(): Promise<AssetForgeOptions | null> {
    const store = await this.getStore(APP_CONFIG_STORE, 'readonly');
    return this.requestToPromise(store.get('asset_forge_options'));
  }
  
  async saveAssetForgeOptions(options: AssetForgeOptions): Promise<void> {
    const store = await this.getStore(APP_CONFIG_STORE, 'readwrite');
    await this.requestToPromise(store.put(options));
    this.notifyChange('app-config-updated');
  }

  async getStoryBibles(): Promise<StoryBible[]> {
      const store = await this.getStore(STORY_BIBLE_STORE, 'readonly');
      return this.requestToPromise(store.getAll());
  }

  async saveStoryBible(bible: StoryBible): Promise<void> {
    const store = await this.getStore(STORY_BIBLE_STORE, 'readwrite');
    await this.requestToPromise(store.put(bible));
  }

  async deleteStoryBible(id: string): Promise<void> {
    const store = await this.getStore(STORY_BIBLE_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async getPublicAssets(): Promise<PublicAssetCollection[]> {
      const store = await this.getStore(PUBLIC_ASSETS_STORE, 'readonly');
      return this.requestToPromise(store.getAll());
  }
  
  async savePublicAssetCollection(collection: PublicAssetCollection): Promise<void> {
    const store = await this.getStore(PUBLIC_ASSETS_STORE, 'readwrite');
    await this.requestToPromise(store.put(collection));
  }

  // --- Help Content Methods ---
  async getHelpContent(id: string): Promise<HelpContentData | null> {
    const store = await this.getStore(HELP_CONTENT_STORE, 'readonly');
    return this.requestToPromise(store.get(id));
  }
  
  async getAllHelpContent(): Promise<HelpContentData[]> {
    const store = await this.getStore(HELP_CONTENT_STORE, 'readonly');
    return this.requestToPromise(store.getAll());
  }
  
  async saveHelpContent(content: HelpContentData): Promise<void> {
    const store = await this.getStore(HELP_CONTENT_STORE, 'readwrite');
    await this.requestToPromise(store.put(content));
  }
  
  // --- New Audit Log & Moderation Methods ---
  async getAuditLogs(): Promise<AuditLog[]> {
      const store = await this.getStore(AUDIT_LOG_STORE, 'readonly');
      return this.requestToPromise(store.getAll());
  }
  
  async saveAuditLog(log: AuditLog): Promise<void> {
      const store = await this.getStore(AUDIT_LOG_STORE, 'readwrite');
      await this.requestToPromise(store.put(log));
  }
  
  async getModerationQueue(): Promise<ModerationItem[]> {
      const store = await this.getStore(MODERATION_QUEUE_STORE, 'readonly');
      return this.requestToPromise(store.getAll());
  }
  
  async updateModerationItem(item: ModerationItem): Promise<void> {
      const store = await this.getStore(MODERATION_QUEUE_STORE, 'readwrite');
      await this.requestToPromise(store.put(item));
  }
  
  // --- Layout Configuration Methods ---
  async getLayoutConfig(): Promise<LayoutConfig | undefined> {
        const store = await this.getStore(LAYOUT_CONFIG_STORE, 'readonly');
        return normalizeLayoutConfig(await this.requestToPromise(store.get('layout_config')));
    }

  async saveLayoutConfig(config: LayoutConfig): Promise<void> {
      const store = await this.getStore(LAYOUT_CONFIG_STORE, 'readwrite');
      await this.requestToPromise(store.put(config));
      this.notifyChange('chimera-layout-updated');
  }

  // --- Page / CMS Methods ---
  async getPages(): Promise<Page[]> {
      const store = await this.getStore(PAGES_STORE, 'readonly');
      return this.requestToPromise(store.getAll());
  }

  async getPageBySlug(slug: string): Promise<Page | undefined> {
      const store = await this.getStore(PAGES_STORE, 'readonly');
      const index = store.index('bySlug');
      return this.requestToPromise(index.get(slug));
  }

  async savePage(page: Page): Promise<void> {
      const store = await this.getStore(PAGES_STORE, 'readwrite');
      await this.requestToPromise(store.put(page));
  }

  async deletePage(pageId: string): Promise<void> {
      const store = await this.getStore(PAGES_STORE, 'readwrite');
      await this.requestToPromise(store.delete(pageId));
  }


  // Project Methods
  async getProjects(userId: string): Promise<Project[]> {
    const store = await this.getStore(PROJECT_STORE, 'readonly');
    const allProjects = await this.requestToPromise(store.getAll());
    return allProjects.filter(p => p.ownerId === userId || (p.collaborators && p.collaborators[userId]));
  }

  async getAllProjects(): Promise<Project[]> {
    const store = await this.getStore(PROJECT_STORE, 'readonly');
    return this.requestToPromise(store.getAll());
  }
  
  async addProject(name: string, ownerId: string): Promise<any> {
    if (!this.db) await this.initDB();

    const now = new Date();
    const newProject: Project = {
      id: `proj-${Date.now()}`,
      name,
      createdAt: now,
      updatedAt: now,
      ownerId,
      collaborators: {},
    };

    const tx = this.db!.transaction([PROJECT_STORE, LORE_STORE, TIMELINE_STORE], 'readwrite');
    const projectStore = tx.objectStore(PROJECT_STORE);
    const loreStore = tx.objectStore(LORE_STORE);
    const timelineStore = tx.objectStore(TIMELINE_STORE);

    projectStore.add(newProject);
    
    // Default lore for a blank project can be defined here if needed

    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve(newProject);
        tx.onerror = () => reject(tx.error);
    });
  }

  async addProjectFromStoryBible(name: string, ownerId: string, bible: StoryBible): Promise<any> {
    if (!this.db) await this.initDB();

    const now = new Date();
    const newProject: Project = {
      id: `proj-${Date.now()}`,
      name,
      createdAt: now,
      updatedAt: now,
      ownerId,
      collaborators: {},
    };

    const tx = this.db!.transaction([PROJECT_STORE, LORE_STORE, SCRIBE_STORE], 'readwrite');
    const projectStore = tx.objectStore(PROJECT_STORE);
    const loreStore = tx.objectStore(LORE_STORE);
    const scribeStore = tx.objectStore(SCRIBE_STORE);

    projectStore.add(newProject);
    
    bible.lore.forEach(item => {
        loreStore.add({ 
            ...item, 
            projectId: newProject.id,
            createdAt: now,
            updatedAt: now,
        });
    });

    if (bible.scribeData) {
        scribeStore.add({
            projectId: newProject.id,
            ...bible.scribeData
        });
    }

    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve(newProject);
        tx.onerror = () => reject(tx.error);
    });
  }
  
  async updateProject(project: Project): Promise<void> {
    const store = await this.getStore(PROJECT_STORE, 'readwrite');
    await this.requestToPromise(store.put(project));
  }


  async deleteProject(projectId: string): Promise<void> {
    if (!this.db) await this.initDB();
    const allProjects = await this.getAllProjects();
    const projectsToDelete = new Set<string>([projectId]);
    
    // Recursively find all child realms
    const findChildren = (parentId: string) => {
        allProjects.forEach(p => {
            if (p.parentProjectId === parentId) {
                projectsToDelete.add(p.id);
                findChildren(p.id);
            }
        });
    };
    findChildren(projectId);

    const stores = [PROJECT_STORE, LORE_STORE, SCRIBE_STORE, ASSET_STORE, TIMELINE_STORE, PLOT_STORE, SYMBIONT_STORE, USER_TASK_STORE, STATBLOCK_STORE, ROLL_TABLE_STORE, FAMILY_TREE_STORE, MAP_STORE, STAR_MAP_STORE, FRAGMENTS_STORE, FRAGMENT_GROUPS_STORE, FRAGMENT_CONNECTIONS_STORE, FRAGMENT_DIVIDERS_STORE, CALENDAR_STORE];
    const tx = this.db!.transaction(stores, 'readwrite');
    
    const projectIdsToDelete = Array.from(projectsToDelete);

    projectIdsToDelete.forEach(id => {
        tx.objectStore(PROJECT_STORE).delete(id);
        tx.objectStore(SCRIBE_STORE).delete(id);
        tx.objectStore(SYMBIONT_STORE).delete(id);
        tx.objectStore(FAMILY_TREE_STORE).delete(id);
        tx.objectStore(STAR_MAP_STORE).delete(id);
    });
    
    for (const storeName of [LORE_STORE, ASSET_STORE, TIMELINE_STORE, PLOT_STORE, USER_TASK_STORE, STATBLOCK_STORE, ROLL_TABLE_STORE, MAP_STORE, FRAGMENTS_STORE, FRAGMENT_GROUPS_STORE, FRAGMENT_CONNECTIONS_STORE, FRAGMENT_DIVIDERS_STORE, CALENDAR_STORE]) {
        const store = tx.objectStore(storeName);
        const indexName = store.indexNames.contains('projectId') ? 'projectId' : 'byProjectId';
        const index = store.index(indexName);
        projectIdsToDelete.forEach(id => {
            const cursorReq = index.openCursor(IDBKeyRange.only(id));
            cursorReq.onsuccess = () => {
                const cursor = cursorReq.result;
                if (cursor) {
                    cursor.delete();
                    cursor.continue();
                }
            };
        });
    }
    
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
  }

  // Lore Methods
  async getLoreForProject(projectId: string): Promise<LoreEntity[]> {
    const store = await this.getStore(LORE_STORE, 'readonly');
    const index = store.index('projectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  async getLoreEntity(id: string): Promise<LoreEntity | undefined> {
    const store = await this.getStore(LORE_STORE, 'readonly');
    return this.requestToPromise(store.get(id));
  }

  async saveLoreEntity(lore: LoreEntity, evolutionReason: string = "Manual update"): Promise<void> {
    if (!this.db) await this.initDB();

    const tx = this.db.transaction([LORE_STORE, ASSET_STORE], 'readwrite');
    const loreStore = tx.objectStore(LORE_STORE);
    const assetStore = tx.objectStore(ASSET_STORE);

    const existingReq = loreStore.get(lore.id);
    
    return new Promise((resolve, reject) => {
        existingReq.onsuccess = () => {
            const existing = existingReq.result as LoreEntity | undefined;
            const now = new Date();
            let history: LoreVersion[] = lore.history || [];

            if (existing) {
                // Versioning for content/metadata changes
                if (existing.content !== lore.content || JSON.stringify(existing.metadata) !== JSON.stringify(lore.metadata)) {
                    const previousVersion: LoreVersion = {
                        content: existing.content,
                        metadata: existing.metadata,
                        updatedAt: existing.updatedAt || existing.createdAt || new Date(),
                        reason: evolutionReason,
                    };
                    history = [previousVersion, ...(existing.history || [])];
                }

                // ASSET LINKING LOGIC
                const oldAssetIds = new Set(existing.relatedAssets || []);
                const newAssetIds = new Set(lore.relatedAssets || []);
                
                const addedAssetIds = [...newAssetIds].filter(id => !oldAssetIds.has(id));
                const removedAssetIds = [...oldAssetIds].filter(id => !newAssetIds.has(id));

                addedAssetIds.forEach(assetId => {
                    const assetReq = assetStore.get(assetId);
                    assetReq.onsuccess = () => {
                        const asset = assetReq.result as Asset;
                        if (asset) {
                            asset.relatedLore = [...new Set([...(asset.relatedLore || []), lore.id])];
                            assetStore.put(asset);
                        }
                    };
                });
    
                removedAssetIds.forEach(assetId => {
                    const assetReq = assetStore.get(assetId);
                    assetReq.onsuccess = () => {
                        const asset = assetReq.result as Asset;
                        if (asset) {
                            asset.relatedLore = (asset.relatedLore || []).filter(id => id !== lore.id);
                            assetStore.put(asset);
                        }
                    };
                });
            } else {
                // New lore entry, just update the assets it's linked to
                const newAssetIds = lore.relatedAssets || [];
                newAssetIds.forEach(assetId => {
                     const assetReq = assetStore.get(assetId);
                    assetReq.onsuccess = () => {
                        const asset = assetReq.result as Asset;
                        if (asset) {
                            asset.relatedLore = [...new Set([...(asset.relatedLore || []), lore.id])];
                            assetStore.put(asset);
                        }
                    };
                });
            }
            
            const entityToSave = {
                ...lore,
                canonState: lore.canonState || existing?.canonState || 'draft',
                history,
                createdAt: existing?.createdAt || lore.createdAt || now,
                updatedAt: now,
            };

            const putReq = loreStore.put(entityToSave);
            putReq.onerror = () => reject(putReq.error);
        };
        existingReq.onerror = () => reject(existingReq.error);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
  }

  async deleteLoreEntity(id: string): Promise<void> {
    const store = await this.getStore(LORE_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async batchAddGeneratedLore(projectId: string, analysisResult: StoryAnalysisResult): Promise<void> {
    if (!this.db) await this.initDB();
    const now = new Date();

    const tx = this.db!.transaction([LORE_STORE], 'readwrite');
    const loreStore = tx.objectStore(LORE_STORE);

    analysisResult.lore.forEach((item: AnalyzedLoreEntity) => {
        const newId = `${item.doc_type.toLowerCase().substring(0, 4)}-${item.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now() % 10000}`;
        const newLoreEntity: LoreEntity = {
            id: newId,
            projectId,
            name: item.name,
            doc_type: item.doc_type as DocType,
            content: item.content,
            metadata: item.metadata,
            canonState: 'draft',
            relatedAssets: [],
            createdAt: now,
            updatedAt: now,
        };
        loreStore.add(newLoreEntity);
    });

    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
  }

  // Scribe Methods
  async getScribeData(projectId: string): Promise<ScribeData | null> {
    const store = await this.getStore(SCRIBE_STORE, 'readonly');
    const result = await this.requestToPromise(store.get(projectId));
    return (result && result.scenes) ? result as ScribeData : null;
  }

  async saveScribeData(projectId: string, data: ScribeData): Promise<void> {
    const store = await this.getStore(SCRIBE_STORE, 'readwrite');
    const existing = await this.requestToPromise(store.get(projectId));
    await this.requestToPromise(store.put({ ...existing, ...data, projectId }));
  }
  
  // Asset Methods
  async getAsset(assetId: string): Promise<Asset | undefined> {
    const store = await this.getStore(ASSET_STORE, 'readonly');
    return this.requestToPromise(store.get(assetId));
  }
  
  async saveAsset(asset: Asset): Promise<void> {
    if (!this.db) await this.initDB();
    
    const tx = this.db.transaction([ASSET_STORE, LORE_STORE], 'readwrite');
    const assetStore = tx.objectStore(ASSET_STORE);
    const loreStore = tx.objectStore(LORE_STORE);

    const existingReq = assetStore.get(asset.id);

    return new Promise((resolve, reject) => {
        existingReq.onsuccess = () => {
            const existing = existingReq.result as Asset | undefined;

            // LORE LINKING LOGIC
            const oldLoreIds = new Set(existing?.relatedLore || []);
            const newLoreIds = new Set(asset.relatedLore || []);

            const addedLoreIds = [...newLoreIds].filter(id => !oldLoreIds.has(id));
            const removedLoreIds = [...oldLoreIds].filter(id => !newLoreIds.has(id));

            addedLoreIds.forEach(loreId => {
                const loreReq = loreStore.get(loreId);
                loreReq.onsuccess = () => {
                    const lore = loreReq.result as LoreEntity;
                    if (lore) {
                        lore.relatedAssets = [...new Set([...(lore.relatedAssets || []), asset.id])];
                        loreStore.put(lore);
                    }
                }
            });

            removedLoreIds.forEach(loreId => {
                const loreReq = loreStore.get(loreId);
                loreReq.onsuccess = () => {
                    const lore = loreReq.result as LoreEntity;
                    if (lore) {
                        lore.relatedAssets = (lore.relatedAssets || []).filter(id => id !== asset.id);
                        loreStore.put(lore);
                    }
                }
            });

            const assetToSave = {
                ...asset,
                createdAt: existing?.createdAt || asset.createdAt || new Date(),
                updatedAt: new Date(),
            };
            
            const putReq = assetStore.put(assetToSave);
            putReq.onerror = () => reject(putReq.error);
        };

        existingReq.onerror = () => reject(existingReq.error);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}


  async getAssetsForProject(projectId: string): Promise<Asset[]> {
    const store = await this.getStore(ASSET_STORE, 'readonly');
    const index = store.index('projectId');
    const assets = await this.requestToPromise(index.getAll(projectId));
    return assets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async deleteAsset(assetId: string): Promise<void> {
    const store = await this.getStore(ASSET_STORE, 'readwrite');
    await this.requestToPromise(store.delete(assetId));
  }
  
  // Plot Methods
  async addPlot(plot: Plot): Promise<void> {
    const store = await this.getStore(PLOT_STORE, 'readwrite');
    await this.requestToPromise(store.add(plot));
  }
  
  async getPlotsForProject(projectId: string): Promise<Plot[]> {
    const store = await this.getStore(PLOT_STORE, 'readonly');
    const index = store.index('byProjectId');
    const plots = await this.requestToPromise(index.getAll(projectId));
    return plots.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async deletePlot(plotId: string): Promise<void> {
    const store = await this.getStore(PLOT_STORE, 'readwrite');
    await this.requestToPromise(store.delete(plotId));
  }

    // Timeline Methods
  async saveTimeline(timeline: Omit<Timeline, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }): Promise<void> {
    const store = await this.getStore(TIMELINE_STORE, 'readwrite');
    const now = new Date();
    const dataToSave = {
        ...timeline,
        updatedAt: now,
        createdAt: timeline.id ? undefined : now, // Don't overwrite createdAt on update
    };
    if (timeline.id) {
        await this.requestToPromise(store.put(dataToSave));
    } else {
        await this.requestToPromise(store.add(dataToSave));
    }
  }

  async getAllTimelinesForProject(projectId: string): Promise<Timeline[]> {
    const store = await this.getStore(TIMELINE_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  // Realm Methods
  async createRealmInDB( parentProject: Project, realmName: string, realmDescription: string, newLoreContent: Omit<LoreEntity, 'id' | 'projectId'>[] ): Promise<Project> {
    if (!this.db) await this.initDB();
    const now = new Date();
    const newRealm: Project = { id: `realm-${Date.now()}`, name: realmName, parentProjectId: parentProject.id, realmDescription, createdAt: now, updatedAt: now, ownerId: parentProject.ownerId, collaborators: parentProject.collaborators };
    const tx = this.db!.transaction([PROJECT_STORE, LORE_STORE], 'readwrite');
    tx.objectStore(PROJECT_STORE).add(newRealm);
    newLoreContent.forEach(item => {
        const newId = `${item.doc_type.toLowerCase()}-${item.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now() % 10000}`;
        tx.objectStore(LORE_STORE).add({ ...item, id: newId, projectId: newRealm.id, relatedAssets: [], createdAt: now, updatedAt: now });
    });
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(newRealm); tx.onerror = () => reject(tx.error); });
  }
  
  // Symbiont Methods
  async getSymbiontData(projectId: string): Promise<SymbiontData | null> {
    const store = await this.getStore(SYMBIONT_STORE, 'readonly');
    return this.requestToPromise(store.get(projectId));
  }

  async saveSymbiontData(data: SymbiontData): Promise<void> {
    const store = await this.getStore(SYMBIONT_STORE, 'readwrite');
    await this.requestToPromise(store.put(data));
  }

  // User Task Methods
  async addUserTask(task: Omit<UserTask, 'id' | 'createdAt'>): Promise<void> {
    const store = await this.getStore(USER_TASK_STORE, 'readwrite');
    await this.requestToPromise(store.add({ ...task, id: `usertask-${Date.now()}`, createdAt: new Date() }));
  }

  async getUserTasksForProject(projectId: string): Promise<UserTask[]> {
    const store = await this.getStore(USER_TASK_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  async updateUserTask(task: UserTask): Promise<void> {
    const store = await this.getStore(USER_TASK_STORE, 'readwrite');
    await this.requestToPromise(store.put(task));
  }

  // Statblock Methods
  async saveStatblock(statblock: Statblock): Promise<void> {
    const store = await this.getStore(STATBLOCK_STORE, 'readwrite');
    await this.requestToPromise(store.put(statblock));
  }

  async getStatblocksForProject(projectId: string): Promise<Statblock[]> {
    const store = await this.getStore(STATBLOCK_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  // Roll Table Methods
  async saveRollTable(table: RollTable): Promise<void> {
    const store = await this.getStore(ROLL_TABLE_STORE, 'readwrite');
    await this.requestToPromise(store.put(table));
  }
  
  async getRollTablesForProject(projectId: string): Promise<RollTable[]> {
    const store = await this.getStore(ROLL_TABLE_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }
  
  async getAllUsers(): Promise<User[]> {
    const store = await this.getStore(USER_STORE, 'readonly');
    const allUsers = await this.requestToPromise(store.getAll());
    // Default isActive to true if it's not explicitly set to false
    return allUsers.map(u => ({ ...u, isActive: u.isActive !== false }));
  }

  async updateUser(user: User): Promise<void> {
    const store = await this.getStore(USER_STORE, 'readwrite');
    await this.requestToPromise(store.put(user));
  }
  
  async registerUser(email: string, password: string): Promise<User> {
    if (!this.db) await this.initDB();
    const userStore = await this.getStore(USER_STORE, 'readwrite');
    const index = userStore.index('byEmail');
    
    const existing = await this.requestToPromise(index.get(email));
    if (existing) {
        throw new Error("User already exists");
    }
    
    const newUser: User = {
        id: `user-${Date.now()}`,
        email,
        password, // In real app, hash this
        role: 'user',
        isActive: true,
        createdAt: new Date(),
    };
    await this.requestToPromise(userStore.add(newUser));
    return this.sanitizeUser(newUser);
  }
  
  async loginUser(email: string, password: string): Promise<User> {
      if (!this.db) await this.initDB();
      const userStore = await this.getStore(USER_STORE, 'readonly');
      const index = userStore.index('byEmail');
      const user = await this.requestToPromise(index.get(email)) as User | undefined;
      
      if (!user || user.password !== password) {
          throw new Error("Invalid credentials");
      }
      if (user.isActive === false) {
          throw new Error("Account is inactive");
      }
      return this.sanitizeUser(user);
  }

  // Search, Family Tree, Lore Vault, Map, Star Map methods...
  async searchAll(projectId: string, term: string): Promise<SearchResult[]> {
    if (!term) return [];
    if (!this.db) await this.initDB();
    const searchTerm = term.toLowerCase();
    const tx = this.db.transaction([LORE_STORE, ASSET_STORE, TIMELINE_STORE, FRAGMENTS_STORE], 'readonly');
    
    const searchStore = <T extends { name?: string, promptConfig?: any, id?: any, projectId: string, title?: string }>(storeName: string, type: string, pathPrefix: string): Promise<SearchResult[]> => {
      return new Promise(resolve => {
        const store = tx.objectStore(storeName);
        const index = store.index(store.keyPath === 'id' ? 'projectId' : 'byProjectId');
        const request = index.getAll(projectId);
        request.onsuccess = () => {
          const results = request.result.filter((item: T) => (item.name || item.title || item.promptConfig?.prompt || '').toLowerCase().includes(searchTerm))
            .map((item: T): SearchResult => ({ id: String(item.id), name: item.name || item.title || item.promptConfig?.prompt || 'Untitled', type, path: `${pathPrefix}/${item.id}` }));
          resolve(results);
        };
        request.onerror = () => resolve([]);
      });
    };

    const loreResults = await searchStore<LoreEntity>(LORE_STORE, 'Lore', '/codex');
    const assetResults = await searchStore<Asset>(ASSET_STORE, 'Asset', '/forge');
    const timelineResults = await searchStore<Timeline>(TIMELINE_STORE, 'Timeline', '/oracle/generators/timeline-viewer');
    const fragmentResults = await searchStore<Fragment>(FRAGMENTS_STORE, 'Fragment', '/fragments');
    
    return [...loreResults, ...assetResults, ...timelineResults, ...fragmentResults];
  }
  
  async getFamilyTree(projectId: string): Promise<FamilyTreeData | null> {
    const store = await this.getStore(FAMILY_TREE_STORE, 'readonly');
    return this.requestToPromise(store.get(projectId));
  }
  
  async saveFamilyTree(data: FamilyTreeData): Promise<void> {
      const store = await this.getStore(FAMILY_TREE_STORE, 'readwrite');
      await this.requestToPromise(store.put({ ...data, id: data.projectId }));
  }

  async exportProjectData(projectId: string): Promise<ProjectSnapshot> {
    if (!this.db) await this.initDB();
    const project = (await this.requestToPromise((await this.getStore(PROJECT_STORE, 'readonly')).get(projectId))) as Project;
    if (!project) throw new Error("Project not found");
    const lore = await this.getLoreForProject(projectId);
    const assets = await this.getAssetsForProject(projectId);
    const timelines = await this.getAllTimelinesForProject(projectId);
    const plots = await this.getPlotsForProject(projectId);
    const scribeData = await this.getScribeData(projectId);
    const symbiontData = await this.getSymbiontData(projectId);
    const fragments = await this.getFragments(projectId);
    return { project, lore, assets, timelines, plots, scribeData, symbiontData, fragments };
  }

  async importProjectData(snapshot: ProjectSnapshot, ownerId: string = 'mock-user-id'): Promise<Project> {
    if (!this.db) await this.initDB();
    const now = new Date();
    const newProjectId = `proj-imported-${Date.now()}`;
    const newProject: Project = { ...snapshot.project, id: newProjectId, name: `${snapshot.project.name} (Imported)`, parentProjectId: undefined, realmDescription: undefined, createdAt: now, updatedAt: now, ownerId, collaborators: {} };
    const newLore = snapshot.lore.map(l => ({...l, projectId: newProjectId}));
    const newAssets = snapshot.assets.map(a => ({...a, projectId: newProjectId}));
    const newPlots = snapshot.plots.map(p => ({...p, projectId: newProjectId}));
    const newTimelines = snapshot.timelines.map(t => ({ ...t, projectId: newProjectId }));
    const newFragments = {
      notes: (snapshot.fragments?.notes || []).map(note => ({ ...note, projectId: newProjectId })),
      groups: (snapshot.fragments?.groups || []).map(group => ({ ...group, projectId: newProjectId })),
      connections: (snapshot.fragments?.connections || []).map(connection => ({ ...connection, projectId: newProjectId })),
      dividers: (snapshot.fragments?.dividers || []).map(divider => ({ ...divider, projectId: newProjectId })),
    };
    const stores = [PROJECT_STORE, LORE_STORE, ASSET_STORE, TIMELINE_STORE, PLOT_STORE, SCRIBE_STORE, SYMBIONT_STORE, FRAGMENTS_STORE, FRAGMENT_GROUPS_STORE, FRAGMENT_CONNECTIONS_STORE, FRAGMENT_DIVIDERS_STORE];
    const tx = this.db.transaction(stores, 'readwrite');
    tx.objectStore(PROJECT_STORE).add(newProject);
    newLore.forEach(item => tx.objectStore(LORE_STORE).add(item));
    newAssets.forEach(item => tx.objectStore(ASSET_STORE).add(item));
    newPlots.forEach(item => tx.objectStore(PLOT_STORE).add(item));
    newTimelines.forEach(item => tx.objectStore(TIMELINE_STORE).add(item));
    newFragments.notes.forEach(item => tx.objectStore(FRAGMENTS_STORE).add(item));
    newFragments.groups.forEach(item => tx.objectStore(FRAGMENT_GROUPS_STORE).add(item));
    newFragments.connections.forEach(item => tx.objectStore(FRAGMENT_CONNECTIONS_STORE).add(item));
    newFragments.dividers.forEach(item => tx.objectStore(FRAGMENT_DIVIDERS_STORE).add(item));
    if (snapshot.scribeData) tx.objectStore(SCRIBE_STORE).add({ ...snapshot.scribeData, projectId: newProjectId });
    if (snapshot.symbiontData) tx.objectStore(SYMBIONT_STORE).add({ ...snapshot.symbiontData, projectId: newProjectId });
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(newProject); tx.onerror = () => reject(tx.error); });
  }
  
  async getMapsForProject(projectId: string): Promise<MapScene[]> {
    const store = await this.getStore(MAP_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  async getMap(mapId: string): Promise<MapScene | undefined> {
    const store = await this.getStore(MAP_STORE, 'readonly');
    return this.requestToPromise(store.get(mapId));
  }

  async saveMap(map: MapScene): Promise<void> {
    const store = await this.getStore(MAP_STORE, 'readwrite');
    await this.requestToPromise(store.put({ ...map, updatedAt: new Date() }));
  }

  async deleteMap(mapId: string): Promise<void> {
    const store = await this.getStore(MAP_STORE, 'readwrite');
    await this.requestToPromise(store.delete(mapId));
  }

  async getStarMap(projectId: string): Promise<StarMapData | null> {
    const store = await this.getStore(STAR_MAP_STORE, 'readonly');
    return this.requestToPromise(store.get(projectId));
  }

  async saveStarMap(data: StarMapData): Promise<void> {
    const store = await this.getStore(STAR_MAP_STORE, 'readwrite');
    await this.requestToPromise(store.put({ ...data, projectId: data.sector_name }));
  }

  // --- Fragments Methods ---
  async getFragments(projectId: string): Promise<{ notes: Fragment[], groups: FragmentGroup[], connections: FragmentConnection[], dividers: FragmentDivider[] }> {
    const tx = this.db!.transaction([FRAGMENTS_STORE, FRAGMENT_GROUPS_STORE, FRAGMENT_CONNECTIONS_STORE, FRAGMENT_DIVIDERS_STORE], 'readonly');
    
    const notesPromise = this.requestToPromise(tx.objectStore(FRAGMENTS_STORE).index('byProjectId').getAll(projectId));
    const groupsPromise = this.requestToPromise(tx.objectStore(FRAGMENT_GROUPS_STORE).index('byProjectId').getAll(projectId));
    const connectionsPromise = this.requestToPromise(tx.objectStore(FRAGMENT_CONNECTIONS_STORE).index('byProjectId').getAll(projectId));
    const dividersPromise = this.requestToPromise(tx.objectStore(FRAGMENT_DIVIDERS_STORE).index('byProjectId').getAll(projectId));

    const [notes, groups, connections, dividers] = await Promise.all([notesPromise, groupsPromise, connectionsPromise, dividersPromise]);
    return { notes, groups, connections, dividers };
  }

  async saveFragment(fragment: Fragment): Promise<void> {
    const store = await this.getStore(FRAGMENTS_STORE, 'readwrite');
    await this.requestToPromise(store.put(fragment));
  }

  async deleteFragment(id: string): Promise<void> {
    const store = await this.getStore(FRAGMENTS_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async saveFragmentGroup(group: FragmentGroup): Promise<void> {
    const store = await this.getStore(FRAGMENT_GROUPS_STORE, 'readwrite');
    await this.requestToPromise(store.put(group));
  }

  async deleteFragmentGroup(id: string): Promise<void> {
    const store = await this.getStore(FRAGMENT_GROUPS_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async saveFragmentConnection(connection: FragmentConnection): Promise<void> {
    const store = await this.getStore(FRAGMENT_CONNECTIONS_STORE, 'readwrite');
    await this.requestToPromise(store.put(connection));
  }

  async deleteFragmentConnection(id: string): Promise<void> {
    const store = await this.getStore(FRAGMENT_CONNECTIONS_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async saveFragmentDivider(divider: FragmentDivider): Promise<void> {
    const store = await this.getStore(FRAGMENT_DIVIDERS_STORE, 'readwrite');
    await this.requestToPromise(store.put(divider));
  }

  async deleteFragmentDivider(id: string): Promise<void> {
    const store = await this.getStore(FRAGMENT_DIVIDERS_STORE, 'readwrite');
    await this.requestToPromise(store.delete(id));
  }

  async saveFragmentAsset(id: string, blob: Blob): Promise<void> {
    const store = await this.getStore(FRAGMENT_ASSETS_STORE, 'readwrite');
    await this.requestToPromise(store.put({ id, blob }));
  }

  async getFragmentAsset(id: string): Promise<Blob | undefined> {
    const store = await this.getStore(FRAGMENT_ASSETS_STORE, 'readonly');
    const result = await this.requestToPromise(store.get(id));
    return result?.blob;
  }
  
    // --- Calendar Methods ---
  async getCalendarsForProject(projectId: string): Promise<Calendar[]> {
    const store = await this.getStore(CALENDAR_STORE, 'readonly');
    const index = store.index('byProjectId');
    return this.requestToPromise(index.getAll(projectId));
  }

  async saveCalendar(calendar: Calendar): Promise<void> {
    const store = await this.getStore(CALENDAR_STORE, 'readwrite');
    await this.requestToPromise(store.put(calendar));
  }
  
  async deleteCalendar(id: string): Promise<void> {
      const store = await this.getStore(CALENDAR_STORE, 'readwrite');
      await this.requestToPromise(store.delete(id));
  }
}

export const dbService = new DBService();
