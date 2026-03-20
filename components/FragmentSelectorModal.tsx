
import React, { useState, useEffect, useMemo } from 'react';
import { dbService } from '../services/dbService';
import { useProject } from '../hooks/useProject';
import { Fragment, FragmentGroup } from '../types';
import { X, Search, FileText, Layout, Loader2 } from 'lucide-react';

interface FragmentSelectorModalProps {
    onClose: () => void;
    onSelect: (content: string) => void;
}

const FragmentSelectorModal: React.FC<FragmentSelectorModalProps> = ({ onClose, onSelect }) => {
    const { currentProject } = useProject();
    const [fragments, setFragments] = useState<Fragment[]>([]);
    const [groups, setGroups] = useState<FragmentGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (currentProject) {
            setLoading(true);
            dbService.getFragments(currentProject.id).then(data => {
                // Only show non-archived text notes
                setFragments(data.notes.filter(n => !n.isArchived && n.type === 'note'));
                setGroups(data.groups.filter(g => !g.isArchived));
                setLoading(false);
            });
        }
    }, [currentProject]);

    const filteredItems = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase();
        const notes = fragments.filter(n => 
            n.title.toLowerCase().includes(lowerSearch) || 
            n.content.toLowerCase().includes(lowerSearch)
        );
        
        // Also include groups if search matches, or just list them to show their children
        return { notes };
    }, [fragments, searchTerm]);

    const handleSelect = (content: string) => {
        onSelect(content);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800/50 rounded-t-xl">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Layout className="text-[#8c78fa]" /> Import from Fragments
                    </h2>
                    <button onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </header>

                <div className="p-4 border-b border-gray-800">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Search fragments..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-600 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8c78fa] text-white"
                        />
                    </div>
                </div>

                <div className="flex-grow overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-8"><Loader2 className="animate-spin text-[#8c78fa]" /></div>
                    ) : filteredItems.notes.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">No matching text fragments found.</p>
                    ) : (
                        filteredItems.notes.map(note => (
                            <button 
                                key={note.id} 
                                onClick={() => handleSelect(note.content)}
                                className="w-full text-left p-3 rounded-lg bg-gray-800/50 border border-gray-700 hover:border-[#8c78fa] hover:bg-gray-800 transition-all group"
                            >
                                <div className="flex justify-between items-center mb-1">
                                    <span className="font-semibold text-gray-200 flex items-center gap-2">
                                        <FileText size={14} className="text-gray-500 group-hover:text-[#8c78fa]" />
                                        {note.title}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                        {note.content.split(' ').length} words
                                    </span>
                                </div>
                                <p className="text-xs text-gray-400 line-clamp-2 pl-6">
                                    {note.content || "No content..."}
                                </p>
                            </button>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default FragmentSelectorModal;
