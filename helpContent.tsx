import React from 'react';

const HelpContent: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="prose prose-invert prose-sm max-w-none text-gray-300 space-y-3">
        {children}
    </div>
);

export const helpContent = {
    DASHBOARD: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>Studio is your project's command room. It gives you a high-level overview and quick access to the main Archivane workspaces.</p>
            <h4>How to use it:</h4>
            <ul>
                <li><strong>Project Overview:</strong> See at-a-glance counts for lore, scenes, fragments, figments, canon conflicts, and recent AI usage.</li>
                <li><strong>Quick Actions:</strong> Jump directly into Codex, The Scribe, Fragments, Figments, or your last active route.</li>
                <li><strong>Pinned Tools:</strong> Keep your most-used Observatory tools visible without making them the main identity of the app.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>Studio is the shell around the rest of Archivane. The stats it displays are pulled from Codex, Scribe, Fragments, Figments, and the AI usage layer.</p>
        </HelpContent>
    ),
    SCRIBE: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Scribe is your writing workspace for manuscripts, scene planning, outline management, and lore-grounded drafting.</p>
            <h4>How to use it:</h4>
            <ul>
                <li><strong>Muse Sidebar:</strong> Ask questions about your own lore in the chat sidebar. The assistant uses your Codex as its grounding source.</li>
                <li><strong>Multi-POV Writing:</strong> Write scenes from multiple character perspectives side-by-side. The AI can even generate how another character would experience the same event, including "memory disagreements".</li>
                <li><strong>Advanced Tools (per scene):</strong> Use the tools on each scene card to analyze emotional pacing (Heatmap), check for out-of-character dialogue (Dialogue Scan), or generate an alternative version of your scene (Shadow Draft).</li>
                <li><strong>Consequence Engine:</strong> Mark key decisions in your scenes as triggers to generate a tree of potential consequences. Use the header tools to surface unresolved threads and foreshadowing opportunities.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>The Scribe is the narrative heart of your project. It reads from the <strong>Codex</strong> for context, hands ideas to <strong>Fragments</strong>, and feeds downstream Observatory analysis tools.</p>
        </HelpContent>
    ),
    ASSET_FORGE: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>Figments is the visual workshop for project-linked images, references, sound concepts, and iterative asset sets.</p>
            <h4>How to use it:</h4>
            <ul>
                <li><strong>Generate Assets:</strong> Use the settings panel to construct a detailed prompt. You can create character portraits, environments, items, animations, and even ambient soundscapes.</li>
                <li><strong>Edit Images:</strong> Click any generated asset to open the preview modal, where you can use the "Edit with Nano Banana" feature to modify it with a text prompt.</li>
                <li><strong>Evolution Chains:</strong> Generate a character or location at different life/era stages (e.g., Child, Adult, Elder) with a single click.</li>
                <li><strong>Style Transfer & Character Lock:</strong> Use any image as a "Style Reference" to maintain a consistent look. "Lock" a character to generate new images of them in different poses or scenes while preserving their features.</li>
                <li><strong>Mood Board Compositor:</strong> Select multiple assets to create a mood board, then write a prompt to have the AI blend them into a single, unified scene.</li>
                <li><strong>Muse Handoff:</strong> Use generated assets as references for later writing, codex linking, and character-grounded assistant work.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>Assets are stored in your project's library. They can be linked to lore entries in the <strong>Codex</strong> to provide visual references.</p>
        </HelpContent>
    ),
    CODEX: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Codex is your project's single source of truth. It's a database of all your established characters, factions, and locations.</p>
            <h4>How to use it:</h4>
            <ul>
                <li><strong>Browse Lore:</strong> View all your created lore, organized by type.</li>
                <li><strong>Import Story:</strong> Upload a text file of your story or notes. The AI will read it, identify all key entities, and automatically populate your Codex with new, detailed lore entries.</li>
                <li><strong>Evolve Lore:</strong> Use the "Evolve" button on any entry to have the AI rewrite its content based on a scenario you provide (e.g., "This faction wins the war"). All previous versions are saved in a history.</li>
                <li><strong>Scan for Conflicts:</strong> Have the AI read your entire Codex and flag any logical or narrative inconsistencies it finds.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>The Codex is the foundational layer of your world. Its content is used as the primary context for almost all other AI tools, including <strong>The Scribe</strong>, <strong>Web of Intrigue</strong>, the <strong>Living World Simulator</strong>, and many of the <strong>Generators</strong>.</p>
        </HelpContent>
    ),
    WEB_OF_INTRIGUE: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Web of Intrigue is an AI-powered analysis tool that visualizes the complex web of relationships between your lore entities.</p>
            <h4>How to use it:</h4>
            <ol>
                <li>Click the "Analyze & Generate Graph" button.</li>
                <li>The AI will read your entire <strong>Codex</strong> and infer the relationships (e.g., "Ally of," "Enemy of," "Protects") between characters, factions, and locations.</li>
                <li>An interactive graph is generated. Click and drag nodes to rearrange them. Click on a node to highlight its direct connections and view its details in a side panel.</li>
            </ol>
            <h4>How it connects:</h4>
            <p>This tool is a direct visual representation of the narrative and political connections defined in your <strong>Codex</strong>. A well-detailed Codex results in a richer, more insightful graph.</p>
        </HelpContent>
    ),
    META_ARC_VISUALIZER: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Meta-Arc Visualizer is a high-level plot analysis tool. It reads all of your scenes from The Scribe and generates an interactive graph of your story's structure.</p>
            <h4>How to use it:</h4>
            <ul>
                <li>Click "Analyze Plot". The AI identifies all major plotlines (main plots, subplots, character arcs) and renders them as colored threads.</li>
                <li>The visualization shows scenes as nodes. The AI connects scenes that share a common plot thread.</li>
                <li>The visualizer automatically highlights key "Convergence Points" where plotlines intersect, and flags "Dangling Threads" (in red) that are never resolved.</li>
                <li>Hover over any event node to see its details. You can drag nodes and pan/zoom the canvas.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>This tool reads its data directly from the scenes you write in <strong>The Scribe</strong>. The more you write, the more detailed and insightful your plot visualization will be.</p>
        </HelpContent>
    ),
     LIVING_WORLD: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Living World Simulator is a generative AI engine that predicts how your world might evolve over time in response to a major event.</p>
            <h4>How to use it:</h4>
            <ol>
                <li>Define a high-level "Simulation Event" in the text box (e.g., "A magical plague sweeps the land.").</li>
                <li>Click "Run Simulation".</li>
                <li>The AI will use all the lore from your <strong>Codex</strong> to generate a chronological log of consequences, showing how your characters and factions would likely react over several years.</li>
            </ol>
            <h4>How it connects:</h4>
            <p>The simulator's predictions are entirely dependent on the motivations, goals, and relationships you've established in your <strong>Codex</strong>. A detailed Codex leads to a more realistic and surprising simulation.</p>
        </HelpContent>
    ),
     GENERATORS: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>Observatory is the grouped collection of specialized tools for analysis, simulation, generators, and maps.</p>
            <h4>How to use it:</h4>
            <p>Open a category, then navigate to the tool you need. Core authoring stays in Codex, Scribe, Fragments, and Figments; Observatory contains the broader supporting tools.</p>
            <h4>How it connects:</h4>
            <p>Many generators (like the Adventure Scribe or Antagonist's Journal) use your <strong>Codex</strong> and <strong>Scribe</strong> documents for context to ensure their outputs are thematically consistent with your world.</p>
        </HelpContent>
    ),
    PLOT_WEAVER: (
         <HelpContent>
            <h4>What it is:</h4>
            <p>The Plot Weaver is a visualization tool for viewing the branching narratives you can create with the AI Co-Pilot.</p>
            <h4>How to use it:</h4>
            <ol>
                <li>Go to <strong>The Scribe</strong> and interact with the Author's Co-Pilot.</li>
                <li>Find an AI response that you'd like to turn into a branching plot. A button will appear on the message.</li>
                <li>Clicking this button uses the AI to generate a "choose-your-own-adventure" style tree from that starting point, which is then saved.</li>
                <li>Return here to view all your saved plot trees in an organized, nested format.</li>
            </ol>
            <h4>How it connects:</h4>
            <p>This tool is purely for visualizing data created in <strong>The Scribe</strong>. All plot generation happens there.</p>
        </HelpContent>
    ),
    FAMILY_TREE_VISUALIZER: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Family Tree Visualizer is a full-featured editor for creating and managing genealogical webs for your characters. It supports both manual creation and AI-powered generation.</p>
            <h4>How to use it:</h4>
            <ul>
                <li><strong>Generate with AI:</strong> Use the "Generate with AI" button to have the AI analyze your Character lore and create a starting point.</li>
                <li><strong>Manual Editing:</strong> Use the editor panel on the left to manage details. When no one is selected, you can add a new person. When someone is selected, you can edit their details and add relatives.</li>
                <li><strong>Navigation:</strong> Use the toolbar on the canvas to zoom in, out, and reset the view. Click and drag the background to pan.</li>
                <li><strong>Saving:</strong> Changes are saved automatically, but you can use the Save icon for an immediate save.</li>
            </ul>
            <h4>How it connects:</h4>
            <p>The AI generation reads from your <strong>Codex</strong>. The more detailed your character backstories, the more accurate the initial tree will be. All manual changes are saved to your project.</p>
        </HelpContent>
    ),
    DIPLOMACY_WEB: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Diplomacy Web visualizes the political relationships between the Factions and Organizations in your world.</p>
            <h4>How to use it:</h4>
            <ol>
                <li>Detail the relationships, alliances, and conflicts between your factions in their Codex entries.</li>
                <li>Click the "Analyze Diplomacy" button.</li>
                <li>The AI will generate an interactive graph where link colors represent the diplomatic status (e.g., Allied, At War).</li>
                <li>Hover over links to see a description of the relationship.</li>
            </ol>
            <h4>How it connects:</h4>
            <p>This tool reads directly from your <strong>Codex</strong> entries for Factions and Organizations. The richer the political detail in your lore, the more accurate the web.</p>
        </HelpContent>
    ),
    ORG_CHART: (
        <HelpContent>
            <h4>What it is:</h4>
            <p>The Organizational Chart visualizer maps the internal hierarchy of a specific faction or organization.</p>
            <h4>How to use it:</h4>
            <ol>
                <li>Select a Faction or Organization from the dropdown. Ensure its lore entry and related Character entries mention roles, titles, and reporting structures.</li>
                <li>Click the "Generate Chart" button.</li>
                <li>The AI will generate a hierarchical tree showing who reports to whom within that group.</li>
            </ol>
            <h4>How it connects:</h4>
            <p>This tool is highly dependent on detailed lore in your <strong>Codex</strong>. It analyzes the selected organization and all characters to infer the command structure.</p>
        </HelpContent>
    ),
};
