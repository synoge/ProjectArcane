
import React, { useState, useEffect } from 'react';
import { icons } from '../icons';
import { Icon } from './Icon';
import { X, Search } from 'lucide-react';
import { dbService } from '../services/dbService';
import { AdminAsset } from '../types';

interface IconPickerProps {
    onSelect: (iconName: string) => void;
    onClose: () => void;
}

const IconPicker: React.FC<IconPickerProps> = ({ onSelect, onClose }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState<'system' | 'custom'>('system');
    const [customIcons, setCustomIcons] = useState<AdminAsset[]>([]);
    const iconList = Object.keys(icons);

    useEffect(() => {
        if (activeTab === 'custom') {
            dbService.getAdminAssets().then(assets => {
                setCustomIcons(assets.filter(a => a.base64.startsWith('data:image')));
            });
        }
    }, [activeTab]);

    const filteredIcons = activeTab === 'system' 
        ? iconList.filter(iconName => iconName.toLowerCase().includes(searchTerm.toLowerCase()))
        : customIcons.filter(asset => asset.name.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-md flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h3 className="text-lg font-bold text-white">Select Icon</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X size={16} /></button>
                </header>
                <div className="flex border-b border-gray-700">
                    <button 
                        className={`flex-1 py-2 text-sm font-medium ${activeTab === 'system' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700/50'}`}
                        onClick={() => setActiveTab('system')}
                    >
                        System Icons
                    </button>
                    <button 
                        className={`flex-1 py-2 text-sm font-medium ${activeTab === 'custom' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700/50'}`}
                        onClick={() => setActiveTab('custom')}
                    >
                        Custom Assets
                    </button>
                </div>
                <div className="p-4">
                    <div className="relative mb-4">
                        <input
                            type="text"
                            placeholder="Search icons..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    </div>
                    <div className="grid grid-cols-6 gap-2 overflow-y-auto max-h-64 p-2">
                        {activeTab === 'system' ? (
                            (filteredIcons as string[]).map(iconName => (
                                <button
                                    key={iconName}
                                    onClick={() => onSelect(iconName)}
                                    className="p-2 rounded-md hover:bg-gray-700 flex flex-col items-center justify-center gap-1"
                                    title={iconName}
                                >
                                    <Icon name={iconName as any} size={20} />
                                </button>
                            ))
                        ) : (
                            (filteredIcons as AdminAsset[]).map(asset => (
                                <button
                                    key={asset.id}
                                    onClick={() => onSelect(asset.base64)}
                                    className="p-2 rounded-md hover:bg-gray-700 flex flex-col items-center justify-center gap-1 aspect-square"
                                    title={asset.name}
                                >
                                    <img src={asset.base64} alt={asset.name} className="w-full h-full object-contain" />
                                </button>
                            ))
                        )}
                         {filteredIcons.length === 0 && <p className="col-span-full text-center text-gray-500 text-sm py-4">No icons found.</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default IconPicker;
