export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
}

export interface NeonDriftSave {
  orbs: number;
  unlockedSkins: string[];
  selectedSkin: string;
  bestDriftCombo: number;
  totalRuns: number;
}

const KEYS = {
  HIGH_SCORE_PREFIX: "af_highscore_",
  THEME: "af_theme",
  MUTED: "af_muted",
  COOKIE_CONSENT: "af_cookie_consent",
  NEON_DRIFT_SAVE: "af_neon_drift_save",
  NOTIFY_PREFIX: "af_notify_",
} as const;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getHighScore(slug: string): number {
  if (!isBrowser()) return 0;
  try {
    const raw = window.localStorage.getItem(KEYS.HIGH_SCORE_PREFIX + slug);
    const val = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function setHighScore(slug: string, score: number): boolean {
  if (!isBrowser()) return false;
  try {
    const safeScore = Math.max(0, Math.floor(score));
    const current = getHighScore(slug);
    if (safeScore > current) {
      window.localStorage.setItem(KEYS.HIGH_SCORE_PREFIX + slug, String(safeScore));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getStoredTheme(): "dark" | "light" {
  if (!isBrowser()) return "dark";
  try {
    const val = window.localStorage.getItem(KEYS.THEME);
    return val === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function setStoredTheme(theme: "dark" | "light"): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // ignore quota/private mode errors
  }
}

export function getStoredMuted(): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(KEYS.MUTED) === "true";
  } catch {
    return false;
  }
}

export function setStoredMuted(muted: boolean): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.MUTED, String(muted));
  } catch {
    // ignore
  }
}

export function getCookiePreferences(): CookiePreferences | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.COOKIE_CONSENT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookiePreferences;
    if (typeof parsed.analytics !== "boolean" || typeof parsed.advertising !== "boolean") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setCookiePreferences(prefs: Omit<CookiePreferences, "essential" | "updatedAt">): CookiePreferences {
  const full: CookiePreferences = {
    essential: true,
    analytics: prefs.analytics,
    advertising: prefs.advertising,
    updatedAt: new Date().toISOString(),
  };
  if (isBrowser()) {
    try {
      window.localStorage.setItem(KEYS.COOKIE_CONSENT, JSON.stringify(full));
    } catch {
      // ignore
    }
  }
  return full;
}

const DEFAULT_NEON_SAVE: NeonDriftSave = {
  orbs: 0,
  unlockedSkins: ["apex-cyber"],
  selectedSkin: "apex-cyber",
  bestDriftCombo: 0,
  totalRuns: 0,
};

export function getNeonDriftSave(): NeonDriftSave {
  if (!isBrowser()) return DEFAULT_NEON_SAVE;
  try {
    const raw = window.localStorage.getItem(KEYS.NEON_DRIFT_SAVE);
    if (!raw) return DEFAULT_NEON_SAVE;
    const parsed = JSON.parse(raw) as Partial<NeonDriftSave>;
    const unlocked = Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
      ? Array.from(new Set(["apex-cyber", ...parsed.unlockedSkins]))
      : ["apex-cyber"];
    return {
      orbs: typeof parsed.orbs === "number" && parsed.orbs >= 0 ? Math.floor(parsed.orbs) : 0,
      unlockedSkins: unlocked,
      selectedSkin: typeof parsed.selectedSkin === "string" && unlocked.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : "apex-cyber",
      bestDriftCombo: typeof parsed.bestDriftCombo === "number" ? Math.max(0, parsed.bestDriftCombo) : 0,
      totalRuns: typeof parsed.totalRuns === "number" ? Math.max(0, parsed.totalRuns) : 0,
    };
  } catch {
    return DEFAULT_NEON_SAVE;
  }
}

export function setNeonDriftSave(save: NeonDriftSave): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.NEON_DRIFT_SAVE, JSON.stringify(save));
  } catch {
    // ignore
  }
}

export function getNotifyOptIn(slug: string): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(KEYS.NOTIFY_PREFIX + slug) === "true";
  } catch {
    return false;
  }
}

export function setNotifyOptIn(slug: string, optedIn: boolean): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.NOTIFY_PREFIX + slug, String(optedIn));
  } catch {
    // ignore
  }
}
