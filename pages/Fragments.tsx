import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useProject } from '../hooks/useProject';
import { api } from '../services/aiService';
import { fragmentsRepository } from '../services/repositories/fragmentsRepository';
import { worldRepository } from '../services/repositories/worldRepository';
import { Fragment, FragmentGroup, FragmentConnection, FragmentDivider, LoreEntity, DocType } from '../types';
import { useTask } from '../hooks/useTask';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Icon } from '../components/Icon';
import { Loader2, Plus, Trash2, Palette, Droplets, Link as LinkIcon, Search, Layout as GroupIcon, X, Type, Blend, ChevronDown, ChevronUp, RefreshCw, BookUp, Camera, Divide } from 'lucide-react';
import { useDebounce } from '../utils/helpers';
import { useNavigate } from 'react-router-dom';

// --- CONSTANTS ---
const GRID_SIZE = 40;
const NEON_COLORS = [
    '#ff00ff', '#00ffff', '#39ff14', '#ffff00',
    '#ff4500', '#9d00ff', '#ffffff',
];
const DRAG_THRESHOLD = 5;
const COLLAPSED_HEIGHT = 50;


// --- TYPES ---
interface ViewTransform {
    x: number;
    y: number;
    k: number;
}
type Point = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };

// --- HELPER FUNCTIONS ---
const getLuminance = (hex: string) => {
    if (!hex) return 0;
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);

    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return 0;

    const r = parseInt(result[1], 16);
    const g = parseInt(result[2], 16);
    const b = parseInt(result[3], 16);
    
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};


// --- HELPER COMPONENTS ---

const MarkdownRenderer: React.FC<{ content: string, className?: string }> = ({ content, className }) => {
    const html = useMemo(() => {
        const rawHtml = marked.parse(content || '') as string;
        return DOMPurify.sanitize(rawHtml);
    }, [content]);
    return <div className={`prose prose-invert prose-sm max-w-none pointer-events-none select-none ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
};

const ImageFragmentDisplay: React.FC<{ note: Fragment }> = ({ note }) => {
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        let objectUrl: string | null = null;

        if (note.mediaId) {
            setIsLoading(true);
            fragmentsRepository.getFragmentAsset(note.mediaId).then(blob => {
                if (isMounted && blob) {
                    objectUrl = URL.createObjectURL(blob);
                    setImageUrl(objectUrl);
                }
            }).finally(() => {
                if (isMounted) setIsLoading(false);
            });
        } else {
            setIsLoading(false);
        }

        return () => {
            isMounted = false;
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [note.mediaId]);

    if (isLoading) {
        return <div className="w-full h-full flex items-center justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;
    }

    if (!imageUrl) {
        return <div className="w-full h-full flex items-center justify-center text-xs text-red-400">Image not found</div>;
    }
    
    return <img src={imageUrl} alt={note.title} className="w-full h-full object-contain pointer-events-none select-none" />;
};


const ColorPicker: React.FC<{ onSelect: (color: string) => void, onClose: () => void }> = ({ onSelect, onClose }) => (
    <div className="absolute top-10 left-0 z-50 bg-gray-900 border border-gray-600 p-2 rounded-lg shadow-xl flex gap-2 items-center" onMouseDown={e => e.stopPropagation()}>
        {NEON_COLORS.map(c => (
            <button
                key={c}
                onClick={() => { onSelect(c); onClose(); }}
                className="w-6 h-6 rounded-full hover:scale-110 transition-transform"
                style={{ backgroundColor: c, boxShadow: `0 0 8px ${c}` }}
            />
        ))}
        <div className="w-px h-6 bg-gray-600" />
        <label className="w-7 h-7 rounded-full cursor-pointer relative overflow-hidden border-2 border-gray-500" style={{ backgroundImage: `conic-gradient(from 90deg at 50% 50%, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)`}}>
            <input
                type="color"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onInput={(e) => onSelect(e.currentTarget.value)}
            />
        </label>
    </div>
);


// --- MAIN COMPONENT ---

const Fragments: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask } = useTask();
    const navigate = useNavigate();
    
    // Data State
    const [allNotes, setAllNotes] = useState<Fragment[]>([]);
    const [allGroups, setAllGroups] = useState<FragmentGroup[]>([]);
    const [allDividers, setAllDividers] = useState<FragmentDivider[]>([]);
    const [connections, setConnections] = useState<FragmentConnection[]>([]);
    
    // View State
    const [transform, setTransform] = useState<ViewTransform>({ x: 0, y: 0, k: 1 });
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingDividerId, setEditingDividerId] = useState<string | null>(null);
    const [showColorPickerId, setShowColorPickerId] = useState<string | null>(null);
    const [showBgColorPickerId, setShowBgColorPickerId] = useState<string | null>(null);
    const [showOpacitySliderId, setShowOpacitySliderId] = useState<string | null>(null);
    const [showTextColorPickerId, setShowTextColorPickerId] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [showArchive, setShowArchive] = useState(false);
    const [drawingConnection, setDrawingConnection] = useState<{ fromId: string; toPoint: Point } | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; connection: FragmentConnection } | null>(null);
    const [showConnectionColorPicker, setShowConnectionColorPicker] = useState(false);

    
    // Refs
    const canvasRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const dragStateRef = useRef<any | null>(null);
    const archiveRef = useRef<HTMLDivElement>(null);
    const dragFrameRef = useRef<number | null>(null);
    const lastPointerRef = useRef<{ x: number; y: number; target: EventTarget | null } | null>(null);

    // Derived State
    const visibleNotes = useMemo(() => allNotes.filter(n => !n.isArchived), [allNotes]);
    const visibleGroups = useMemo(() => allGroups.filter(g => !g.isArchived), [allGroups]);
    const visibleDividers = useMemo(() => allDividers.filter(d => !d.isArchived), [allDividers]);

    const archivedItems = useMemo(() => 
        [...allNotes.filter(n => n.isArchived), ...allGroups.filter(g => g.isArchived), ...allDividers.filter(d => d.isArchived)]
        .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0)),
        [allNotes, allGroups, allDividers]
    );
    const visibleElements = useMemo(() => [...visibleNotes, ...visibleGroups], [visibleNotes, visibleGroups]);

    // Load Data
    useEffect(() => {
        if (currentProject) {
            fragmentsRepository.getFragments(currentProject.id).then(data => {
                setAllNotes(data.notes);
                setAllGroups(data.groups);
                setConnections(data.connections);
                setAllDividers(data.dividers || []);
            });
        }
    }, [currentProject]);

    // --- PERSISTENCE & STATE UPDATES ---
    const saveNote = useCallback((note: Fragment) => fragmentsRepository.saveFragment(note), []);
    const saveGroup = useCallback((group: FragmentGroup) => fragmentsRepository.saveFragmentGroup(group), []);
    const saveDivider = useCallback((divider: FragmentDivider) => fragmentsRepository.saveFragmentDivider(divider), []);
    const saveConnection = useCallback((conn: FragmentConnection) => fragmentsRepository.saveFragmentConnection(conn), []);
    const deleteConnection = useCallback((id: string) => currentProject ? fragmentsRepository.deleteFragmentConnection(id, currentProject.id) : Promise.resolve(), [currentProject]);


    const updateNote = useCallback((id: string, updates: Partial<Fragment>) => {
        setAllNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates, updatedAt: new Date() } : n));
    }, []);
    
    const updateGroup = useCallback((id: string, updates: Partial<FragmentGroup>) => {
        setAllGroups(prev => prev.map(g => g.id === id ? { ...g, ...updates, updatedAt: new Date() } : g));
    }, []);

    const updateDivider = useCallback((id: string, updates: Partial<FragmentDivider>) => {
        setAllDividers(prev => prev.map(d => d.id === id ? { ...d, ...updates, updatedAt: new Date() } : d));
    }, []);

    const handleImageFile = useCallback(async (file: File) => {
        if (!currentProject || !canvasRef.current || !file.type.startsWith('image/')) return;
        
        const image = new Image();
        const imageUrl = URL.createObjectURL(file);
        image.src = imageUrl;

        image.onload = async () => {
            URL.revokeObjectURL(imageUrl);
            let { naturalWidth: width, naturalHeight: height } = image;
            
            const MAX_WIDTH = 400;
            if (width > MAX_WIDTH) {
                height = (height * MAX_WIDTH) / width;
                width = MAX_WIDTH;
            }

            const mediaId = `frag-asset-${Date.now()}`;
            await fragmentsRepository.saveFragmentAsset(mediaId, file);

            const canvasRect = canvasRef.current!.getBoundingClientRect();
            const centerX = (canvasRect.width / 2 - transform.x) / transform.k;
            const centerY = (canvasRect.height / 2 - transform.y) / transform.k;
            const maxZ = Math.max(0, ...allNotes.map(n => n.zIndex), ...allGroups.map(g => g.zIndex), ...allDividers.map(d => d.zIndex));

            const newNote: Fragment = {
                id: `fragment-${Date.now()}`,
                projectId: currentProject.id,
                x: centerX - width / 2, y: centerY - height / 2,
                width, height,
                title: file.name, content: '',
                type: 'image',
                mediaId, mediaType: file.type,
                color: '#cccccc',
                backgroundColor: '#111827',
                textColor: '#d1d5db',
                opacity: 1, isCollapsed: false,
                zIndex: maxZ + 1,
                createdAt: new Date(), updatedAt: new Date(),
            };
            setAllNotes(prev => [...prev, newNote]);
            saveNote(newNote);
        }
    }, [currentProject, transform, allNotes, allGroups, allDividers, saveNote]);


    const createNote = () => {
        if (!currentProject || !canvasRef.current) return;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const centerX = (canvasRect.width / 2 - transform.x) / transform.k;
        const centerY = (canvasRect.height / 2 - transform.y) / transform.k;
        const maxZ = Math.max(0, ...allNotes.map(n => n.zIndex), ...allGroups.map(g => g.zIndex), ...allDividers.map(d => d.zIndex));

        const newNote: Fragment = {
            id: `fragment-${Date.now()}`,
            projectId: currentProject.id,
            x: centerX - 125, y: centerY - 75,
            width: 250, height: 150,
            title: 'New Note', content: 'Double-click to edit...',
            type: 'note',
            color: NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)],
            backgroundColor: '#111827',
            textColor: '#d1d5db',
            opacity: 0.8,
            isCollapsed: false,
            zIndex: maxZ + 1,
            createdAt: new Date(), updatedAt: new Date(),
        };
        setAllNotes(prev => [...prev, newNote]);
        saveNote(newNote);
    };
    
    const createGroup = () => {
        if (!currentProject || !canvasRef.current) return;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const centerX = (canvasRect.width / 2 - transform.x) / transform.k;
        const centerY = (canvasRect.height / 2 - transform.y) / transform.k;
        const maxZ = Math.max(0, ...allNotes.map(n => n.zIndex), ...allGroups.map(g => g.zIndex), ...allDividers.map(d => d.zIndex));

        const newGroup: FragmentGroup = {
            id: `group-${Date.now()}`,
            projectId: currentProject.id,
            x: centerX - 200, y: centerY - 150,
            width: 400, height: 300,
            title: 'New Group',
            color: '#6b7280',
            backgroundColor: '#1f2937',
            opacity: 0.5,
            isCollapsed: false,
            titleColor: '#e5e7eb',
            zIndex: maxZ + 1,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        setAllGroups(prev => [...prev, newGroup]);
        saveGroup(newGroup);
    };

    const createDivider = () => {
        if (!currentProject || !canvasRef.current) return;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const centerY = (canvasRect.height / 2 - transform.y) / transform.k;

        // FIX: Use 'orientation' and 'position' instead of 'y'.
        const newDivider: FragmentDivider = {
            id: `divider-${Date.now()}`,
            projectId: currentProject.id,
            orientation: 'horizontal',
            position: centerY,
            label: 'New Divider',
            color: '#ffc700',
            zIndex: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        setAllDividers(prev => [...prev, newDivider]);
        saveDivider(newDivider);
    };

    const archiveItem = (id: string, type: 'note' | 'group' | 'divider') => {
        if (type === 'note') {
            const note = allNotes.find(n => n.id === id);
            if (note) {
                const updatedNote = { ...note, isArchived: true, updatedAt: new Date() };
                saveNote(updatedNote);
                setAllNotes(prev => prev.map(n => n.id === id ? updatedNote : n));
            }
        } else if (type === 'divider') {
            const divider = allDividers.find(d => d.id === id);
            if (divider) {
                const updatedDivider = { ...divider, isArchived: true, updatedAt: new Date() };
                saveDivider(updatedDivider);
                setAllDividers(prev => prev.map(d => d.id === id ? updatedDivider : d));
            }
        } else { // group
            const group = allGroups.find(g => g.id === id);
            if (group) {
                const updatedGroup = { ...group, isArchived: true, updatedAt: new Date() };
                saveGroup(updatedGroup);
                setAllGroups(prev => prev.map(g => g.id === id ? updatedGroup : g));
                // Archive child notes
                const notesToArchive = allNotes.filter(n => n.groupId === id);
                const updatedNotes = notesToArchive.map(n => ({...n, isArchived: true, updatedAt: new Date()}));
                setAllNotes(prev => prev.map(n => updatedNotes.find(un => un.id === n.id) || n));
                updatedNotes.forEach(saveNote);
            }
        }
        setSelectedIds(prev => { const newSet = new Set(prev); newSet.delete(id); return newSet; });
    };

    const restoreItem = (id: string) => {
        const dividerToRestore = allDividers.find(d => d.id === id);
        if (dividerToRestore) {
            const updatedDivider = { ...dividerToRestore, isArchived: false, updatedAt: new Date() };
            saveDivider(updatedDivider);
            setAllDividers(prev => prev.map(d => d.id === id ? updatedDivider : d));
            return;
        }

        const groupToRestore = allGroups.find(g => g.id === id);
        if (groupToRestore) {
            const maxZ = Math.max(0, ...visibleNotes.map(n => n.zIndex), ...visibleGroups.map(g => g.zIndex), ...visibleDividers.map(d => d.zIndex));
            const updatedGroup = { ...groupToRestore, isArchived: false, zIndex: maxZ + 1, updatedAt: new Date() };
            saveGroup(updatedGroup);

            const childNotesToRestore = allNotes.filter(n => n.groupId === id && n.isArchived);
            const updatedChildNotes = childNotesToRestore.map((n, i) => ({ ...n, isArchived: false, zIndex: maxZ + 2 + i, updatedAt: new Date() }));
            
            setAllGroups(prev => prev.map(g => g.id === id ? updatedGroup : g));
            setAllNotes(prev => prev.map(n => updatedChildNotes.find(rc => rc.id === n.id) || n));

            updatedChildNotes.forEach(saveNote);
            return;
        }

        const noteToRestore = allNotes.find(n => n.id === id);
        if (noteToRestore) {
            const parentGroup = noteToRestore.groupId ? allGroups.find(g => g.id === noteToRestore.groupId) : null;
            const shouldUngroup = parentGroup?.isArchived;

            const maxZ = Math.max(0, ...visibleNotes.map(n => n.zIndex), ...visibleGroups.map(g => g.zIndex), ...visibleDividers.map(d => d.zIndex));
            const updatedNote = { ...noteToRestore, isArchived: false, zIndex: maxZ + 1, updatedAt: new Date(), groupId: shouldUngroup ? undefined : noteToRestore.groupId };
            saveNote(updatedNote);
            setAllNotes(prev => prev.map(n => n.id === id ? updatedNote : n));
        }
    };
    
    const toggleCollapse = (id: string, type: 'note' | 'group') => {
        if (type === 'note') {
            const note = allNotes.find(n => n.id === id);
            if (note) {
                const updated = { ...note, isCollapsed: !note.isCollapsed };
                updateNote(id, { isCollapsed: !note.isCollapsed });
                saveNote(updated);
            }
        } else {
            const group = allGroups.find(g => g.id === id);
            if (group) {
                const updated = { ...group, isCollapsed: !group.isCollapsed };
                updateGroup(id, { isCollapsed: !group.isCollapsed });
                saveGroup(updated);
            }
        }
    };

    const archiveSelected = () => {
        if (selectedIds.size === 0) return;
        selectedIds.forEach(id => {
            if (allNotes.some(n => n.id === id)) archiveItem(id, 'note');
            if (allGroups.some(g => g.id === id)) archiveItem(id, 'group');
            if (allDividers.some(d => d.id === id)) archiveItem(id, 'divider');
        });
        setSelectedIds(new Set());
    };
    
     const handleSendToCodex = useCallback(() => {
        if (selectedIds.size !== 1 || !currentProject) return;

        const [selectedId] = Array.from(selectedIds);

        const note = allNotes.find(n => n.id === selectedId);
        const group = allGroups.find(g => g.id === selectedId);

        if (!note && !group) return;

        const item = note || group;
        const isNote = !!note;

        runTask(`Sending "${item.title}" to Codex`, async () => {
            const newLoreId = `lore-from-fragment-${Date.now()}`;
            
            let content = '';
            if (isNote) {
                content = (item as Fragment).content;
            } else {
                // For a group, find all its child notes and concatenate their content.
                const childNotes = allNotes.filter(n => n.groupId === item.id);
                content = `# ${item.title}\n\nThis is a collection of notes related to "${item.title}".\n\n---\n\n` +
                          childNotes.map(n => `## ${n.title}\n\n${n.content}`).join('\n\n---\n\n');
            }

            const newLoreEntity: Omit<LoreEntity, 'createdAt' | 'updatedAt'> = {
                id: newLoreId,
                projectId: currentProject.id,
                name: item.title,
                doc_type: DocType.DOCUMENT,
                content: content,
                metadata: { source: 'Fragments', sourceId: item.id },
            };

            await worldRepository.saveLore(newLoreEntity as LoreEntity, `Created from ${isNote ? 'note' : 'group'}: ${item.title}`);
            
            // Also update the note to link back to the lore
            if (isNote) {
                const updatedNote = { 
                    ...note, 
                    relatedLoreIds: [...(note.relatedLoreIds || []), newLoreId] 
                };
                updateNote(note.id, { relatedLoreIds: updatedNote.relatedLoreIds });
                await saveNote(updatedNote);
            }

            return newLoreEntity;
        }, (newLoreEntity) => {
            alert(`"${item.title}" was successfully sent to the Codex as "${newLoreEntity.name}".`);
            setSelectedIds(new Set());
        });
    }, [selectedIds, currentProject, allNotes, allGroups, runTask, saveNote, updateNote]);


     // --- MOUSE & CANVAS INTERACTION ---

    const handleConnectionContextMenu = (e: React.MouseEvent, connection: FragmentConnection) => {
        e.preventDefault();
        setContextMenu({ x: e.clientX, y: e.clientY, connection });
    };

    const updateConnectionStyle = (id: string, style: FragmentConnection['style']) => {
        const conn = connections.find(c => c.id === id);
        if (conn) {
            const updated = { ...conn, style };
            setConnections(conns => conns.map(c => c.id === id ? updated : c));
            saveConnection(updated);
        }
        setContextMenu(null);
    };
    
    const updateConnectionColor = (id: string, color: string) => {
        const conn = connections.find(c => c.id === id);
        if (conn) {
            const updated = { ...conn, color };
            setConnections(conns => conns.map(c => c.id === id ? updated : c));
            saveConnection(updated);
        }
        setShowConnectionColorPicker(false);
        setContextMenu(null);
    };

    const removeConnection = (id: string) => {
        setConnections(conns => conns.filter(c => c.id !== id));
        deleteConnection(id);
        setContextMenu(null);
    };

    const handleWheel = useCallback((e: WheelEvent) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const { clientX, clientY, deltaY } = e;

        const pointerX = clientX - rect.left;
        const pointerY = clientY - rect.top;

        const zoomFactor = 1.05;
        const newScale = deltaY < 0 ? transform.k * zoomFactor : transform.k / zoomFactor;
        const k = Math.max(0.1, Math.min(2, newScale));

        const worldX = (pointerX - transform.x) / transform.k;
        const worldY = (pointerY - transform.y) / transform.k;

        const newX = pointerX - worldX * k;
        const newY = pointerY - worldY * k;

        setTransform({ x: newX, y: newY, k });
    }, [transform]);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        const isNoteOrGroupOrDivider = target.closest('[data-id]');
        const handle = target.getAttribute('data-handle');
        const resizeId = target.getAttribute('data-resize-id');
        const resizeType = target.getAttribute('data-resize-type');
        const connectionHandleId = target.getAttribute('data-connect-id');

        if (connectionHandleId) {
            e.stopPropagation();
            dragStateRef.current = { type: 'connection', fromId: connectionHandleId, initialMouse: { x: e.clientX, y: e.clientY } };
            const fromEl = visibleElements.find(el => el.id === connectionHandleId)!;
            const toPoint = { x: fromEl.x + fromEl.width / 2, y: fromEl.y + fromEl.height / 2 };
            setDrawingConnection({ fromId: connectionHandleId, toPoint });
            return;
        }

        if (handle && resizeId && resizeType) {
            e.stopPropagation();
            const element = resizeType === 'note' ? allNotes.find(n => n.id === resizeId) : allGroups.find(g => g.id === resizeId);
            if (element) {
                dragStateRef.current = {
                    id: resizeId, type: 'resize', resizeHandle: handle,
                    initialBox: { x: element.x, y: element.y, width: element.width, height: element.height },
                    initialMouse: { x: e.clientX, y: e.clientY }, moved: false
                };
            }
            return;
        }

        if (isNoteOrGroupOrDivider) {
            e.stopPropagation();
            const id = isNoteOrGroupOrDivider.getAttribute('data-id')!;
            const type = isNoteOrGroupOrDivider.getAttribute('data-type')! as 'note' | 'group' | 'divider';

            if (!e.shiftKey && !selectedIds.has(id)) {
                setSelectedIds(new Set([id]));
            } else if (e.shiftKey) {
                setSelectedIds(prev => {
                    const newSet = new Set(prev);
                    if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
                    return newSet;
                });
            }

            const maxZ = Math.max(0, ...allNotes.map(n => n.zIndex), ...allGroups.map(g => g.zIndex), ...allDividers.map(d => d.zIndex));
            
            if (type === 'divider') {
                const divider = allDividers.find(d => d.id === id)!;
                // FIX: Use 'position' instead of 'y'.
                dragStateRef.current = { id, type: 'divider', initialPos: { position: divider.position }, initialMouse: { x: e.clientX, y: e.clientY }, moved: false };
                return;
            }
            
            const element = type === 'note' ? allNotes.find(n => n.id === id) : allGroups.find(g => g.id === id);
            if (element) {
                const children = type === 'group' ? allNotes.filter(n => n.groupId === id).map(n => ({ id: n.id, dx: n.x - element.x, dy: n.y - element.y })) : undefined;
                dragStateRef.current = { id, type, initialPos: { x: element.x, y: element.y }, initialMouse: { x: e.clientX, y: e.clientY }, moved: false, children };
                if (type === 'note') {
                    updateNote(id, { zIndex: maxZ + 1 });
                } else {
                    updateGroup(id, { zIndex: maxZ + 1 });
                    children?.forEach((child, index) => {
                        updateNote(child.id, { zIndex: maxZ + 2 + index });
                    });
                }
            }

        } else { // Panning
            dragStateRef.current = { id: 'pan', type: 'pan', initialPos: { x: transform.x, y: transform.y }, initialMouse: { x: e.clientX, y: e.clientY }, moved: false };
            setSelectedIds(new Set());
        }
    }, [transform, allNotes, allGroups, allDividers, selectedIds, updateNote, updateGroup, visibleElements]);

    const processDragMove = useCallback((clientX: number, clientY: number) => {
        if (!dragStateRef.current) return;
        const { id, type, initialPos, initialMouse, children, resizeHandle, initialBox } = dragStateRef.current;
        
        const dx = clientX - initialMouse.x;
        const dy = clientY - initialMouse.y;

        if (!dragStateRef.current.moved && Math.sqrt(dx*dx + dy*dy) > DRAG_THRESHOLD) {
            dragStateRef.current.moved = true;
        }

        if (type === 'connection') {
            const worldX = (clientX - canvasRef.current!.getBoundingClientRect().left - transform.x) / transform.k;
            const worldY = (clientY - canvasRef.current!.getBoundingClientRect().top - transform.y) / transform.k;
            setDrawingConnection(prev => prev ? ({ ...prev, toPoint: { x: worldX, y: worldY } }) : null);
            return;
        }

        if (type === 'pan') {
            setTransform(t => ({ ...t, x: initialPos.x + dx, y: initialPos.y + dy }));
        } else if (type === 'divider') {
            // FIX: Use 'position' instead of 'y'. Only horizontal dragging is supported.
            const newPosition = dragStateRef.current.initialPos.position + dy / transform.k;
            updateDivider(id, { position: newPosition });
        } else if (type === 'note' || type === 'group') {
            const newX = initialPos.x + dx / transform.k;
            const newY = initialPos.y + dy / transform.k;
            if (type === 'note') updateNote(id, { x: newX, y: newY });
            if (type === 'group') {
                updateGroup(id, { x: newX, y: newY });
                children?.forEach(child => {
                    updateNote(child.id, { x: newX + child.dx, y: newY + child.dy });
                });
            }
        } else if (type === 'resize') {
            const scaledDx = dx / transform.k;
            const scaledDy = dy / transform.k;
            
            let { x, y, width, height } = initialBox;
            const minWidth = 150;
            const minHeight = 100;

            if (resizeHandle.includes('right')) width = Math.max(minWidth, initialBox.width + scaledDx);
            if (resizeHandle.includes('bottom')) height = Math.max(minHeight, initialBox.height + scaledDy);
            if (resizeHandle.includes('left')) {
                const newWidth = initialBox.width - scaledDx;
                if (newWidth > minWidth) { width = newWidth; x = initialBox.x + scaledDx; }
            }
            if (resizeHandle.includes('top')) {
                const newHeight = initialBox.height - scaledDy;
                if (newHeight > minHeight) { height = newHeight; y = initialBox.y + scaledDy; }
            }
            
            const isNote = allNotes.some(n => n.id === id);
            if (isNote) {
                updateNote(id, { x, y, width, height });
            } else {
                updateGroup(id, { x, y, width, height });
            }
        }
    }, [transform, updateNote, updateGroup, updateDivider, allNotes]);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!dragStateRef.current) {
            return;
        }

        lastPointerRef.current = { x: e.clientX, y: e.clientY, target: e.target };
        if (dragFrameRef.current !== null) {
            return;
        }

        dragFrameRef.current = window.requestAnimationFrame(() => {
            dragFrameRef.current = null;
            const pointer = lastPointerRef.current;
            if (!pointer) {
                return;
            }
            processDragMove(pointer.x, pointer.y);
        });
    }, [processDragMove]);

    const handleMouseUp = useCallback((e: MouseEvent) => {
        if (dragFrameRef.current !== null) {
            window.cancelAnimationFrame(dragFrameRef.current);
            dragFrameRef.current = null;
        }
        if (!dragStateRef.current) return;
        const { id, type } = dragStateRef.current;
        
        if (type === 'connection') {
            setDrawingConnection(null);
            const targetEl = (e.target as HTMLElement).closest('[data-id]');
            const toId = targetEl?.getAttribute('data-id');
            const fromId = dragStateRef.current.fromId;
            if (toId && fromId && toId !== fromId && currentProject) {
                const newConnection: FragmentConnection = {
                    id: `conn-${Date.now()}`,
                    projectId: currentProject.id,
                    fromId, toId,
                    style: 'solid'
                };
                setConnections(prev => [...prev, newConnection]);
                saveConnection(newConnection);
            }
        } else if (dragStateRef.current.moved) {
            if (type === 'note') {
                const note = allNotes.find(n => n.id === id)!;
                const droppedOnGroup = visibleGroups.find(g => 
                    !g.isCollapsed &&
                    note.x + note.width / 2 > g.x && note.x + note.width / 2 < g.x + g.width &&
                    note.y + note.height / 2 > g.y && note.y + note.height / 2 < g.y + g.height
                );
                
                const updates: Partial<Fragment> = {};
                if (droppedOnGroup) {
                    if (note.groupId !== droppedOnGroup.id) {
                        updates.groupId = droppedOnGroup.id;
                        const notesInGroup = allNotes.filter(n => n.groupId === droppedOnGroup!.id && n.id !== id);
                        const maxZInGroup = Math.max(droppedOnGroup.zIndex, ...notesInGroup.map(n => n.zIndex));
                        updates.zIndex = maxZInGroup + 1;
                    }
                } else if (note.groupId) {
                    updates.groupId = undefined;
                }
                const finalNote = { ...note, ...updates };
                updateNote(id, updates);
                saveNote(finalNote);

            } else if (type === 'group') {
                saveGroup(allGroups.find(g => g.id === id)!);
                dragStateRef.current.children?.forEach((child: { id: string; }) => {
                    saveNote(allNotes.find(n => n.id === child.id)!);
                });
            } else if (type === 'divider') {
                saveDivider(allDividers.find(d => d.id === id)!);
            } else if (type === 'resize') {
                const note = allNotes.find(n => n.id === id);
                if (note) {
                    saveNote(note);
                } else {
                    const group = allGroups.find(g => g.id === id);
                    if (group) {
                        saveGroup(group);
                    }
                }
            }
        }
        dragStateRef.current = null;
        lastPointerRef.current = null;
    }, [allNotes, allGroups, allDividers, visibleGroups, saveNote, saveGroup, saveDivider, updateNote, currentProject, saveConnection]);

    const getConnectorPath = useCallback((fromEl: Rect, toEl: Rect): string => {
        const points = (rect: Rect) => [
            { x: rect.x + rect.width / 2, y: rect.y, side: 'top' },
            { x: rect.x + rect.width, y: rect.y + rect.height / 2, side: 'right' },
            { x: rect.x + rect.width / 2, y: rect.y + rect.height, side: 'bottom' },
            { x: rect.x, y: rect.y + rect.height / 2, side: 'left' }
        ];

        let min_dist = Infinity;
        let best_pair: { p1: Point & { side: string }, p2: Point & { side: string } } | null = null;
        
        for (const p1 of points(fromEl)) {
            for (const p2 of points(toEl)) {
                const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                if (dist < min_dist) {
                    min_dist = dist;
                    best_pair = { p1, p2 };
                }
            }
        }

        if (!best_pair) return '';

        const { p1, p2 } = best_pair;
        const offset = Math.max(30, min_dist / 3);
        
        let cp1 = { ...p1 }, cp2 = { ...p2 };
        if (p1.side === 'top') cp1.y -= offset;
        if (p1.side === 'bottom') cp1.y += offset;
        if (p1.side === 'left') cp1.x -= offset;
        if (p1.side === 'right') cp1.x += offset;

        if (p2.side === 'top') cp2.y -= offset;
        if (p2.side === 'bottom') cp2.y += offset;
        if (p2.side === 'left') cp2.x -= offset;
        if (p2.side === 'right') cp2.x += offset;

        return `M ${p1.x} ${p1.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${p2.x} ${p2.y}`;
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const wheelHandler = (e: WheelEvent) => handleWheel(e);
        const handleClickOutside = (event: MouseEvent) => {
            if (archiveRef.current && !archiveRef.current.contains(event.target as Node)) {
                setShowArchive(false);
            }
            if (contextMenu && !(event.target as HTMLElement).closest('.context-menu')) {
                setContextMenu(null);
            }
            if (showConnectionColorPicker && !(event.target as HTMLElement).closest('.color-picker-container')) {
                setShowConnectionColorPicker(false);
            }
        };

        const handlePaste = (event: ClipboardEvent) => {
            const items = event.clipboardData?.items;
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const file = items[i].getAsFile();
                    if (file) {
                        handleImageFile(file);
                        event.preventDefault();
                        break;
                    }
                }
            }
        };
        
        canvas.addEventListener('wheel', wheelHandler, { passive: false });
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('mousedown', handleClickOutside);
        canvas.addEventListener('paste', handlePaste);

        return () => {
            canvas.removeEventListener('wheel', wheelHandler);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.removeEventListener('mousedown', handleClickOutside);
            canvas.removeEventListener('paste', handlePaste);
            if (dragFrameRef.current !== null) {
                window.cancelAnimationFrame(dragFrameRef.current);
                dragFrameRef.current = null;
            }
        };
    }, [handleWheel, handleMouseMove, handleMouseUp, handleImageFile, contextMenu, showConnectionColorPicker]);
    
    const resizeHandles = [
        { name: 'top-left', cursor: 'nwse-resize', style: { top: -5, left: -5 } }, { name: 'top', cursor: 'ns-resize', style: { top: -5, left: '50%', transform: 'translateX(-50%)' } }, { name: 'top-right', cursor: 'nesw-resize', style: { top: -5, right: -5 } },
        { name: 'left', cursor: 'ew-resize', style: { top: '50%', left: -5, transform: 'translateY(-50%)' } }, { name: 'right', cursor: 'ew-resize', style: { top: '50%', right: -5, transform: 'translateY(-50%)' } },
        { name: 'bottom-left', cursor: 'nesw-resize', style: { bottom: -5, left: -5 } }, { name: 'bottom', cursor: 'ns-resize', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' } }, { name: 'bottom-right', cursor: 'nwse-resize', style: { bottom: -5, right: -5 } },
    ];
    
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleImageFile(e.target.files[0]);
        }
        e.target.value = ''; // Reset file input
    };

    const isFiltering = !!debouncedSearchTerm;
    const filteredNotes = useMemo(() => visibleNotes.filter(n => !isFiltering || n.title.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) || n.content.toLowerCase().includes(debouncedSearchTerm.toLowerCase())), [visibleNotes, debouncedSearchTerm, isFiltering]);
    const filteredGroups = useMemo(() => visibleGroups.filter(g => !isFiltering || g.title.toLowerCase().includes(debouncedSearchTerm.toLowerCase())), [visibleGroups, debouncedSearchTerm, isFiltering]);
    const filteredDividers = useMemo(() => visibleDividers.filter(d => !isFiltering || d.label.toLowerCase().includes(debouncedSearchTerm.toLowerCase())), [visibleDividers, debouncedSearchTerm, isFiltering]);

    return (
        <div className="h-full flex flex-col bg-[var(--bg-app)] relative overflow-hidden">
               <style>{`.prose-inherit-color * { color: inherit; } .connection-handle { opacity: 0; } .handle:hover .connection-handle { opacity: 1; }`}</style>
               <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
               <div className="absolute left-4 right-4 top-4 z-10 flex items-start justify-between gap-4">
                  <div className="rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-panel)]/88 px-5 py-4 backdrop-blur-sm shadow-2xl">
                    <div className="text-xs uppercase tracking-[0.25em] text-[var(--text-muted)] mb-1">Fragments</div>
                    <h1 className="font-[var(--font-display)] text-4xl leading-none text-white">Capture board</h1>
                    <p className="mt-2 text-sm text-gray-400">Loose notes, image scraps, grouped boards, and Codex handoff.</p>
                  </div>
                  <div className="flex gap-2 items-center">
                  <button onClick={createNote} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm p-3 rounded-lg border border-[var(--border-color)] hover:bg-[var(--atelier-copper)] transition-colors" title="Add Note"><Plus/></button>
                  <button onClick={createGroup} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm p-3 rounded-lg border border-[var(--border-color)] hover:bg-[var(--atelier-copper)] transition-colors" title="Add Group"><GroupIcon/></button>
                  <button onClick={createDivider} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm p-3 rounded-lg border border-[var(--border-color)] hover:bg-[var(--atelier-copper)] transition-colors" title="Add Divider"><Divide/></button>
                  <button onClick={() => fileInputRef.current?.click()} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm p-3 rounded-lg border border-[var(--border-color)] hover:bg-[var(--atelier-copper)] transition-colors" title="Insert Picture"><Camera/></button>
                  <div ref={archiveRef} className="relative">
                     <button onClick={() => setShowArchive(s => !s)} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm p-3 rounded-lg border border-[var(--border-color)] hover:bg-[var(--atelier-copper)] transition-colors relative" title="Recently Closed">
                         <Trash2 />
                         {archivedItems.length > 0 && (
                             <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full h-4 w-4 flex items-center justify-center font-bold">{archivedItems.length}</span>
                          )}
                      </button>
                    {showArchive && (
                        <div className="absolute top-full mt-2 left-0 w-80 bg-gray-800 border border-gray-600 rounded-lg shadow-xl z-20">
                            <h4 className="text-sm font-bold p-3 border-b border-gray-700">Recently Closed</h4>
                            {archivedItems.length === 0 ? (
                            <p className="text-xs text-gray-500 p-3">The bin is empty.</p>
                            ) : (
                            <div className="max-h-80 overflow-y-auto p-2">
                                {archivedItems.map(item => (
                                <div key={item.id} className="flex items-center justify-between p-2 hover:bg-gray-700 rounded-md">
                                    <span className="text-sm truncate pr-2">{('title' in item) ? item.title : item.label}</span>
                                    <button onClick={() => restoreItem(item.id)} className="text-xs bg-[var(--atelier-copper)] px-2 py-1 rounded hover:brightness-110 flex items-center gap-1 flex-shrink-0"><RefreshCw size={12}/> Restore</button>
                                </div>
                                ))}
                            </div>
                            )}
                        </div>
                    )}
                  </div>
                  <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400"/>
                     <input type="text" placeholder="Search fragments..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="bg-[var(--bg-panel)]/88 backdrop-blur-sm w-64 border border-[var(--border-color)] rounded-lg pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--atelier-copper)]" />
                  </div>
                   {selectedIds.size > 0 && (
                      <>
                        <button onClick={archiveSelected} className="bg-red-800/80 backdrop-blur-sm p-3 rounded-lg border border-red-600/50 hover:bg-red-600 transition-colors" title="Close Selected">
                              <Trash2/>
                          </button>
                           <button 
                              onClick={handleSendToCodex} 
                              disabled={selectedIds.size !== 1}
                              className="bg-green-800/80 backdrop-blur-sm p-3 rounded-lg border border-green-600/50 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2" 
                              title="Send to Codex"
                          >
                              <BookUp/>
                          </button>
                      </>
                   )}
                  </div>
               </div>
            {contextMenu && (
                <div style={{ top: contextMenu.y, left: contextMenu.x }} className="context-menu absolute z-[1000] bg-gray-800 border border-gray-600 rounded-md shadow-lg py-1 w-28" onMouseDown={(e) => e.stopPropagation()}>
                    <button onClick={() => updateConnectionStyle(contextMenu.connection.id, 'solid')} className="w-full text-left px-3 py-1 text-sm hover:bg-[var(--atelier-copper)]">Solid</button>
                    <button onClick={() => updateConnectionStyle(contextMenu.connection.id, 'dashed')} className="w-full text-left px-3 py-1 text-sm hover:bg-[var(--atelier-copper)]">Dashed</button>
                    <button onClick={() => updateConnectionStyle(contextMenu.connection.id, 'dotted')} className="w-full text-left px-3 py-1 text-sm hover:bg-[var(--atelier-copper)]">Dotted</button>
                    <button onClick={() => setShowConnectionColorPicker(true)} className="w-full text-left px-3 py-1 text-sm hover:bg-[var(--atelier-copper)]">Color</button>
                    <div className="h-px bg-gray-600 my-1"></div>
                    <button onClick={() => removeConnection(contextMenu.connection.id)} className="w-full text-left px-3 py-1 text-sm text-red-400 hover:bg-red-600 hover:text-white">Remove</button>
                </div>
            )}
            {showConnectionColorPicker && contextMenu && (
                 <div style={{ position: 'absolute', top: contextMenu.y, left: contextMenu.x + 120, zIndex: 1001 }} className="color-picker-container">
                    <ColorPicker
                        onSelect={color => updateConnectionColor(contextMenu.connection.id, color)}
                        onClose={() => {
                            setShowConnectionColorPicker(false);
                            setContextMenu(null);
                        }}
                    />
                </div>
            )}
            <div ref={canvasRef} onMouseDown={handleMouseDown} className="w-full h-full cursor-grab active:cursor-grabbing" tabIndex={0}>
                {/* Background Grid */}
                <svg width="100%" height="100%" className="absolute inset-0 pointer-events-none">
                    <defs>
                        <pattern id="grid" width={GRID_SIZE * transform.k} height={GRID_SIZE * transform.k} patternUnits="userSpaceOnUse">
                            <path d={`M ${GRID_SIZE * transform.k} 0 L 0 0 0 ${GRID_SIZE * transform.k}`} fill="none" stroke="#2a2a3a" strokeWidth="1"/>
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" x={transform.x % (GRID_SIZE * transform.k)} y={transform.y % (GRID_SIZE * transform.k)} fill="url(#grid)" />
                </svg>
                 {/* Connections */}
                <svg width="100%" height="100%" className="absolute inset-0" style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`, transformOrigin: '0 0' }}>
                    {connections.map(conn => {
                        const fromEl = visibleElements.find(el => el.id === conn.fromId);
                        const toEl = visibleElements.find(el => el.id === conn.toId);
                        if (!fromEl || !toEl) return null;
                        const d = getConnectorPath(fromEl, toEl);
                        return (
                            <g key={conn.id} onContextMenu={(e) => handleConnectionContextMenu(e, conn)}>
                                <path d={d} stroke="transparent" strokeWidth="10" fill="none" className="cursor-pointer" />
                                <path d={d} stroke={conn.color || 'white'} strokeWidth="2" fill="none" pointerEvents="none" strokeDasharray={conn.style === 'dashed' ? '8, 8' : conn.style === 'dotted' ? '2, 6' : 'none'}/>
                            </g>
                        );
                    })}
                    {drawingConnection && (() => {
                        const fromEl = visibleElements.find(el => el.id === drawingConnection.fromId);
                        if (!fromEl) return null;
                        const d = getConnectorPath(fromEl, { ...drawingConnection.toPoint, width: 0, height: 0 });
                        return <path d={d} stroke="white" strokeWidth="2" fill="none" strokeDasharray="4, 4"/>
                    })()}
                </svg>

                {/* Content */}
                <div 
                    className="absolute inset-0"
                    style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`, transformOrigin: '0 0' }}
                >
                    {/* Render dividers */}
                    {filteredDividers.map(divider => (
                        <div key={divider.id} data-id={divider.id} data-type="divider"
                            className={`absolute w-full cursor-ns-resize handle ${selectedIds.has(divider.id) ? 'outline outline-2 outline-[var(--atelier-copper)] outline-offset-4' : ''}`}
                            style={{ 
                                // FIX: Use 'position' instead of 'y'.
                                transform: `translateY(${divider.position}px)`,
                                zIndex: divider.zIndex,
                                left: 0
                            }}
                        >
                           <div className="absolute w-full h-0.5" style={{ background: divider.color, top: '50%', transform: `translate(0, -50%)`, width: '20000vw', left: '-10000vw' }} />
                            <div 
                                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-black text-sm font-semibold"
                                style={{ background: divider.color, cursor: 'text' }}
                                onMouseDown={e => e.stopPropagation()}
                                onDoubleClick={() => setEditingDividerId(divider.id)}
                            >
                                {editingDividerId === divider.id ? (
                                    <input
                                        type="text"
                                        value={divider.label}
                                        onChange={(e) => updateDivider(divider.id, { label: e.target.value })}
                                        onBlur={() => { setEditingDividerId(null); saveDivider(allDividers.find(d => d.id === divider.id)!); }}
                                        onKeyDown={e => { if (e.key === 'Enter') { setEditingDividerId(null); saveDivider(allDividers.find(d => d.id === divider.id)!); }}}
                                        className="bg-transparent border-none outline-none text-black placeholder-gray-800 text-center"
                                        autoFocus
                                    />
                                ) : (
                                    divider.label
                                )}
                            </div>
                        </div>
                    ))}
                    {/* Render groups */}
                    {filteredGroups.map(group => (
                        <div key={group.id} data-id={group.id} data-type="group"
                            className="absolute rounded-xl shadow-2xl transition-all duration-200 ease-in-out handle"
                            style={{ 
                                left: group.x, top: group.y, width: group.width, 
                                height: group.isCollapsed ? COLLAPSED_HEIGHT : group.height,
                                zIndex: group.zIndex,
                                border: `3px dashed ${selectedIds.has(group.id) ? '#a78bfa' : group.color}`,
                                backgroundColor: `${group.backgroundColor || '#1f2937'}${Math.round((group.opacity ?? 0.5) * 255).toString(16).padStart(2, '0')}`,
                                backdropFilter: 'blur(4px)',
                            }}
                        >
                            <div className="p-2 cursor-move flex items-center justify-between">
                                {selectedIds.has(group.id) ? (
                                    <input
                                        value={group.title}
                                        onChange={e => updateGroup(group.id, { title: e.target.value })}
                                        onBlur={() => saveGroup(allGroups.find(g => g.id === group.id)!)}
                                        className="font-bold bg-transparent focus:bg-gray-700/50 focus:outline-none rounded px-2 py-1.5 w-full"
                                        style={{ color: group.titleColor || '#e5e7eb' }}
                                        onMouseDown={e => e.stopPropagation()}
                                    />
                                ) : (
                                    <h3 className="font-bold px-2 py-1.5" style={{ color: group.titleColor || '#e5e7eb' }}>{group.title}</h3>
                                )}
                                <div className="flex items-center gap-1.5" onMouseDown={e => e.stopPropagation()}>
                                    <button onClick={() => toggleCollapse(group.id, 'group')} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title={group.isCollapsed ? 'Expand' : 'Collapse'}>
                                        {group.isCollapsed ? <ChevronDown size={14}/> : <ChevronUp size={14}/>}
                                    </button>
                                    <button onClick={() => archiveItem(group.id, 'group')} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-red-700/50" title="Close Group"><X size={14} /></button>
                                </div>
                            </div>
                             {selectedIds.has(group.id) && (
                                <>
                                    <div className="absolute top-12 right-2 flex flex-col items-center gap-1.5" onMouseDown={e => e.stopPropagation()}>
                                        <button onClick={() => setShowColorPickerId(showColorPickerId === group.id ? null : group.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Border Color"><Palette size={14} style={{ color: group.color }} /></button>
                                        <button onClick={() => setShowBgColorPickerId(showBgColorPickerId === group.id ? null : group.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Background Color"><Droplets size={14} style={{ color: group.backgroundColor }} /></button>
                                        <button onClick={() => setShowOpacitySliderId(showOpacitySliderId === group.id ? null : group.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Opacity"><Blend size={14}/></button>
                                        <button onClick={() => setShowTextColorPickerId(showTextColorPickerId === group.id ? null : group.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Title Color"><Type size={14} style={{ color: group.titleColor }} /></button>
                                        
                                        {showColorPickerId === group.id && <ColorPicker onSelect={c => { updateGroup(group.id, { color: c }); saveGroup({...allGroups.find(g => g.id === group.id)!, color: c}); }} onClose={() => setShowColorPickerId(null)} />}
                                        {showBgColorPickerId === group.id && <ColorPicker onSelect={c => { const newTitleColor = getLuminance(c) > 0.5 ? '#111827' : '#e5e7eb'; const u = {backgroundColor: c, titleColor: newTitleColor}; updateGroup(group.id, u); saveGroup({...allGroups.find(g => g.id === group.id)!, ...u}); }} onClose={() => setShowBgColorPickerId(null)} />}
                                        {showTextColorPickerId === group.id && <ColorPicker onSelect={c => { updateGroup(group.id, { titleColor: c }); saveGroup({ ...allGroups.find(g => g.id === group.id)!, titleColor: c }); }} onClose={() => setShowTextColorPickerId(null)} />}
                                        {showOpacitySliderId === group.id && (
                                            <div className="absolute top-10 right-0 z-50 bg-gray-900 border border-gray-600 p-2 rounded-lg shadow-xl" onMouseDown={e => e.stopPropagation()}>
                                                <input type="range" min="0" max="1" step="0.05" value={group.opacity ?? 0.5} onChange={e => updateGroup(group.id, { opacity: parseFloat(e.target.value) })} onMouseUp={() => saveGroup(allGroups.find(g => g.id === group.id)!)} />
                                            </div>
                                        )}
                                    </div>
                                    {resizeHandles.map(handle => (
                                        <div key={handle.name} data-handle={handle.name} data-resize-id={group.id} data-resize-type="group"
                                            className="absolute w-3 h-3 bg-[var(--atelier-copper)] border border-white rounded-full z-10"
                                            style={{ ...handle.style, cursor: handle.cursor }} />
                                    ))}
                                </>
                            )}
                        </div>
                    ))}
                    {/* Render notes */}
                    {filteredNotes.map(note => (
                         <div
                            key={note.id} data-id={note.id} data-type="note"
                            className="absolute p-3 rounded-lg shadow-2xl transition-all duration-200 ease-in-out flex flex-col cursor-move handle"
                            style={{ 
                                left: note.x, top: note.y, width: note.width, 
                                height: note.isCollapsed ? COLLAPSED_HEIGHT : note.height,
                                zIndex: note.zIndex,
                                border: `2px solid ${note.color}`,
                                boxShadow: `0 0 15px ${note.color}33, 0 0 5px ${note.color}55 ${selectedIds.has(note.id) ? `, 0 0 0 3px #a78bfa` : ''}`,
                                backgroundColor: `${note.backgroundColor || '#111827'}${Math.round((note.opacity ?? 0.8) * 255).toString(16).padStart(2, '0')}`,
                                backdropFilter: 'blur(8px)',
                            }}
                            onDoubleClick={(e) => { if (!note.isCollapsed && (e.target as HTMLElement).classList.contains('content-area') && note.type === 'note') setEditingId(note.id); }}
                        >
                             {['top', 'right', 'bottom', 'left'].map(side => (
                                <div key={side} data-connect-id={note.id} className="connection-handle absolute bg-white rounded-full w-3 h-3 border-2 border-gray-800 cursor-crosshair"
                                    style={{
                                        top: side === 'top' ? -7.5 : side === 'bottom' ? 'auto' : '50%',
                                        bottom: side === 'bottom' ? -7.5 : 'auto',
                                        left: side === 'left' ? -7.5 : side === 'right' ? 'auto' : '50%',
                                        right: side === 'right' ? -7.5 : 'auto',
                                        transform: ['top', 'bottom'].includes(side) ? 'translateX(-50%)' : 'translateY(-50%)'
                                    }}
                                />
                             ))}
                            <div className="flex justify-between items-start flex-shrink-0">
                                {selectedIds.has(note.id) ? (
                                    <input
                                        value={note.title}
                                        onChange={e => updateNote(note.id, { title: e.target.value })}
                                        onBlur={() => saveNote(allNotes.find(n => n.id === note.id)!)}
                                        className="font-bold bg-transparent focus:bg-gray-800/50 focus:outline-none rounded -ml-1 px-1 py-0 cursor-text flex-grow w-full mb-1 mr-12"
                                        style={{ color: note.textColor || '#d1d5db' }}
                                        onMouseDown={e => e.stopPropagation()}
                                        autoFocus
                                    />
                                ) : (
                                    <h3 className="font-bold flex-shrink-0 mr-12" style={{ color: note.textColor || '#d1d5db' }}>{note.title}</h3>
                                )}
                                <div className="absolute top-2 right-2 flex items-center gap-1.5" onMouseDown={e => e.stopPropagation()}>
                                    {note.relatedLoreIds && note.relatedLoreIds.length > 0 && (
                                        <button onClick={(e) => { e.stopPropagation(); navigate('/codex'); }} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-green-700/50" title="Linked to Codex">
                                            <LinkIcon size={14} className="text-green-400" />
                                        </button>
                                    )}
                                    <button onClick={() => toggleCollapse(note.id, 'note')} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title={note.isCollapsed ? 'Expand' : 'Collapse'}>
                                        {note.isCollapsed ? <ChevronDown size={14}/> : <ChevronUp size={14}/>}
                                    </button>
                                    <button onClick={() => archiveItem(note.id, 'note')} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-red-700/50" title="Close Note"><X size={14} /></button>
                                </div>
                            </div>
                             {selectedIds.has(note.id) && (
                                <>
                                    <div className="absolute top-10 right-2 flex flex-col items-center gap-1.5" onMouseDown={e => e.stopPropagation()}>
                                        <button onClick={() => setShowColorPickerId(showColorPickerId === note.id ? null : note.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Border Color"><Palette size={14} style={{ color: note.color }} /></button>
                                        <button onClick={() => setShowBgColorPickerId(showBgColorPickerId === note.id ? null : note.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Background Color"><Droplets size={14} style={{ color: note.backgroundColor }}/></button>
                                        <button onClick={() => setShowOpacitySliderId(showOpacitySliderId === note.id ? null : note.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Opacity"><Blend size={14}/></button>
                                        <button onClick={() => setShowTextColorPickerId(showTextColorPickerId === note.id ? null : note.id)} className="p-1.5 rounded-full bg-gray-800/50 hover:bg-gray-700/50" title="Text Color"><Type size={14} style={{ color: note.textColor }} /></button>

                                        {showColorPickerId === note.id && <ColorPicker onSelect={c => {updateNote(note.id, { color: c }); saveNote({...allNotes.find(n => n.id === note.id)!, color: c});}} onClose={() => setShowColorPickerId(null)} />}
                                        {showBgColorPickerId === note.id && <ColorPicker onSelect={c => {const newTextColor = getLuminance(c) > 0.5 ? '#111827' : '#e5e7eb'; const u = {backgroundColor: c, textColor: newTextColor}; updateNote(note.id, u); saveNote({...allNotes.find(n => n.id === note.id)!, ...u});}} onClose={() => setShowBgColorPickerId(null)} />}
                                        {showTextColorPickerId === note.id && <ColorPicker onSelect={c => { updateNote(note.id, { textColor: c }); saveNote({ ...allNotes.find(n => n.id === note.id)!, textColor: c }); }} onClose={() => setShowTextColorPickerId(null)} />}
                                        {showOpacitySliderId === note.id && (
                                            <div className="absolute top-10 right-0 z-50 bg-gray-900 border border-gray-600 p-2 rounded-lg shadow-xl" onMouseDown={e => e.stopPropagation()}>
                                                <input type="range" min="0" max="1" step="0.05" value={note.opacity ?? 0.8} onChange={e => updateNote(note.id, { opacity: parseFloat(e.target.value) })} onMouseUp={() => saveNote(allNotes.find(n => n.id === note.id)!)} />
                                            </div>
                                        )}
                                    </div>
                                    {resizeHandles.map(handle => (
                                        <div key={handle.name} data-handle={handle.name} data-resize-id={note.id} data-resize-type="note"
                                            className="absolute w-3 h-3 bg-[var(--atelier-copper)] border border-white rounded-full z-10"
                                            style={{ ...handle.style, cursor: handle.cursor }}/>
                                    ))}
                                </>
                            )}
                            <div className="mt-1 flex-grow overflow-hidden content-area" style={{ color: note.textColor || '#d1d5db' }}>
                                {editingId === note.id && note.type === 'note' ? (
                                    <textarea 
                                        value={note.content}
                                        onChange={e => updateNote(note.id, { content: e.target.value })}
                                        onBlur={() => { setEditingId(null); saveNote(allNotes.find(n => n.id === note.id)!); }}
                                        autoFocus
                                        className="w-full h-full bg-transparent resize-none focus:outline-none cursor-text"
                                        style={{ color: 'inherit' }}
                                    />
                                ) : note.type === 'image' ? (
                                    <ImageFragmentDisplay note={note} />
                                ) : (
                                    <MarkdownRenderer content={note.content} className="prose-inherit-color" />
                                )}
                            </div>
                         </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Fragments;

