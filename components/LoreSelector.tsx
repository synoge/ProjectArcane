

import React, { useState } from 'react';
import { LoreEntity } from '../types';
import { Icon } from './Icon';

interface LoreSelectorProps {
  allLore: LoreEntity[];
  onClose: () => void;
  onSelect: (selected: LoreEntity[]) => void;
  initiallySelected: LoreEntity[];
}

const LoreList: React.FC<{title: string, items: LoreEntity[], selectedIds: Set<string>, onToggle: (item: LoreEntity) => void}> = ({ title, items, selectedIds, onToggle }) => (
    <div>
        <h3 className="text-lg font-semibold text-purple-400 mb-2">{title}</h3>
        <ul className="space-y-2">
            {items.map(item => (
                <li key={item.id}>
                    <label className="flex items-center p-2 rounded-md hover:bg-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={selectedIds.has(item.id)}
                            onChange={() => onToggle(item)}
                            className="h-4 w-4 rounded bg-gray-700 border-gray-500 text-purple-500 focus:ring-purple-600"
                        />
                        <span className="ml-3 text-gray-300">{item.name}</span>
                    </label>
                </li>
            ))}
        </ul>
    </div>
);


const LoreSelector: React.FC<LoreSelectorProps> = ({ allLore, onClose, onSelect, initiallySelected }) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initiallySelected.map(e => e.id)));
  
  const CHARACTERS = allLore.filter(e => e.doc_type === 'Character');
  const FACTIONS = allLore.filter(e => e.doc_type === 'Faction');
  const LOCATIONS = allLore.filter(e => e.doc_type === 'Location');

  const handleToggle = (item: LoreEntity) => {
    const newIds = new Set(selectedIds);
    if (newIds.has(item.id)) {
      newIds.delete(item.id);
    } else {
      newIds.add(item.id);
    }
    setSelectedIds(newIds);
  };
  
  const handleConfirm = () => {
    const selectedItems = allLore.filter(item => selectedIds.has(item.id));
    onSelect(selectedItems);
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="flex justify-between items-center p-4 border-b border-gray-700">
            <h2 className="text-xl font-bold text-white">Select Lore to Include</h2>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
                <Icon name="x" className="h-6 w-6 text-gray-400"/>
            </button>
        </header>
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            <LoreList title="Characters" items={CHARACTERS} selectedIds={selectedIds} onToggle={handleToggle} />
            <LoreList title="Factions" items={FACTIONS} selectedIds={selectedIds} onToggle={handleToggle} />
            <LoreList title="Locations" items={LOCATIONS} selectedIds={selectedIds} onToggle={handleToggle} />
        </div>
        <footer className="p-4 border-t border-gray-700 mt-auto flex justify-end">
            <button 
                onClick={handleConfirm}
                className="bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity"
            >
                Add to Prompt ({selectedIds.size})
            </button>
        </footer>
      </div>
    </div>
  );
};

export default LoreSelector;
