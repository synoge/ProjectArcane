import React from 'react';
import { DialogueScanResult } from '../types';
import { X, CheckCircle, AlertCircle, Wand2 } from 'lucide-react';

interface DialogueScanModalProps {
  result: DialogueScanResult;
  onClose: () => void;
  onAccept: (newText: string) => void;
}

const DialogueScanModal: React.FC<DialogueScanModalProps> = ({ result, onClose, onAccept }) => {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <header className="flex justify-between items-center p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            {result.is_in_character ? (
              <CheckCircle className="text-green-400" />
            ) : (
              <AlertCircle className="text-yellow-400" />
            )}
            Dialogue Authenticity Scan
          </h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
        </header>
        <div className="p-6 space-y-4">
          <div>
            <h3 className="font-semibold text-gray-300">Analysis Result:</h3>
            <p className={`mt-1 font-bold ${result.is_in_character ? 'text-green-300' : 'text-yellow-300'}`}>
              {result.is_in_character ? "This dialogue appears to be IN-CHARACTER." : "This dialogue may be OUT-OF-CHARACTER."}
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-300">AI's Reasoning:</h3>
            <p className="text-sm text-gray-400 mt-1 bg-gray-900/50 p-2 rounded-md">{result.reasoning}</p>
          </div>
          {!result.is_in_character && result.suggested_rewrite && (
            <div>
              <h3 className="font-semibold text-gray-300">Suggested Rewrite:</h3>
              <p className="text-sm text-indigo-300 mt-1 bg-gray-900/50 p-2 rounded-md italic">"{result.suggested_rewrite}"</p>
            </div>
          )}
        </div>
        {!result.is_in_character && result.suggested_rewrite && (
            <footer className="p-4 border-t border-gray-700 flex justify-end">
                <button
                    onClick={() => onAccept(result.suggested_rewrite)}
                    className="flex items-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500"
                >
                    <Wand2 className="h-5 w-5 mr-2" />
                    Accept Suggestion
                </button>
            </footer>
        )}
      </div>
    </div>
  );
};

export default DialogueScanModal;
