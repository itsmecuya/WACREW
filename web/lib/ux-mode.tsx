"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

export type UxMode = "simple" | "advanced";

const STORAGE_KEY = "wacrew:ux-mode";

interface UxModeContextValue {
  mode: UxMode;
  setMode: (mode: UxMode) => void;
  toggleMode: () => void;
}

const UxModeContext = createContext<UxModeContextValue>({
  mode: "simple",
  setMode: () => undefined,
  toggleMode: () => undefined,
});

export function UxModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<UxMode>("simple");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "simple" || saved === "advanced") {
        setModeState(saved);
      }
    } catch {
      /* abaikan bila storage tidak tersedia */
    }
  }, []);

  const setMode = useCallback((next: UxMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* abaikan */
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === "simple" ? "advanced" : "simple");
  }, [mode, setMode]);

  return (
    <UxModeContext.Provider value={{ mode, setMode, toggleMode }}>
      {children}
    </UxModeContext.Provider>
  );
}

export function useUxMode() {
  return useContext(UxModeContext);
}
