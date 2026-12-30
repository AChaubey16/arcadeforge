"use client";
import { ADS_BUILT, PUB_ID } from "@/data/games";
import { K, read } from "./store";

interface Break {
  type: "next" | "reward";
  name: string;
  beforeAd?: () => void;
  beforeReward?: (show: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: () => void;
}
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export const adsOn = () => ADS_BUILT && read<string>(K.consent, "") === "all";
let loaded = false;
export function loadAds() {
  if (loaded || !adsOn()) return;
  loaded = true;
  window.adsbygoogle = window.adsbygoogle || [];
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${PUB_ID}`;
  document.head.append(s);
  window.adsbygoogle.push({ preloadAdBreaks: "on", sound: "on" });
}
/** Resolves when the break is over, or shortly after if no ad turns up (ad blockers). */
function run(b: Break): Promise<void> {
  if (!adsOn()) return Promise.resolve();
  loadAds();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, 2500);
    window.adsbygoogle!.push({
      ...b,
      beforeAd: () => window.clearTimeout(timer),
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
