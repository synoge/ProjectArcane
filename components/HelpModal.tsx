import React, { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { dbService } from '../services/dbService';
import { HelpContentData } from '../types';

interface HelpModalProps {
  contentKey: string;
  onClose: () => void;
}

const HelpModal: React.FC<HelpModalProps> = ({ contentKey, onClose }) => {
  const [content, setContent] = useState<HelpContentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    dbService.getHelpContent(contentKey)
      .then(data => {
        setContent(data);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [contentKey]);

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="flex justify-between items-center p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold text-white">{content?.title || 'Help'}</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
            <X className="h-6 w-6 text-gray-400" />
          </button>
        </header>
        <div className="p-6 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center items-center h-32">
              <Loader2 className="animate-spin h-8 w-8 text-indigo-400" />
            </div>
          ) : content ? (
            <div
              className="prose prose-invert prose-sm max-w-none text-gray-300 space-y-3"
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          ) : (
            <p>Could not find help content for '{contentKey}'.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default HelpModal;