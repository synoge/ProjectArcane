


import React, { useEffect, useState } from 'react';
import { useSymbiont } from '../hooks/useSymbiont';
import { Sparkles, X } from 'lucide-react';

const InspirationToast: React.FC = () => {
  const { inspirationSpark, clearInspirationSpark } = useSymbiont();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (inspirationSpark) {
      setIsVisible(true);
      const timer = setTimeout(() => {
        handleClose();
      }, 10000); // Auto-dismiss after 10 seconds
      return () => clearTimeout(timer);
    }
  }, [inspirationSpark]);

  const handleClose = () => {
    setIsVisible(false);
    // Allow animation to finish before clearing the data
    setTimeout(() => {
      clearInspirationSpark();
    }, 300);
  };

  if (!inspirationSpark) {
    return null;
  }

  return (
    <div
      className={`fixed top-5 left-1/2 z-50 w-full max-w-md -translate-x-1/2 rounded-2xl border border-[var(--atelier-copper)]/30 bg-[var(--bg-panel)] p-4 shadow-2xl transition-all duration-300 ease-out
        ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-5'}`}
    >
      <div className="flex items-start">
        <div className="flex-shrink-0 pt-0.5">
          <Sparkles className="h-6 w-6 text-[var(--atelier-copper)]" />
        </div>
        <div className="ml-3 flex-1">
          <p className="text-sm font-semibold text-white">Muse Spark</p>
          <p className="mt-1 text-sm text-gray-300">{inspirationSpark}</p>
        </div>
        <div className="ml-4 flex-shrink-0 flex">
          <button
            onClick={handleClose}
            className="inline-flex rounded-md p-1 text-gray-400 hover:text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--atelier-copper)] focus:ring-offset-gray-800"
          >
            <span className="sr-only">Close</span>
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default InspirationToast;
