import React, { useState, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { Asset, AdminAsset, PublicAssetCollection, PublicAsset } from '../types';
import { Icon } from './Icon';

const AssetCard: React.FC<{ name: string; url: string }> = ({ name, url }) => {
    const handleDragStart = (e: React.DragEvent) => {
        e.dataTransfer.setData('asset-src', url);
        e.dataTransfer.setData('asset-name', name);
    };

    return (
        <div 
            draggable
            onDragStart={handleDragStart}
            className="w-full aspect-square bg-gray-700/50 rounded-md p-1 cursor-grab active:cursor-grabbing"
            title={name}
        >
            <img src={url} alt={name} className="w-full h-full object-contain pointer-events-none" />
        </div>
    );
};

const MapAssetLibrary: React.FC = () => {
    const { currentProject } = useProject();
    const [projectAssets, setProjectAssets] = useState<Asset[]>([]);
    const [publicAssets, setPublicAssets] = useState<PublicAssetCollection[]>([]);
    const [adminAssets, setAdminAssets] = useState<AdminAsset[]>([]);
    const [activeTab, setActiveTab] = useState<'project' | 'public' | 'admin'>('public');

    useEffect(() => {
        if (currentProject) {
            dbService.getAssetsForProject(currentProject.id).then(assets => {
                const imageAssets = assets.filter(a => a.promptConfig.assetType !== 'soundscape' && a.promptConfig.assetType !== 'animation');
                setProjectAssets(imageAssets);
            });
        }
        dbService.getPublicAssets().then(setPublicAssets);
        dbService.getAdminAssets().then(setAdminAssets);
    }, [currentProject]);
    
    return (
        <div className="w-64 bg-gray-800/80 border-r border-gray-700/50 flex flex-col">
            <div className="p-2 border-b border-gray-700/50">
                <div className="flex bg-gray-700/50 p-1 rounded-md">
                    <button onClick={() => setActiveTab('project')} className={`w-1/3 text-sm py-1 rounded-md flex items-center justify-center gap-2 ${activeTab === 'project' ? 'bg-[var(--color-primary)]' : ''}`}>
                       <Icon name="imageIcon" size={14} /> Project
                    </button>
                    <button onClick={() => setActiveTab('public')} className={`w-1/3 text-sm py-1 rounded-md flex items-center justify-center gap-2 ${activeTab === 'public' ? 'bg-[var(--color-primary)]' : ''}`}>
                       <Icon name="globe" size={14} /> Public
                    </button>
                     <button onClick={() => setActiveTab('admin')} className={`w-1/3 text-sm py-1 rounded-md flex items-center justify-center gap-2 ${activeTab === 'admin' ? 'bg-[var(--color-primary)]' : ''}`}>
                       <Icon name="userCircle" size={14} /> Admin
                    </button>
                </div>
            </div>
            <div className="flex-grow overflow-y-auto p-2">
                {activeTab === 'project' && (
                    <div className="grid grid-cols-2 gap-2">
                        {projectAssets.map(asset => (
                            <AssetCard key={asset.id} name={asset.promptConfig.prompt} url={`data:image/png;base64,${asset.base64}`} />
                        ))}
                    </div>
                )}
                {activeTab === 'public' && (
                    <div className="space-y-4">
                        {publicAssets.map(({ theme, categories }) => (
                            <div key={theme}>
                                <h3 className="font-bold text-[var(--color-primary)] mb-2">{theme}</h3>
                                {Object.entries(categories).map(([category, items]) => (
                                    <div key={category}>
                                        <h4 className="text-sm text-gray-400 font-semibold my-1">{category}</h4>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(items as PublicAsset[] || []).map(item => (
                                                <AssetCard key={item.name} name={item.name} url={item.url} />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                )}
                 {activeTab === 'admin' && (
                    <div className="grid grid-cols-2 gap-2">
                        {adminAssets.map(asset => (
                            <AssetCard key={asset.id} name={asset.name} url={asset.base64} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MapAssetLibrary;