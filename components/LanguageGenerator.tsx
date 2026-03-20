
import React, { useState, useCallback, useRef } from 'react';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';
import { LanguageProfile, LanguageGenre, LanguageComplexity, LanguagePhoneticStyle, PrebuiltVoice, ScriptType, ScriptStyle, WritingDirection, LoreEntity, DocType } from '../types';
import { Wand2, Volume2, Loader2, Languages, ChevronDown, ChevronRight, Save, Download, Type, FileType, Copy, Check } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { proceduralService } from '../services/proceduralService';
import * as opentype from 'opentype.js';

const genres: LanguageGenre[] = ['Fantasy', 'Sci-Fi', 'Horror'];
const complexities: LanguageComplexity[] = ['Simple', 'Intermediate', 'Advanced'];
const phoneticStyles: LanguagePhoneticStyle[] = ['Melodic', 'Guttural', 'Eerie', 'Synthetic', 'Alien'];
const allVoices: PrebuiltVoice[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const scriptTypes: ScriptType[] = ['Alphabetic', 'Syllabic', 'Logographic', 'Runes', 'Glyphs'];
const scriptStyles: ScriptStyle[] = ['Angular', 'Flowing', 'Jagged', 'Minimalist', 'Ornate'];
const writingDirections: WritingDirection[] = ['Left-to-Right', 'Right-to-Left', 'Top-to-Bottom'];

const RenderWordInScript: React.FC<{ text: string, glyphMap: Map<string, string> }> = ({ text, glyphMap }) => {
    const glyphs: string[] = [];
    // Convert to lowercase to match the expected A-Z keys for transliteration
    let currentText = text.toLowerCase().replace(/[^a-z]/g, ''); // basic stripping of non-alpha chars for simple transliteration
    
    // If empty after strip, try original (in case it's IPA based)
    if (!currentText) currentText = text;

    const sortedKeys = [...glyphMap.keys()].sort((a, b) => b.length - a.length);

    while (currentText.length > 0) {
        let foundMatch = false;
        for (const key of sortedKeys) {
            if (currentText.startsWith(key)) {
                glyphs.push(glyphMap.get(key)!);
                currentText = currentText.substring(key.length);
                foundMatch = true;
                break;
            }
        }
        if (!foundMatch) {
            // If no match, advance one character
            currentText = currentText.substring(1);
        }
    }

    if (glyphs.length === 0) return null;

    return (
        <div className="flex items-center space-x-0.5 mt-1 flex-wrap">
            {glyphs.map((svgContent, i) => {
                const sanitizedSvg = svgContent.trim().replace(/^["']|["']$/g, ''); // remove potential wrapping quotes
                return (
                    <div key={i} className="w-5 h-5">
                        {sanitizedSvg.startsWith('<svg') ? (
                            <div dangerouslySetInnerHTML={{ __html: sanitizedSvg.replace('<svg ', '<svg class="fill-current text-gray-300" ') }} />
                        ) : (
                            <svg viewBox="0 0 100 100" className="fill-current text-gray-300"><path d={sanitizedSvg} /></svg>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean; }> = ({ title, children, defaultOpen = true }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-800/50">
            <div className="flex justify-between items-center cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
                <h3 className="text-xl font-semibold text-indigo-300">{title}</h3>
                {isOpen ? <ChevronDown /> : <ChevronRight />}
            </div>
            {isOpen && <div className="mt-3 border-t border-gray-700/50 pt-3">{children}</div>}
        </div>
    );
};


const LanguageGenerator: React.FC = () => {
  const { currentProject } = useProject();
  const { runTask, tasks } = useTask();
  const [genre, setGenre] = useState<LanguageGenre>('Fantasy');
  const [complexity, setComplexity] = useState<LanguageComplexity>('Intermediate');
  const [phoneticStyle, setPhoneticStyle] = useState<LanguagePhoneticStyle>('Melodic');
  const [culturalContext, setCulturalContext] = useState('A society of forest-dwelling elves with a deep connection to nature and magic.');
  const [voice, setVoice] = useState<PrebuiltVoice>('Zephyr');
  
  const [generateScript, setGenerateScript] = useState(true);
  const [scriptType, setScriptType] = useState<ScriptType>('Alphabetic');
  const [scriptStyle, setScriptStyle] = useState<ScriptStyle>('Flowing');
  const [writingDirection, setWritingDirection] = useState<WritingDirection>('Left-to-Right');
  const [showScriptSettings, setShowScriptSettings] = useState(false);
  
  const [languageProfile, setLanguageProfile] = useState<LanguageProfile | null>(null);
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [playingPhoneme, setPlayingPhoneme] = useState<string | null>(null);
  const [playingSample, setPlayingSample] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  // Name Generator State
  const [generatedNames, setGeneratedNames] = useState<{ ipa: string, romanized: string }[]>([]);
  const [numNames, setNumNames] = useState(10);

  const isLoading = tasks.some(t => t.name === 'Generating Language' && t.status === 'running');
  const isSaving = tasks.some(t => t.name === 'Saving Language to Codex' && t.status === 'running');

  const handleGenerate = useCallback(() => {
    setLanguageProfile(null);
    setSaveSuccess(false);
    setGeneratedNames([]);
    const generationLogic = () => api.generators.generateLanguage(
        genre, complexity, phoneticStyle, culturalContext, 
        generateScript, scriptType, scriptStyle, writingDirection
    );

    runTask('Generating Language', generationLogic, (profile) => {
        setLanguageProfile(profile);
    });
  }, [genre, complexity, phoneticStyle, culturalContext, generateScript, scriptType, scriptStyle, writingDirection, runTask]);

  const handleGenerateNames = () => {
    if (!languageProfile) return;
    const names = [];
    for (let i = 0; i < numNames; i++) {
        names.push(proceduralService.generateNameFromProfile(languageProfile));
    }
    setGeneratedNames(names);
  };

  const handleSaveToCodex = useCallback(() => {
    if (!languageProfile || !currentProject) return;

    const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
        id: `lang-${Date.now()}`,
        projectId: currentProject.id,
        name: languageProfile.name,
        doc_type: DocType.LANGUAGE_DOC,
        content: JSON.stringify(languageProfile, null, 2),
        metadata: { source: 'Language Generator' },
    };

    const logic = () => dbService.saveLoreEntity(newLore as LoreEntity, "Generated from Language Generator");

    runTask('Saving Language to Codex', logic, () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        alert(`Language "${newLore.name}" saved to Codex.`);
    });
  }, [languageProfile, currentProject, runTask]);

  const convertPathToCommands = (path: opentype.Path, d: string) => {
      // Simple SVG path parser for M, L, C, Q, Z commands
      // This is a basic implementation suitable for AI-generated simple paths
      const commands = d.match(/([a-zA-Z])|([-+]?\d*\.?\d+)/g);
      if (!commands) return;

      let currentCmd = '';
      let i = 0;
      
      // Standard SVG is 100x100 y-down. Font is typically 1000x1000 y-up.
      // We scale by 10 and flip Y (1000 - y * 10)
      const scale = 10;
      const transY = (y: number) => 800 - (y * scale); // 800 ascender baseline approx
      const transX = (x: number) => x * scale;

      while (i < commands.length) {
          const token = commands[i];
          if (/[a-zA-Z]/.test(token)) {
              currentCmd = token;
              i++;
          }

          switch (currentCmd) {
              case 'M': { // MoveTo
                  const x = parseFloat(commands[i++]);
                  const y = parseFloat(commands[i++]);
                  path.moveTo(transX(x), transY(y));
                  break;
              }
              case 'L': { // LineTo
                  const x = parseFloat(commands[i++]);
                  const y = parseFloat(commands[i++]);
                  path.lineTo(transX(x), transY(y));
                  break;
              }
              case 'Q': { // QuadraticBezier
                  const x1 = parseFloat(commands[i++]);
                  const y1 = parseFloat(commands[i++]);
                  const x = parseFloat(commands[i++]);
                  const y = parseFloat(commands[i++]);
                  path.quadraticCurveTo(transX(x1), transY(y1), transX(x), transY(y));
                  break;
              }
              case 'C': { // CubicBezier
                  const x1 = parseFloat(commands[i++]);
                  const y1 = parseFloat(commands[i++]);
                  const x2 = parseFloat(commands[i++]);
                  const y2 = parseFloat(commands[i++]);
                  const x = parseFloat(commands[i++]);
                  const y = parseFloat(commands[i++]);
                  path.curveTo(transX(x1), transY(y1), transX(x2), transY(y2), transX(x), transY(y));
                  break;
              }
              case 'Z': { // ClosePath
                  path.close();
                  // Z has no args, loop continues to next command or end
                  break;
              }
              default:
                  // Skip unknown or unhandled commands for safety
                  i++; 
                  break;
          }
      }
  };

  const handleDownloadFont = useCallback(async (format: 'ttf' | 'otf' | 'woff' | 'eot') => {
    if (!languageProfile?.writingSystem || !opentype) {
        console.error("Opentype.js not loaded or no writing system.");
        return;
    }
    
    try {
        const glyphsList: opentype.Glyph[] = [];
        const keys = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        const notdefGlyph = new opentype.Glyph({
            name: '.notdef',
            unicode: 0,
            advanceWidth: 500,
            path: new opentype.Path()
        });
        glyphsList.push(notdefGlyph);

        languageProfile.writingSystem.glyphs.forEach((glyph, index) => {
            // If IPA is a single char, use it as the unicode char, otherwise fallback to sequence
            let char = glyph.ipa.length === 1 ? glyph.ipa : keys[index];
            if (!char) return;

            const path = new opentype.Path();
            
            let pathData = glyph.svg;
            // Check if it's a full SVG tag and extract d attribute if so
            const pathMatch = glyph.svg.match(/d=["']([^"']+)["']/);
            if (pathMatch) {
                pathData = pathMatch[1];
            }
            
            convertPathToCommands(path, pathData);

            const otGlyph = new opentype.Glyph({
                name: char,
                unicode: char.charCodeAt(0),
                advanceWidth: 1000,
                path: path
            });
            glyphsList.push(otGlyph);
        });

        const font = new opentype.Font({
            familyName: languageProfile.name,
            styleName: 'Regular',
            unitsPerEm: 1000,
            ascender: 800,
            descender: -200,
            glyphs: glyphsList
        });

        const buffer = font.toBuffer();
        const blob = new Blob([buffer], { type: 'font/ttf' }); // opentype.js outputs ttf binary structure by default
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        
        a.download = `${languageProfile.name.replace(/\s+/g, '')}.${format}`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setDownloadMenuOpen(false);
    } catch (err) {
        console.error("Font generation failed:", err);
        alert("Failed to generate font file. Please try regenerating the language.");
    }

  }, [languageProfile]);

  const handlePlayPronunciation = async (word: string) => {
    if (playingWord || playingPhoneme || playingSample) return;
    setPlayingWord(word);
    
    try {
        await api.tts.speak(word, voice);
    } catch (e) {
        console.error("Failed to play audio", e);
        alert("Failed to play audio. Please try again.");
    } finally {
        setPlayingWord(null);
    }
  };

  const handlePlayPhoneme = async (phoneme: { ipa: string; example: string }) => {
    if (playingPhoneme || playingWord || playingSample) return;
    setPlayingPhoneme(phoneme.ipa);
    
    try {
        await api.tts.speak(phoneme.example, voice);
    } catch (e) {
        console.error("Failed to play audio for phoneme", e);
        alert("Failed to play audio. Please try again.");
    } finally {
        setPlayingPhoneme(null);
    }
  };
  
  const handlePlaySamplePhrase = async (phrase: string) => {
    if (playingWord || playingPhoneme || playingSample) return;
    setPlayingSample(true);
    
    try {
        await api.tts.speak(phrase, voice);
    } catch (e) {
        console.error("Failed to play sample phrase", e);
        alert("Failed to play audio. Please try again.");
    } finally {
        setPlayingSample(false);
    }
  };
  
  const glyphMap = React.useMemo(() => {
    if (!languageProfile?.writingSystem?.glyphs) return new Map<string, string>();
    return new Map(languageProfile.writingSystem.glyphs.map(g => [g.ipa, g.svg]));
  }, [languageProfile]);


  return (
    <div className="p-6 h-full flex flex-col md:flex-row gap-6">
      {/* Settings Panel */}
      <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0 flex flex-col">
        <div className="overflow-y-auto pr-2 flex-grow">
            <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
            <h3 className="text-lg font-semibold text-white">Language Parameters</h3>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Genre / Setting</label>
                <select value={genre} onChange={e => setGenre(e.target.value as LanguageGenre)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                {genres.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Complexity</label>
                <select value={complexity} onChange={e => setComplexity(e.target.value as LanguageComplexity)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                {complexities.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Phonetic Style</label>
                <select value={phoneticStyle} onChange={e => setPhoneticStyle(e.target.value as LanguagePhoneticStyle)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                {phoneticStyles.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Cultural Context</label>
                <textarea value={culturalContext} onChange={e => setCulturalContext(e.target.value)} rows={5} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Pronunciation Voice</label>
                <select value={voice} onChange={e => setVoice(e.target.value as PrebuiltVoice)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                {allVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
            </div>
            <div className="border-t border-gray-700/50 pt-4">
                <div className="flex justify-between items-center cursor-pointer" onClick={() => setShowScriptSettings(!showScriptSettings)}>
                    <h3 className="text-lg font-semibold text-white">Writing System</h3>
                    {showScriptSettings ? <ChevronDown /> : <ChevronRight />}
                </div>
                {showScriptSettings && (
                    <div className="mt-4 space-y-4">
                        <div>
                        <label className="flex items-center space-x-2 text-sm text-gray-300">
                            <input
                                type="checkbox"
                                checked={generateScript}
                                onChange={(e) => setGenerateScript(e.target.checked)}
                                className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-indigo-500 focus:ring-indigo-600"
                            />
                            <span>Generate Writing System</span>
                        </label>
                        </div>
                        {generateScript && (
                        <>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Script Type</label>
                                <select value={scriptType} onChange={e => setScriptType(e.target.value as ScriptType)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                                    {scriptTypes.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Aesthetic Style</label>
                                <select value={scriptStyle} onChange={e => setScriptStyle(e.target.value as ScriptStyle)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                                    {scriptStyles.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Writing Direction</label>
                                <select value={writingDirection} onChange={e => setWritingDirection(e.target.value as WritingDirection)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                                    {writingDirections.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </>
                        )}
                    </div>
                )}
            </div>
            </div>
        </div>
        <button onClick={handleGenerate} disabled={isLoading} className="mt-6 w-full flex-shrink-0 flex items-center justify-center bg-indigo-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-indigo-500 disabled:bg-indigo-800">
          {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
          Generate Language
        </button>
      </div>

      {/* Results Panel */}
      <div className="flex-grow flex flex-col overflow-hidden">
        <div className="flex-grow bg-gray-800/60 rounded-xl overflow-y-auto p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-3xl font-bold text-white">{languageProfile?.name || 'Language Profile'}</h2>
            <div className="flex gap-2">
                {languageProfile?.writingSystem && (
                    <div className="relative">
                        <button
                            onClick={() => setDownloadMenuOpen(!downloadMenuOpen)}
                            className="flex items-center justify-center bg-indigo-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-indigo-500 transition-colors text-sm"
                        >
                            <Type className="h-4 w-4 mr-2" />
                            Download Font
                            <ChevronDown className="h-3 w-3 ml-1" />
                        </button>
                        {downloadMenuOpen && (
                            <div className="absolute top-full right-0 mt-1 w-40 bg-gray-800 border border-gray-600 rounded-md shadow-xl z-10">
                                <button onClick={() => handleDownloadFont('ttf')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 flex items-center"><FileType className="w-3 h-3 mr-2"/> TTF</button>
                                <button onClick={() => handleDownloadFont('otf')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 flex items-center"><FileType className="w-3 h-3 mr-2"/> OTF</button>
                                <button onClick={() => handleDownloadFont('woff')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 flex items-center"><FileType className="w-3 h-3 mr-2"/> WOFF</button>
                                <button onClick={() => handleDownloadFont('eot')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 flex items-center"><FileType className="w-3 h-3 mr-2"/> EOT</button>
                            </div>
                        )}
                    </div>
                )}
                <button
                    onClick={handleSaveToCodex}
                    disabled={isLoading || isSaving || !languageProfile || saveSuccess}
                    className="flex items-center justify-center bg-green-600 text-white font-semibold py-1 px-3 rounded-lg hover:bg-green-500 transition-colors disabled:bg-green-800 disabled:cursor-not-allowed text-sm"
                >
                    {isSaving ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                    {saveSuccess ? 'Saved!' : 'Save to Codex'}
                </button>
            </div>
          </div>
          {isLoading && <div className="h-full flex flex-col items-center justify-center text-gray-400"><Loader2 size={32} className="animate-spin mb-4 text-indigo-400" /><p>Constructing Language...</p></div>}
          {!isLoading && !languageProfile && (
            <div className="h-full flex flex-col items-center justify-center text-gray-500">
              <Languages size={48} className="mb-4" />
              <p>Your generated language profile will appear here.</p>
            </div>
          )}
          {languageProfile && (
            <div className="space-y-6">
              <div>
                <p className="text-gray-400 mt-1 italic">{languageProfile.description}</p>
              </div>

              <div className="p-4 bg-gray-900/50 rounded-lg">
                <h3 className="text-xl font-semibold text-indigo-300 mb-3">Language & Script Profile</h3>
                <p className="text-sm italic text-gray-400">"{languageProfile.soundDescription}"</p>
                <div className="mt-3 border-t border-gray-700/50 pt-3">
                  <p className="font-semibold text-sm mb-1">Sample Phrase:</p>
                  <div className="flex items-start justify-between">
                    <div>
                        <p className="font-semibold text-gray-200">{languageProfile.samplePhrase?.phrase}</p>
                        <p className="text-xs text-gray-400 italic">"{languageProfile.samplePhrase?.translation}"</p>
                        {languageProfile.writingSystem && languageProfile.samplePhrase?.ipaTranscription && <RenderWordInScript text={languageProfile.samplePhrase.phrase} glyphMap={glyphMap} />}
                    </div>
                    <button onClick={() => handlePlaySamplePhrase(languageProfile.samplePhrase?.phrase || '')} disabled={playingSample || !!playingWord || !!playingPhoneme || !languageProfile.samplePhrase?.phrase} className="p-2 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white flex-shrink-0">
                        {playingSample ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />}
                    </button>
                  </div>
                </div>
              </div>
              
              <CollapsibleSection title="Name Generator">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="flex-grow">
                            <label className="text-xs text-gray-400 block mb-1">Generate names based on {languageProfile.name} phonology</label>
                            <input 
                                type="range" min="5" max="20" value={numNames} onChange={e => setNumNames(Number(e.target.value))}
                                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                            />
                            <div className="flex justify-between text-xs text-gray-500 mt-1">
                                <span>5</span>
                                <span>{numNames} names</span>
                                <span>20</span>
                            </div>
                        </div>
                        <button onClick={handleGenerateNames} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 h-10">
                            <Wand2 size={14} /> Generate
                        </button>
                    </div>
                    {generatedNames.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                            {generatedNames.map((item, i) => (
                                <div key={i} className="bg-gray-800 p-2 rounded-md flex justify-between items-center group hover:bg-gray-700">
                                    <div>
                                        <span className="text-gray-300 text-sm font-semibold block">{item.romanized}</span>
                                        <span className="text-gray-500 text-xs font-mono">{item.ipa}</span>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => handlePlayPronunciation(item.romanized)} disabled={!!playingWord} className="p-1 text-gray-400 hover:text-white">
                                             {playingWord === item.romanized ? <Loader2 size={12} className="animate-spin" /> : <Volume2 size={12} />}
                                        </button>
                                        <button onClick={() => navigator.clipboard.writeText(item.romanized)} className="p-1 text-gray-400 hover:text-white">
                                            <Copy size={12} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
              </CollapsibleSection>

              <CollapsibleSection title="Phonology">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                        <h4 className="font-bold mb-2">Consonants</h4>
                        <div className="flex flex-wrap gap-2 items-center">
                        {languageProfile.phonology.consonants.map(p => (
                            <div key={p.ipa} className="flex items-center gap-1 bg-gray-800 px-2 py-0.5 rounded">
                                <span title={p.example} className="font-mono text-gray-300">/{p.ipa}/</span>
                                <button onClick={() => handlePlayPhoneme(p)} disabled={!!playingWord || !!playingPhoneme} className="text-gray-400 hover:text-white disabled:text-gray-600">
                                    {playingPhoneme === p.ipa ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} />}
                                </button>
                            </div>
                        ))}
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold mb-2">Vowels</h4>
                        <div className="flex flex-wrap gap-2 items-center">
                        {languageProfile.phonology.vowels.map(p => (
                             <div key={p.ipa} className="flex items-center gap-1 bg-gray-800 px-2 py-0.5 rounded">
                                <span title={p.example} className="font-mono text-gray-300">/{p.ipa}/</span>
                                <button onClick={() => handlePlayPhoneme(p)} disabled={!!playingWord || !!playingPhoneme} className="text-gray-400 hover:text-white disabled:text-gray-600">
                                    {playingPhoneme === p.ipa ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} />}
                                </button>
                            </div>
                        ))}
                        </div>
                    </div>
                </div>
                <p className="text-sm mt-3"><strong className="font-semibold">Syllable Structure:</strong> {languageProfile.phonology.syllableStructure}</p>
              </CollapsibleSection>

              <CollapsibleSection title="Grammar">
                 <p className="text-sm"><strong className="font-semibold">Word Order:</strong> {languageProfile.grammar.wordOrder}</p>
                 <p className="text-sm mt-1"><strong className="font-semibold">Morphology:</strong> {languageProfile.grammar.morphology}</p>
                 <p className="text-sm mt-2 text-gray-400">{languageProfile.grammar.summary}</p>
              </CollapsibleSection>

              {languageProfile.writingSystem && (
                  <CollapsibleSection title={`Writing System: ${languageProfile.writingSystem.name}`}>
                      <p className="text-sm"><strong className="font-semibold">Type:</strong> {languageProfile.writingSystem.type}</p>
                      <p className="text-sm mt-1"><strong className="font-semibold">Style:</strong> {languageProfile.writingSystem.style}</p>
                      <p className="text-sm mt-1"><strong className="font-semibold">Direction:</strong> {languageProfile.writingSystem.direction}</p>
                      
                      <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 border-t border-gray-700/50 pt-4">
                          {languageProfile.writingSystem.glyphs
                            ?.sort((a, b) => a.ipa.localeCompare(b.ipa))
                            .map(glyph => {
                                const sanitizedSvg = glyph.svg.trim().replace(/^["']|["']$/g, '');
                                return (
                                  <div key={glyph.ipa} className="flex flex-col items-center p-2 bg-gray-800 rounded-lg text-center transition-transform duration-200 hover:scale-105 hover:bg-gray-700/80">
                                      <div className="w-16 h-16 text-gray-200">
                                          {sanitizedSvg.startsWith('<svg') ? (
                                              <div dangerouslySetInnerHTML={{ __html: sanitizedSvg.replace('<svg ', '<svg class="fill-current" ') }} />
                                          ) : (
                                              <svg viewBox="0 0 100 100" className="fill-current"><path d={sanitizedSvg} /></svg>
                                          )}
                                      </div>
                                      <p className="text-sm text-indigo-300 font-mono mt-1 uppercase">{glyph.ipa}</p>
                                  </div>
                                );
                          })}
                      </div>
                  </CollapsibleSection>
              )}

              <CollapsibleSection title="Core Vocabulary">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {languageProfile.vocabulary.map((item) => (
                        <div key={item.word} className="flex items-start justify-between bg-gray-800 p-3 rounded-md">
                            <div>
                                <p className="font-semibold text-gray-200">{item.word}</p>
                                <p className="text-xs text-gray-400 italic">"{item.translation}" ({item.pronunciation})</p>
                                {languageProfile.writingSystem && languageProfile.writingSystem.glyphs && <RenderWordInScript text={item.word} glyphMap={glyphMap} />}
                            </div>
                            <button onClick={() => handlePlayPronunciation(item.word)} disabled={!!playingWord} className="p-2 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white flex-shrink-0">
                                {playingWord === item.word ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />}
                            </button>
                        </div>
                    ))}
                </div>
              </CollapsibleSection>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LanguageGenerator;

