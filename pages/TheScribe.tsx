
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { api } from '../services/aiService';
import { worldRepository } from '../services/repositories/worldRepository';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { LoreEntity, Manuscript, Chapter, Scene, Plot, PlotNode, IndexCard, Fragment, Section, Storyline, StorylineEvent, Asset, DocType, OutlineStatus, Character, ManuscriptAssistAction, ManuscriptAssistState } from '../types';
import { Icon } from '../components/Icon';
import HelpModal from '../components/HelpModal';
import { 
    Plus, Trash2, Save, 
    Bold, Italic, Underline, Strikethrough, 
    AlignLeft, AlignCenter, AlignRight, 
    List, Undo, Redo, Loader2, 
    Check, FileText, GitBranch, HelpCircle,
    StickyNote, Download, Upload, X, Layout,
    ChevronRight, ChevronDown, Sparkles, FolderOpen, File, GitPullRequest, Edit2, BarChart2,
    Link as LinkIcon, Image as ImageIcon, Table as TableIcon, Quote, Code, CheckSquare, ListOrdered,
    Minus, Bookmark, Folder, Video, Sigma, AlignJustify, MoveDown, MoveUp, Circle, CheckCircle, Clock, PlayCircle, Wand, ChevronUp,
    FilePlus, FileDown, Search, Book
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import TextAnalysisModal from '../components/TextAnalysisModal';
import AssetSelectorModal from '../components/AssetSelectorModal';
import FragmentSelectorModal from '../components/FragmentSelectorModal';
import { findLoreMentions } from '../utils/textAnalysis';
import { useDebounce } from '../utils/helpers';
import { Binder } from '../components/Binder';
import { PlotWeaver } from '../components/PlotWeaver';
import AiSurfaceBadge from '../components/AiSurfaceBadge';

// --- SHARED COMPONENTS ---

const ToolbarButton: React.FC<{ icon: React.ReactNode; title: string; onClick: () => void; active?: boolean }> = ({ icon, title, onClick, active }) => (
    <button 
        onMouseDown={(e) => { e.preventDefault(); onClick(); }}
        className={`p-1.5 rounded hover:bg-gray-700 transition-colors ${active ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white'}`}
        title={title}
    >
        {icon}
    </button>
);

const defaultAssistState: ManuscriptAssistState = {
    collapsed: true,
    x: 28,
    y: 28,
};

// --- STORYLINE VISUALIZER COMPONENT ---

const StorylineVisualizer: React.FC<{
    manuscript: Manuscript;
    onUpdateStorylines: (storylines: Storyline[]) => void;
    onClose: () => void;
}> = ({ manuscript, onUpdateStorylines, onClose }) => {
// ... (StorylineVisualizer content remains same as previous file)
    const { runTask } = useTask();
    const [storylines, setStorylines] = useState<Storyline[]>(manuscript.storylines || []);
    const [editingEvent, setEditingEvent] = useState<{ event: StorylineEvent, lineId: string } | null>(null);
    
    useEffect(() => {
        setStorylines(manuscript.storylines || []);
    }, [manuscript]);

    const handleAddStoryline = () => {
        const newLine: Storyline = {
            id: `line-${Date.now()}`,
            title: 'New Plotline',
            color: '#' + Math.floor(Math.random()*16777215).toString(16),
            events: []
        };
        const newStorylines = [...storylines, newLine];
        setStorylines(newStorylines);
        onUpdateStorylines(newStorylines);
    };

    const handleAddEvent = (lineId: string, chapterId: string) => {
        const newEvent: StorylineEvent = {
            id: `event-${Date.now()}`,
            title: 'New Event',
            description: '',
            chapterId,
            order: 0
        };
        const newStorylines = storylines.map(line => 
            line.id === lineId ? { ...line, events: [...line.events, newEvent] } : line
        );
        setStorylines(newStorylines);
        onUpdateStorylines(newStorylines);
        setEditingEvent({ event: newEvent, lineId });
    };

    const handleUpdateEvent = (lineId: string, eventId: string, updates: Partial<StorylineEvent>) => {
        const newStorylines = storylines.map(line => 
            line.id === lineId ? { 
                ...line, 
                events: line.events.map(e => e.id === eventId ? { ...e, ...updates } : e) 
            } : line
        );
        setStorylines(newStorylines);
        onUpdateStorylines(newStorylines);
        if (editingEvent && editingEvent.event.id === eventId) {
             setEditingEvent({ ...editingEvent, event: { ...editingEvent.event, ...updates } });
        }
    };
    
    const handleDeleteEvent = (lineId: string, eventId: string) => {
         const newStorylines = storylines.map(line => 
            line.id === lineId ? { 
                ...line, 
                events: line.events.filter(e => e.id !== eventId) 
            } : line
        );
        setStorylines(newStorylines);
        onUpdateStorylines(newStorylines);
        setEditingEvent(null);
    };

    const handleGenerateAI = () => {
        const logic = async () => api.scribe.extractStorylines(manuscript.chapters);
        runTask('Generating Storylines', logic, (generatedLines) => {
            setStorylines(generatedLines);
            onUpdateStorylines(generatedLines);
        });
    };

    // Sort chapters by order
    const chapters = [...manuscript.chapters].sort((a, b) => a.order - b.order);
    const cellWidth = 160;
    const rowHeight = 60;

    return (
        <div className="border-t border-gray-800 bg-[#1a1a1a] flex flex-col transition-all duration-300 h-[300px]">
             <div className="flex justify-between items-center px-4 py-2 border-b border-gray-700 bg-[#222]">
                <h3 className="text-sm font-bold text-gray-300 flex items-center gap-2"><GitPullRequest size={14}/> Storylines & Timeline</h3>
                <div className="flex gap-2 items-center">
                    <AiSurfaceBadge compact={true} />
                    <button onClick={handleAddStoryline} className="text-xs bg-gray-700 px-2 py-1 rounded hover:bg-gray-600 flex items-center gap-1"><Plus size={12}/> Add Line</button>
                    <button onClick={handleGenerateAI} className="text-xs bg-[var(--atelier-copper)] text-white px-2 py-1 rounded hover:brightness-110 flex items-center gap-1"><Sparkles size={12}/> Generate with AI</button>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded hover:bg-gray-700 ml-2"><X size={14}/></button>
                </div>
            </div>
            
            <div className="flex-grow overflow-auto relative">
                 <div style={{ minWidth: chapters.length * cellWidth + 150, position: 'relative' }}>
                    {/* Header Row */}
                    <div className="flex border-b border-gray-700 sticky top-0 bg-[#1a1a1a] z-10">
                        <div className="w-[150px] flex-shrink-0 p-2 font-bold text-xs text-gray-400 border-r border-gray-700">Plot Threads</div>
                        {chapters.map(chap => (
                            <div key={chap.id} style={{ width: cellWidth }} className="flex-shrink-0 p-2 text-xs font-semibold text-gray-300 border-r border-gray-700 truncate" title={chap.title}>
                                {chap.title}
                            </div>
                        ))}
                    </div>

                    {/* Plot Rows */}
                    {storylines.map(line => (
                        <div key={line.id} className="flex border-b border-gray-800 relative h-[60px]">
                             <div className="w-[150px] flex-shrink-0 p-2 text-xs font-medium text-gray-300 border-r border-gray-700 flex items-center justify-between group bg-[#1a1a1a] sticky left-0 z-10">
                                <input 
                                    value={line.title} 
                                    onChange={e => {
                                        const newLines = storylines.map(l => l.id === line.id ? { ...l, title: e.target.value } : l);
                                        setStorylines(newLines);
                                        onUpdateStorylines(newLines);
                                    }}
                                    className="bg-transparent w-24 focus:outline-none"
                                    style={{ color: line.color }}
                                />
                                <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                                    <input type="color" value={line.color} onChange={e => {
                                         const newLines = storylines.map(l => l.id === line.id ? { ...l, color: e.target.value } : l);
                                         setStorylines(newLines);
                                         onUpdateStorylines(newLines);
                                    }} className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"/>
                                     <button onClick={() => {
                                         const newLines = storylines.filter(l => l.id !== line.id);
                                         setStorylines(newLines);
                                         onUpdateStorylines(newLines);
                                     }} className="text-gray-500 hover:text-red-400"><Trash2 size={12}/></button>
                                </div>
                            </div>
                            
                            {/* Connecting Line SVG */}
                            <svg className="absolute top-0 left-[150px] h-full pointer-events-none" style={{ width: chapters.length * cellWidth }}>
                                <path 
                                    d={`M ${0} ${rowHeight/2} ${chapters.map((c, i) => {
                                        const event = line.events.find(e => e.chapterId === c.id);
                                        return event ? `L ${i * cellWidth + cellWidth/2} ${rowHeight/2}` : '';
                                    }).join(' ')}`}
                                    stroke={line.color} 
                                    strokeWidth="3" 
                                    fill="none" 
                                    opacity="0.5"
                                />
                            </svg>

                            {/* Grid Cells */}
                            {chapters.map(chap => {
                                const event = line.events.find(e => e.chapterId === chap.id);
                                return (
                                    <div 
                                        key={chap.id} 
                                        style={{ width: cellWidth }} 
                                        className="flex-shrink-0 border-r border-gray-800/50 relative flex items-center justify-center cursor-pointer hover:bg-white/5 group"
                                        onClick={() => !event && handleAddEvent(line.id, chap.id)}
                                    >
                                        {event && (
                                            <div 
                                                className="w-4 h-4 rounded-full border-2 border-[#1a1a1a] cursor-pointer hover:scale-125 transition-transform relative z-10"
                                                style={{ backgroundColor: line.color }}
                                                onClick={(e) => { e.stopPropagation(); setEditingEvent({ event, lineId: line.id }); }}
                                                title={event.title}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                 </div>
            </div>
            
            {/* Event Edit Modal */}
            {editingEvent && (
                <div className="absolute bottom-0 left-0 w-full h-[250px] bg-gray-900 border-t border-gray-700 p-4 z-20 shadow-2xl flex flex-col">
                     <div className="flex justify-between items-center mb-2">
                        <h4 className="font-bold text-white">Edit Event: {editingEvent.event.title}</h4>
                        <button onClick={() => setEditingEvent(null)}><X size={16}/></button>
                    </div>
                    <input 
                        value={editingEvent.event.title}
                        onChange={e => handleUpdateEvent(editingEvent.lineId, editingEvent.event.id, { title: e.target.value })}
                        className="bg-gray-800 p-2 rounded border border-gray-700 text-white mb-2"
                        placeholder="Event Title"
                    />
                    <textarea 
                        value={editingEvent.event.description}
                        onChange={e => handleUpdateEvent(editingEvent.lineId, editingEvent.event.id, { description: e.target.value })}
                        className="bg-gray-800 p-2 rounded border border-gray-700 text-white flex-grow resize-none mb-2 text-sm"
                        placeholder="Description..."
                    />
                    <div className="flex justify-end">
                        <button onClick={() => handleDeleteEvent(editingEvent.lineId, editingEvent.event.id)} className="text-red-400 hover:text-red-300 text-sm flex items-center gap-1"><Trash2 size={14}/> Delete Event</button>
                    </div>
                </div>
            )}
        </div>
    );
};


// --- MANUSCRIPT EDITOR COMPONENT ---

const ManuscriptEditor: React.FC<{
    manuscripts: Manuscript[];
    setManuscripts: React.Dispatch<React.SetStateAction<Manuscript[]>>;
    activeManuscriptId: string | null;
    setActiveManuscriptId: (id: string) => void;
    activeChapterId: string | null;
    setActiveChapterId: (id: string) => void;
    activeSectionId: string | null;
    setActiveSectionId: (id: string | null) => void;
    allLore: LoreEntity[];
    onSave: () => void;
    onSendToFragments: (title: string, content: string) => void;
    onImportFromFragments: (callback: (content: string) => void) => void;
}> = ({
    manuscripts, setManuscripts,
    activeManuscriptId, setActiveManuscriptId,
    activeChapterId, setActiveChapterId,
    activeSectionId, setActiveSectionId,
    allLore, onSave, onSendToFragments, onImportFromFragments
}) => {
    // ... (ManuscriptEditor content remains the same as previous file, just ensuring imports)
    const { runTask, tasks } = useTask();
    const activeManuscript = manuscripts.find(m => m.id === activeManuscriptId);
    const activeChapter = activeManuscript?.chapters.find(c => c.id === activeChapterId);
    const activeSection = activeChapter?.sections?.find(s => s.id === activeSectionId);
    
    const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
    const [viewMode, setViewMode] = useState<'text' | 'cards'>('text');
    const [showTimeline, setShowTimeline] = useState(false);

    // AI Tools state
    const [selection, setSelection] = useState('');
    const [aiInstruction, setAiInstruction] = useState('');
    const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
    const [assistState, setAssistState] = useState<ManuscriptAssistState>(defaultAssistState);
    const [assistError, setAssistError] = useState<string | null>(null);
    const [assistQuestion, setAssistQuestion] = useState('');
    const editorViewportRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const bubbleDragRef = useRef<{ offsetX: number; offsetY: number } | null>(null);
    
    // Auto-linking State
    const currentContent = activeSection ? activeSection.content : activeChapter?.content || '';
    const debouncedContent = useDebounce(currentContent, 1000); // Debounce for performance
    
    const mentionedLore = useMemo(() => {
        return findLoreMentions(debouncedContent, allLore);
    }, [debouncedContent, allLore]);

    const nearbySummaries = useMemo(() => {
        if (!activeManuscript || !activeChapter) {
            return [];
        }

        const chapters = [...activeManuscript.chapters].sort((a, b) => a.order - b.order);
        const chapterIndex = chapters.findIndex(chapter => chapter.id === activeChapter.id);
        return chapters
            .filter((_, index) => Math.abs(index - chapterIndex) <= 1)
            .flatMap(chapter => [
                chapter.summary,
                ...(chapter.sections || []).map(section => section.summary || section.content?.slice(0, 180)),
            ])
            .filter((value): value is string => Boolean(value));
    }, [activeManuscript, activeChapter]);

    const handleUpdateContent = (newContent: string) => {
        if (!activeManuscript || !activeChapter) return;
        
        let updatedChapters = [];
        
        if (activeSection) {
            // Updating a section
             updatedChapters = activeManuscript.chapters.map(c => {
                if (c.id === activeChapter.id) {
                    const updatedSections = c.sections?.map(s => s.id === activeSection.id ? { ...s, content: newContent } : s) || [];
                    return { ...c, sections: updatedSections };
                }
                return c;
            });
        } else {
            // Updating chapter content directly
            updatedChapters = activeManuscript.chapters.map(c => 
                c.id === activeChapter.id ? { ...c, content: newContent } : c
            );
        }
        
        const updatedManuscripts = manuscripts.map(m => 
            m.id === activeManuscript.id ? { ...m, chapters: updatedChapters } : m
        );
        setManuscripts(updatedManuscripts);
    };

    const handleAddChapter = () => {
        if (!activeManuscript) return;
        const newChapter: Chapter = {
            id: `chap-${Date.now()}`,
            title: 'New Chapter',
            content: '',
            order: activeManuscript.chapters.length,
            sections: []
        };
        const updatedManuscripts = manuscripts.map(m => 
            m.id === activeManuscript.id ? { ...m, chapters: [...m.chapters, newChapter] } : m
        );
        setManuscripts(updatedManuscripts);
        setActiveChapterId(newChapter.id);
        setActiveSectionId(null);
        onSave();
    };

    const handleAddSection = (chapterId: string) => {
        if (!activeManuscript) return;
        const updatedChapters = activeManuscript.chapters.map(c => {
            if (c.id === chapterId) {
                const newSection: Section = {
                    id: `sec-${Date.now()}`,
                    title: 'New Scene',
                    content: '',
                    order: (c.sections?.length || 0)
                };
                return { ...c, sections: [...(c.sections || []), newSection] };
            }
            return c;
        });
        
        const updatedManuscripts = manuscripts.map(m => 
            m.id === activeManuscript.id ? { ...m, chapters: updatedChapters } : m
        );
        setManuscripts(updatedManuscripts);
        onSave();
    };

    const handleUpdateStorylines = (storylines: Storyline[]) => {
        if (!activeManuscript) return;
        const updatedManuscripts = manuscripts.map(m => 
            m.id === activeManuscript.id ? { ...m, storylines } : m
        );
        setManuscripts(updatedManuscripts);
        onSave();
    };
    
    const handleAiProcess = () => {
        if (!selection || !aiInstruction) return;
        const logic = () => api.scribe.processSelection(selection, aiInstruction, allLore);
        runTask(`AI Editing: ${aiInstruction}`, logic, (result) => {
            if (activeChapter && result) {
                const currentContent = activeSection ? activeSection.content : activeChapter.content;
                const newContent = selectionRange
                    ? `${currentContent.slice(0, selectionRange.start)}${result}${currentContent.slice(selectionRange.end)}`
                    : currentContent.replace(selection, result);
                handleUpdateContent(newContent);
                setSelection(''); 
                setSelectionRange(null);
                setAiInstruction('');
            }
        }, (error) => {
            setAssistError(error.message);
        });
    };
    
    const handleContinue = () => {
        if (!activeChapter) return;
        const currentContent = activeSection ? activeSection.content : activeChapter.content;
        const logic = () => api.scribe.continueManuscript(currentContent, allLore);
        runTask('Continuing Story', logic, (result) => {
             handleUpdateContent(currentContent + '\n' + result);
        }, (error) => {
            setAssistError(error.message);
        });
    };

    const openAssist = (lastAction?: ManuscriptAssistAction) => {
        setAssistError(null);
        setAssistState(prev => ({ ...prev, collapsed: false, lastAction }));
    };

    const handleAssistAction = (action: ManuscriptAssistAction) => {
        if (!activeChapter) {
            return;
        }

        const logic = () => api.scribe.assistManuscript(action, {
            manuscriptId: activeManuscriptId || undefined,
            chapterId: activeChapterId || undefined,
            sectionId: activeSectionId || undefined,
            currentText: assistQuestion && action === 'ask_muse'
                ? `${currentContent}\n\nAuthor request: ${assistQuestion}`
                : currentContent,
            selectedText: selection || undefined,
            nearbySummaries,
            mentionedLoreIds: mentionedLore.map(entity => entity.id),
            includeMuseContext: action === 'ask_muse',
        }, allLore);

        const taskLabelMap: Record<ManuscriptAssistAction, string> = {
            continue: 'Continuing Story',
            rewrite_selection: 'Rewriting Selection',
            suggest_next_beat: 'Suggesting Next Beat',
            ask_muse: 'Asking Muse',
            expand_outline: 'Expanding Outline',
        };

        runTask(taskLabelMap[action], logic, (result) => {
            if (action === 'continue') {
                handleUpdateContent(`${currentContent}${currentContent.endsWith('\n') ? '' : '\n'}${result}`.trim());
                return;
            }

            if (action === 'rewrite_selection' && selection) {
                const nextContent = selectionRange
                    ? `${currentContent.slice(0, selectionRange.start)}${result}${currentContent.slice(selectionRange.end)}`
                    : currentContent.replace(selection, result);
                handleUpdateContent(nextContent);
                setSelection('');
                setSelectionRange(null);
                return;
            }

            setAssistQuestion(result);
        }, (error) => {
            setAssistError(error.message);
        });

        setAssistState(prev => ({ ...prev, lastAction: action, collapsed: false }));
    };

    useEffect(() => {
        if (viewMode !== 'text') {
            return;
        }

        const handleMouseMove = (event: MouseEvent) => {
            if (!bubbleDragRef.current || !editorViewportRef.current) {
                return;
            }

            const bounds = editorViewportRef.current.getBoundingClientRect();
            const bubbleWidth = 320;
            const bubbleHeight = 264;
            const nextX = Math.max(12, Math.min(event.clientX - bounds.left - bubbleDragRef.current.offsetX, bounds.width - bubbleWidth - 12));
            const nextY = Math.max(12, Math.min(event.clientY - bounds.top - bubbleDragRef.current.offsetY, bounds.height - bubbleHeight - 12));
            setAssistState(prev => ({ ...prev, x: nextX, y: nextY }));
        };

        const handleMouseUp = () => {
            bubbleDragRef.current = null;
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [viewMode]);

    const handleExecCommand = (command: string, arg?: string) => {
        document.execCommand(command, false, arg);
    };

    // Helper to get color for entity type
    const getEntityColor = (type: DocType) => {
        switch(type) {
            case DocType.CHARACTER: return 'text-blue-400';
            case DocType.LOCATION: return 'text-green-400';
            case DocType.FACTION: return 'text-[var(--atelier-copper)]';
            default: return 'text-gray-400';
        }
    };
    
    const getEntityIcon = (type: DocType) => {
         switch(type) {
            case DocType.CHARACTER: return <Icon name="user" className="h-3 w-3" />;
            case DocType.LOCATION: return <Icon name="mapPin" className="h-3 w-3" />;
            case DocType.FACTION: return <Icon name="swords" className="h-3 w-3" />;
            default: return <Icon name="fileText" className="h-3 w-3" />;
        }
    }

    return (
        <div className="flex flex-col h-full bg-black">
             {activeChapter && (
                <TextAnalysisModal 
                    isOpen={isAnalysisModalOpen} 
                    onClose={() => setIsAnalysisModalOpen(false)} 
                    content={currentContent} 
                />
            )}
            <div className="flex flex-grow overflow-hidden">
                {/* Left Sidebar: Navigation */}
                <div className="w-64 bg-[#0e0e0e] border-r border-gray-800 flex flex-col flex-shrink-0">
                    <div className="p-4 border-b border-gray-800">
                        <label className="text-xs font-bold text-gray-500 uppercase">Manuscript</label>
                        <select 
                            value={activeManuscriptId || ''} 
                            onChange={e => setActiveManuscriptId(e.target.value)}
                            className="w-full bg-gray-900 text-white text-sm mt-1 p-2 rounded border border-gray-700 focus:outline-none focus:border-[var(--atelier-copper)]"
                        >
                            {manuscripts.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                        </select>
                    </div>
                    <div className="flex-grow overflow-y-auto p-2 space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase px-2 mb-2 block">Chapters</label>
                        {activeManuscript?.chapters.sort((a,b) => a.order - b.order).map(chapter => (
                            <div key={chapter.id} className="mb-1">
                                <div className={`flex items-center justify-between group px-2 py-1 rounded ${activeChapterId === chapter.id && !activeSectionId ? 'bg-[var(--atelier-copper)]/15 text-[var(--atelier-copper)]' : 'hover:bg-gray-800 text-gray-400'}`}>
                                    <button 
                                        onClick={() => { setActiveChapterId(chapter.id); setActiveSectionId(null); }}
                                        className="text-left text-sm flex-grow font-medium truncate"
                                    >
                                        {chapter.title}
                                    </button>
                                    <button onClick={() => handleAddSection(chapter.id)} className="p-1 opacity-0 group-hover:opacity-100 hover:text-white"><Plus size={12}/></button>
                                </div>
                                {/* Subsections */}
                                {chapter.sections && chapter.sections.length > 0 && (
                                    <div className="ml-4 border-l border-gray-800 pl-1 mt-1 space-y-0.5">
                                        {chapter.sections.sort((a, b) => a.order - b.order).map(section => (
                                            <button
                                                key={section.id}
                                                onClick={() => { setActiveChapterId(chapter.id); setActiveSectionId(section.id); }}
                                                className={`w-full text-left px-2 py-1 text-xs rounded truncate ${activeSectionId === section.id ? 'bg-[var(--atelier-copper)]/10 text-[var(--atelier-copper)]' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/50'}`}
                                            >
                                                {section.title}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                        <button onClick={handleAddChapter} className="w-full text-left px-3 py-2 text-sm text-gray-500 hover:text-white flex items-center gap-2 mt-2">
                            <Plus size={14}/> Add Chapter
                        </button>
                    </div>
                </div>

                {/* Main Editor Area */}
                <div className="flex-grow flex flex-col bg-[#111111]">
                    {activeChapter ? (
                        <>
                            {/* Toolbar */}
                            <div className="h-12 border-b border-gray-800 flex items-center justify-between px-4 bg-[#1a1a1a] flex-shrink-0">
                                <div className="flex items-center gap-1">
                                    <ToolbarButton icon={<Bold size={16}/>} title="Bold" onClick={() => handleExecCommand('bold')} />
                                    <ToolbarButton icon={<Italic size={16}/>} title="Italic" onClick={() => handleExecCommand('italic')} />
                                    <ToolbarButton icon={<Underline size={16}/>} title="Underline" onClick={() => handleExecCommand('underline')} />
                                    <div className="w-px h-4 bg-gray-700 mx-2"/>
                                    <ToolbarButton icon={<AlignLeft size={16}/>} title="Align Left" onClick={() => handleExecCommand('justifyLeft')} />
                                    <ToolbarButton icon={<AlignCenter size={16}/>} title="Align Center" onClick={() => handleExecCommand('justifyCenter')} />
                                    <ToolbarButton icon={<AlignRight size={16}/>} title="Align Right" onClick={() => handleExecCommand('justifyRight')} />
                                    <div className="w-px h-4 bg-gray-700 mx-2"/>
                                    <ToolbarButton icon={<List size={16}/>} title="Unordered List" onClick={() => handleExecCommand('insertUnorderedList')} />
                                    <ToolbarButton icon={<ListOrdered size={16}/>} title="Ordered List" onClick={() => handleExecCommand('insertOrderedList')} />
                                     <div className="w-px h-4 bg-gray-700 mx-2"/>
                                    <ToolbarButton icon={<Wand size={16}/>} title="Open Manuscript Assist" onClick={() => openAssist('continue')} />
                                    <ToolbarButton icon={<BarChart2 size={16}/>} title="Text Analysis" onClick={() => setIsAnalysisModalOpen(true)} />
                                    <div className="w-px h-4 bg-gray-700 mx-2"/>
                                    {viewMode === 'text' && (
                                        <>
                                            <ToolbarButton 
                                                icon={<FilePlus size={16}/>} 
                                                title="Send current text to Fragments" 
                                                onClick={() => onSendToFragments(activeSection ? activeSection.title : activeChapter.title, currentContent)} 
                                            />
                                            <ToolbarButton 
                                                icon={<FileDown size={16}/>} 
                                                title="Import from Fragments" 
                                                onClick={() => onImportFromFragments((content) => handleUpdateContent(currentContent + "\n" + content))} 
                                            />
                                            <div className="w-px h-4 bg-gray-700 mx-2"/>
                                        </>
                                    )}
                                    <ToolbarButton icon={<GitPullRequest size={16}/>} title="Toggle Storylines" onClick={() => setShowTimeline(!showTimeline)} active={showTimeline} />
                                </div>
                                <div className="flex items-center gap-2">
                                    <AiSurfaceBadge compact={true} label="Text Route" />
                                    <div className="flex bg-gray-800 rounded p-0.5">
                                        <button onClick={() => setViewMode('text')} className={`px-2 py-1 text-xs rounded ${viewMode === 'text' ? 'bg-gray-600 text-white' : 'text-gray-400'}`}>Text</button>
                                        <button onClick={() => setViewMode('cards')} className={`px-2 py-1 text-xs rounded ${viewMode === 'cards' ? 'bg-gray-600 text-white' : 'text-gray-400'}`}>Index Cards</button>
                                    </div>
                                    <div className="text-xs text-gray-500 border-l border-gray-700 pl-2">
                                        {currentContent.trim().split(/\s+/).filter(w => w).length} words
                                    </div>
                                </div>
                            </div>

                            {/* Editor Canvas */}
                            <div className="flex-grow flex overflow-hidden">
                                <div ref={editorViewportRef} className="flex-grow overflow-y-auto p-8 md:px-16 lg:px-32 relative">
                                    {viewMode === 'text' ? (
                                        <>
                                            <input 
                                                value={activeSection ? activeSection.title : activeChapter.title}
                                                onChange={e => {
                                                    if (activeSection) {
                                                         // Rename section
                                                        const updatedChapters = activeManuscript!.chapters.map(c => {
                                                            if (c.id === activeChapter.id) {
                                                                return { ...c, sections: c.sections?.map(s => s.id === activeSection.id ? { ...s, title: e.target.value } : s) };
                                                            }
                                                            return c;
                                                        });
                                                        setManuscripts(manuscripts.map(m => m.id === activeManuscriptId ? { ...m, chapters: updatedChapters } : m));
                                                    } else {
                                                         // Rename chapter
                                                        const updatedChapters = activeManuscript!.chapters.map(c => c.id === activeChapter.id ? { ...c, title: e.target.value } : c);
                                                        setManuscripts(manuscripts.map(m => m.id === activeManuscriptId ? { ...m, chapters: updatedChapters } : m));
                                                    }
                                                }}
                                                className="text-3xl font-bold bg-transparent border-none focus:outline-none text-white mb-6 w-full placeholder-gray-600"
                                                placeholder="Title"
                                            />
                                            <textarea
                                                ref={textareaRef}
                                                value={currentContent}
                                                onChange={e => handleUpdateContent(e.target.value)}
                                                onSelect={e => {
                                                    const start = e.currentTarget.selectionStart;
                                                    const end = e.currentTarget.selectionEnd;
                                                    setSelection(e.currentTarget.value.substring(start, end));
                                                    setSelectionRange(start === end ? null : { start, end });
                                                }}
                                                onBlur={onSave}
                                                className="w-full min-h-[calc(100vh-300px)] bg-transparent border-none focus:outline-none text-lg text-gray-300 leading-relaxed resize-none font-serif pb-20"
                                                placeholder="Start writing..."
                                            />
                                        </>
                                    ) : (
                                        <div className="grid grid-cols-3 gap-4">
                                            {activeChapter.sections?.map(section => (
                                                <div key={section.id} className="bg-gray-800 p-4 rounded border border-gray-700 hover:border-[var(--atelier-copper)] h-52 flex flex-col relative group">
                                                    <h4 
                                                        className="font-bold text-white mb-2 cursor-pointer" 
                                                        onClick={() => setActiveSectionId(section.id)}
                                                    >{section.title}</h4>
                                                    <p 
                                                        className="text-xs text-gray-400 line-clamp-5 flex-grow cursor-pointer"
                                                        onClick={() => setActiveSectionId(section.id)}
                                                    >{section.content}</p>
                                                    <div className="mt-2 pt-2 border-t border-gray-700 flex justify-between items-center text-xs text-gray-500">
                                                        <span>{section.content.split(' ').length} words</span>
                                                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button onClick={() => onSendToFragments(section.title, section.content)} className="text-gray-400 hover:text-[var(--atelier-copper)]" title="Send to Fragments"><FilePlus size={14}/></button>
                                                            <button 
                                                                onClick={() => onImportFromFragments((content) => {
                                                                    const updatedChapters = activeManuscript!.chapters.map(c => {
                                                                        if (c.id === activeChapter.id) {
                                                                            const updatedSections = c.sections?.map(s => s.id === section.id ? { ...s, content: s.content + "\n" + content } : s) || [];
                                                                            return { ...c, sections: updatedSections };
                                                                        }
                                                                        return c;
                                                                    });
                                                                    setManuscripts(manuscripts.map(m => m.id === activeManuscriptId ? { ...m, chapters: updatedChapters } : m));
                                                                })} 
                                                                className="text-gray-400 hover:text-[var(--atelier-copper)]" 
                                                                title="Import from Fragments"
                                                            >
                                                                <FileDown size={14}/>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                            <button onClick={() => handleAddSection(activeChapter.id)} className="border-2 border-dashed border-gray-700 rounded flex flex-col items-center justify-center text-gray-500 hover:text-white hover:border-gray-500 h-52">
                                                <Plus size={24} />
                                                <span className="mt-2">Add Scene Card</span>
                                            </button>
                                        </div>
                                    )}

                                    {viewMode === 'text' && (
                                        <div
                                            className="absolute z-20 w-80 rounded-3xl border border-[var(--color-accent)]/25 bg-[var(--bg-panel)]/95 shadow-2xl backdrop-blur"
                                            style={{ left: assistState.x, top: assistState.y }}
                                        >
                                            <div
                                                className="flex cursor-move items-center justify-between rounded-t-3xl border-b border-[var(--border-color)] px-4 py-3"
                                                onMouseDown={event => {
                                                    if (!editorViewportRef.current) {
                                                        return;
                                                    }
                                                    const bubbleRect = (event.currentTarget.parentElement as HTMLDivElement).getBoundingClientRect();
                                                    bubbleDragRef.current = {
                                                        offsetX: event.clientX - bubbleRect.left,
                                                        offsetY: event.clientY - bubbleRect.top,
                                                    };
                                                }}
                                            >
                                                <div>
                                                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.24em] text-[var(--color-accent)]">
                                                        <Sparkles size={12} /> Manuscript Assist
                                                    </div>
                                                    <div className="mt-1 text-xs text-[var(--text-muted)]">Local drafting help without leaving the page.</div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <AiSurfaceBadge compact={true} label="Assist" />
                                                    <button onClick={() => setAssistState(prev => ({ ...prev, collapsed: !prev.collapsed }))} className="rounded-full p-1 text-gray-400 hover:bg-white/5 hover:text-white">
                                                        {assistState.collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                    </button>
                                                </div>
                                            </div>
                                            {!assistState.collapsed && (
                                                <div className="space-y-3 px-4 py-4">
                                                    {selection && (
                                                        <div className="space-y-2">
                                                            <div className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-xs italic text-gray-300">
                                                                "{selection}"
                                                            </div>
                                                            <input
                                                                value={aiInstruction}
                                                                onChange={e => setAiInstruction(e.target.value)}
                                                                placeholder="Rewrite instruction"
                                                                className="w-full rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white outline-none placeholder:text-[var(--text-muted)]"
                                                            />
                                                        </div>
                                                    )}
                                                    {assistError && (
                                                        <div className="rounded-2xl border border-[var(--atelier-ember)]/30 bg-[var(--atelier-ember)]/10 px-3 py-2 text-sm text-rose-100">
                                                            {assistError}
                                                        </div>
                                                    )}
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <button onClick={handleContinue} className="rounded-2xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-white hover:brightness-110">Continue</button>
                                                        <button onClick={() => handleAssistAction('suggest_next_beat')} className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white hover:bg-white/5">Suggest Next Beat</button>
                                                        <button onClick={handleAiProcess} disabled={!selection || !aiInstruction.trim()} className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40">Rewrite Selection</button>
                                                        <button onClick={() => handleAssistAction('expand_outline')} className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white hover:bg-white/5">Expand Outline</button>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <input
                                                            value={assistQuestion}
                                                            onChange={e => setAssistQuestion(e.target.value)}
                                                            placeholder="Ask Muse or review a returned suggestion..."
                                                            className="w-full rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white outline-none placeholder:text-[var(--text-muted)]"
                                                            onKeyDown={e => {
                                                                if (e.key === 'Enter') {
                                                                    handleAssistAction('ask_muse');
                                                                }
                                                            }}
                                                        />
                                                        <div className="flex gap-2">
                                                            <button onClick={() => handleAssistAction('ask_muse')} className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-white hover:bg-white/5">Ask Muse</button>
                                                            <button onClick={() => { setSelection(''); setSelectionRange(null); setAssistError(null); setAssistQuestion(''); }} className="rounded-2xl border border-[var(--border-color)] bg-black/20 px-3 py-2 text-sm text-[var(--text-muted)] hover:bg-white/5 hover:text-white">Clear</button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Right Sidebar: Inspector & Mentions */}
                                <div className="w-72 bg-[#0e0e0e] border-l border-gray-800 flex-shrink-0 flex flex-col">
                                     <div className="p-3 border-b border-gray-800">
                                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Mentioned Lore</h3>
                                     </div>
                                     <div className="flex-grow overflow-y-auto p-2 space-y-1">
                                        {mentionedLore.length > 0 ? (
                                            mentionedLore.map(entity => (
                                                <div key={entity.id} className="p-2 bg-gray-900/50 rounded hover:bg-gray-800 cursor-pointer border border-transparent hover:border-gray-700">
                                                    <div className="flex items-center gap-2">
                                                        <span className={getEntityColor(entity.doc_type)}>{getEntityIcon(entity.doc_type)}</span>
                                                        <span className={`text-sm font-semibold ${getEntityColor(entity.doc_type)}`}>{entity.name}</span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 line-clamp-2 mt-1">{entity.content}</p>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-4 text-center text-gray-500 text-xs">
                                                <Search size={16} className="mx-auto mb-1 opacity-50"/>
                                                No lore mentions detected in this text.
                                            </div>
                                        )}
                                     </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center justify-center h-full text-gray-500">
                            Select or create a chapter to begin writing.
                        </div>
                    )}
                </div>
            </div>

            {/* Timeline Visualizer at Bottom */}
            {activeManuscript && showTimeline && (
                <StorylineVisualizer 
                    manuscript={activeManuscript} 
                    onUpdateStorylines={handleUpdateStorylines} 
                    onClose={() => setShowTimeline(false)}
                />
            )}
        </div>
    );
};


// --- OUTLINER COMPONENT ---

const Outliner: React.FC<{
    manuscript: Manuscript;
    onUpdate: (manuscript: Manuscript) => void;
    allLore: LoreEntity[];
}> = ({ manuscript, onUpdate, allLore }) => {
    // ... (Outliner implementation remains exactly the same)
    const { runTask, tasks } = useTask();
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [isInspectorOpen, setIsInspectorOpen] = useState(true);
    const [prompt, setPrompt] = useState('');
    const [showGenerateModal, setShowGenerateModal] = useState(false);

    const characters = allLore.filter(l => l.doc_type === DocType.CHARACTER) as Character[];

    const handleUpdateChapter = (chapterId: string, updates: Partial<Chapter>) => {
        const updatedChapters = manuscript.chapters.map(c => c.id === chapterId ? { ...c, ...updates } : c);
        onUpdate({ ...manuscript, chapters: updatedChapters });
    };

    const handleUpdateScene = (chapterId: string, sceneId: string, updates: Partial<Scene>) => {
        const updatedChapters = manuscript.chapters.map(c => {
            if (c.id !== chapterId) return c;
            const updatedSections = (c.sections || []).map(s => {
                // Check if section is actually a Scene type (it should be based on data structure, but type guards help)
                if (s.id === sceneId) {
                    return { ...s, ...updates } as any as Section; 
                }
                return s;
            });
            return { ...c, sections: updatedSections };
        });
        onUpdate({ ...manuscript, chapters: updatedChapters });
    };

    const handleAddChapter = () => {
        const newChapter: Chapter = {
            id: `chap-${Date.now()}`,
            title: 'New Chapter',
            content: '',
            order: manuscript.chapters.length,
            status: 'todo',
            sections: []
        };
        onUpdate({ ...manuscript, chapters: [...manuscript.chapters, newChapter] });
    };

    const handleAddScene = (chapterId: string) => {
        const chapter = manuscript.chapters.find(c => c.id === chapterId);
        if (!chapter) return;
        const newScene: Scene = {
            id: `scene-${Date.now()}`,
            title: 'New Scene',
            timestamp: '',
            mainCharacterId: '',
            perspectives: {},
            status: 'todo',
            // Casting to satisfy Section type compatibility if needed, though Scene extends generic concepts
        };
        // We need to treat sections array as containing Scenes for Outliner logic
        const updatedSections = [...(chapter.sections || []), newScene as unknown as Section];
        handleUpdateChapter(chapterId, { sections: updatedSections });
    };

    const moveItem = (type: 'chapter' | 'scene', id: string, direction: 'up' | 'down', parentId?: string) => {
        if (type === 'chapter') {
            const index = manuscript.chapters.findIndex(c => c.id === id);
            if (index < 0) return;
            const newChapters = [...manuscript.chapters];
            if (direction === 'up' && index > 0) {
                [newChapters[index], newChapters[index - 1]] = [newChapters[index - 1], newChapters[index]];
            } else if (direction === 'down' && index < newChapters.length - 1) {
                [newChapters[index], newChapters[index + 1]] = [newChapters[index + 1], newChapters[index]];
            }
            // Update orders
            newChapters.forEach((c, i) => c.order = i);
            onUpdate({ ...manuscript, chapters: newChapters });
        } else if (parentId) {
            const chapter = manuscript.chapters.find(c => c.id === parentId);
            if (!chapter || !chapter.sections) return;
            const index = chapter.sections.findIndex(s => s.id === id);
            if (index < 0) return;
            const newSections = [...chapter.sections];
             if (direction === 'up' && index > 0) {
                [newSections[index], newSections[index - 1]] = [newSections[index - 1], newSections[index]];
            } else if (direction === 'down' && index < newSections.length - 1) {
                [newSections[index], newSections[index + 1]] = [newSections[index + 1], newSections[index]];
            }
            handleUpdateChapter(parentId, { sections: newSections });
        }
    };

    const getStatusColor = (status?: OutlineStatus) => {
        switch (status) {
            case 'done': return 'text-green-400';
            case 'revised': return 'text-blue-400';
            case 'draft': return 'text-yellow-400';
            default: return 'text-red-400'; // todo
        }
    };
    
    const getStatusIcon = (status?: OutlineStatus) => {
         switch (status) {
            case 'done': return <CheckCircle size={14} className="text-green-400"/>;
            case 'revised': return <CheckSquare size={14} className="text-blue-400"/>;
            case 'draft': return <PlayCircle size={14} className="text-yellow-400"/>;
            default: return <Circle size={14} className="text-red-400"/>;
        }
    }

    // Helper to find selected item
    const selectedItem = (() => {
        if (!selectedId) return null;
        const chapter = manuscript.chapters.find(c => c.id === selectedId);
        if (chapter) return { type: 'chapter', data: chapter };
        for (const c of manuscript.chapters) {
            const scene = (c.sections as unknown as Scene[])?.find(s => s.id === selectedId);
            if (scene) return { type: 'scene', data: scene, parentId: c.id };
        }
        return null;
    })();

    const handleGenerateOutline = () => {
        setShowGenerateModal(false);
        if (!prompt.trim()) return;
        const logic = () => api.scribe.generateBookOutline(prompt, allLore);
        runTask('Generating Outline', logic, (chapters) => {
            onUpdate({ ...manuscript, chapters: [...manuscript.chapters, ...chapters] });
        });
    };
    
    const handleAutoSummarize = () => {
        if (!selectedItem) return;
        
        // FIX: Handle content property access for both Chapter (has content) and Scene (might be Section with content or Scene with perspectives)
        const content = selectedItem.type === 'chapter' 
            ? (selectedItem.data as Chapter).content 
            : (selectedItem.data as any).content || '';

        if (!content) return;

        const logic = () => api.scribe.summarizeScene(content);
        runTask('Summarizing', logic, (summary) => {
             if (selectedItem.type === 'chapter') {
                handleUpdateChapter(selectedItem.data.id, { summary });
             } else {
                handleUpdateScene(selectedItem.parentId!, selectedItem.data.id, { summary });
             }
        });
    };


    return (
        <div className="flex h-full bg-black text-gray-300 font-sans overflow-hidden">
            {showGenerateModal && (
                <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4">
                    <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg p-6">
                        <h3 className="text-lg font-bold text-white mb-4">Generate Outline</h3>
                        <label className="block text-sm text-gray-400 mb-2">Premise / Story Idea</label>
                        <textarea 
                            value={prompt}
                            onChange={e => setPrompt(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-700 rounded p-3 h-32 mb-4"
                            placeholder="e.g. A cyberpunk heist story where a team of misfits tries to steal a prototype AI from a mega-corporation."
                        />
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowGenerateModal(false)} className="bg-gray-700 px-4 py-2 rounded hover:bg-gray-600">Cancel</button>
                            <button onClick={handleGenerateOutline} className="bg-[var(--atelier-copper)] px-4 py-2 rounded hover:brightness-110 text-white">Generate</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Outliner Table */}
            <div className="flex-grow flex flex-col border-r border-gray-800">
                 <div className="h-10 bg-[#1a1a1a] border-b border-gray-800 flex items-center px-4 justify-between">
                    <h3 className="font-bold text-sm">Manuscript Outline</h3>
                    <div className="flex gap-2">
                        <AiSurfaceBadge compact={true} />
                        <button onClick={() => setShowGenerateModal(true)} className="text-xs flex items-center gap-1 bg-[var(--atelier-copper)]/15 text-[var(--atelier-copper)] px-2 py-1 rounded hover:bg-[var(--atelier-copper)]/25"><Sparkles size={12}/> AI Generate</button>
                        <button onClick={handleAddChapter} className="text-xs flex items-center gap-1 bg-gray-700 text-gray-300 px-2 py-1 rounded hover:bg-gray-600"><Plus size={12}/> Add Chapter</button>
                    </div>
                </div>
                
                <div className="flex-grow overflow-y-auto bg-[#111111]">
                    <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-[#1a1a1a] text-gray-500 font-medium text-xs uppercase sticky top-0 z-10">
                            <tr>
                                <th className="p-3 w-10">#</th>
                                <th className="p-3">Title</th>
                                <th className="p-3 w-32">Status</th>
                                <th className="p-3 w-32">POV</th>
                                <th className="p-3 w-32">Label</th>
                                <th className="p-3 w-24 text-right">Words</th>
                                <th className="p-3 w-20"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-800">
                            {manuscript.chapters.map((chapter, cIndex) => (
                                <React.Fragment key={chapter.id}>
                                    {/* Chapter Row */}
                                    <tr 
                                        className={`group hover:bg-gray-900 cursor-pointer ${selectedId === chapter.id ? 'bg-[var(--atelier-copper)]/10' : 'bg-[#161616]'}`}
                                        onClick={() => setSelectedId(chapter.id)}
                                    >
                                        <td className="p-3 text-gray-500 font-mono">{cIndex + 1}</td>
                                        <td className="p-3 font-bold text-white">
                                            <input 
                                                value={chapter.title} 
                                                onChange={e => handleUpdateChapter(chapter.id, { title: e.target.value })}
                                                className="bg-transparent w-full focus:outline-none"
                                            />
                                        </td>
                                        <td className="p-3">
                                            <div className={`flex items-center gap-1.5 text-xs ${getStatusColor(chapter.status)}`}>
                                                {getStatusIcon(chapter.status)}
                                                <select 
                                                    value={chapter.status || 'todo'} 
                                                    onChange={e => handleUpdateChapter(chapter.id, { status: e.target.value as OutlineStatus })}
                                                    className="bg-transparent appearance-none focus:outline-none cursor-pointer uppercase font-bold"
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <option value="todo">To Do</option>
                                                    <option value="draft">Draft</option>
                                                    <option value="revised">Revised</option>
                                                    <option value="done">Done</option>
                                                </select>
                                            </div>
                                        </td>
                                        <td className="p-3 text-gray-500 italic">--</td>
                                        <td className="p-3">
                                            <input 
                                                value={chapter.label || ''}
                                                onChange={e => handleUpdateChapter(chapter.id, { label: e.target.value })}
                                                placeholder="Label..."
                                                className="bg-transparent w-full text-xs focus:outline-none text-gray-400 placeholder-gray-700"
                                            />
                                        </td>
                                        <td className="p-3 text-right font-mono text-gray-500">
                                            {/* Calculate word count sum of sections later if needed, usually chapters don't have own text if sections exist */}
                                            -
                                        </td>
                                        <td className="p-3 text-right opacity-0 group-hover:opacity-100">
                                            <div className="flex gap-1 justify-end">
                                                 <button onClick={(e) => { e.stopPropagation(); moveItem('chapter', chapter.id, 'up'); }} className="p-1 hover:text-white text-gray-500"><MoveUp size={12}/></button>
                                                 <button onClick={(e) => { e.stopPropagation(); moveItem('chapter', chapter.id, 'down'); }} className="p-1 hover:text-white text-gray-500"><MoveDown size={12}/></button>
                                                 <button onClick={(e) => { e.stopPropagation(); handleAddScene(chapter.id); }} className="p-1 hover:text-green-400 text-gray-500" title="Add Scene"><Plus size={12}/></button>
                                            </div>
                                        </td>
                                    </tr>
                                    
                                    {/* Scene Rows */}
                                    {(chapter.sections as unknown as Scene[])?.map((scene, sIndex) => (
                                         <tr 
                                            key={scene.id} 
                                            className={`group hover:bg-gray-900 cursor-pointer ${selectedId === scene.id ? 'bg-[var(--atelier-copper)]/10' : ''}`}
                                            onClick={() => setSelectedId(scene.id)}
                                        >
                                            <td className="p-3 text-gray-600 font-mono text-xs text-right">{cIndex + 1}.{sIndex + 1}</td>
                                            <td className="p-3 pl-8">
                                                <input 
                                                    value={scene.title} 
                                                    onChange={e => handleUpdateScene(chapter.id, scene.id, { title: e.target.value })}
                                                    className="bg-transparent w-full focus:outline-none text-gray-300"
                                                />
                                            </td>
                                            <td className="p-3">
                                                 <div className={`flex items-center gap-1.5 text-xs ${getStatusColor(scene.status)}`}>
                                                    {getStatusIcon(scene.status)}
                                                    <select 
                                                        value={scene.status || 'todo'} 
                                                        onChange={e => handleUpdateScene(chapter.id, scene.id, { status: e.target.value as OutlineStatus })}
                                                        className="bg-transparent appearance-none focus:outline-none cursor-pointer uppercase font-bold"
                                                        onClick={e => e.stopPropagation()}
                                                    >
                                                        <option value="todo">To Do</option>
                                                        <option value="draft">Draft</option>
                                                        <option value="revised">Revised</option>
                                                        <option value="done">Done</option>
                                                    </select>
                                                </div>
                                            </td>
                                            <td className="p-3">
                                                <select
                                                    value={scene.povCharacterId || ''}
                                                    onChange={e => handleUpdateScene(chapter.id, scene.id, { povCharacterId: e.target.value })}
                                                    className="bg-transparent text-xs text-[var(--atelier-copper)] focus:outline-none w-full cursor-pointer"
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <option value="">Select POV</option>
                                                    {characters.map(char => (
                                                        <option key={char.id} value={char.id}>{char.name}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="p-3">
                                                <input 
                                                    value={scene.label || ''}
                                                    onChange={e => handleUpdateScene(chapter.id, scene.id, { label: e.target.value })}
                                                    placeholder="Tag..."
                                                    className="bg-transparent w-full text-xs focus:outline-none text-gray-400 placeholder-gray-700"
                                                />
                                            </td>
                                            <td className="p-3 text-right font-mono text-gray-400 text-xs">
                                                {/* Word Count calc */}
                                                {(scene as any).content?.trim().split(/\s+/).length || 0}
                                            </td>
                                            <td className="p-3 text-right opacity-0 group-hover:opacity-100">
                                                <div className="flex gap-1 justify-end">
                                                    <button onClick={(e) => { e.stopPropagation(); moveItem('scene', scene.id, 'up', chapter.id); }} className="p-1 hover:text-white text-gray-500"><MoveUp size={12}/></button>
                                                    <button onClick={(e) => { e.stopPropagation(); moveItem('scene', scene.id, 'down', chapter.id); }} className="p-1 hover:text-white text-gray-500"><MoveDown size={12}/></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Inspector Sidebar */}
            <div className="w-80 bg-[#0e0e0e] flex-shrink-0 border-l border-gray-800 flex flex-col">
                {selectedItem ? (
                    <>
                        <div className="p-4 border-b border-gray-800 bg-[#161616]">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">{selectedItem.type === 'chapter' ? 'Chapter Details' : 'Scene Details'}</span>
                            <h3 className="text-lg font-bold text-white mt-1">{selectedItem.data.title}</h3>
                        </div>
                        <div className="flex-grow overflow-y-auto p-4 space-y-6">
                            {/* Summary Card */}
                            <div className="bg-[#1a1a1a] p-3 rounded border border-gray-700">
                                <div className="flex justify-between items-center mb-2">
                                    <h4 className="text-xs font-bold text-gray-400 uppercase">Synopsis</h4>
                                    <button onClick={handleAutoSummarize} className="text-[10px] bg-[var(--atelier-copper)]/15 text-[var(--atelier-copper)] px-1.5 py-0.5 rounded hover:bg-[var(--atelier-copper)]/25 flex items-center gap-1"><Wand size={10}/> Auto</button>
                                </div>
                                <textarea
                                    value={selectedItem.data.summary || ''}
                                    onChange={e => selectedItem.type === 'chapter' ? handleUpdateChapter(selectedItem.data.id, { summary: e.target.value }) : handleUpdateScene(selectedItem.parentId!, selectedItem.data.id, { summary: e.target.value })}
                                    className="w-full bg-black/30 border border-gray-700 rounded p-2 text-sm text-gray-300 h-32 focus:outline-none focus:border-gray-500 resize-none"
                                    placeholder="Write a summary of this item..."
                                />
                            </div>

                            {/* Notes Card */}
                            <div className="bg-[#1a1a1a] p-3 rounded border border-gray-700">
                                <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">Notes</h4>
                                <textarea
                                    value={selectedItem.data.notes || ''}
                                    onChange={e => selectedItem.type === 'chapter' ? handleUpdateChapter(selectedItem.data.id, { notes: e.target.value }) : handleUpdateScene(selectedItem.parentId!, selectedItem.data.id, { notes: e.target.value })}
                                    className="w-full bg-black/30 border border-gray-700 rounded p-2 text-sm text-gray-300 h-32 focus:outline-none focus:border-gray-500 resize-none"
                                    placeholder="Private notes, ideas, todos..."
                                />
                            </div>
                            
                            {/* POV & Metadata */}
                            <div className="space-y-3">
                                {selectedItem.type === 'scene' && (
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Point of View</label>
                                        <select 
                                            value={(selectedItem.data as Scene).povCharacterId || ''}
                                            onChange={e => handleUpdateScene(selectedItem.parentId!, selectedItem.data.id, { povCharacterId: e.target.value })}
                                            className="w-full bg-[#1a1a1a] border border-gray-700 rounded p-2 text-sm focus:outline-none text-gray-300"
                                        >
                                            <option value="">Select Character...</option>
                                            {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                )}
                                
                                <div>
                                     <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Status</label>
                                      <div className="grid grid-cols-2 gap-2">
                                        {['todo', 'draft', 'revised', 'done'].map(s => (
                                            <button
                                                key={s}
                                                onClick={() => selectedItem.type === 'chapter' ? handleUpdateChapter(selectedItem.data.id, { status: s as any }) : handleUpdateScene(selectedItem.parentId!, selectedItem.data.id, { status: s as any })}
                                                className={`text-xs py-1.5 rounded border ${selectedItem.data.status === s ? 'bg-[var(--atelier-copper)] border-[var(--atelier-copper)] text-white' : 'bg-[#1a1a1a] border-gray-700 text-gray-400 hover:border-gray-500'}`}
                                            >
                                                {s.charAt(0).toUpperCase() + s.slice(1)}
                                            </button>
                                        ))}
                                      </div>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex items-center justify-center h-full text-gray-500 text-sm p-8 text-center">
                        <p>Select a chapter or scene to view details.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

// --- SCENE CARDS MANAGER (CORKBOARD VIEW) COMPONENT ---
const SceneManager: React.FC<{
    manuscript: Manuscript;
    onUpdate: (manuscript: Manuscript) => void;
    onSelect: (chapterId: string, sectionId: string) => void;
}> = ({ manuscript, onUpdate, onSelect }) => {
    // ... (SceneManager remains the same)
    const addSection = (chapterId: string) => {
        const updatedChapters = manuscript.chapters.map(c => {
            if (c.id === chapterId) {
                const newSection: Section = {
                    id: `sec-${Date.now()}`,
                    title: 'New Scene',
                    content: '',
                    order: (c.sections?.length || 0),
                    status: 'todo'
                };
                return { ...c, sections: [...(c.sections || []), newSection] };
            }
            return c;
        });
        onUpdate({ ...manuscript, chapters: updatedChapters });
    };

    return (
        <div className="p-6 h-full overflow-x-auto bg-black flex gap-6">
             {manuscript.chapters.map(chapter => (
                <div key={chapter.id} className="flex-shrink-0 w-80 flex flex-col h-full">
                    <div className="flex justify-between items-center mb-4 px-2">
                        <h3 className="font-bold text-gray-300 uppercase tracking-wider text-sm">{chapter.title}</h3>
                        <span className="bg-gray-800 text-xs text-gray-500 px-2 py-1 rounded-full">{chapter.sections?.length || 0}</span>
                    </div>
                    
                    <div className="flex-grow overflow-y-auto pr-2 space-y-3">
                        {chapter.sections?.map(section => (
                            <div 
                                key={section.id} 
                                className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-[var(--atelier-copper)]/50 transition-all group cursor-pointer"
                                onClick={() => onSelect(chapter.id, section.id)}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="font-bold text-white text-sm truncate">{section.title}</h4>
                                    <div className={`w-2 h-2 rounded-full ${section.status === 'done' ? 'bg-green-500' : section.status === 'draft' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                                </div>
                                
                                <p className="text-xs text-gray-400 line-clamp-3 mb-3 min-h-[3em]">
                                    {section.summary || section.content.substring(0, 100) || "No content..."}
                                </p>
                                
                                <div className="flex justify-between items-center pt-2 border-t border-gray-800 text-[10px] text-gray-500">
                                    <span>{section.content.trim().split(/\s+/).filter(Boolean).length} words</span>
                                    <button className="opacity-0 group-hover:opacity-100 text-[var(--atelier-copper)] hover:text-white flex items-center gap-1">
                                        Edit <Icon name="arrowRight" size={10} />
                                    </button>
                                </div>
                            </div>
                        ))}
                        <button 
                            onClick={() => addSection(chapter.id)} 
                            className="w-full py-3 border-2 border-dashed border-gray-800 rounded-xl text-gray-500 hover:text-gray-300 hover:border-gray-700 flex items-center justify-center gap-2 transition-colors"
                        >
                            <Plus size={16} /> Add Scene
                        </button>
                    </div>
                </div>
             ))}
             {manuscript.chapters.length === 0 && (
                 <div className="flex items-center justify-center w-full text-gray-500">
                     <p>No chapters found. Create one in the Binder or Outliner.</p>
                 </div>
             )}
        </div>
    );
};


// --- MAIN THE SCRIBE PAGE ---

const TheScribe: React.FC = () => {
    const { currentProject } = useProject();
    const [activeTab, setActiveTab] = useState<'scenes' | 'manuscript' | 'plots' | 'outliner' | 'binder'>('scenes');
    const { tab } = useParams<{ tab: string }>();
    const navigate = useNavigate();
    
    // Data State
    const [manuscripts, setManuscripts] = useState<Manuscript[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [plots, setPlots] = useState<Plot[]>([]);
    const [allLore, setAllLore] = useState<LoreEntity[]>([]);
    
    // ID State
    const [activeManuscriptId, setActiveManuscriptId] = useState<string | null>(null);
    const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
    const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    // Fragment Import State
    const [isFragmentSelectorOpen, setIsFragmentSelectorOpen] = useState(false);
    const [fragmentImportCallback, setFragmentImportCallback] = useState<((content: string) => void) | null>(null);

    useEffect(() => {
        if (tab) {
            if (tab === 'manuscripts') setActiveTab('manuscript');
            else if (tab === 'plots') setActiveTab('plots');
            else if (tab === 'outliner') setActiveTab('outliner');
            else if (tab === 'binder') setActiveTab('binder');
            else setActiveTab('scenes');
        }
    }, [tab]);

    useEffect(() => {
        if (currentProject) {
            const loadData = async () => {
                const scribeData = await worldRepository.getScribeData(currentProject.id);
                const loreData = await worldRepository.getLore(currentProject.id);
                const plotData = await worldRepository.getPlots(currentProject.id);

                if (scribeData) {
                    setScenes(scribeData.scenes || []);
                    setManuscripts(scribeData.manuscripts || []);
                    
                    // Setup default selection
                    if (scribeData.manuscripts && scribeData.manuscripts.length > 0 && !activeManuscriptId) {
                        setActiveManuscriptId(scribeData.manuscripts[0].id);
                        if (scribeData.manuscripts[0].chapters.length > 0) {
                            setActiveChapterId(scribeData.manuscripts[0].chapters[0].id);
                        }
                    } else if (!scribeData.manuscripts || scribeData.manuscripts.length === 0) {
                         // Default manuscript if missing
                         const defaultManu: Manuscript = {
                            id: `manu-${Date.now()}`, projectId: currentProject.id, title: 'Draft 1',
                            chapters: [{ id: `chap-${Date.now()}`, title: 'Chapter 1', content: '', order: 0 }],
                            createdAt: new Date(), updatedAt: new Date()
                        };
                        setManuscripts([defaultManu]);
                        setActiveManuscriptId(defaultManu.id);
                        setActiveChapterId(defaultManu.chapters[0].id);
                    }
                }
                setAllLore(loreData);
                setPlots(plotData);
            };
            loadData();
        }
    }, [currentProject]);

    const saveData = async () => {
        if (currentProject) {
            await worldRepository.saveScribeData(currentProject.id, {
                scenes: scenes,
                manuscripts: manuscripts
            });
            // Save plots independently if needed, but PlotWeaver handles its own updates via props in this setup
        }
    };

    // Updates for specific views
    const handleManuscriptUpdate = async (manuscript: Manuscript) => {
         const updatedManuscripts = manuscripts.map(m => m.id === manuscript.id ? manuscript : m);
         setManuscripts(updatedManuscripts);
         await worldRepository.saveScribeData(currentProject!.id, { scenes, manuscripts: updatedManuscripts });
    };

    const handleBinderSelect = (chapterId: string, sectionId?: string) => {
        setActiveChapterId(chapterId);
        setActiveSectionId(sectionId || null);
        handleTabChange('manuscript');
    };

    const handleTabChange = (newTab: 'scenes' | 'manuscript' | 'plots' | 'outliner' | 'binder') => {
        setActiveTab(newTab);
        navigate(`/scribe/${newTab === 'manuscript' ? 'manuscripts' : newTab}`);
    };
    
    const createManuscript = () => {
        if (!currentProject) return;
        const newManu: Manuscript = {
            id: `manu-${Date.now()}`,
            projectId: currentProject.id,
            title: 'New Manuscript',
            chapters: [{ id: `chap-${Date.now()}`, title: 'Chapter 1', content: '', order: 0 }],
            createdAt: new Date(),
            updatedAt: new Date()
        };
        setManuscripts([...manuscripts, newManu]);
        setActiveManuscriptId(newManu.id);
        setActiveChapterId(newManu.chapters[0].id);
        setActiveSectionId(null);
        worldRepository.saveScribeData(currentProject.id, { scenes, manuscripts: [...manuscripts, newManu] });
    };

    // --- FRAGMENTS HANDLERS ---

    const handleSendToFragments = async (title: string, content: string) => {
        if (!currentProject || !content.trim()) return;
        
        const newNote: Fragment = {
            id: `fragment-${Date.now()}`,
            projectId: currentProject.id,
            x: 100, y: 100, // Default position
            width: 250, height: 200,
            title: title || 'Untitled Fragment',
            content: content,
            type: 'note',
            color: '#ff00ff', // Default neon color
            backgroundColor: '#111827',
            textColor: '#d1d5db',
            zIndex: 10,
            opacity: 1, // Added opacity property
            createdAt: new Date(),
            updatedAt: new Date(),
            isCollapsed: false,
        };
        
        await worldRepository.saveFragment(newNote);
        alert("Saved to Fragments!");
    };

    const handleImportFromFragments = (callback: (content: string) => void) => {
        setFragmentImportCallback(() => callback);
        setIsFragmentSelectorOpen(true);
    };

    return (
        <div className="flex flex-col h-full bg-[var(--bg-app)] text-gray-300 font-sans">
             {isHelpOpen && <HelpModal contentKey={activeTab === 'plots' ? "PLOT_WEAVER" : "SCRIBE"} onClose={() => setIsHelpOpen(false)} />}
             {isFragmentSelectorOpen && (
                <FragmentSelectorModal 
                    onClose={() => { setIsFragmentSelectorOpen(false); setFragmentImportCallback(null); }}
                    onSelect={(content) => {
                        if (fragmentImportCallback) {
                            fragmentImportCallback(content);
                        }
                    }}
                />
             )}
            
            {/* Top Navigation Bar */}
            <header className="flex items-center justify-between px-6 py-3 bg-[var(--bg-panel)] border-b border-[var(--border-color)] flex-shrink-0 shadow-sm">
                <div className="flex items-center gap-4">
                    <h1 className="text-xl font-bold text-white flex items-center gap-2">
                        <Icon name="workspace-scribe" className="text-[var(--atelier-copper)]"/> The Scribe
                    </h1>
                    <div className="h-6 w-px bg-gray-700 mx-2"></div>
                    <div className="flex space-x-1 bg-black/20 p-1 rounded-lg">
                        <button 
                            onClick={() => handleTabChange('scenes')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'scenes' ? 'bg-[var(--atelier-copper)] text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            Scene Cards
                        </button>
                        <button 
                            onClick={() => handleTabChange('binder')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'binder' ? 'bg-[var(--atelier-copper)] text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            The Binder
                        </button>
                        <button 
                            onClick={() => handleTabChange('manuscript')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'manuscript' ? 'bg-[var(--atelier-copper)] text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            Manuscript
                        </button>
                         <button 
                            onClick={() => handleTabChange('outliner')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'outliner' ? 'bg-[var(--atelier-copper)] text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            Outliner
                        </button>
                         <button 
                            onClick={() => handleTabChange('plots')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'plots' ? 'bg-[var(--atelier-copper)] text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            Plot Weaver
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                     {(activeTab === 'manuscript' || activeTab === 'outliner' || activeTab === 'binder') && (
                        <button onClick={createManuscript} className="text-xs flex items-center gap-1 bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded border border-gray-600 text-gray-300 transition-colors">
                            <Plus size={14} /> New Manuscript
                        </button>
                     )}
                    <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-full transition-colors">
                        <HelpCircle size={20} />
                    </button>
                </div>
            </header>

            {/* Main Content Area */}
            <div className="flex-grow overflow-hidden relative">
                {activeTab === 'scenes' && activeManuscriptId && (
                    <SceneManager 
                        manuscript={manuscripts.find(m => m.id === activeManuscriptId) || manuscripts[0]}
                        onUpdate={handleManuscriptUpdate} 
                        onSelect={handleBinderSelect}
                    />
                )}
                {activeTab === 'binder' && activeManuscriptId && (
                     <Binder
                        manuscript={manuscripts.find(m => m.id === activeManuscriptId) || manuscripts[0]}
                        onUpdate={handleManuscriptUpdate}
                        onSelect={handleBinderSelect}
                     />
                )}
                {activeTab === 'manuscript' && (
                    <ManuscriptEditor 
                        manuscripts={manuscripts}
                        setManuscripts={setManuscripts}
                        activeManuscriptId={activeManuscriptId}
                        setActiveManuscriptId={setActiveManuscriptId}
                        activeChapterId={activeChapterId}
                        setActiveChapterId={setActiveChapterId}
                        activeSectionId={activeSectionId}
                        setActiveSectionId={setActiveSectionId}
                        allLore={allLore}
                        onSave={saveData}
                        onSendToFragments={handleSendToFragments}
                        onImportFromFragments={handleImportFromFragments}
                    />
                )}
                {activeTab === 'outliner' && activeManuscriptId && (
                    <Outliner 
                        manuscript={manuscripts.find(m => m.id === activeManuscriptId) || manuscripts[0]}
                        onUpdate={handleManuscriptUpdate}
                        allLore={allLore}
                    />
                )}
                {activeTab === 'plots' && (
                    <PlotWeaver 
                        plots={plots} 
                        setPlots={setPlots}
                        onSave={saveData}
                        onSendToFragments={handleSendToFragments}
                        onImportFromFragments={handleImportFromFragments}
                    />
                )}
            </div>
        </div>
    );
};

export default TheScribe;

