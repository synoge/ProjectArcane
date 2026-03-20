
import { DungeonAlgorithm, DungeonData, NameType, CharacterRace, RollTableEntry, RollTable, LanguageProfile } from '../types';

// --- NAME DATA ---
const SYLLABLES: Record<string, string[]> = {
    human: ['al', 'an', 'ar', 'bel', 'con', 'cor', 'dan', 'dor', 'el', 'en', 'fa', 'fin', 'gal', 'gan', 'hal', 'ian', 'jen', 'kal', 'kas', 'lan', 'len', 'mar', 'mer', 'nal', 'nor', 'ol', 'om', 'per', 'ra', 'ran', 'sar', 'sel', 'tan', 'tor', 'val', 'ven', 'win'],
    elf: ['ae', 'ael', 'aer', 'ai', 'al', 'am', 'an', 'ar', 'as', 'au', 'ea', 'el', 'en', 'er', 'es', 'eth', 'fa', 'fe', 'fi', 'fo', 'gal', 'gan', 'il', 'in', 'ir', 'is', 'la', 'le', 'li', 'lin', 'lo', 'ma', 'me', 'mi', 'na', 'ne', 'no', 'or', 'os', 'ra', 're', 'ri', 'sa', 'se', 'si', 'ta', 'te', 'th', 'ti', 'ul', 'um', 'un', 'va', 've', 'vi', 'ya', 'ye', 'za', 'ze'],
    dwarf: ['bal', 'bom', 'bor', 'bof', 'dwal', 'dor', 'fil', 'glo', 'gim', 'kili', 'no', 'ori', 'oin', 'thor', 'thrain', 'dur', 'bar', 'zar', 'grim', 'bak', 'rak', 'grum', 'drak'],
    orc: ['grak', 'grok', 'thok', 'mug', 'zug', 'log', 'rok', 'brok', 'krag', 'mag', 'thrak', 'gorg', 'vark', 'zog', 'krug', 'bash', 'gnash', 'crush'],
    place: ['wood', 'dale', 'ford', 'glen', 'hill', 'mount', 'peak', 'river', 'stream', 'vale', 'water', 'field', 'haven', 'keep', 'watch', 'guard', 'rest', 'end', 'fall', 'deep', 'wall', 'gate', 'bridge', 'tower', 'spire', 'citadel', 'bastion', 'hold', 'fast', 'moor', 'marsh', 'swamp', 'fen', 'bog', 'waste', 'desert', 'sands', 'dunes', 'canyon', 'gorge', 'cliff', 'bluff', 'ridge', 'pass', 'gap', 'hollow', 'cave', 'cavern', 'mine', 'pit', 'tomb', 'grave', 'crypt', 'shrine', 'temple', 'sanctuary', 'abbey', 'monastery', 'convent', 'priory', 'cathedral', 'chapel', 'church', 'basilica', 'palace', 'castle', 'fortress', 'fort', 'outpost', 'camp', 'settlement', 'village', 'town', 'city', 'capital', 'metropolis', 'port', 'harbor', 'dock', 'quay', 'wharf', 'landing', 'anchorage', 'road', 'way', 'path', 'trail', 'track', 'route', 'street', 'avenue', 'boulevard', 'lane', 'alley', 'court', 'square', 'plaza', 'market', 'bazaar', 'shop', 'store', 'inn', 'tavern', 'pub', 'bar', 'hotel', 'motel', 'hostel', 'lodge', 'resort', 'spa', 'bath', 'sauna', 'gym', 'school', 'college', 'university', 'academy', 'institute', 'library', 'museum', 'gallery', 'theater', 'cinema', 'stadium', 'arena', 'colosseum', 'park', 'garden', 'zoo', 'aquarium', 'farm', 'ranch', 'plantation', 'vineyard', 'orchard', 'forest', 'jungle', 'grove', 'thicket', 'copse', 'woodland', 'bush', 'scrub', 'heath', 'meadow', 'pasture', 'grassland', 'prairie', 'savanna', 'steppe', 'tundra', 'taiga'],
};

// --- PRESET ROLL TABLES ---
export const PRESET_TABLES: Record<string, Omit<RollTable, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>> = {
    'common-loot': {
        name: 'Common Dungeon Loot',
        description: 'Items found in pockets, crates, or loose treasure piles.',
        entries: [
            { weight: 5, value: '1d6 Gold Pieces' },
            { weight: 5, value: 'A handful of silver coins' },
            { weight: 2, value: 'A small gemstone (10gp)' },
            { weight: 3, value: 'A potion of healing (minor)' },
            { weight: 4, value: 'A rusted iron key' },
            { weight: 1, value: 'A scroll with a cantrip' },
            { weight: 4, value: 'Rations (1 day)' },
            { weight: 3, value: 'A torch' },
            { weight: 3, value: '50ft of Hemp Rope' },
            { weight: 2, value: 'A strange, glowing moss' }
        ]
    },
    'forest-encounters': {
        name: 'Forest Encounters',
        description: 'Events or creatures met while traveling through woodlands.',
        entries: [
            { weight: 4, value: '1d4 Wolves hunting' },
            { weight: 3, value: 'A giant spider web blocking the path' },
            { weight: 2, value: 'A Dryad watching from a tree' },
            { weight: 5, value: 'A merchant cart with a broken wheel' },
            { weight: 4, value: '1d6 Bandits setting up an ambush' },
            { weight: 3, value: 'An abandoned campsite' },
            { weight: 1, value: 'An Owlbear (asleep)' },
            { weight: 4, value: 'A sudden rainstorm makes the ground muddy' }
        ]
    },
    'tavern-rumors': {
        name: 'Tavern Rumors',
        description: 'Gossip heard at the local watering hole.',
        entries: [
            { weight: 3, value: 'The blacksmith is looking for rare ore from the northern mines.' },
            { weight: 3, value: 'Rats in the cellar are getting unusually large.' },
            { weight: 2, value: 'A ghost ship was seen in the harbor last night.' },
            { weight: 4, value: 'The local lord is raising taxes again.' },
            { weight: 1, value: 'Someone found a map to a lost city in an old book.' },
            { weight: 3, value: 'Wolves have been attacking livestock near the edge of town.' }
        ]
    }
};

// Basic mapping for IPA symbols to Roman characters for better readability
const IPA_TO_ENGLISH: Record<string, string> = {
    'ʃ': 'sh', 'ʧ': 'ch', 'ð': 'th', 'θ': 'th', 'ŋ': 'ng', 'j': 'y', 'ʒ': 'zh', 'ʤ': 'j', 'ʔ': "'",
    'æ': 'a', 'ɑ': 'a', 'ɔ': 'o', 'ə': 'a', 'ɛ': 'e', 'ɪ': 'i', 'u': 'u', 'ʊ': 'u', 'ʌ': 'u',
    'aɪ': 'ai', 'eɪ': 'ei', 'oʊ': 'ou', 'aʊ': 'au', 'ɔɪ': 'oi',
    'ː': '', 'ˈ': '', 'ˌ': ''
};

const transliterate = (text: string): string => {
    let result = '';
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        // Check for two-character IPA symbols first if needed, but here simple mapping
        result += IPA_TO_ENGLISH[char] || char;
    }
    return result;
};

export const proceduralService = {
    generateName: (type: NameType, race?: CharacterRace): string => {
        const parts = [];
        let list = SYLLABLES['human']; // default

        if (type === 'Character' && race) {
            const key = race.toLowerCase();
            if (key in SYLLABLES) list = SYLLABLES[key];
            // Fallbacks for other races based on vibes
            else if (key === 'vampire') list = [...SYLLABLES['human'], ...SYLLABLES['elf']];
            else if (key === 'cultist') list = SYLLABLES['human'];
            else if (key === 'cyborg') list = [...SYLLABLES['human'], ...SYLLABLES['dwarf']];
            else if (key === 'automaton') list = ['x', 'unit', 'alpha', 'beta', 'prime', 'zero', 'one'];
        } else if (type === 'Place') {
            list = SYLLABLES['place'];
            const prefix = SYLLABLES['human'][Math.floor(Math.random() * SYLLABLES['human'].length)];
            const suffix = list[Math.floor(Math.random() * list.length)];
            return prefix.charAt(0).toUpperCase() + prefix.slice(1) + suffix;
        }

        const numParts = Math.floor(Math.random() * 2) + 2; // 2 or 3 syllables
        for (let i = 0; i < numParts; i++) {
            parts.push(list[Math.floor(Math.random() * list.length)]);
        }
        
        const rawName = parts.join('');
        return rawName.charAt(0).toUpperCase() + rawName.slice(1);
    },

    generateNameFromProfile: (profile: LanguageProfile): { ipa: string, romanized: string } => {
        const consonants = profile.phonology.consonants.map(c => c.ipa);
        const vowels = profile.phonology.vowels.map(v => v.ipa);
        
        if (consonants.length === 0 || vowels.length === 0) return { ipa: "Unnamed", romanized: "Unnamed" };

        // Simple CVC or CV generation logic based on available phonemes
        const length = Math.floor(Math.random() * 2) + 2; // 2 to 3 syllables
        let nameIPA = "";

        const getRandomChar = (list: string[]) => list[Math.floor(Math.random() * list.length)];

        // Very basic structure: C V (C)
        for (let i = 0; i < length; i++) {
            nameIPA += getRandomChar(consonants);
            nameIPA += getRandomChar(vowels);
            if (Math.random() > 0.5) { // 50% chance to close the syllable
                 nameIPA += getRandomChar(consonants);
            }
        }

        const romanized = transliterate(nameIPA);
        const capitalizedRoman = romanized.charAt(0).toUpperCase() + romanized.slice(1);

        return {
            ipa: `/${nameIPA}/`,
            romanized: capitalizedRoman
        };
    },

    generateDungeon: (algo: DungeonAlgorithm, w: number, h: number, seed: string): DungeonData => {
        // Initialize grid (0 = wall, 1 = floor)
        let layout = Array(h).fill(0).map(() => Array(w).fill(0));
        const rooms: {x: number, y: number, width: number, height: number}[] = [];

        // Simple Pseudo-random number generator based on seed
        let seedVal = 0;
        for(let i=0; i<seed.length; i++) seedVal += seed.charCodeAt(i);
        const random = () => {
            const x = Math.sin(seedVal++) * 10000;
            return x - Math.floor(x);
        };

        if (algo === 'Cellular') {
            // Cellular Automata for organic caves
            // 1. Random fill
            for (let y = 1; y < h - 1; y++) {
                for (let x = 1; x < w - 1; x++) {
                    layout[y][x] = random() > 0.45 ? 1 : 0;
                }
            }
            // 2. Smooth (4-5 rule)
            for (let i = 0; i < 5; i++) {
                const newLayout = layout.map(row => [...row]);
                for (let y = 1; y < h - 1; y++) {
                    for (let x = 1; x < w - 1; x++) {
                        let neighbors = 0;
                        for (let dy = -1; dy <= 1; dy++) {
                            for (let dx = -1; dx <= 1; dx++) {
                                if (dx === 0 && dy === 0) continue;
                                if (layout[y + dy][x + dx] === 1) neighbors++;
                            }
                        }
                        if (neighbors > 4) newLayout[y][x] = 1;
                        else if (neighbors < 4) newLayout[y][x] = 0;
                    }
                }
                layout = newLayout;
            }
        } else {
            // BSP / Digger (Boxy rooms)
             const splitContainer = (x: number, y: number, width: number, height: number, depth: number) => {
                if (depth > 4 || width < 10 || height < 10) {
                    // Create room
                    const roomW = Math.floor(random() * (width - 4)) + 4;
                    const roomH = Math.floor(random() * (height - 4)) + 4;
                    const roomX = x + Math.floor(random() * (width - roomW));
                    const roomY = y + Math.floor(random() * (height - roomH));
                    rooms.push({x: roomX, y: roomY, width: roomW, height: roomH});
                    for(let i=roomY; i<roomY+roomH; i++) {
                        for(let j=roomX; j<roomX+roomW; j++) {
                            if(i >= 1 && i < h-1 && j >= 1 && j < w-1) layout[i][j] = 1;
                        }
                    }
                    return;
                }
                
                const splitHorizontally = random() > 0.5;
                if (splitHorizontally) {
                    const splitY = Math.floor(height / 2) + Math.floor(random() * (height/4)) - Math.floor(height/8);
                    splitContainer(x, y, width, splitY, depth + 1);
                    splitContainer(x, y + splitY, width, height - splitY, depth + 1);
                } else {
                    const splitX = Math.floor(width / 2) + Math.floor(random() * (width/4)) - Math.floor(width/8);
                    splitContainer(x, y, splitX, height, depth + 1);
                    splitContainer(x + splitX, y, width - splitX, height, depth + 1);
                }
            };
            
            splitContainer(1, 1, w-2, h-2, 0);
            
            // Connect rooms simply
            for (let i = 0; i < rooms.length - 1; i++) {
                const r1 = rooms[i];
                const r2 = rooms[i+1];
                const cx1 = Math.floor(r1.x + r1.width/2);
                const cy1 = Math.floor(r1.y + r1.height/2);
                const cx2 = Math.floor(r2.x + r2.width/2);
                const cy2 = Math.floor(r2.y + r2.height/2);
                
                // Draw corridor
                let x = cx1, y = cy1;
                while(x !== cx2) {
                    layout[y][x] = 1;
                    x += (cx2 > x ? 1 : -1);
                }
                while(y !== cy2) {
                    layout[y][x] = 1;
                    y += (cy2 > y ? 1 : -1);
                }
            }
        }

        return { layout, rooms };
    }
};
