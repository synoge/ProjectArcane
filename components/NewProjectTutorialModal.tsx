import React from 'react';
import { BookOpen } from 'lucide-react';

interface NewProjectTutorialModalProps {
  onStart: () => void;
  onClose: () => void;
}

const NewProjectTutorialModal: React.FC<NewProjectTutorialModalProps> = ({ onStart, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-md text-center p-8">
        <BookOpen className="h-16 w-16 text-[var(--atelier-copper)] mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Welcome to Your New Project!</h2>
        <p className="text-gray-400 mb-6">
          Would you like a quick guided tour of how Studio, Codex, The Scribe, Fragments, and Figments fit together in Archivane?
        </p>
        <div className="flex justify-center gap-4">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500"
          >
            No, Thanks
          </button>
          <button
            onClick={onStart}
            className="px-6 py-2 bg-[var(--atelier-copper)] text-white font-semibold rounded-lg hover:brightness-110"
          >
            Start Tour
          </button>
        </div>
      </div>
    </div>
  );
};

export default NewProjectTutorialModal;
