import React, { useState } from 'react';
import { Asset } from '../types';
import { X, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface AssetSelectorModalProps {
  allAssets: Asset[];
  onClose: () => void;
  onConfirm: (selectedIds: string[]) => void;
  initiallySelectedIds: string[];
}

const AssetGridItem: React.FC<{
    asset: Asset;
    isSelected: boolean;
    onToggle: (id: string) => void;
}> = ({ asset, isSelected, onToggle }) => (
    <div
        onClick={() => onToggle(asset.id)}
        className="relative aspect-square bg-gray-700 rounded-md cursor-pointer group"
    >
        <img src={`data:image/png;base64,${asset.base64}`} alt={asset.promptConfig.prompt} className="w-full h-full object-cover rounded-md" />
        {isSelected && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <Check size={48} className="text-green-400" />
            </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-black/50 p-1 text-xs text-white truncate opacity-0 group-hover:opacity-100 transition-opacity">
            {asset.promptConfig.prompt}
        </div>
    </div>
);


const AssetSelectorModal: React.FC<AssetSelectorModalProps> = ({ allAssets, onClose, onConfirm, initiallySelectedIds }) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initiallySelectedIds));
  const navigate = useNavigate();
  
  const handleToggle = (id: string) => {
    const newIds = new Set(selectedIds);
    if (newIds.has(id)) {
      newIds.delete(id);
    } else {
      newIds.add(id);
    }
    setSelectedIds(newIds);
  };
  
  const handleConfirm = () => {
    onConfirm(Array.from(selectedIds));
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="flex justify-between items-center p-4 border-b border-gray-700">
            <h2 className="text-xl font-bold text-white">Select Assets to Link</h2>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
                <X className="h-6 w-6 text-gray-400"/>
            </button>
        </header>
        <div className="p-6 overflow-y-auto grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
           {allAssets.map(asset => (
                <AssetGridItem
                    key={asset.id}
                    asset={asset}
                    isSelected={selectedIds.has(asset.id)}
                    onToggle={handleToggle}
                />
           ))}
           {allAssets.length === 0 && (
                <div className="col-span-full text-center text-gray-500 py-16">
                    <p>No assets found in this project.</p>
                    <p className="text-sm">Generate some in Figments first.</p>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            navigate('/forge');
                        }}
                        className="mt-4 rounded-2xl bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
                    >
                        Open Figments
                    </button>
                </div>
           )}
        </div>
        <footer className="p-4 border-t border-gray-700 mt-auto flex justify-end">
            <button 
                onClick={handleConfirm}
                className="bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity"
            >
                Confirm Links ({selectedIds.size})
            </button>
        </footer>
      </div>
    </div>
  );
};

export default AssetSelectorModal;
