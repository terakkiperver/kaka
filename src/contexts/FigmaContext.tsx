import React, { createContext, useContext } from 'react';

interface FigmaContextType {
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  sync: (force?: boolean) => Promise<void>;
}

const FigmaContext = createContext<FigmaContextType | null>(null);

export function FigmaProvider({ children }: { children: React.ReactNode }) {
  return <FigmaContext.Provider value={null}>{children}</FigmaContext.Provider>;
}

export function useFigma() {
  return useContext(FigmaContext);
}
