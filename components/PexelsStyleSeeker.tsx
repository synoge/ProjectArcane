import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/aiService';
import { Loader2, Search, X, ZoomIn } from 'lucide-react';
import { useDebounce } from '../utils/helpers';

const PEXELS_API_KEY_STORAGE = 'chimera-pexels-api-key';

interface PexelsPhoto {
    id: number;
    photographer: string;
    src: {
        medium: string;
        large: string;
    };
    alt: string;
}

interface PexelsStyleSeekerProps {
    prompt: string;
    selectedStyles: string[];
    onStyleToggle: (style: string) => void;
}

export const PexelsStyleSeeker: React.FC<PexelsStyleSeekerProps> = ({ prompt, selectedStyles, onStyleToggle }) => {
    const [apiKey, setApiKey] = useState('');
    const [manualQuery, setManualQuery] = useState('');
    const [photos, setPhotos] = useState<PexelsPhoto[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [expandedImage, setExpandedImage] = useState<string | null>(null);

    const debouncedManualQuery = useDebounce(manualQuery, 500);

    useEffect(() => {
        const savedKey = localStorage.getItem(PEXELS_API_KEY_STORAGE);
        if (savedKey) setApiKey(savedKey);
    }, []);

    const handleApiKeyChange = (key: string) => {
        setApiKey(key);
        localStorage.setItem(PEXELS_API_KEY_STORAGE, key);
    };

    const fetchPhotos = useCallback(async (query: string) => {
        if (!apiKey || !query) {
            setPhotos([]);
            return;
        }
        setIsLoading(true);
        setError('');
        try {
            const result = await api.assets.searchPexels(apiKey, query);
            setPhotos(result.photos);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to fetch styles.');
            setPhotos([]);
        } finally {
            setIsLoading(false);
        }
    }, [apiKey]);
    
    // Automatic search based on prompt
    useEffect(() => {
        if (manualQuery) return; // Don't auto-search if user is typing
        
        const autoSearch = async () => {
            try {
                const keywords = await api.assets.extractStyleKeywords(prompt);
                if (keywords) fetchPhotos(keywords);
            } catch (e) {
                // Fail silently on auto-search
                console.error("Failed to extract keywords for Pexels:", e);
            }
        };
        
        const debounceId = setTimeout(() => autoSearch(), 1000);
        return () => clearTimeout(debounceId);

    }, [prompt, fetchPhotos, manualQuery]);

    // Manual search
    useEffect(() => {
        if (debouncedManualQuery) {
            fetchPhotos(debouncedManualQuery);
        }
    }, [debouncedManualQuery, fetchPhotos]);


    if (!apiKey) {
        return (
            <div>
                <label>Pexels API Key</label>
                <input
                    type="password"
                    value={apiKey}
                    onChange={e => handleApiKeyChange(e.target.value)}
                    placeholder="Enter your Pexels API key"
                    className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">Get a free key from pexels.com. Your key is stored locally.</p>
            </div>
        );
    }
    
    return (
        <div>
            {expandedImage && (
                <div 
                    className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4"
                    onClick={() => setExpandedImage(null)}
                >
                    <img 
                        src={expandedImage}
                        alt="Expanded style" 
                        className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg"
                        onClick={e => e.stopPropagation()}
                    />
                     <button 
                        onClick={() => setExpandedImage(null)}
                        className="absolute top-4 right-4 text-white p-2 bg-black/50 rounded-full hover:bg-black"
                    >
                        <X size={32}/>
                    </button>
                </div>
            )}
            
            <div className="relative">
                <Search size={16} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    value={manualQuery}
                    onChange={e => setManualQuery(e.target.value)}
                    placeholder="Search styles..."
                    className="w-full bg-gray-800 border border-gray-600 rounded-md p-2 pl-8"
                />
            </div>
            {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
            
            <div className="mt-2 grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                {isLoading && <div className="col-span-3 flex justify-center items-center h-24"><Loader2 className="animate-spin" /></div>}
                {!isLoading && photos.length === 0 && <div className="col-span-3 text-center text-xs text-gray-500 py-4">No results. Try a different search.</div>}
                
                {photos.map(photo => (
                    <div 
                        key={photo.id} 
                        className={`relative aspect-square cursor-pointer group rounded-md overflow-hidden border-2 ${selectedStyles.includes(photo.photographer) ? 'border-indigo-400' : 'border-transparent'}`}
                        onClick={() => onStyleToggle(photo.photographer)}
                    >
                        <img src={photo.src.medium} alt={photo.alt} className="w-full h-full object-cover"/>
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1 text-white text-xs">
                             <button
                                onClick={(e) => { e.stopPropagation(); setExpandedImage(photo.src.large); }}
                                className="self-end p-1 bg-black/40 rounded-full"
                            >
                                <ZoomIn size={12} />
                            </button>
                            <p className="truncate bg-black/30 px-1 py-0.5 rounded-sm">by {photo.photographer}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

