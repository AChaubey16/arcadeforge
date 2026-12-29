"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { arcadeAudio } from "@/lib/audio";
import { getStoredTheme, setStoredTheme } from "@/lib/storage";

interface PortalContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  muted: boolean;
  toggleMute: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  openCookieModal: () => void;
  cookieModalRequested: boolean;
  clearCookieModalRequest: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [muted, setMuted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cookieModalRequested, setCookieModalRequested] = useState(false);

  useEffect(() => {
    const initialTheme = getStoredTheme();
    setTheme(initialTheme);
    document.documentElement.setAttribute("data-theme", initialTheme);

    setMuted(arcadeAudio.isMuted());
    const unsub = arcadeAudio.subscribe((nextMuted) => setMuted(nextMuted));
    return unsub;
  }, []);

  const toggleTheme = useCallback(() => {
    arcadeAudio.playClick();
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      setStoredTheme(next);
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    const next = arcadeAudio.toggleMute();
    if (!next) {
      arcadeAudio.playClick();
    }
    setMuted(next);
  }, []);

  const openCookieModal = useCallback(() => {
    setCookieModalRequested(true);
  }, []);

  const clearCookieModalRequest = useCallback(() => {
    setCookieModalRequested(false);
  }, []);

  return (
    <PortalContext.Provider
      value={{
        theme,
        toggleTheme,
        muted,
        toggleMute,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        openCookieModal,
        cookieModalRequested,
        clearCookieModalRequest,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal must be used within ThemeProvider");
  }
  return ctx;
}
