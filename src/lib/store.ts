import { useSyncExternalStore } from "react";

/** Small reactive wrapper over localStorage. Falls back to memory when storage is blocked. */
const subs = new Set<() => void>();
const memory = new Map<string, string>();
const cache = new Map<string, { raw: string | null; val: unknown }>();
const PRE = "bz_";

export const K = {
  theme: "theme",
  muted: "muted",
  consent: "consent",
  coins: "coins",
  recent: "recent",
  favs: "favs",
  best: (slug: string) => `best_${slug}`,
  skin: (slug: string) => `skin_${slug}`,
  owned: (slug: string) => `owned_${slug}`,
  stars: (slug: string) => `stars_${slug}`,
};

function raw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PRE + key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
/** Anything unreadable or of the wrong type counts as missing. */
export function read<T>(key: string, fallback: T): T {
  const r = raw(key);
  let hit = cache.get(key);
  if (!hit || hit.raw !== r) {
    let val: unknown;
    try {
      val = r === null ? undefined : JSON.parse(r);
    } catch {
      val = undefined;
    }
    hit = { raw: r, val };
    cache.set(key, hit);
  }
  const v = hit.val;
  if (v === undefined || v === null || typeof v !== typeof fallback || Array.isArray(v) !== Array.isArray(fallback)) return fallback;
  return v as T;
}
export function write(key: string, val: unknown) {
  const s = JSON.stringify(val);
  memory.set(key, s);
  try {
    window.localStorage.setItem(PRE + key, s);
  } catch {
    // Private mode or full storage: memory still has it for this visit.
  }
  subs.forEach((f) => f());
}
function subscribe(fn: () => void) {
  subs.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    subs.delete(fn);
    window.removeEventListener("storage", fn);
  };
}
/** `fallback` must be a stable reference (a primitive or a module constant). */
export function useStored<T>(key: string, fallback: T): T {
  return useSyncExternalStore(subscribe, () => read(key, fallback), () => fallback);
}
const never = () => () => {};
/** False while rendering on the server and hydrating, true afterwards. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);

export const NONE: string[] = [];
export const NO_STARS: number[] = [];

export function addRecent(slug: string) {
  write(K.recent, [slug, ...read(K.recent, NONE).filter((s) => s !== slug)].slice(0, 12));
}
export function toggleFav(slug: string) {
  const f = read(K.favs, NONE);
  write(K.favs, f.includes(slug) ? f.filter((s) => s !== slug) : [slug, ...f]);
}
