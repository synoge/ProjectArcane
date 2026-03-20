import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSymbiont } from '../hooks/useSymbiont';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { api } from '../services/aiService';
import { worldRepository } from '../services/repositories/worldRepository';
import { Bot, User, Send, ChevronRight, BrainCircuit, Mic, MicOff, Dices, Sparkles, Loader2, X, Share2, Save } from 'lucide-react';
import { SymbiontMessage, Plot, Character, DocType, LoreEntity } from '../types';

const ChatMessage: React.FC<{ message: SymbiontMessage, onWeave: (text: string) => void, onSaveToCodex: (text: string) => void }> = ({ message, onWeave, onSaveToCodex }) => {
    if (message.role === 'system') {
        return <div className="text-center text-xs text-gray-500 italic py-2">~ {message.content} ~</div>;
    }
    
    return (
        <div className={`group flex items-start gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}>
            {message.role === 'model' && (
                 <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gray-600">
                    <Bot size={18} />
                </div>
            )}
            <div className={`relative p-3 rounded-lg max-w-sm text-sm ${message.role === 'user' ? 'bg-[#573dfa]/30' : 'bg-gray-700/80'}`}>
                <pre className="whitespace-pre-wrap font-sans">{message.content}</pre>
                {message.role === 'model' && message.citations && message.citations.length > 0 && (
                    <div className="mt-3 border-t border-white/10 pt-2 space-y-1">
                        <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400">Grounded In</p>
                        {message.citations.slice(0, 4).map(citation => (
                            <div key={`${citation.sourceType}-${citation.sourceId}`} className="rounded bg-black/20 px-2 py-1 text-[11px] text-gray-300">
                                <div className="font-semibold text-gray-200">{citation.label}</div>
                                <div className="text-gray-400">{citation.snippet}</div>
                            </div>
                        ))}
                    </div>
                )}
                {message.role === 'model' && message.usage && (
                    <div className="mt-2 text-[10px] text-gray-500">
                        {message.usage.provider} | {message.usage.model}{message.usage.cacheHit ? ' | cache' : ''}
                    </div>
                )}
                 {message.role === 'model' && (
                    <div className="absolute -bottom-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        <button onClick={() => onSaveToCodex(message.content)} className="p-1.5 bg-green-600 rounded-full text-white hover:bg-green-500" title="Save to Codex">
                            <Save size={12} />
                        </button>
                        <button onClick={() => onWeave(message.content)} className="p-1.5 bg-[#573dfa] rounded-full text-white hover:bg-[#4a2ff7]" title="Weave into Plot">
                            <Share2 size={12} />
                        </button>
                    </div>
                )}
            </div>
             {message.role === 'user' && (
                 <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-[#573dfa]">
                    <User size={18} />
                </div>
            )}
        </div>
    );
};

const SymbiontSidebar: React.FC = () => {
    const {
        isSidebarOpen, toggleSidebar, isThinking, chatHistory, sendMessage,
        analyzeStyle, getInspirationSpark, possessCharacter, releasePossession, possessedCharacter,
        isListening, startListening, stopListening, browserSupportsSpeech, allLore
    } = useSymbiont();

    const { currentProject } = useProject();
    const { runTask } = useTask();
    const navigate = useNavigate();
    
    const [input, setInput] = useState('');
    const chatEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const characters = allLore.filter(l => l.doc_type === DocType.CHARACTER) as Character[];

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory]);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'; // Reset height
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [input]);
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isThinking || isListening) return;
        sendMessage(input);
        setInput('');
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e as any);
        }
    };

    const handleGetSpark = () => {
        runTask(
            'Generating Inspiration Spark',
            getInspirationSpark,
            (spark) => {
                if (spark) {
                    setInput(spark);
                }
            }
        );
    };

    const handleWeaveIntoPlot = (rootText: string) => {
      if (!currentProject) return;
      const plotName = prompt("Enter a name for this new plot thread:", `Plot from "${rootText.substring(0, 20)}..."`);
      if (!plotName) return;

      const logic = () => api.scribe.generatePlotTree(rootText, allLore);
      runTask(`Weaving plot: ${plotName}`, logic, (rootNode) => {
          const newPlot: Plot = {
              id: `plot-${Date.now()}`,
              projectId: currentProject.id,
              name: plotName,
              root: rootNode,
              createdAt: new Date(),
              updatedAt: new Date(),
          };
          worldRepository.addPlot(newPlot).then(() => {
              navigate('/scribe/plots');
          });
      });
  };

  const handleSaveToCodex = (content: string) => {
    if (!currentProject) return;
    const name = prompt("Enter a name for this new lore entry:", `Muse Idea - ${new Date().toLocaleDateString()}`);
    if (!name) return;

    const newLore: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
        id: `doc-symbiont-${Date.now()}`,
        projectId: currentProject.id,
        name,
        doc_type: DocType.DOCUMENT,
        content,
        metadata: { source: 'Muse Chat' },
    };

    const logic = () => worldRepository.saveLore(newLore as LoreEntity, "Saved from Muse Chat");

    runTask(`Saving to Codex: ${name}`, logic, () => {
        alert(`"${name}" saved to Codex.`);
    });
  };

    if (!isSidebarOpen) {
        return (
            <div className="fixed top-1/2 right-0 -translate-y-1/2 z-40">
                <button onClick={toggleSidebar} className="p-3 rounded-l-2xl border border-r-0 border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-main)] transition-colors hover:bg-[var(--atelier-copper)] hover:text-white">
                    <BrainCircuit className="h-6 w-6" />
                </button>
            </div>
        );
    }

    return (
        <aside className="fixed top-0 right-0 z-40 flex h-full w-96 flex-col border-l border-[var(--border-color)] bg-[var(--bg-panel)]/92 backdrop-blur-sm transition-transform duration-300">
            <header className="flex flex-shrink-0 items-center justify-between border-b border-[var(--border-color)] p-4">
                <div className="flex items-center">
                    <BrainCircuit className={`mr-3 h-6 w-6 text-[var(--atelier-copper)] ${isThinking || isListening ? 'symbiont-thinking' : ''}`} />
                    <div>
                        <h2 className="text-xl font-bold text-[var(--text-main)]">Muse</h2>
                        <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--text-muted)]">Grounded assistant</div>
                    </div>
                </div>
                <button onClick={toggleSidebar} className="rounded-full p-2 hover:bg-white/5">
                    <ChevronRight className="h-6 w-6" />
                </button>
            </header>

            <div className="flex-grow p-4 overflow-y-auto space-y-4">
                {chatHistory.map((msg, index) => <ChatMessage key={index} message={msg} onWeave={handleWeaveIntoPlot} onSaveToCodex={handleSaveToCodex} />)}
                {isThinking && (
                    <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gray-600"><Bot size={18} /></div>
                        <div className="rounded-2xl bg-black/20 p-3">
                            <div className="flex items-center space-x-1.5">
                                <div className="h-2 w-2 animate-pulse rounded-full bg-[var(--atelier-copper)]"></div>
                                <div className="h-2 w-2 animate-pulse rounded-full bg-[var(--atelier-copper)]" style={{ animationDelay: '0.2s' }}></div>
                                <div className="h-2 w-2 animate-pulse rounded-full bg-[var(--atelier-copper)]" style={{ animationDelay: '0.4s' }}></div>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={chatEndRef} />
            </div>

            {possessedCharacter && (
                <div className="p-2 border-y border-gray-700/50 bg-gray-800 flex items-center justify-between">
                    <p className="text-sm text-yellow-300">Channeling: <span className="font-bold">{possessedCharacter.name}</span></p>
                    <button onClick={releasePossession} className="text-xs flex items-center gap-1 px-2 py-1 bg-red-900/50 hover:bg-red-800 rounded">
                        <X size={12} /> Release
                    </button>
                </div>
            )}

            <div className="p-2 border-t border-gray-700/50 flex flex-wrap gap-2 justify-center">
                 <button onClick={analyzeStyle} className="text-xs flex-grow rounded-md p-2 text-gray-300 transition-colors hover:bg-gray-700">Analyze Style</button>
                 <button onClick={handleGetSpark} className="text-xs flex-grow rounded-md p-2 text-gray-300 transition-colors hover:bg-gray-700 flex items-center justify-center gap-2"><Sparkles size={14}/>Get Spark</button>
                 <div className="relative flex-grow">
                    <Dices size={14} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"/>
                    <select
                        value={possessedCharacter?.id || ''}
                        onChange={(e) => {
                            const charId = e.target.value;
                            if (charId) {
                                possessCharacter(charId);
                            } else if (possessedCharacter) {
                                releasePossession();
                            }
                        }}
                        className="w-full h-full text-xs text-gray-300 bg-gray-800 hover:bg-gray-700 p-2 pl-8 rounded-md transition-colors appearance-none"
                    >
                        <option value="">Channel Voice</option>
                        {characters.map((char) => (
                            <option key={char.id} value={char.id}>{char.name}</option>
                        ))}
                    </select>
                </div>
            </div>
            
            <div className="p-4 border-t border-gray-700/50 flex-shrink-0">
                <form onSubmit={handleSubmit} className="flex items-end bg-gray-800 rounded-lg">
                    {browserSupportsSpeech && (
                        <button 
                            type="button" 
                            onClick={isListening ? stopListening : startListening}
                            className={`p-3 ${isListening ? 'text-red-500 animate-pulse' : 'text-gray-400 hover:text-white'}`}
                            title={isListening ? "Stop Voice Session" : "Start Voice Session"}
                        >
                            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                        </button>
                    )}
                    <textarea
                        ref={textareaRef}
                        rows={1}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={isListening ? "Voice session active..." : "Ask Muse..."}
                        className="flex-grow bg-transparent p-3 focus:outline-none resize-none overflow-y-auto"
                        style={{ maxHeight: '200px' }}
                        disabled={isThinking || isListening}
                    />
                    <button type="submit" disabled={isThinking || !input.trim() || isListening} className="p-3 text-[var(--atelier-copper)] disabled:text-gray-600 hover:text-[var(--text-main)]">
                        {isThinking ? <Loader2 className="animate-spin" /> : <Send size={20} />}
                    </button>
                </form>
            </div>
        </aside>
    );
};

export default SymbiontSidebar;

