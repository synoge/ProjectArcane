# Project Chimera: AI World-Building Suite - Feature Document

## 1. Core Concepts & Architecture

Project Chimera is a high-performance, serverless web application designed to be a comprehensive, AI-powered suite for world-building. Its architecture is built on three core principles:

### 1.1. Privacy & Offline-First
All user-created data—including lore, documents, generated assets, and project structures—is stored locally in the browser's **IndexedDB**. 
- **No data leaves your device** unless you explicitly configure an external provider and send a request through it.
- The entire application (excluding AI features) is **fully functional offline**.
- This ensures absolute user privacy and data ownership.

### 1.2. Project-Based Workflow
The application organizes all content into distinct **Projects**. Each project is a self-contained universe.
- Users can create, load, switch between, and delete projects.
- The last-used project is automatically loaded on subsequent visits for a seamless experience.

### 1.3. Non-Blocking Global Task Runner
Long-running AI operations (like asset generation or lore analysis) are managed by a global task system.
- When an AI task is initiated, it runs in the background.
- A **Task Runner** panel in the bottom-right corner displays the real-time status of all active and recently completed tasks.
- Users can freely navigate the application without interrupting or waiting for these processes to complete.

---

## 2. Main Application Features

### 2.1. Dashboard
The Dashboard serves as the central command center for your active project.
- **Project Overview:** Displays at-a-glance statistics for your lore entries, generated assets, and forked Echo Realms.
- **Quick Actions:** Provides direct links to the primary creative hubs: The Scribe, Figments, and the Sibyl AI.

### 2.2. The Scribe: AI-Assisted Writing
The Scribe is a powerful, focused writing environment, designed to work in tandem with the global Sibyl AI.
- **Storyflow Canvas:** A distraction-free environment for writing long-form content. All text is automatically saved to the database.
- **Multi-POV Writing:** Write scenes from multiple character perspectives side-by-side. The AI can even generate how another character would experience the same event, including "memory disagreements".

#### Advanced Scribe Tools:
- **Rewrite in Perspective:** Select any text and choose a character from your Codex. The AI will rewrite the selection from that character's first-person point-of-view, capturing their unique voice.
- **Echo Chamber:** Generate conflicting inner monologues for a selected character based on a piece of text. This is an advanced tool for exploring unreliable narration and psychological depth.
- **AI Analysis:** Use built-in tools to analyze emotional pacing (Heatmap), check for out-of-character dialogue (Dialogue Scan), find unresolved "Abandoned Threads", or detect "Foreshadowing" opportunities.
- **Plot Weaver Integration:** Any AI response in the Sibyl chat can be transformed into a branching narrative tree. This "plot" is then saved and can be visualized in the Plot Weaver tool.

### 2.3. Figments: Multi-Modal Generation
Figments is a suite for creating visual and audio assets.
- **Advanced Prompt Engineering:** A detailed settings panel allows for the precise construction of generation prompts, controlling everything from art style and theme to character specifics and camera angles.
- **Project Library:** All generated assets are saved to a browsable library, and clicking a past asset re-populates the settings panel with its original configuration for easy iteration.

#### Asset Generation Capabilities:
- **Static Images & NPCs:** Generate high-quality images. For the 'NPC' type, the app makes parallel API calls to generate both an image portrait and a detailed text profile (name, backstory, personality) using a structured JSON schema.
- **Animations:** Generate short, looping animations by prompting for a sequence of frames. The resulting animation plays on hover in the asset library.
- **Soundscapes:** Design multi-layered ambient audio. The AI generates a descriptive recipe for the sound layers, creates placeholder audio for each layer using Text-to-Speech (TTS), and generates a representative image for the scene.
- **Image Editing:** External image editing is no longer bundled by default. Configure another provider to re-enable it.
- **Video Generation:** Any static image can be brought to life using the **Veo** model. From the asset preview, users can provide a prompt to animate the image into a short video clip.
- **Asset Possession:** Generated NPCs have a "Possess" button that opens the Sibyl sidebar in a special mode, where the AI will role-play as that character, using its generated profile as context.

### 2.4. Codex: The Source of Truth
The Codex is the central, read-only repository of all established lore entities (Characters, Factions, Locations).

#### Dynamic Codex Features:
- **Lore Evolution:** Any lore entity can be "evolved." The user provides a scenario (e.g., "Age this character by 20 years"), and the AI rewrites the entity's content accordingly. It also predicts "butterfly effects" on other related entities. All previous versions are stored in a version history.
- **Conflict Resolver:** An AI-powered tool that scans the entire Codex for logical, chronological, or narrative inconsistencies. It then presents a list of detected conflicts for the user to review.

---

## 3. The Oracle: Advanced AI Tools

The Oracle is a collection of powerful AI tools for analysis, simulation, and specialized content generation.

### 3.1. Analysis & Simulation
- **Web of Intrigue:** Analyzes the entire Codex to infer relationships between entities. It generates and displays an interactive, force-directed graph using **D3.js**, where nodes represent lore entities and links represent their relationships (e.g., "Ally," "Enemy").
- **Living World Simulator:** A generative simulation engine. The user provides a catalyst event, and the AI predicts a chain of consequences, simulating how the world and its inhabitants would react over time.

### 3.2. Plot Weaver
A dedicated page for visualizing and managing the branching narratives created in The Scribe. It displays saved plots as interactive, nested trees.

### 3.3. Generator Hub
The Generator Hub is the launchpad for a suite of specialized, single-purpose AI tools, each on its own dedicated page.
- **Adventure Scribe:** Generates multi-step quest outlines.
- **Scribe's Desk:** Writes in-world artifacts (letters, journals) in a character's voice.
- **Character Biographer:** Creates detailed, long-form biographies for characters.
- **Name Generator:** Generates thematic names with phonetic pronunciations and audio playback via TTS.
- **Dungeon Generator:** Procedurally generates dungeon maps with various algorithms. The output can be exported as PNG, JSON, or ASCII text.
- **Language Generator:** Constructs a unique language from scratch, including phonology, grammar, vocabulary, and a full SVG-based writing system.
- **Sound Effects Designer:** Creates detailed recipes for complex sound effects by breaking them down into constituent layers.
- **Interactive Map:** Generates a high-quality SVG world map from a text description and provides an interface for placing and managing custom markers. The map data can be exported as GeoJSON.
- **Timeline Viewer:** Generates a sequence of historical events and displays them on an interactive, zoomable timeline powered by **D3.js**.
- **Chaos Engine:** Injects random, disruptive events into the world to spark creativity. It includes a "Quantum Dice" mode for generating escalating chains of catastrophes.

---

## 4. Advanced Project & Data Management

### 4.1. Echo Realms
A powerful feature for non-destructive experimentation.
- **Forking a Project:** Users can fork any project into an "Echo Realm" by providing a "what-if" scenario (e.g., "What if magic was outlawed?").
- **AI-Powered Regeneration:** The AI uses this scenario to regenerate the entire Codex, creating a complete, internally consistent alternate reality.
- **Sandbox Environment:** Echo Realms are managed alongside base projects, and all application tools function within the context of the active realm.

### 4.2. Lore Vault
A secure, offline-first solution for sharing and backing up projects.
- **Encrypted Export:** Any project can be exported as a single `.chimera` file. The user provides a password, and all project data is encrypted client-side using the browser's native **Web Crypto API (AES-GCM)**.
- **Secure Import:** An encrypted `.chimera` file can be imported. The user provides the password to decrypt the data client-side. The application intelligently re-maps all internal IDs during import to prevent conflicts with existing projects.

---

## 5. Sibyl: Your Personalized Companion

Sibyl is an always-on AI companion that resides in a collapsible sidebar, designed to be a co-creative partner across all application features.
- **Lore-Grounded Chat:** Sibyl uses a **Retrieval-Augmented Generation (RAG)** process, providing it with the full context of your Codex and active documents to answer questions and provide suggestions with high accuracy and lore consistency.
- **Style Analysis:** Sibyl can analyze all documents and lore in a project to learn the user's unique writing style, themes, and vocabulary. This profile is then used to tailor its suggestions.
- **"Mind Meld" Voice Sessions:** Users can engage in voice-to-text brainstorming sessions using the browser's **SpeechRecognition API**. The AI transcribes the user's speech in real-time and responds in the chat.
- **"Possession Roulette":** For chaotic inspiration, Sibyl can randomly "possess" a character from the Codex, adopting their personality and answering questions in-character.
- **Inspiration Sparks:** Sibyl can generate random, context-aware "what-if" questions or plot hooks that appear as dismissible pop-up notifications.
