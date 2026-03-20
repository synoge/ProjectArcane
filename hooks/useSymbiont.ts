import { useContext } from 'react';
import { SymbiontContext } from '../context/SymbiontContext';

export const useSymbiont = () => {
  const context = useContext(SymbiontContext);
  if (context === undefined) {
    throw new Error('useSymbiont must be used within a SymbiontProvider');
  }
  return context;
};