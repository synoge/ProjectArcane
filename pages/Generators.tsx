
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import HelpModal from '../components/HelpModal';
import { useConfig } from '../context/ConfigContext';
import PageHeader from '../components/PageHeader';
import { GeneratorAvailabilityMeta } from '../types';
import { isLocalImageConfigured } from '../services/ai/localImageProvider';
import { getImageProviderBadge, getProviderBadge, hasLocalTextModel } from '../services/brand';

interface GeneratorCardProps {
  to: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  experimental?: boolean;
  availability?: GeneratorAvailabilityMeta;
}

const availabilityTone = (availability?: GeneratorAvailabilityMeta) => {
  switch (availability?.availability) {
    case 'needs_setup':
      return 'border-cyan-400/30 bg-cyan-500/10 text-cyan-100';
    case 'unsupported':
    case 'disabled':
      return 'border-[var(--atelier-ember)]/30 bg-[var(--atelier-ember)]/10 text-rose-100';
    default:
      return 'border-[var(--color-accent-secondary)]/30 bg-[var(--color-accent-secondary)]/10 text-[var(--text-main)]';
  }
};

const GeneratorCard: React.FC<GeneratorCardProps> = ({ to, icon, title, description, experimental, availability }) => {
  const content = (
    <div className={`block h-full rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-panel)]/80 p-6 text-left transition-all duration-300 ${availability?.availability === 'available' || !availability ? 'hover:border-[var(--color-accent)]/50 hover:-translate-y-0.5' : 'opacity-85'}`}>
      <div className="mb-3 flex items-center">
        <div className="mr-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-black/20 text-[var(--color-accent)]">
          {icon}
        </div>
        <div>
          <h3 className="text-xl font-bold text-white">{title}</h3>
          <div className="mt-1 flex flex-wrap gap-2">
            {experimental && <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--atelier-ember)]">Experimental</span>}
            {availability?.badges?.map(badge => (
              <span key={badge} className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] ${availabilityTone(availability)}`}>
                {badge.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="flex-grow text-gray-400">{description}</p>
      {availability?.availabilityReason && (
        <div className="mt-4 text-sm text-gray-300">{availability.availabilityReason}</div>
      )}
    </div>
  );

  if (availability && availability.availability !== 'available') {
    return <div className="block h-full cursor-not-allowed">{content}</div>;
  }

  return <Link to={to}>{content}</Link>;
};

const generators = [
    { to: '/oracle/web', icon: <Icon name="share2" className="w-8 h-8" />, title: 'Web of Intrigue', description: 'Visualize the complex relationships between your lore entities.' },
    { to: '/oracle/meta-arc', icon: <Icon name="network" className="w-8 h-8" />, title: 'Meta-Arc Visualizer', description: 'View a high-level visualization of your story\'s interwoven plotlines.' },
    { to: '/oracle/simulator', icon: <Icon name="globe2" className="w-8 h-8" />, title: 'Living World Simulator', description: 'Simulate events and watch your world evolve over time.' },
    { to: '/oracle/family-tree', icon: <Icon name="users" className="w-8 h-8" />, title: 'Family Tree Visualizer', description: 'Generate and display genealogical webs for your characters.' },
    { to: '/oracle/diplomacy-web', icon: <Icon name="handshake" className="w-8 h-8" />, title: 'Diplomacy Web', description: 'Map out the complex political relationships between factions.' },
    { to: '/oracle/org-chart', icon: <Icon name="users2" className="w-8 h-8" />, title: 'Organizational Chart', description: 'Visualize the internal hierarchy of your organizations.' },
    { to: '/oracle/generators/adventure-scribe', icon: <Icon name="scrollText" className="w-8 h-8" />, title: 'Adventure Scribe', description: 'Generate multi-step quest outlines grounded in your world lore.' },
    { to: '/oracle/generators/scribes-desk', icon: <Icon name="bookUser" className="w-8 h-8" />, title: 'Scribe\'s Desk', description: 'Write in-world artifacts like letters or journals in a character\'s voice.' },
    { to: '/oracle/generators/character-biographer', icon: <Icon name="fileUser" className="w-8 h-8" />, title: 'Character Biographer', description: 'Create detailed and compelling biographies for your characters.' },
    { to: '/oracle/generators/dungeon-generator', icon: <Icon name="grid3x3" className="w-8 h-8" />, title: 'Dungeon Generator', description: 'Procedurally generate dungeon maps using various algorithms.' },
    { to: '/oracle/generators/language-generator', icon: <Icon name="languages" className="w-8 h-8" />, title: 'Language & Name Generator', description: 'Construct a unique language from scratch and generate consistent names.' },
    { to: '/oracle/generators/sound-effects', icon: <Icon name="music4" className="w-8 h-8" />, title: 'Soundscape Generator', description: 'Generate atmospheric soundscapes with multiple audio layers and an accompanying image.', experimental: true },
    { to: '/oracle/generators/starmap-forge', icon: <Icon name="map" className="w-8 h-8" />, title: 'StarMap Forge', description: 'Generate interactive 2D stellar maps for your sci-fi worlds.' },
    { to: '/oracle/generators/interactive-map', icon: <Icon name="mapPin" className="w-8 h-8" />, title: 'Interactive Map', description: 'A full-featured, layer-based map builder with an asset library.' },
    { to: '/oracle/generators/timeline-viewer', icon: <Icon name="ganttChartSquare" className="w-8 h-8" />, title: 'Timeline Viewer', description: 'Generate and visualize a sequence of historical events for your world.' },
    { to: '/oracle/generators/chaos-engine', icon: <Icon name="zap" className="w-8 h-8" />, title: 'Chaos Engine', description: 'Inject random, disruptive events into your world to spark creativity.', experimental: true },
    { to: '/oracle/generators/subtext-archaeologist', icon: <Icon name="searchCode" className="w-8 h-8" />, title: 'Subtext Archaeologist', description: 'Analyze your writing for unspoken tensions, hidden themes, and subtext.' },
    { to: '/oracle/generators/cultural-genome-builder', icon: <Icon name="globe" className="w-8 h-8" />, title: 'Cultural Genome Builder', description: 'Generate deep cultural systems: beliefs, taboos, rituals, and slang.', experimental: true },
    { to: '/oracle/generators/antagonist-journal', icon: <Icon name="bookMarked" className="w-8 h-8" />, title: 'Antagonist\'s Journal', description: 'Generate a secret diary from your villain\'s perspective.', experimental: true },
    { to: '/oracle/generators/economic-simulator', icon: <Icon name="landmark" className="w-8 h-8" />, title: 'Economic Simulator', description: 'Model your world\'s economy, from trade routes to war impacts.', experimental: true },
    { to: '/oracle/generators/statblock-generator', icon: <Icon name="fileText" className="w-8 h-8" />, title: 'Statblock Generator', description: 'Create and manage TTRPG statblocks for your world\'s entities.', experimental: true },
    { to: '/oracle/generators/roll-table-generator', icon: <Icon name="dices" className="w-8 h-8" />, title: 'Roll Table Generator', description: 'Build sortable and rollable tables for random generation.', experimental: true },
    { to: '/oracle/generators/rodin-3d', icon: <Icon name="box" className="w-8 h-8" />, title: 'Rodin 3D Modeler', description: 'Generate 3D models from text prompts with the fictional Rodin AI.', experimental: true },
    { to: '/oracle/generators/genesis-engine', icon: <Icon name="sunrise" className="w-8 h-8" />, title: 'Genesis Engine', description: 'Generate an entire world based on a single character, location, or idea.' },
    { to: '/oracle/generators/calendar', icon: <Icon name="calendar" className="w-8 h-8" />, title: 'Calendar Weaver', description: 'Design intricate custom calendars with unique eras, months, and celestial cycles.' },
];

const Generators: React.FC = () => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const { config } = useConfig();
  const providerBadge = getProviderBadge(config);
  const imageBadge = getImageProviderBadge(config);
  const imageReady = isLocalImageConfigured(config);
  const textReady = hasLocalTextModel(config);
  const textBadges = textReady ? ['local', providerBadge.detail] : ['needs_setup'];
  const imageBadges = imageReady ? ['offline', imageBadge.detail] : ['needs_setup'];
  const generatorAvailability: Record<string, GeneratorAvailabilityMeta> = {
    '/oracle/generators/adventure-scribe': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/scribes-desk': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/character-biographer': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/language-generator': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/timeline-viewer': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/genesis-engine': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/subtext-archaeologist': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/starmap-forge': textReady
      ? { availability: 'available', badges: textBadges, availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup'] },
    '/oracle/generators/cultural-genome-builder': textReady
      ? { availability: 'available', badges: [...textBadges, 'experimental'], availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup', 'experimental'] },
    '/oracle/generators/antagonist-journal': textReady
      ? { availability: 'available', badges: [...textBadges, 'experimental'], availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup', 'experimental'] },
    '/oracle/generators/economic-simulator': textReady
      ? { availability: 'available', badges: [...textBadges, 'experimental'], availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup', 'experimental'] },
    '/oracle/generators/statblock-generator': textReady
      ? { availability: 'available', badges: [...textBadges, 'experimental'], availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup', 'experimental'] },
    '/oracle/generators/roll-table-generator': textReady
      ? { availability: 'available', badges: [...textBadges, 'experimental'], availabilityReason: `Runs on ${providerBadge.label}: ${providerBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Configure an embedded or external local text model in Settings.', badges: ['needs_setup', 'experimental'] },
    '/oracle/generators/interactive-map': imageReady
      ? { availability: 'available', badges: imageBadges, availabilityReason: `Runs on ${imageBadge.label}: ${imageBadge.detail}.` }
      : { availability: 'needs_setup', availabilityReason: 'Requires a local ComfyUI image endpoint for map backgrounds.', badges: ['needs_setup'] },
    '/oracle/generators/sound-effects': { availability: 'disabled', availabilityReason: 'This generator still depends on unfinished multimodal local workflows.', badges: ['unavailable', 'experimental'] },
    '/oracle/generators/rodin-3d': { availability: 'unsupported', availabilityReason: '3D generation is not supported in the current offline desktop build.', badges: ['unavailable', 'experimental'] },
  };
  const visibleGenerators = generators.filter(generator => config.experimentalFeatures?.advancedGenerators ? true : !generator.experimental);
  const groupedGenerators = {
    analysis: visibleGenerators.filter(item => ['/oracle/web', '/oracle/meta-arc', '/oracle/family-tree', '/oracle/diplomacy-web', '/oracle/org-chart', '/oracle/generators/subtext-archaeologist'].includes(item.to)),
    simulation: visibleGenerators.filter(item => ['/oracle/simulator', '/oracle/generators/chaos-engine', '/oracle/generators/economic-simulator'].includes(item.to)),
    generators: visibleGenerators.filter(item => ['/oracle/generators/adventure-scribe', '/oracle/generators/scribes-desk', '/oracle/generators/character-biographer', '/oracle/generators/dungeon-generator', '/oracle/generators/language-generator', '/oracle/generators/sound-effects', '/oracle/generators/statblock-generator', '/oracle/generators/roll-table-generator', '/oracle/generators/genesis-engine', '/oracle/generators/calendar', '/oracle/generators/rodin-3d'].includes(item.to)),
    maps: visibleGenerators.filter(item => ['/oracle/generators/starmap-forge', '/oracle/generators/interactive-map', '/oracle/generators/timeline-viewer'].includes(item.to)),
  };

  const sectionDescriptions: Record<string, string> = {
    Analysis: 'Read structure, relationships, and hidden signals from your current project material.',
    Simulation: 'Model consequences and system behavior using your existing lore as the starting state.',
    Generators: 'Produce supporting material that feeds back into core authoring workflows.',
    'Maps & Graphs': 'Spatial and relationship views for projects that need more than text alone.',
  };

  return (
    <div className="p-8 h-full flex flex-col bg-[var(--bg-app)]">
       {isHelpOpen && <HelpModal contentKey="GENERATORS" onClose={() => setIsHelpOpen(false)} />}
      <PageHeader
        eyebrow="Observatory"
        title="Advanced tool wing"
        description="Analysis, simulation, generators, and maps or graphs grouped outside the core authoring loop."
        actions={
          <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full">
            <Icon name="helpCircle" />
          </button>
        }
      />
      
      <div className="flex-grow overflow-y-auto pr-4 -mr-4">
        <div className="space-y-8">
            {[
              ['Analysis', groupedGenerators.analysis],
              ['Simulation', groupedGenerators.simulation],
              ['Generators', groupedGenerators.generators],
              ['Maps & Graphs', groupedGenerators.maps],
            ].map(([label, items]) => (
              <section key={label}>
                <div className="mb-4">
                  <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">{label}</div>
                  <div className="mt-1 text-sm text-gray-500">{sectionDescriptions[label]}</div>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {items.sort((a,b) => a.title.localeCompare(b.title)).map((gen) => (
                      <GeneratorCard 
                          key={gen.to} 
                          to={gen.to}
                          title={gen.title}
                          description={gen.description}
                          icon={gen.icon}
                          experimental={gen.experimental}
                          availability={generatorAvailability[gen.to] || { availability: 'available', badges: ['tool'] }}
                      />
                  ))}
                </div>
              </section>
            ))}
        </div>
      </div>
    </div>
  );
};

export default Generators;
