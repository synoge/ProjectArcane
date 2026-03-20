import React from 'react';
import { AbandonedThread, ForeshadowingPattern } from '../types';
import { X, Link, Search } from 'lucide-react';

interface AnalysisModalProps {
  title: string;
  results: (AbandonedThread | ForeshadowingPattern)[];
  onClose: () => void;
}

const isAbandonedThread = (item: any): item is AbandonedThread => 'thread' in item;

const AnalysisModal: React.FC<AnalysisModalProps> = ({ title, results, onClose }) => {
    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">{title}</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
                </header>
                <div className="p-6 overflow-y-auto">
                    {results.length > 0 ? (
                        <div className="space-y-4">
                            {results.map((item, index) => (
                                <div key={index} className="p-4 bg-gray-900/50 rounded-lg">
                                    {isAbandonedThread(item) ? (
                                        <>
                                            <div className="flex items-center text-indigo-300 font-semibold text-lg mb-2">
                                                <Link size={16} className="mr-2" />
                                                <p>{item.thread}</p>
                                            </div>
                                            <p className="text-xs text-gray-500 mb-2">Introduced in: <span className="font-semibold text-gray-400">"{item.origin_scene_title}"</span></p>
                                            <p className="text-sm text-gray-300 border-l-2 border-gray-600 pl-3"><strong>Suggestion:</strong> {item.suggestion}</p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="flex items-center text-indigo-300 font-semibold text-lg mb-2">
                                                <Search size={16} className="mr-2" />
                                                <p>Potential Foreshadowing</p>
                                            </div>
                                            <p className="text-xs text-gray-500 mb-2">Setup in: <span className="font-semibold text-gray-400">"{item.setup.scene_title}"</span></p>
                                            <blockquote className="text-sm text-gray-400 italic border-l-2 border-gray-600 pl-3 mb-2">"{item.setup.text}"</blockquote>
                                            <p className="text-sm text-gray-300 border-l-2 border-gray-600 pl-3"><strong>Payoff Suggestion:</strong> {item.payoff_suggestion}</p>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-8">No results found.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AnalysisModal;