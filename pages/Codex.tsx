
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../services/aiService';
import { worldRepository } from '../services/repositories/worldRepository';
import { useProject } from '../hooks/useProject';
import { useTask } from '../hooks/useTask';
import { LoreEntity, DocType, Character, Asset, Manuscript, Plot, Scene, ScribeData, Fragment, ImpactReport, LoreCanonState, LoreConflict } from '../types';
import { User, Swords, Building2, BrainCircuit, Wand2, History, X, Loader2, Upload, HelpCircle, ChevronRight, ChevronDown, Plus, Link as LinkIcon, Image as ImageIcon, MessageSquare, MoreVertical, Trash, Edit, Save, Eye, Book, GitBranch, FileText, Layout, AlertTriangle, ScanSearch, Sparkles } from 'lucide-react';
import HelpModal from '../components/HelpModal';
import AssetSelectorModal from '../components/AssetSelectorModal';
import { autolinkLore } from '../utils/textAnalysis';
import { useNavigate } from 'react-router-dom';
import { buildImpactReport } from '../utils/impactAnalysis';
import PageHeader from '../components/PageHeader';
import AiSurfaceBadge from '../components/AiSurfaceBadge';

const getIcon = (type: DocType, size: string = 'h-5 w-5') => {
    const className = `${size} text-gray-300`;
    switch(type) {
        case DocType.CHARACTER: return <User className={className} />;
        case DocType.FACTION: return <Swords className={className} />;
        case DocType.LOCATION: return <Building2 className={className} />;
        default: return <div className={size} />;
    }
};

const Modal: React.FC<{ children: React.ReactNode, onClose: () => void, title: string, maxWidth?: string, footer?: React.ReactNode }> = ({ children, onClose, title, maxWidth = 'max-w-4xl', footer }) => (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
        <div className={`bg-gray-900 rounded-xl border border-gray-700 w-full ${maxWidth} max-h-[90vh] flex flex-col`} onClick={e => e.stopPropagation()}>
            <header className="flex justify-between items-center p-4 border-b border-gray-700 flex-shrink-0">
                <h2 className="text-xl font-bold text-white">{title}</h2>
                <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
            </header>
            <div className="p-6 overflow-y-auto flex-grow">
                {children}
            </div>
            {footer && <footer className="p-4 border-t border-gray-700 flex-shrink-0">{footer}</footer>}
        </div>
    </div>
);

const ConflictScanModal: React.FC<{
    conflicts: LoreConflict[];
    onClose: () => void;
}> = ({ conflicts, onClose }) => (
    <Modal
        onClose={onClose}
        title="Codex Conflict Scan"
        maxWidth="max-w-4xl"
        footer={<div className="flex justify-end"><button onClick={onClose} className="bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600">Close</button></div>}
    >
        {conflicts.length === 0 ? (
            <div className="rounded-lg border border-green-800 bg-green-950/40 p-4 text-green-200">
                No major canon conflicts were detected in the current codex snapshot.
            </div>
        ) : (
            <div className="space-y-4">
                {conflicts.map((conflict, index) => (
                    <div key={`${conflict.summary}-${index}`} className="rounded-lg border border-gray-700 bg-gray-950/70 p-4">
                        <div className="flex items-center justify-between gap-4 mb-2">
                            <div className="flex items-center gap-2 text-white font-semibold">
                                <AlertTriangle size={16} className={conflict.severity === 'high' ? 'text-red-400' : conflict.severity === 'medium' ? 'text-yellow-400' : 'text-blue-400'} />
                                {conflict.summary}
                            </div>
                            <span className={`text-xs uppercase tracking-[0.2em] ${conflict.severity === 'high' ? 'text-red-400' : conflict.severity === 'medium' ? 'text-yellow-400' : 'text-blue-400'}`}>
                                {conflict.severity}
                            </span>
                        </div>
                        <p className="text-sm text-gray-300 mb-2">{conflict.rationale}</p>
                        {conflict.entityIds.length > 0 && (
                            <p className="text-xs text-gray-500 mb-2">Entities: {conflict.entityIds.join(', ')}</p>
                        )}
                        {conflict.suggestedResolution && (
                            <div className="rounded-md bg-black/30 p-3 text-sm text-gray-300">
                                <span className="font-semibold text-white">Suggested resolution:</span> {conflict.suggestedResolution}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        )}
    </Modal>
);

const ImportModal: React.FC<{
    onClose: () => void;
    onAnalyze: (fileName: string, textContent: string) => void;
}> = ({ onClose, onAnalyze }) => {
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState('');
    const [isParsing, setIsParsing] = useState(false);

    const handleFileSelect = (selectedFile: File | null) => {
        if (selectedFile) {
            const allowedTypes = ['text/plain', 'text/markdown'];
            if (allowedTypes.includes(selectedFile.type) || selectedFile.name.endsWith('.txt') || selectedFile.name.endsWith('.md')) {
                setFile(selectedFile);
                setError('');
            } else {
                setError('Unsupported file type. Please use .txt or .md.');
                setFile(null);
            }
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        handleFileSelect(e.target.files ? e.target.files[0] : null);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        handleFileSelect(e.dataTransfer.files ? e.dataTransfer.files[0] : null);
    };

    const handleAnalyzeClick = async () => {
        if (!file) return;

        setIsParsing(true);
        setError('');
        let textContent = '';
        try {
            textContent = await file.text();
            onAnalyze(file.name, textContent);
            onClose();
        } catch (err) {
            console.error("File parsing error:", err);
            setError('Failed to read the file.');
        } finally {
            setIsParsing(false);
        }
    };

    return (
        <Modal onClose={onClose} title="Import & Analyze Document" maxWidth="max-w-xl">
            <div className="space-y-4">
                <p className="text-sm text-gray-400">Upload a document (.txt, .md) containing your story, notes, or world bible. The AI will analyze it to automatically extract characters, factions, and locations to populate your Codex.</p>
                <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`p-8 border-2 border-dashed rounded-lg text-center transition-colors ${isDragging ? 'border-[var(--atelier-copper)] bg-[var(--atelier-copper)]/10' : 'border-gray-600'}`}
                >
                    <input type="file" id="file-upload" className="hidden" onChange={handleFileChange} accept=".txt,.md" />
                    <label htmlFor="file-upload" className="cursor-pointer text-gray-400">
                        <Upload className="mx-auto h-12 w-12 text-gray-500" />
                        {file ? (
                            <p className="mt-2 text-[var(--atelier-copper)]">{file.name}</p>
                        ) : (
                            <p className="mt-2">Drag & drop a text file here, or click to select</p>
                        )}
                    </label>
                </div>
                {error && <p className="text-sm text-red-400">{error}</p>}
                <button
                    onClick={handleAnalyzeClick}
                    disabled={!file || isParsing}
                    className="w-full flex items-center justify-center bg-[var(--atelier-copper)] text-white font-semibold py-3 rounded-lg hover:brightness-110 disabled:opacity-50"
                >
                    {isParsing ? <Loader2 className="animate-spin mr-2" /> : <BrainCircuit className="h-5 w-5 mr-2" />}
                    {isParsing ? 'Reading File...' : 'Analyze Document'}
                </button>
            </div>
        </Modal>
    );
};

// --- New Components for Hierarchical View ---
interface LoreNode extends LoreEntity {
    children: LoreNode[];
}

const buildTree = (items: LoreEntity[]): LoreNode[] => {
    const itemMap: Record<string, LoreNode> = {};
    const roots: LoreNode[] = [];

    items.forEach(item => {
        itemMap[item.id] = { ...item, children: [] };
    });

    Object.values(itemMap).forEach(node => {
        if (node.parentId && itemMap[node.parentId]) {
            itemMap[node.parentId].children.push(node);
        } else {
            roots.push(node);
        }
    });

    return roots;
};

const LoreTreeItem: React.FC<{ node: LoreNode, level: number, onSelect: (item: LoreEntity) => void }> = ({ node, level, onSelect }) => {
    const [isOpen, setIsOpen] = useState(true);

    return (
        <div>
            <div 
                className="flex items-center p-2 rounded-md hover:bg-gray-800/50 group cursor-pointer"
                style={{ paddingLeft: `${level * 20}px` }}
                onClick={() => onSelect(node)}
            >
                <div className="w-6 flex-shrink-0">
                    {node.children.length > 0 && (
                        <button onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }} className="p-1 -ml-1">
                            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                    )}
                </div>
                {getIcon(node.doc_type, 'h-4 w-4 mr-2')}
                <span className="flex-grow truncate">{node.name}</span>
            </div>
            {isOpen && node.children.map(child => <LoreTreeItem key={child.id} node={child} level={level + 1} onSelect={onSelect} />)}
        </div>
    );
};

// --- Character Sheet Components ---

const Panel: React.FC<{ title: string; children: React.ReactNode; footer?: React.ReactNode; onMore?: () => void; className?: string }> = ({ title, children, footer, onMore, className }) => (
    <div className={`bg-gray-900 rounded-lg flex flex-col h-full ${className}`}>
        <header className="flex justify-between items-center px-4 py-3">
            <h3 className="font-bold text-white">{title}</h3>
            {onMore && <button onClick={onMore} className="p-1 text-gray-400 hover:text-white"><MoreVertical size={18} /></button>}
        </header>
        <div className="px-4 flex-grow overflow-y-auto text-sm text-gray-300">{children}</div>
        {footer && <footer className="px-4 py-3 mt-auto flex-shrink-0">{footer}</footer>}
    </div>
);

const CharacterSheetEditor: React.FC<{ character: Character; setCharacter: (character: Character) => void; allAssets: Asset[]; onManageImages: () => void; onOpenFigments: () => void; }> = ({ character, setCharacter, allAssets, onManageImages, onOpenFigments }) => {
    const linkedAssets = useMemo(() => {
        const linkedIds = new Set(character.relatedAssets || []);
        return allAssets.filter(asset => linkedIds.has(asset.id));
    }, [character.relatedAssets, allAssets]);

    return (
        <div className="grid grid-cols-3 gap-4 auto-rows-fr h-full">
            <Panel title="Image" footer={<button onClick={onManageImages} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white"><ImageIcon size={16}/> Select Images</button>}>
                {linkedAssets.length === 0 ? (
                     <div className="px-4 py-8 text-center">
                        <p className="text-gray-500">Select linked images below or open Figments to generate or import one for this entry.</p>
                        <button onClick={onOpenFigments} className="mt-4 rounded-2xl bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white hover:brightness-110">
                            Open Figments
                        </button>
                     </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        {linkedAssets.map(asset => (
                             <div key={asset.id} className="aspect-square bg-gray-700 rounded-sm">
                                <img src={`data:image/png;base64,${asset.base64}`} alt={asset.promptConfig.prompt} className="w-full h-full object-cover" title={asset.promptConfig.prompt} />
                            </div>
                        ))}
                    </div>
                )}
            </Panel>
             <div className="col-span-2">
                 <Panel title="Biography / Summary">
                    <textarea 
                        value={character.content}
                        onChange={e => setCharacter({ ...character, content: e.target.value })}
                        className="w-full h-full bg-transparent resize-none focus:outline-none text-sm"
                        placeholder="Character biography, summary, and main description..."
                    />
                 </Panel>
             </div>
        </div>
    );
};

// --- Edit Lore Modal ---
const EditLoreModal: React.FC<{
    item: LoreEntity | null;
    allLore: LoreEntity[];
    allAssets: Asset[];
    allScenes: Scene[];
    allFragments: Fragment[];
    allPlots: Plot[];
    onClose: () => void;
    onSave: (item: LoreEntity) => void;
    onEvolve: (item: LoreEntity, scenario: string) => Promise<LoreEntity>;
}> = ({ item, allLore, allAssets, allScenes, allFragments, allPlots, onClose, onSave, onEvolve }) => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState<LoreEntity | null>(item);
    const [isAssetSelectorOpen, setIsAssetSelectorOpen] = useState(false);
    const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
    const [isEvolving, setIsEvolving] = useState(false);
    const [showEvolvePanel, setShowEvolvePanel] = useState(false);
    const [evolveScenario, setEvolveScenario] = useState('This faction wins the war and becomes the dominant political force.');
    const [evolveError, setEvolveError] = useState<string | null>(null);
    
    useEffect(() => setFormData(item), [item]);

    if (!formData) return null;

    const handleSave = () => {
        onSave(formData);
        onClose();
    };

    const handleEvolve = async () => {
        if (!evolveScenario.trim()) {
            return;
        }

        setIsEvolving(true);
        setEvolveError(null);
        try {
            const evolved = await onEvolve(formData, evolveScenario.trim());
            setFormData(evolved);
            setShowEvolvePanel(false);
        } catch (error) {
            setEvolveError(error instanceof Error ? error.message : 'Lore evolution failed.');
        } finally {
            setIsEvolving(false);
        }
    };

    const linkedContent = autolinkLore(formData.content, allLore);
    const impactReport: ImpactReport = buildImpactReport(formData, allScenes, allFragments, allPlots, allAssets);
    const canonStates: LoreCanonState[] = ['draft', 'canon', 'deprecated', 'conflicted'];

    const footer = (
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex-1">
                {showEvolvePanel && (
                    <div className="mb-3 rounded-2xl border border-[var(--border-color)] bg-black/20 p-3">
                        <div className="mb-2 text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Lore Evolution</div>
                        <textarea
                            value={evolveScenario}
                            onChange={e => setEvolveScenario(e.target.value)}
                            rows={3}
                            className="w-full rounded-xl border border-[var(--border-color)] bg-black/20 p-3 text-sm text-white outline-none"
                            placeholder="Describe the lore change to apply."
                        />
                        {evolveError && <div className="mt-2 text-sm text-red-300">{evolveError}</div>}
                    </div>
                )}
                <div className="flex gap-2">
                    <button onClick={() => setShowEvolvePanel(prev => !prev)} className="bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 flex items-center gap-2">
                        <Sparkles size={16} />
                        {showEvolvePanel ? 'Hide Evolve' : 'Evolve With AI'}
                    </button>
                    {showEvolvePanel && (
                        <button onClick={handleEvolve} disabled={isEvolving || !evolveScenario.trim()} className="bg-[var(--color-accent)] text-white font-semibold py-2 px-4 rounded-lg hover:brightness-110 disabled:opacity-50 flex items-center gap-2">
                            {isEvolving ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                            {isEvolving ? 'Evolving...' : 'Apply Evolution'}
                        </button>
                    )}
                </div>
            </div>
            <button onClick={handleSave} className="bg-[var(--atelier-copper)] text-white font-semibold py-2 px-6 rounded-lg hover:brightness-110">Save</button>
        </div>
    );

    return (
        <>
        {isAssetSelectorOpen && (
            <AssetSelectorModal
                allAssets={allAssets}
                initiallySelectedIds={formData.relatedAssets || []}
                onClose={() => setIsAssetSelectorOpen(false)}
                onConfirm={(selectedIds) => {
                    setFormData({ ...formData, relatedAssets: selectedIds });
                    setIsAssetSelectorOpen(false);
                }}
            />
        )}
        <Modal onClose={onClose} title={`Edit: ${formData.name}`} maxWidth={formData.doc_type === DocType.CHARACTER ? "max-w-7xl" : "max-w-4xl"} footer={footer}>
            {formData.doc_type === DocType.CHARACTER ? (
                <div className="h-[70vh] flex flex-col gap-4">
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <select
                            value={formData.canonState || 'draft'}
                            onChange={e => setFormData({ ...formData, canonState: e.target.value as LoreCanonState })}
                            className="bg-gray-800 p-2 rounded-md"
                        >
                            {canonStates.map(state => <option key={state} value={state}>{state}</option>)}
                        </select>
                        <div className="rounded-lg border border-gray-700 bg-gray-950/70 p-3 text-sm text-gray-300">
                            <span className="font-semibold text-white">Impact Review:</span> {impactReport.summary}
                        </div>
                     </div>
                     <div className="flex-1">
                     <CharacterSheetEditor 
                        character={formData as Character}
                        setCharacter={setFormData as (char: Character) => void}
                        allAssets={allAssets}
                        onManageImages={() => setIsAssetSelectorOpen(true)}
                        onOpenFigments={() => {
                            onClose();
                            navigate('/forge');
                        }}
                    />
                    </div>
                </div>
            ) : (
                <div className="flex flex-col h-full">
                     <div className="flex gap-2 mb-4">
                         <button onClick={() => setViewMode('edit')} className={`px-3 py-1 rounded text-sm ${viewMode === 'edit' ? 'bg-[var(--atelier-copper)] text-white' : 'bg-gray-700 text-gray-400'}`}>Edit</button>
                         <button onClick={() => setViewMode('preview')} className={`px-3 py-1 rounded text-sm flex items-center gap-1 ${viewMode === 'preview' ? 'bg-[var(--atelier-copper)] text-white' : 'bg-gray-700 text-gray-400'}`}><Eye size={14}/> Preview Links</button>
                     </div>
                    <div className="flex-grow flex flex-col gap-4">
                        <input
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            className="w-full text-lg font-bold bg-gray-800 p-2 rounded-md"
                        />
                         <div className="flex gap-2">
                             <select 
                                value={formData.doc_type}
                                onChange={e => setFormData({ ...formData, doc_type: e.target.value as DocType })}
                                className="bg-gray-800 p-2 rounded-md w-1/2"
                            >
                                {Object.values(DocType).map(dt => <option key={dt} value={dt}>{dt}</option>)}
                            </select>
                            <select
                                value={formData.canonState || 'draft'}
                                onChange={e => setFormData({ ...formData, canonState: e.target.value as LoreCanonState })}
                                className="bg-gray-800 p-2 rounded-md w-1/2"
                            >
                                {canonStates.map(state => <option key={state} value={state}>{state}</option>)}
                            </select>
                         </div>

                        {viewMode === 'edit' ? (
                            <textarea
                                value={formData.content}
                                onChange={e => setFormData({ ...formData, content: e.target.value })}
                                rows={15}
                                className="w-full bg-gray-800 p-2 rounded-md flex-grow resize-none"
                            />
                        ) : (
                            <div 
                                className="w-full bg-gray-800 p-4 rounded-md flex-grow overflow-y-auto prose prose-invert prose-sm"
                                dangerouslySetInnerHTML={{ __html: linkedContent.replace(/\n/g, '<br/>') }}
                            />
                        )}
                         <button onClick={() => setIsAssetSelectorOpen(true)} className="w-full bg-gray-700 p-2 rounded-md hover:bg-gray-600 flex items-center justify-center gap-2">
                            <LinkIcon size={16} /> Manage Linked Assets ({formData.relatedAssets?.length || 0})
                        </button>
                        <div className="rounded-lg border border-gray-700 bg-gray-950/70 p-4">
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="font-semibold text-white">Impact Review</h4>
                                <span className={`text-xs uppercase tracking-[0.2em] ${impactReport.conflictRisk === 'high' ? 'text-red-400' : impactReport.conflictRisk === 'medium' ? 'text-yellow-400' : 'text-green-400'}`}>
                                    {impactReport.conflictRisk} risk
                                </span>
                            </div>
                            <p className="text-sm text-gray-400 mb-3">{impactReport.summary}</p>
                            <div className="grid grid-cols-2 gap-3 text-xs text-gray-300">
                                <div>Scenes: {impactReport.affectedScenes.length}</div>
                                <div>Fragments: {impactReport.affectedFragments.length}</div>
                                <div>Plots: {impactReport.affectedPlots.length}</div>
                                <div>Assets: {impactReport.affectedAssets.length}</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </Modal>
        </>
    );
};


// --- MAIN CODEX PAGE ---

const Codex: React.FC = () => {
    const { currentProject } = useProject();
    const { runTask } = useTask();
    const navigate = useNavigate();
    
    // Core Data
    const [lore, setLore] = useState<LoreEntity[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [manuscripts, setManuscripts] = useState<Manuscript[]>([]);
    const [plots, setPlots] = useState<Plot[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);
    const [fragments, setFragments] = useState<Fragment[]>([]);
    
    // UI State
    const [activeTab, setActiveTab] = useState<'lore' | 'manuscripts' | 'plots' | 'assets'>('lore');
    const [loading, setLoading] = useState(true);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<LoreEntity | null>(null);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [conflicts, setConflicts] = useState<LoreConflict[] | null>(null);

    const refreshData = useCallback(() => {
        if (currentProject) {
            setLoading(true);
            Promise.all([
                worldRepository.getLore(currentProject.id),
                worldRepository.getAssets(currentProject.id),
                worldRepository.getScribeData(currentProject.id),
                worldRepository.getPlots(currentProject.id),
                worldRepository.getFragments(currentProject.id)
            ]).then(([loreData, assetData, scribeData, plotData, fragmentData]) => {
                setLore(loreData);
                setAssets(assetData);
                setManuscripts(scribeData?.manuscripts || []);
                setScenes(scribeData?.scenes || []);
                setPlots(plotData);
                setFragments(fragmentData.notes);
            }).finally(() => setLoading(false));
        }
    }, [currentProject]);

    useEffect(() => {
        refreshData();
    }, [refreshData]);

    const loreTree = useMemo(() => buildTree(lore.filter(item => item.metadata?.source !== 'Fragments')), [lore]);
    const fragmentLore = useMemo(() => lore.filter(item => item.metadata?.source === 'Fragments'), [lore]);

    const handleSaveLore = async (item: LoreEntity) => {
        await worldRepository.saveLore(item);
        refreshData();
    };

    const handleNewLore = () => {
        if (!currentProject) return;
        const newItem: LoreEntity = {
            id: `lore-${Date.now()}`,
            projectId: currentProject.id,
            name: 'New Entry',
            doc_type: DocType.DOCUMENT,
            content: '',
            metadata: {},
            canonState: 'draft',
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        setEditingItem(newItem);
    };
    
    const handleAnalyzeFile = (fileName: string, textContent: string) => {
        if (!currentProject || !textContent.trim()) return;
        const logic = () => api.importer.analyzeStoryForLore(textContent);
        runTask(`Analyzing document: ${fileName}`, logic, (analysisResult) => {
            if (analysisResult && analysisResult.lore.length > 0) {
                worldRepository.batchAddGeneratedLore(currentProject.id, analysisResult).then(() => {
                    refreshData();
                });
            } else {
                alert("Analysis complete, but no new lore entities were found.");
            }
        });
    };

    const handleNavigate = (path: string) => {
        navigate(path);
    };

    const handleEvolveLore = async (item: LoreEntity, scenario: string): Promise<LoreEntity> => {
        const evolved = await api.codex.evolveLore(item, scenario, lore);
        return {
            ...item,
            content: evolved.content,
            metadata: evolved.metadata ? { ...item.metadata, ...evolved.metadata } : item.metadata,
            canonState: evolved.canonState || item.canonState || 'draft',
        };
    };

    const handleScanConflicts = () => {
        if (lore.length === 0) {
            setConflicts([]);
            return;
        }

        runTask('Scanning codex for conflicts', () => api.codex.scanForConflicts(lore), result => {
            setConflicts(result || []);
        });
    };

    return (
        <div className="p-8 h-full flex flex-col bg-[var(--bg-app)]">
            {isHelpOpen && <HelpModal contentKey="CODEX" onClose={() => setIsHelpOpen(false)} />}
            {editingItem && <EditLoreModal item={editingItem} allLore={lore} allAssets={assets} allScenes={scenes} allFragments={fragments} allPlots={plots} onClose={() => setEditingItem(null)} onSave={handleSaveLore} onEvolve={handleEvolveLore} />}
            {isImportModalOpen && <ImportModal onClose={() => setIsImportModalOpen(false)} onAnalyze={handleAnalyzeFile} />}
            {conflicts && <ConflictScanModal conflicts={conflicts} onClose={() => setConflicts(null)} />}
            
            <PageHeader
                title="Codex"
                description="Canon, draft lore, linked assets, and conflict review."
                actions={
                    <>
                        <AiSurfaceBadge />
                        <button onClick={() => setIsHelpOpen(true)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full"><HelpCircle /></button>
                        <button onClick={handleScanConflicts} className="flex items-center justify-center bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600">
                            <ScanSearch className="h-5 w-5 mr-2" /> Scan Conflicts
                        </button>
                        <button onClick={() => setIsImportModalOpen(true)} className="flex items-center justify-center bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600">
                            <Upload className="h-5 w-5 mr-2" /> Import
                        </button>
                    </>
                }
            />
            
            {/* Tabs */}
            <div className="flex border-b border-gray-700 mb-4 flex-shrink-0">
                <button onClick={() => setActiveTab('lore')} className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${activeTab === 'lore' ? 'border-[var(--atelier-copper)] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}>
                    Lore & Characters
                </button>
                <button onClick={() => setActiveTab('manuscripts')} className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${activeTab === 'manuscripts' ? 'border-[var(--atelier-copper)] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}>
                    Manuscripts
                </button>
                <button onClick={() => setActiveTab('plots')} className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${activeTab === 'plots' ? 'border-[var(--atelier-copper)] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}>
                    Plots
                </button>
                <button onClick={() => setActiveTab('assets')} className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${activeTab === 'assets' ? 'border-[var(--atelier-copper)] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}>
                    Assets
                </button>
            </div>

            {/* Content */}
            <div className="flex-grow bg-black/50 border border-gray-800/50 rounded-xl p-4 overflow-y-auto relative">
                {loading && <div className="absolute inset-0 flex items-center justify-center bg-black/20"><Loader2 className="animate-spin text-[var(--atelier-copper)]"/></div>}
                
                {activeTab === 'lore' && (
                    <div className="space-y-2">
                        <div className="flex justify-end mb-2">
                <button onClick={handleNewLore} className="flex items-center gap-1 bg-[var(--atelier-copper)] text-white px-3 py-1 rounded text-sm hover:brightness-110"><Plus size={14}/> Add Entry</button>
                        </div>
                        {fragmentLore.length > 0 && (
                            <details className="mb-4 group">
                                <summary className="flex items-center gap-2 cursor-pointer p-2 rounded-md hover:bg-gray-800/50 font-semibold text-lg text-[var(--atelier-copper)]">
                                     <ChevronDown className="group-open:rotate-0 -rotate-90 transition-transform"/>
                                     From Fragments ({fragmentLore.length})
                                </summary>
                                 <div className="pl-6 pt-2 space-y-1">
                                    {fragmentLore.map(item => (
                                        <div key={item.id} onClick={() => setEditingItem(item)} className="flex items-center p-2 rounded-md hover:bg-gray-800/50 group cursor-pointer">
                                             <MessageSquare className="h-4 w-4 mr-2 text-gray-400"/>
                                             <span className="flex-grow truncate">{item.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        )}
                        {loreTree.length > 0 ? (
                            loreTree.map(node => <LoreTreeItem key={node.id} node={node} level={0} onSelect={setEditingItem} />)
                        ) : fragmentLore.length === 0 && (
                            <p className="text-gray-500 text-center py-8">No lore entries found.</p>
                        )}
                    </div>
                )}

                {activeTab === 'manuscripts' && (
                    <div className="space-y-4">
                        {manuscripts.length > 0 ? manuscripts.map(manu => (
                            <div key={manu.id} className="bg-gray-800/50 border border-gray-700 p-4 rounded-lg">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="text-xl font-bold text-white">{manu.title}</h3>
                                        <p className="text-xs text-gray-400">{manu.chapters.length} Chapters • Last updated {new Date(manu.updatedAt).toLocaleDateString()}</p>
                                    </div>
                                    <button onClick={() => handleNavigate('/scribe/manuscripts')} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 px-3 py-1.5 rounded text-sm text-white">
                                        <Book size={14}/> Open in Scribe
                                    </button>
                                </div>
                                <div className="space-y-2 pl-4 border-l-2 border-gray-700">
                                    {manu.chapters.map((chap, i) => (
                                        <div key={chap.id} className="flex items-center gap-2 text-sm text-gray-300">
                                            <span className="text-gray-500 font-mono">{i + 1}.</span>
                                            <span className="font-medium">{chap.title}</span>
                                            <span className="text-xs text-gray-500">({(chap.sections || []).length} scenes)</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )) : <p className="text-gray-500 text-center py-8">No manuscripts created yet.</p>}
                    </div>
                )}

                {activeTab === 'plots' && (
                    <div className="space-y-4">
                        {plots.length > 0 ? plots.map(plot => (
                            <div key={plot.id} className="bg-gray-800/50 border border-gray-700 p-4 rounded-lg flex justify-between items-center">
                                <div>
                                    <h3 className="font-bold text-white flex items-center gap-2"><GitBranch size={18} className="text-[var(--atelier-copper)]"/> {plot.name}</h3>
                                    <p className="text-xs text-gray-400 mt-1">Root: {plot.root.text.substring(0, 60)}...</p>
                                </div>
                                <button onClick={() => handleNavigate('/scribe/plots')} className="bg-gray-700 hover:bg-gray-600 px-3 py-1.5 rounded text-sm text-white">
                                    View in Plot Weaver
                                </button>
                            </div>
                        )) : <p className="text-gray-500 text-center py-8">No plot threads created yet.</p>}
                    </div>
                )}

                {activeTab === 'assets' && (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                         <div className="aspect-square bg-gray-800 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[var(--atelier-copper)] hover:text-white text-gray-400 transition-colors" onClick={() => handleNavigate('/forge')}>
                            <Wand2 size={24} className="mb-2"/>
                            <span className="text-xs font-semibold">Create New</span>
                        </div>
                        {assets.map(asset => (
                            <div key={asset.id} className="relative group aspect-square bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
                                <img src={asset.base64.startsWith('http') ? asset.base64 : `data:image/png;base64,${asset.base64}`} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                                    <p className="text-xs text-white truncate w-full">{asset.promptConfig.prompt}</p>
                                </div>
                            </div>
                        ))}
                        {assets.length === 0 && (
                             <div className="col-span-full text-center text-gray-500 py-8">No assets generated yet.</div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Codex;

