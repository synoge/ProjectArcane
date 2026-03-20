import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { DEFAULT_COMMAND_ITEMS } from '../services/brand';
import { CommandPaletteItem, SearchResult } from '../types';

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    onAction: (action: NonNullable<CommandPaletteItem['action']>) => void;
}

const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, onAction }) => {
    const navigate = useNavigate();
    const { currentProject } = useProject();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);

    useEffect(() => {
        if (!isOpen) {
            setQuery('');
            setResults([]);
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (!query.trim() || !currentProject) {
            setResults([]);
            return;
        }

        const timeout = window.setTimeout(() => {
            dbService.searchAll(currentProject.id, query.trim()).then(setResults).catch(() => setResults([]));
        }, 180);

        return () => window.clearTimeout(timeout);
    }, [query, currentProject]);

    const items = useMemo(() => {
        const normalized = query.trim().toLowerCase();
        const matchingCommands = DEFAULT_COMMAND_ITEMS.filter(item => {
            if (!normalized) {
                return true;
            }

            return item.label.toLowerCase().includes(normalized)
                || item.keywords.some(keyword => keyword.includes(normalized));
        });

        return [
            ...matchingCommands,
            ...results.map(result => ({
                id: `search-${result.type}-${result.id}`,
                label: result.name,
                route: result.type === 'Lore' ? '/codex' : result.type === 'Asset' ? '/forge' : result.path,
                keywords: [result.type.toLowerCase(), result.name.toLowerCase()],
                category: 'search' as const,
            })),
        ];
    }, [query, results]);

    const groupedItems = useMemo(() => {
        const order: CommandPaletteItem['category'][] = ['workspace', 'observatory', 'project', 'action', 'search'];
        return order
            .map(category => ({
                category,
                items: items.filter(item => item.category === category),
            }))
            .filter(group => group.items.length > 0);
    }, [items]);

    if (!isOpen) {
        return null;
    }

    const handleSelect = (item: CommandPaletteItem) => {
        if (item.action) {
            onAction(item.action);
            onClose();
            return;
        }

        if (item.route) {
            navigate(item.route);
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/70 px-4 pt-24" onClick={onClose}>
            <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-2xl" onClick={event => event.stopPropagation()}>
                <div className="flex items-center gap-3 border-b border-[var(--border-color)] px-5 py-4">
                    <Search className="h-5 w-5 text-[var(--text-muted)]" />
                    <input
                        autoFocus
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        placeholder="Search Archivane, jump to a workspace, or run an action"
                        className="w-full bg-transparent text-base text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)]"
                    />
                    <div className="rounded-md border border-[var(--border-color)] px-2 py-1 text-xs text-[var(--text-muted)]">
                        ESC
                    </div>
                </div>

                <div className="max-h-[60vh] overflow-y-auto p-2">
                    {groupedItems.map(group => (
                        <div key={group.category} className="mb-3">
                            <div className="px-4 py-2 text-[10px] uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                {group.category}
                            </div>
                            {group.items.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => handleSelect(item)}
                                    className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left transition-colors hover:bg-white/5"
                                >
                                    <div>
                                        <div className="font-medium text-[var(--text-main)]">{item.label}</div>
                                        <div className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">{item.category}</div>
                                    </div>
                                    {item.category === 'action' && <Sparkles className="h-4 w-4 text-[var(--atelier-copper)]" />}
                                </button>
                            ))}
                        </div>
                    ))}
                    {items.length === 0 && (
                        <div className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                            No matching workspace, tool, or entity.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CommandPalette;
