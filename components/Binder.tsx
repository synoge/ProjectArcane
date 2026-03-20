
import React, { useState } from 'react';
import { Manuscript, Chapter, Section } from '../types';
import { ChevronRight, ChevronDown, FileText, Folder, GripVertical, Plus, Trash2, Edit2, FolderOpen, Eye } from 'lucide-react';

interface BinderProps {
    manuscript: Manuscript;
    onUpdate: (updatedManuscript: Manuscript) => void;
    onSelect: (chapterId: string, sectionId?: string) => void;
}

type DragItem = { type: 'chapter', id: string } | { type: 'section', id: string, chapterId: string };

export const Binder: React.FC<BinderProps> = ({ manuscript, onUpdate, onSelect }) => {
    const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(new Set());
    const [draggedItem, setDraggedItem] = useState<DragItem | null>(null);
    const [dropTarget, setDropTarget] = useState<{ id: string, type: 'chapter' | 'section', position: 'before' | 'after' | 'inside' } | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');

    const toggleCollapse = (chapterId: string) => {
        const newSet = new Set(collapsedChapters);
        if (newSet.has(chapterId)) newSet.delete(chapterId);
        else newSet.add(chapterId);
        setCollapsedChapters(newSet);
    };

    // --- CRUD Operations ---

    const addChapter = () => {
        const newChapter: Chapter = {
            id: `chap-${Date.now()}`,
            title: 'New Chapter',
            content: '',
            order: manuscript.chapters.length,
            sections: []
        };
        onUpdate({ ...manuscript, chapters: [...manuscript.chapters, newChapter] });
    };

    const addSection = (chapterId: string) => {
        const updatedChapters = manuscript.chapters.map(c => {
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
        onUpdate({ ...manuscript, chapters: updatedChapters });
        // Auto-expand if adding to collapsed chapter
        if (collapsedChapters.has(chapterId)) toggleCollapse(chapterId);
    };

    const deleteItem = (id: string, type: 'chapter' | 'section', parentId?: string) => {
        if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;
        
        if (type === 'chapter') {
            onUpdate({ ...manuscript, chapters: manuscript.chapters.filter(c => c.id !== id) });
        } else if (parentId) {
            const updatedChapters = manuscript.chapters.map(c => {
                if (c.id === parentId) {
                    return { ...c, sections: c.sections?.filter(s => s.id !== id) || [] };
                }
                return c;
            });
            onUpdate({ ...manuscript, chapters: updatedChapters });
        }
    };

    const startEditing = (id: string, currentTitle: string) => {
        setEditingId(id);
        setEditValue(currentTitle);
    };

    const saveEdit = (id: string, type: 'chapter' | 'section', parentId?: string) => {
        if (type === 'chapter') {
            const updatedChapters = manuscript.chapters.map(c => c.id === id ? { ...c, title: editValue } : c);
            onUpdate({ ...manuscript, chapters: updatedChapters });
        } else if (parentId) {
            const updatedChapters = manuscript.chapters.map(c => {
                if (c.id === parentId) {
                    return { ...c, sections: c.sections?.map(s => s.id === id ? { ...s, title: editValue } : s) || [] };
                }
                return c;
            });
            onUpdate({ ...manuscript, chapters: updatedChapters });
        }
        setEditingId(null);
    };

    // --- Drag & Drop Logic ---

    const handleDragStart = (e: React.DragEvent, item: DragItem) => {
        setDraggedItem(item);
        e.dataTransfer.effectAllowed = 'move';
        // Create a ghost image if needed, default is usually fine
    };

    const handleDragOver = (e: React.DragEvent, targetId: string, type: 'chapter' | 'section') => {
        e.preventDefault();
        if (!draggedItem || draggedItem.id === targetId) return;

        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const offsetY = e.clientY - rect.top;
        const height = rect.height;
        
        let position: 'before' | 'after' | 'inside' = 'inside';

        if (type === 'chapter') {
             if (draggedItem.type === 'chapter') {
                 // Reordering chapters
                 position = offsetY < height / 2 ? 'before' : 'after';
             } else {
                 // Dropping section into chapter
                 position = 'inside';
             }
        } else {
            // Dropping onto a section
            if (draggedItem.type === 'section') {
                position = offsetY < height / 2 ? 'before' : 'after';
            } else {
                return; // Can't drop chapter into section
            }
        }

        setDropTarget({ id: targetId, type, position });
    };

    const handleDrop = (e: React.DragEvent, targetId: string, targetType: 'chapter' | 'section', parentId?: string) => {
        e.preventDefault();
        if (!draggedItem || !dropTarget) return;
        
        const { position } = dropTarget;
        let newChapters = [...manuscript.chapters];

        // 1. Reorder Chapters
        if (draggedItem.type === 'chapter' && targetType === 'chapter') {
            const fromIndex = newChapters.findIndex(c => c.id === draggedItem.id);
            let toIndex = newChapters.findIndex(c => c.id === targetId);
            
            if (fromIndex < 0 || toIndex < 0) return;

            const [moved] = newChapters.splice(fromIndex, 1);
            // Adjust index if removed from before
            if (fromIndex < toIndex) toIndex--; 
            
            if (position === 'after') toIndex++;
            
            newChapters.splice(toIndex, 0, moved);
            
            // Reassign order numbers
            newChapters.forEach((c, i) => c.order = i);
            onUpdate({ ...manuscript, chapters: newChapters });
        } 
        
        // 2. Reorder/Move Sections
        else if (draggedItem.type === 'section') {
            // Remove from old location
            const sourceChapterIndex = newChapters.findIndex(c => c.id === draggedItem.chapterId);
            if (sourceChapterIndex < 0) return;
            
            const sourceSections = [...(newChapters[sourceChapterIndex].sections || [])];
            const sectionIndex = sourceSections.findIndex(s => s.id === draggedItem.id);
            if (sectionIndex < 0) return;
            
            const [movedSection] = sourceSections.splice(sectionIndex, 1);
            newChapters[sourceChapterIndex] = { ...newChapters[sourceChapterIndex], sections: sourceSections };

            // Determine destination
            let destChapterId = '';
            let insertIndex = -1;

            if (targetType === 'chapter') {
                // Dropped onto a chapter header -> append to end (inside) or place before/after chapter?
                if (position === 'inside') {
                    destChapterId = targetId;
                    const destChapter = newChapters.find(c => c.id === destChapterId)!;
                    insertIndex = (destChapter.sections?.length || 0);
                } else {
                    // Edge case: dragging section between chapters on root level? ignore for now to keep simple
                    return;
                }
            } else if (targetType === 'section' && parentId) {
                destChapterId = parentId;
                const destChapter = newChapters.find(c => c.id === destChapterId)!;
                let targetSectionIndex = (destChapter.sections || []).findIndex(s => s.id === targetId);
                if (position === 'after') targetSectionIndex++;
                insertIndex = targetSectionIndex;
            }

            if (destChapterId && insertIndex > -1) {
                const destChapterIndex = newChapters.findIndex(c => c.id === destChapterId);
                const destSections = [...(newChapters[destChapterIndex].sections || [])];
                destSections.splice(insertIndex, 0, movedSection);
                
                // Reassign order
                destSections.forEach((s, i) => s.order = i);
                
                newChapters[destChapterIndex] = { ...newChapters[destChapterIndex], sections: destSections };
                onUpdate({ ...manuscript, chapters: newChapters });
            }
        }

        setDraggedItem(null);
        setDropTarget(null);
    };


    return (
        <div className="h-full flex flex-col bg-gray-900 border-r border-gray-800">
            <div className="p-4 border-b border-gray-800 bg-gray-900 flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">The Binder</h3>
                <button onClick={addChapter} className="p-1.5 hover:bg-gray-800 rounded text-gray-400 hover:text-white" title="Add Chapter">
                    <Plus size={16} />
                </button>
            </div>
            
            <div className="flex-grow overflow-y-auto p-2 select-none">
                {manuscript.chapters.map(chapter => {
                    const isCollapsed = collapsedChapters.has(chapter.id);
                    const isDropTarget = dropTarget?.id === chapter.id;
                    const isDraggingThis = draggedItem?.id === chapter.id;

                    return (
                        <div key={chapter.id} className={`mb-1 ${isDraggingThis ? 'opacity-50' : ''}`}>
                            {/* Chapter Header */}
                            <div 
                                className={`
                                    group flex items-center p-2 rounded-lg cursor-pointer hover:bg-gray-800 
                                    ${isDropTarget && dropTarget.position === 'inside' ? 'bg-indigo-900/30 border-2 border-dashed border-indigo-500' : ''}
                                    ${isDropTarget && dropTarget.position === 'before' ? 'border-t-2 border-indigo-500' : ''}
                                    ${isDropTarget && dropTarget.position === 'after' ? 'border-b-2 border-indigo-500' : ''}
                                `}
                                draggable
                                onDragStart={(e) => handleDragStart(e, { type: 'chapter', id: chapter.id })}
                                onDragOver={(e) => handleDragOver(e, chapter.id, 'chapter')}
                                onDrop={(e) => handleDrop(e, chapter.id, 'chapter')}
                                onDragLeave={() => setDropTarget(null)}
                                onClick={() => toggleCollapse(chapter.id)}
                            >
                                <GripVertical className="text-gray-600 mr-2 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity" size={14} />
                                <span className="text-gray-400 mr-1">
                                    {isCollapsed ? <Folder size={16} /> : <FolderOpen size={16} />}
                                </span>
                                
                                {editingId === chapter.id ? (
                                    <input 
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        onBlur={() => saveEdit(chapter.id, 'chapter')}
                                        onKeyDown={(e) => e.key === 'Enter' && saveEdit(chapter.id, 'chapter')}
                                        onClick={(e) => e.stopPropagation()}
                                        autoFocus
                                        className="bg-gray-900 text-white text-sm px-1 rounded border border-indigo-500 outline-none flex-grow min-w-0"
                                    />
                                ) : (
                                    <span className="text-sm font-semibold text-gray-200 truncate flex-grow" onDoubleClick={() => startEditing(chapter.id, chapter.title)}>{chapter.title}</span>
                                )}
                                
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={(e) => { e.stopPropagation(); addSection(chapter.id); }} className="p-1 hover:text-green-400 text-gray-500"><Plus size={12}/></button>
                                    <button onClick={(e) => { e.stopPropagation(); startEditing(chapter.id, chapter.title); }} className="p-1 hover:text-indigo-400 text-gray-500"><Edit2 size={12}/></button>
                                    <button onClick={(e) => { e.stopPropagation(); deleteItem(chapter.id, 'chapter'); }} className="p-1 hover:text-red-400 text-gray-500"><Trash2 size={12}/></button>
                                    <button onClick={(e) => { e.stopPropagation(); onSelect(chapter.id); }} className="p-1 hover:text-white text-gray-500" title="Open Chapter"><Eye size={12}/></button>
                                </div>
                            </div>

                            {/* Sections List */}
                            {!isCollapsed && (
                                <div className="ml-6 pl-2 border-l border-gray-800 mt-1 space-y-0.5">
                                    {chapter.sections?.map(section => {
                                         const isSectionDropTarget = dropTarget?.id === section.id;
                                         const isDraggingThisSection = draggedItem?.type === 'section' && draggedItem.id === section.id;
                                         
                                         return (
                                            <div 
                                                key={section.id}
                                                className={`
                                                    group flex items-center p-1.5 rounded cursor-pointer hover:bg-gray-800
                                                    ${isSectionDropTarget && dropTarget.position === 'before' ? 'border-t-2 border-indigo-500' : ''}
                                                    ${isSectionDropTarget && dropTarget.position === 'after' ? 'border-b-2 border-indigo-500' : ''}
                                                    ${isDraggingThisSection ? 'opacity-50' : ''}
                                                `}
                                                draggable
                                                onDragStart={(e) => handleDragStart(e, { type: 'section', id: section.id, chapterId: chapter.id })}
                                                onDragOver={(e) => handleDragOver(e, section.id, 'section')}
                                                onDrop={(e) => handleDrop(e, section.id, 'section', chapter.id)}
                                                onClick={() => onSelect(chapter.id, section.id)}
                                            >
                                                <GripVertical className="text-gray-700 mr-2 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity" size={12} />
                                                <FileText size={14} className="text-indigo-400 mr-2 flex-shrink-0"/>
                                                
                                                {editingId === section.id ? (
                                                    <input 
                                                        value={editValue}
                                                        onChange={(e) => setEditValue(e.target.value)}
                                                        onBlur={() => saveEdit(section.id, 'section', chapter.id)}
                                                        onKeyDown={(e) => e.key === 'Enter' && saveEdit(section.id, 'section', chapter.id)}
                                                        onClick={(e) => e.stopPropagation()}
                                                        autoFocus
                                                        className="bg-gray-900 text-white text-xs px-1 rounded border border-indigo-500 outline-none flex-grow min-w-0"
                                                    />
                                                ) : (
                                                    <span className="text-sm text-gray-400 truncate flex-grow" onDoubleClick={(e) => { e.stopPropagation(); startEditing(section.id, section.title); }}>{section.title}</span>
                                                )}

                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={(e) => { e.stopPropagation(); startEditing(section.id, section.title); }} className="p-1 hover:text-indigo-400 text-gray-600"><Edit2 size={10}/></button>
                                                    <button onClick={(e) => { e.stopPropagation(); deleteItem(section.id, 'section', chapter.id); }} className="p-1 hover:text-red-400 text-gray-600"><Trash2 size={10}/></button>
                                                </div>
                                            </div>
                                         );
                                    })}
                                    {(chapter.sections?.length || 0) === 0 && (
                                        <div className="p-2 text-xs text-gray-600 italic pl-8">Empty chapter</div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
                
                {manuscript.chapters.length === 0 && (
                     <div className="text-center p-6 text-gray-500 text-sm">
                        No chapters yet.
                        <button onClick={addChapter} className="block mx-auto mt-2 text-indigo-400 hover:underline">Create one</button>
                     </div>
                )}
            </div>
        </div>
    );
};
