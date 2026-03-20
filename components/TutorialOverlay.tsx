import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTutorial } from '../hooks/useTutorial';
import { X, ArrowRight } from 'lucide-react';

const TutorialOverlay: React.FC = () => {
  const { isTutorialActive, currentStep, steps, advanceTutorial, endTutorial } = useTutorial();
  const [highlightBox, setHighlightBox] = useState<DOMRect | null>(null);
  const navigate = useNavigate();
  const step = steps[currentStep];

  useEffect(() => {
    if (!isTutorialActive || !step) return;

    if (step.action === 'navigate') {
      navigate(step.actionDetail!);
    }

    const findElement = () => {
      const element = document.querySelector(`[data-tutorial-id="${step.elementId}"]`);
      if (element) {
        setHighlightBox(element.getBoundingClientRect());
      } else {
        // Retry if the element isn't available yet (e.g., after navigation)
        setTimeout(findElement, 100);
      }
    };
    
    // Delay slightly to allow page to render after navigation
    const timeoutId = setTimeout(findElement, 150);

    const handleResize = () => findElement();
    window.addEventListener('resize', handleResize);
    
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
    };

  }, [currentStep, isTutorialActive, navigate, step]);

  // Effect to handle click actions
  useEffect(() => {
    if (!isTutorialActive || !step || step.action !== 'click' || !step.actionDetail) return;

    const element = document.querySelector(`[data-tutorial-id="${step.actionDetail}"]`);
    if (!element) {
      console.warn(`Tutorial element not found: ${step.actionDetail}`);
      return;
    }

    const listener = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      advanceTutorial();
    };

    element.addEventListener('click', listener);

    return () => {
      element.removeEventListener('click', listener);
    };
  }, [currentStep, isTutorialActive, step, advanceTutorial]);

  if (!isTutorialActive || !step || !highlightBox) {
    return null;
  }

  const popoverStyle: React.CSSProperties = {};
  if (highlightBox.bottom + 10 > window.innerHeight - 200) {
      popoverStyle.bottom = `${window.innerHeight - highlightBox.top + 10}px`;
  } else {
      popoverStyle.top = `${highlightBox.bottom + 10}px`;
  }
  popoverStyle.left = `${highlightBox.left}px`;
  
  return (
    <div className="fixed inset-0 z-[100]">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60"
        style={{
          clipPath: `path('M0,0 H${window.innerWidth} V${window.innerHeight} H0Z M${highlightBox.left - 4},${highlightBox.top - 4} V${highlightBox.bottom + 4} H${highlightBox.right + 4} V${highlightBox.top - 4}Z')`,
        }}
      ></div>

      {/* Highlight border */}
      <div
        className="fixed border-2 border-[#8c78fa] rounded-lg shadow-2xl pointer-events-none"
        style={{
          left: highlightBox.left - 4,
          top: highlightBox.top - 4,
          width: highlightBox.width + 8,
          height: highlightBox.height + 8,
          transition: 'all 0.3s ease-in-out'
        }}
      ></div>

      {/* Popover */}
      <div
        className="fixed w-80 bg-gray-800 text-white rounded-lg shadow-lg p-4 border border-gray-600 transition-all duration-300"
        style={popoverStyle}
      >
        <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-bold text-[#a08ffa]">{step.title}</h3>
            <span className="text-xs text-gray-400">{currentStep + 1} / {steps.length}</span>
        </div>
        <p className="text-sm text-gray-300 mb-4">{step.content}</p>
        <div className="flex justify-between items-center">
            <button onClick={endTutorial} className="text-xs text-gray-400 hover:text-white flex items-center gap-1">
                <X size={14}/>
                End Tour
            </button>
            {step.action !== 'click' && step.action !== 'type' && step.action !== 'query' && !step.waitFor && (
                 <button onClick={advanceTutorial} className="text-sm bg-[#573dfa] px-3 py-1 rounded-md hover:bg-[#4a2ff7] flex items-center gap-1">
                    Next <ArrowRight size={16} />
                 </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default TutorialOverlay;