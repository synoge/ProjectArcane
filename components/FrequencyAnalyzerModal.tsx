
import React, { useState, useEffect, useMemo } from 'react';
import { X, Filter, Settings, RefreshCw } from 'lucide-react';

interface FrequencyAnalyzerModalProps {
    isOpen: boolean;
    onClose: () => void;
    content: string;
}

type AnalysisMode = 'word' | 'phrase';

interface FrequencyItem {
    text: string;
    count: number;
    percentage: string;
}

const DEFAULT_STOP_WORDS = "a, an, the, and, or, but, if, then, else, when, at, by, for, from, in, into, of, off, on, onto, out, over, to, up, with, he, she, it, they, we, you, i, me, him, her, them, us, my, his, hers, its, their, our, your, is, am, are, was, were, be, been, being, have, has, had, do, does, did, that, this, these, those";

const FrequencyAnalyzerModal: React.FC<FrequencyAnalyzerModalProps> = ({ isOpen, onClose, content }) => {
    const [mode, setMode] = useState<AnalysisMode>('word');
    const [minWordLength, setMinWordLength] = useState(4);
    const [phraseLength, setPhraseLength] = useState(2);
    const [stopWordsInput, setStopWordsInput] = useState(DEFAULT_STOP_WORDS);
    const [results, setResults] = useState<FrequencyItem[]>([]);
    const [totalCount, setTotalCount] = useState(0);

    const stopWordsSet = useMemo(() => {
        return new Set(stopWordsInput.split(',').map(s => s.trim().toLowerCase()));
    }, [stopWordsInput]);

    useEffect(() => {
        if (!isOpen) return;

        const analyze = () => {
            // Normalize text: lowercase and remove special chars (keep apostrophes for now)
            const cleanText = content.toLowerCase().replace(/[^\w\s']/g, ' ').replace(/\s+/g, ' ');
            const words = cleanText.split(' ').filter(w => w.trim() !== '');
            
            const counts: Record<string, number> = {};
            let validItemsCount = 0;

            if (mode === 'word') {
                words.forEach(word => {
                    // Strip trailing/leading apostrophes
                    const cleanWord = word.replace(/^'|'$/g, '');
                    if (cleanWord.length >= minWordLength && !stopWordsSet.has(cleanWord)) {
                        counts[cleanWord] = (counts[cleanWord] || 0) + 1;
                        validItemsCount++;
                    }
                });
            } else {
                // Phrase mode (n-grams)
                for (let i = 0; i <= words.length - phraseLength; i++) {
                    const phrase = words.slice(i, i + phraseLength).join(' ');
                    // Check if phrase contains purely stop words (optional logic, but usually helpful)
                    // For now, we just count all sequences
                    counts[phrase] = (counts[phrase] || 0) + 1;
                    validItemsCount++;
                }
            }

            // Convert to array and sort
            const sortedResults = Object.entries(counts)
                .map(([text, count]) => ({
                    text,
                    count,
                    percentage: ((count / validItemsCount) * 100).toFixed(2) + '%'
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 100); // Limit to top 100

            setResults(sortedResults);
            setTotalCount(words.length);
        };

        // Debounce slightly for large texts
        const timer = setTimeout(analyze, 300);
        return () => clearTimeout(timer);

    }, [content, mode, minWordLength, phraseLength, stopWordsSet, isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl h-[80vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800/50 rounded-t-xl">
                    <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold text-white">Frequency Analyzer</h2>
                        <span className="text-sm bg-gray-700 text-gray-300 px-2 py-0.5 rounded-full">Total Words: {totalCount}</span>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </header>

                <div className="flex-grow flex overflow-hidden">
                    {/* Settings Sidebar */}
                    <div className="w-72 bg-gray-800/30 border-r border-gray-700 p-4 flex flex-col gap-6 overflow-y-auto">
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 block">Analysis Mode</label>
                            <div className="flex bg-gray-700 rounded-lg p-1">
                                <button 
                                    onClick={() => setMode('word')}
                                    className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${mode === 'word' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}
                                >
                                    Word
                                </button>
                                <button 
                                    onClick={() => setMode('phrase')}
                                    className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${mode === 'phrase' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}
                                >
                                    Phrase
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                                <Settings size={14} /> Filters
                            </label>
                            
                            {mode === 'word' && (
                                <div className="mb-4">
                                    <div className="flex justify-between text-sm text-gray-300 mb-1">
                                        <span>Min Word Length</span>
                                        <span className="font-mono">{minWordLength}</span>
                                    </div>
                                    <input 
                                        type="range" min="1" max="15" 
                                        value={minWordLength} 
                                        onChange={(e) => setMinWordLength(Number(e.target.value))}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                    />
                                </div>
                            )}

                            {mode === 'phrase' && (
                                <div className="mb-4">
                                    <div className="flex justify-between text-sm text-gray-300 mb-1">
                                        <span>Phrase Length (Words)</span>
                                        <span className="font-mono">{phraseLength}</span>
                                    </div>
                                    <input 
                                        type="range" min="2" max="6" 
                                        value={phraseLength} 
                                        onChange={(e) => setPhraseLength(Number(e.target.value))}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="text-sm text-gray-300 mb-2 block">Exclude Words (Stop list)</label>
                                <textarea 
                                    value={stopWordsInput}
                                    onChange={(e) => setStopWordsInput(e.target.value)}
                                    className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 text-xs text-gray-300 focus:ring-1 focus:ring-indigo-500 resize-y min-h-[120px]"
                                    placeholder="comma, separated, words"
                                />
                                <button 
                                    onClick={() => setStopWordsInput(DEFAULT_STOP_WORDS)}
                                    className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                                >
                                    <RefreshCw size={10} /> Reset Defaults
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Results Table */}
                    <div className="flex-grow flex flex-col bg-gray-900">
                        <div className="grid grid-cols-12 gap-4 p-3 border-b border-gray-700 bg-gray-800/50 text-xs font-bold text-gray-400 uppercase">
                            <div className="col-span-1 text-center">#</div>
                            <div className="col-span-7">Word / Phrase</div>
                            <div className="col-span-2 text-right">Count</div>
                            <div className="col-span-2 text-right">Freq %</div>
                        </div>
                        <div className="overflow-y-auto flex-grow p-2">
                            {results.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-gray-500">
                                    <Filter size={48} className="mb-4 opacity-20" />
                                    <p>No results found based on current filters.</p>
                                </div>
                            ) : (
                                results.map((item, index) => (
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
            </div>
        </div>
    );
};

export default FrequencyAnalyzerModal;
