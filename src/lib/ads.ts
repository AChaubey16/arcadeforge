"use client";
import { sound } from "@/games/kit/sound";
import { ADS_BUILT, PUB_ID } from "@/data/games";
import { K, read } from "./store";

interface Break {
  type: "next" | "reward";
  name: string;
  beforeReward?: (show: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
}
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export const adsOn = () => ADS_BUILT && read<string>(K.consent, "") === "all";
let loaded = false, ready = false;
/** Ads have loaded, so a break can start at once. Until then no break is asked for. */
export const adsReady = () => ready && adsOn();
export function loadAds() {
  if (loaded || !adsOn()) return;
  loaded = true;
  window.adsbygoogle = window.adsbygoogle || [];
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.dataset.adFrequencyHint = "120s";
  // Test ads only: set NEXT_PUBLIC_ADS_TEST=1 while trying things out, never on the live site.
  if (process.env.NEXT_PUBLIC_ADS_TEST) s.dataset.adbreakTest = "on";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${PUB_ID}`;
  document.head.append(s);
  window.adsbygoogle.push({ preloadAdBreaks: "on", sound: "on", onReady: () => void (ready = true) });
}

/** What to do if an ad opens after we stopped waiting for it: the game must not run behind it. */
let onLate = () => {};
export const whenLate = (fn: () => void) => {
  onLate = fn;
  return () => void (onLate = () => {});
};

const PATIENCE = 2500;
/** Resolves when the break is over, or shortly after if no ad turns up. */
function run(b: Break): Promise<void> {
  // An ad that is still loading could open in the middle of play, so do not ask for one.
  if (!adsReady()) return Promise.resolve();
  return new Promise((resolve) => {
    let gone = false;
    const timer = window.setTimeout(() => {
      gone = true;
      resolve();
    }, PATIENCE);
    window.adsbygoogle!.push({
      ...b,
      // A rewarded ad waits for permission, so a late one is simply never shown.
      ...(b.beforeReward && {
        beforeReward: (show: () => void) => {
          if (!gone) b.beforeReward!(show);
        },
      }),
      beforeAd: () => {
        window.clearTimeout(timer);
        sound.hush(true);
        if (gone) onLate();
      },
      afterAd: () => sound.hush(false),
      adBreakDone: () => {
        window.clearTimeout(timer);
        resolve();
      },
    });
  });
}
let last = 0;
/** An ad between runs, at most every two minutes and never before the first. */
export async function betweenRuns(name: string) {
  if (!last) last = Date.now();
  if (Date.now() - last < 120_000) return;
  last = Date.now();
  await run({ type: "next", name });
}
/** False only if an ad was shown and the visitor closed it early. */
export async function rewarded(name: string): Promise<boolean> {
  let skipped = false;
  await run({ type: "reward", name, beforeReward: (show) => show(), adDismissed: () => void (skipped = true), adViewed: () => {} });
  return !skipped;
}
