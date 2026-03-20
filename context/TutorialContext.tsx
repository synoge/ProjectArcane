import React, { createContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { TutorialStep } from '../types';

const TUTORIAL_STORAGE_KEY = 'chimera-tutorial-state';

const tutorialSteps: TutorialStep[] = [
  { elementId: 'dashboard-header', title: 'Welcome to Archivane!', content: 'Studio is the command room for your project. Let\'s start by looking at your world lore.', action: 'navigate', actionDetail: '/codex' },
  { elementId: 'codex-content', title: 'The Codex', content: 'Here is your Codex, the single source of truth for your world. We\'ve added some template entries to get you started.', action: 'navigate', actionDetail: '/forge' },
  { elementId: 'asset-settings-panel', title: 'Figments', content: 'This is Figments, where you generate visuals and references. Let\'s create a portrait for the protagonist.', action: 'click', actionDetail: 'asset-generate-button' },
  { elementId: 'asset-library', title: 'Your First Asset', content: 'Great! Your generated asset now appears in your library. All assets you create are saved here. Now, let\'s write a scene.', action: 'navigate', actionDetail: '/scribe', waitFor: 'asset-generation' },
  { elementId: 'scribe-scene-editor', title: 'The Scribe', content: 'This is The Scribe, your AI-assisted writing desk. Try writing a short opening paragraph for your story.', action: 'type', actionDetail: 'The ' },
  { elementId: 'scribe-copilot-input', title: 'Muse', content: 'Now ask Muse a question about your world, like "Who is the antagonist?". The assistant reads from your Codex.', action: 'query' },
  { elementId: 'sidebar-web-of-intrigue', title: 'Web of Intrigue', content: 'Let\'s see how your world is connected. Click on the "Web of Intrigue" to visualize the relationships between your lore.', action: 'navigate', actionDetail: '/oracle/web' },
  { elementId: 'web-of-intrigue-generate', title: 'Analyze Relationships', content: 'Click this button to have the AI analyze your lore and build a relationship graph.', action: 'click' },
  { elementId: 'web-of-intrigue-graph', title: 'Your World\'s Web', content: 'Here you can see the connections. This concludes the tour. Explore the Observatory for the advanced tool wing.', action: 'click' },
];

interface TutorialContextType {
  isTutorialActive: boolean;
  currentStep: number;
  steps: TutorialStep[];
  startTutorial: () => void;
  advanceTutorial: () => void;
  endTutorial: () => void;
  getTutorialStateFor: (id: string) => { isActive: boolean; isAction: boolean; };
}

export const TutorialContext = createContext<TutorialContextType | undefined>(undefined);

export const TutorialProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isTutorialActive, setIsTutorialActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    try {
      const savedState = localStorage.getItem(TUTORIAL_STORAGE_KEY);
      if (savedState) {
        const { active, step } = JSON.parse(savedState);
        setIsTutorialActive(active);
        setCurrentStep(step);
      }
    } catch (e) {
      console.error("Failed to load tutorial state from localStorage", e);
    }
  }, []);

  const saveState = (active: boolean, step: number) => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify({ active, step }));
    } catch(e) {
      console.error("Failed to save tutorial state to localStorage", e);
    }
  };

  const startTutorial = useCallback(() => {
    setIsTutorialActive(true);
    setCurrentStep(0);
    saveState(true, 0);
  }, []);

  const advanceTutorial = useCallback(() => {
    if (currentStep < tutorialSteps.length - 1) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      saveState(true, nextStep);
    } else {
      endTutorial();
    }
  }, [currentStep]);

  const endTutorial = useCallback(() => {
    setIsTutorialActive(false);
    setCurrentStep(0);
    saveState(false, 0);
  }, []);

  const getTutorialStateFor = (id: string) => {
      if (!isTutorialActive) return { isActive: false, isAction: false };
      const step = tutorialSteps[currentStep];
      const isActive = step.elementId === id;
      const isAction = step.actionDetail === id;
      return { isActive, isAction };
  };

  const value = {
    isTutorialActive,
    currentStep,
    steps: tutorialSteps,
    startTutorial,
    advanceTutorial,
    endTutorial,
    getTutorialStateFor,
  };

  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
};
