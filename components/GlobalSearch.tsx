import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { dbService } from '../services/dbService';
import { useProject } from '../hooks/useProject';
import { SearchResult } from '../types';
import { Search, X } from 'lucide-react';
import { useDebounce } from '../utils/helpers';

const GlobalSearch: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const { currentProject } = useProject();
    const navigate = useNavigate();
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const searchRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (debouncedSearchTerm && currentProject) {
            setIsLoading(true);
            dbService.searchAll(currentProject.id, debouncedSearchTerm).then(res => {
                setResults(res);
                setIsLoading(false);
                setIsOpen(true);
            });
        } else {
            setResults([]);
            setIsOpen(false);
        }
    }, [debouncedSearchTerm, currentProject]);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (result: SearchResult) => {
        // This is a simplification. A more robust solution might use a map of types to paths.
        if (result.type === 'Lore') {
            navigate(`/codex`); // Navigate to codex, which will handle displaying the item
        } else if (result.type === 'Asset') {
            navigate(`/forge`);
        } else {
            navigate(result.path);
        }
        setSearchTerm('');
        setIsOpen(false);
    };

    return (
        <div className="relative" ref={searchRef}>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search project..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    onFocus={() => { if(results.length > 0) setIsOpen(true); }}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-10 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {searchTerm && (
                    <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2">
                        <X className="h-4 w-4 text-gray-400 hover:text-white" />
                    </button>
                )}
            </div>
            {isOpen && (
                <div className="absolute top-full mt-2 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-10 max-h-80 overflow-y-auto">
                    {isLoading && <div className="p-3 text-sm text-gray-400">Searching...</div>}
                    {!isLoading && results.length === 0 && debouncedSearchTerm && <div className="p-3 text-sm text-gray-400">No results found.</div>}
                    {!isLoading && results.length > 0 && (
                        <ul>
                            {results.map(result => (
                                <li key={result.id}
                                    onClick={() => handleSelect(result)}
                                    className="px-4 py-2 hover:bg-indigo-600 cursor-pointer"
                                >
                                    <p className="font-semibold text-white truncate">{result.name}</p>
                                    <p className="text-xs text-gray-400">{result.type}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};

export default GlobalSearch;
