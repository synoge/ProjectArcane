
import React, { useState, useEffect, useMemo } from 'react';
import { X, Filter, Settings, RefreshCw, BarChart2, BrainCircuit, Activity, ThumbsUp, ThumbsDown, BookOpen } from 'lucide-react';
import { calculateReadability, analyzeSentiment, getReadingTime, SentimentResult } from '../utils/textAnalysis';
import { api } from '../services/aiService';
import { useTask } from '../hooks/useTask';

interface TextAnalysisModalProps {
    isOpen: boolean;
    onClose: () => void;
    content: string;
}

type Tab = 'stats' | 'frequency' | 'ai';
type AnalysisMode = 'word' | 'phrase';

interface FrequencyItem {
    text: string;
    count: number;
    percentage: string;
}

const DEFAULT_STOP_WORDS = "a, an, the, and, or, but, if, then, else, when, at, by, for, from, in, into, of, off, on, onto, out, over, to, up, with, he, she, it, they, we, you, i, me, him, her, them, us, my, his, hers, its, their, our, your, is, am, are, was, were, be, been, being, have, has, had, do, does, did, that, this, these, those";

const TextAnalysisModal: React.FC<TextAnalysisModalProps> = ({ isOpen, onClose, content }) => {
    const [activeTab, setActiveTab] = useState<Tab>('stats');
    const { runTask, tasks } = useTask();

    // Frequency State
    const [mode, setMode] = useState<AnalysisMode>('word');
    const [minWordLength, setMinWordLength] = useState(4);
    const [phraseLength, setPhraseLength] = useState(2);
    const [stopWordsInput, setStopWordsInput] = useState(DEFAULT_STOP_WORDS);
    const [freqResults, setFreqResults] = useState<FrequencyItem[]>([]);
    
    // Stats State
    const [readability, setReadability] = useState<{ score: number; label: string } | null>(null);
    const [sentiment, setSentiment] = useState<SentimentResult | null>(null);
    const [basicStats, setBasicStats] = useState({ words: 0, sentences: 0, paragraphs: 0, readingTime: '' });

    // AI Critique State
    const [aiCritique, setAiCritique] = useState<string | null>(null);
    const isThinking = tasks.some(t => t.name === 'AI Deep Analysis' && t.status === 'running');

    const stopWordsSet = useMemo(() => {
        return new Set(stopWordsInput.split(',').map(s => s.trim().toLowerCase()));
    }, [stopWordsInput]);

    useEffect(() => {
        if (!isOpen) return;

        // --- Frequency Analysis ---
        const analyzeFreq = () => {
            const cleanText = content.toLowerCase().replace(/[^\w\s']/g, ' ').replace(/\s+/g, ' ');
            const words = cleanText.split(' ').filter(w => w.trim() !== '');
            const counts: Record<string, number> = {};
            let validItemsCount = 0;

            if (mode === 'word') {
                words.forEach(word => {
                    const cleanWord = word.replace(/^'|'$/g, '');
                    if (cleanWord.length >= minWordLength && !stopWordsSet.has(cleanWord)) {
                        counts[cleanWord] = (counts[cleanWord] || 0) + 1;
                        validItemsCount++;
                    }
                });
            } else {
                for (let i = 0; i <= words.length - phraseLength; i++) {
                    const phrase = words.slice(i, i + phraseLength).join(' ');
                    counts[phrase] = (counts[phrase] || 0) + 1;
                    validItemsCount++;
                }
            }

            const sortedResults = Object.entries(counts)
                .map(([text, count]) => ({
                    text,
                    count,
                    percentage: ((count / validItemsCount) * 100).toFixed(2) + '%'
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 100);

            setFreqResults(sortedResults);
        };

        // --- Local Stats Analysis ---
        const analyzeStats = () => {
            const r = calculateReadability(content);
            const s = analyzeSentiment(content);
            const words = content.trim().split(/\s+/).filter(w => w).length;
            const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
            const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim().length > 0).length;
            const time = getReadingTime(content);

            setReadability(r);
            setSentiment(s);
            setBasicStats({ words, sentences, paragraphs, readingTime: time });
        };

        const timer = setTimeout(() => {
            analyzeFreq();
            analyzeStats();
        }, 300);
        
        return () => clearTimeout(timer);

    }, [content, mode, minWordLength, phraseLength, stopWordsSet, isOpen]);

    const handleAiAnalysis = () => {
        setAiCritique(null);
        runTask('AI Deep Analysis', async () => {
            return api.symbiont.analyzeTextDeep(content);
        }, (result) => {
            setAiCritique(result);
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                
                {/* Header */}
                <header className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800/50 flex-shrink-0">
                    <div className="flex items-center gap-4">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <Activity className="text-indigo-400" /> Text Analysis
                        </h2>
                        <div className="flex bg-gray-800 rounded-lg p-1">
                            <button onClick={() => setActiveTab('stats')} className={`px-4 py-1.5 text-sm rounded-md transition-all ${activeTab === 'stats' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}>Instant Stats</button>
                            <button onClick={() => setActiveTab('frequency')} className={`px-4 py-1.5 text-sm rounded-md transition-all ${activeTab === 'frequency' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}>Word Frequency</button>
                            <button onClick={() => setActiveTab('ai')} className={`px-4 py-1.5 text-sm rounded-md transition-all ${activeTab === 'ai' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}>AI Critique</button>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </header>

                {/* Content Area */}
                <div className="flex-grow overflow-hidden bg-gray-900 relative">
                    
                    {/* --- TAB: STATS --- */}
                    {activeTab === 'stats' && (
                        <div className="h-full overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                            
                            {/* Basic Stats Card */}
                            <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700">
                                <h3 className="text-lg font-bold text-gray-200 mb-4 flex items-center gap-2"><BarChart2 size={18}/> Composition</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-gray-900/50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-400 uppercase">Word Count</p>
                                        <p className="text-2xl font-mono font-bold text-white">{basicStats.words}</p>
                                    </div>
                                    <div className="bg-gray-900/50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-400 uppercase">Sentences</p>
                                        <p className="text-2xl font-mono font-bold text-white">{basicStats.sentences}</p>
                                    </div>
                                    <div className="bg-gray-900/50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-400 uppercase">Paragraphs</p>
                                        <p className="text-2xl font-mono font-bold text-white">{basicStats.paragraphs}</p>
                                    </div>
                                    <div className="bg-gray-900/50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-400 uppercase">Reading Time</p>
                                        <p className="text-2xl font-mono font-bold text-indigo-300">{basicStats.readingTime}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Readability Card */}
                            <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700">
                                <h3 className="text-lg font-bold text-gray-200 mb-4 flex items-center gap-2"><BookOpen size={18}/> Readability</h3>
                                {readability && (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-end">
                                            <div>
                                                <p className="text-4xl font-bold text-white">{readability.score}</p>
                                                <p className="text-xs text-gray-400 uppercase tracking-wider mt-1">Flesch-Kincaid Grade</p>
                                            </div>
                                            <div className="text-right">
                                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${readability.score <= 8 ? 'bg-green-900 text-green-300' : readability.score <= 12 ? 'bg-yellow-900 text-yellow-300' : 'bg-red-900 text-red-300'}`}>
                                                    {readability.label}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="w-full bg-gray-700 rounded-full h-2">
                                            <div 
                                                className={`h-2 rounded-full ${readability.score <= 8 ? 'bg-green-500' : readability.score <= 12 ? 'bg-yellow-500' : 'bg-red-500'}`} 
                                                style={{ width: `${Math.min(100, (readability.score / 18) * 100)}%` }}
                                            />
                                        </div>
                                        <p className="text-sm text-gray-400 italic">
                                            {readability.score <= 6 ? "Very easy to read. Good for younger audiences or fast-paced action." :
                                             readability.score <= 10 ? "Standard conversational tone. Accessible to most readers." :
                                             "Complex sentence structures. Suitable for academic or dense literary styles."}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Sentiment Card */}
                            <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700 md:col-span-2">
                                <h3 className="text-lg font-bold text-gray-200 mb-4 flex items-center gap-2">
                                    {sentiment?.label === 'Positive' ? <ThumbsUp size={18} className="text-green-400"/> : sentiment?.label === 'Negative' ? <ThumbsDown size={18} className="text-red-400"/> : <Activity size={18} className="text-gray-400"/>}
                                    Sentiment Analysis
                                </h3>
                                {sentiment && (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="flex-grow bg-gray-900 h-4 rounded-full overflow-hidden relative">
                                                {/* Center marker */}
                                                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-gray-600 z-10"></div>
                                                {/* Score bar */}
                                                <div 
                                                    className={`h-full transition-all duration-500 ${sentiment.score >= 0 ? 'bg-green-500 ml-[50%]' : 'bg-red-500 mr-[50%] float-right'}`}
                                                    style={{ width: `${Math.min(50, Math.abs(sentiment.comparative) * 500)}%` }} 
                                                ></div>
                                            </div>
                                            <span className={`font-bold w-20 text-right ${sentiment.score > 0 ? 'text-green-400' : sentiment.score < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                                                {sentiment.label}
                                            </span>
                                        </div>
                                        
                                        <div className="grid grid-cols-2 gap-6 mt-4">
                                            <div className="bg-green-900/20 p-3 rounded-lg border border-green-900/50">
                                                <h4 className="text-xs font-bold text-green-400 uppercase mb-2">Positive Keywords</h4>
                                                <div className="flex flex-wrap gap-2">
                                                    {sentiment.positive.slice(0, 15).map((w, i) => (
                                                        <span key={i} className="text-xs bg-green-900/50 text-green-200 px-2 py-1 rounded">{w}</span>
                                                    ))}
                                                    {sentiment.positive.length === 0 && <span className="text-xs text-gray-500">None detected</span>}
                                                </div>
                                            </div>
                                            <div className="bg-red-900/20 p-3 rounded-lg border border-red-900/50">
                                                <h4 className="text-xs font-bold text-red-400 uppercase mb-2">Negative Keywords</h4>
                                                <div className="flex flex-wrap gap-2">
                                                    {sentiment.negative.slice(0, 15).map((w, i) => (
                                                        <span key={i} className="text-xs bg-red-900/50 text-red-200 px-2 py-1 rounded">{w}</span>
                                                    ))}
                                                    {sentiment.negative.length === 0 && <span className="text-xs text-gray-500">None detected</span>}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* --- TAB: FREQUENCY --- */}
                    {activeTab === 'frequency' && (
                         <div className="h-full flex">
                             {/* Settings Sidebar */}
                            <div className="w-64 bg-gray-800/30 border-r border-gray-700 p-4 flex flex-col gap-6 overflow-y-auto flex-shrink-0">
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 block">Mode</label>
                                    <div className="flex bg-gray-700 rounded-lg p-1">
                                        <button onClick={() => setMode('word')} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${mode === 'word' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}>Word</button>
                                        <button onClick={() => setMode('phrase')} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${mode === 'phrase' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}>Phrase</button>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2"><Settings size={14} /> Filters</label>
                                    {mode === 'word' && (
                                        <div className="mb-4">
                                            <div className="flex justify-between text-sm text-gray-300 mb-1"><span>Min Length</span><span className="font-mono">{minWordLength}</span></div>
                                            <input type="range" min="1" max="15" value={minWordLength} onChange={(e) => setMinWordLength(Number(e.target.value))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"/>
                                        </div>
                                    )}
                                    {mode === 'phrase' && (
                                        <div className="mb-4">
                                            <div className="flex justify-between text-sm text-gray-300 mb-1"><span>Phrase Length</span><span className="font-mono">{phraseLength}</span></div>
                                            <input type="range" min="2" max="6" value={phraseLength} onChange={(e) => setPhraseLength(Number(e.target.value))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"/>
                                        </div>
                                    )}
                                    <div>
                                        <label className="text-sm text-gray-300 mb-2 block">Stop Words</label>
                                        <textarea value={stopWordsInput} onChange={(e) => setStopWordsInput(e.target.value)} className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 text-xs text-gray-300 focus:ring-1 focus:ring-indigo-500 resize-y min-h-[120px]" placeholder="comma, separated, words"/>
                                        <button onClick={() => setStopWordsInput(DEFAULT_STOP_WORDS)} className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"><RefreshCw size={10} /> Reset Defaults</button>
                                    </div>
                                </div>
                            </div>
                            {/* Results Table */}
                            <div className="flex-grow flex flex-col bg-gray-900 overflow-hidden">
                                <div className="grid grid-cols-12 gap-4 p-3 border-b border-gray-700 bg-gray-800/50 text-xs font-bold text-gray-400 uppercase flex-shrink-0">
                                    <div className="col-span-1 text-center">#</div>
                                    <div className="col-span-7">Text</div>
                                    <div className="col-span-2 text-right">Count</div>
                                    <div className="col-span-2 text-right">Freq %</div>
                                </div>
                                <div className="overflow-y-auto flex-grow p-2">
                                    {freqResults.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center text-gray-500"><Filter size={48} className="mb-4 opacity-20" /><p>No results found.</p></div>
                                    ) : (
                                        freqResults.map((item, index) => (
                                            <div key={index} className="grid grid-cols-12 gap-4 p-2 hover:bg-gray-800 rounded-md text-sm border-b border-gray-800/50 last:border-0">
                                                <div className="col-span-1 text-center text-gray-500 font-mono">{index + 1}</div>
                                                <div className="col-span-7 font-medium text-gray-200 truncate" title={item.text}>{item.text}</div>
                                                <div className="col-span-2 text-right text-indigo-300 font-mono">{item.count}</div>
                                                <div className="col-span-2 text-right text-gray-500 font-mono text-xs">{item.percentage}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                         </div>
                    )}

                    {/* --- TAB: AI CRITIQUE --- */}
                    {activeTab === 'ai' && (
                        <div className="h-full p-8 flex flex-col items-center overflow-y-auto">
                            {!aiCritique && !isThinking && (
                                <div className="text-center max-w-lg">
                                    <BrainCircuit size={64} className="mx-auto mb-6 text-indigo-500 opacity-80"/>
                                    <h3 className="text-2xl font-bold text-white mb-3">Deep AI Analysis</h3>
                                    <p className="text-gray-400 mb-8">Ask the AI to critique your pacing, tone, character voice, and thematic consistency. This process uses a more powerful model and may take a moment.</p>
                                    <button onClick={handleAiAnalysis} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-lg shadow-lg transition-all hover:scale-105 flex items-center gap-2 mx-auto">
                                        <BrainCircuit size={20}/> Analyze Now
                                    </button>
                                </div>
                            )}
                            
                            {isThinking && (
                                <div className="flex flex-col items-center justify-center h-64">
                                    <div className="relative">
                                        <div className="w-16 h-16 border-4 border-indigo-500/30 rounded-full"></div>
                                        <div className="w-16 h-16 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin absolute top-0 left-0"></div>
                                    </div>
                                    <p className="mt-6 text-indigo-300 animate-pulse">Analyzing narrative structure...</p>
                                </div>
                            )}

                            {aiCritique && (
                                <div className="w-full max-w-4xl bg-gray-800 rounded-xl p-8 border border-gray-700 shadow-lg animate-fade-in">
                                    <h3 className="text-xl font-bold text-white mb-6 border-b border-gray-700 pb-4">Critique & Suggestions</h3>
                                    <div className="prose prose-invert max-w-none text-gray-300">
                                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{aiCritique}</pre>
                                    </div>
                                    <div className="mt-8 flex justify-end">
                                        <button onClick={handleAiAnalysis} className="text-sm text-indigo-400 hover:text-white flex items-center gap-2">
                                            <RefreshCw size={14}/> Regenerate Critique
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

export default TextAnalysisModal;

