"use client";

/**
 * Google H5 Games Ads (AdSense for Games) integration wrapper.
 * Set NEXT_PUBLIC_ADSENSE_PUB_ID (e.g. "ca-pub-1234567890123456") in your
 * Cloudflare Pages environment variables to switch from mock preview mode
 * to live Google H5 Games Ads with zero code changes.
 */
export const ADSENSE_PUB_ID = process.env.NEXT_PUBLIC_ADSENSE_PUB_ID || "";
export const IS_LIVE_ADS = ADSENSE_PUB_ID.startsWith("ca-pub-");

export type AdBreakType = "start" | "pause" | "next" | "browse" | "reward";

export interface AdBreakConfig {
  type: AdBreakType;
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: {
    breakType: AdBreakType;
    breakName: string;
    breakFormat: "interstitial" | "reward";
    breakStatus: "notReady" | "timeout" | "error" | "noAdPreloaded" | "frequencyCapped" | "ignored" | "other" | "dismissed" | "viewed";
  }) => void;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    adBreak?: (config: AdBreakConfig) => void;
    adConfig?: (config: { preloadAdBreaks?: "on" | "auto"; sound?: "on" | "off"; onReady?: () => void }) => void;
  }
}

export interface MockAdRequest {
  type: "interstitial" | "rewarded";
  name: string;
  rewardLabel?: string;
  onComplete: (rewarded: boolean) => void;
}

type MockAdListener = (req: MockAdRequest | null) => void;
let mockListener: MockAdListener | null = null;

export function registerMockAdListener(listener: MockAdListener): () => void {
  mockListener = listener;
  return () => {
    if (mockListener === listener) mockListener = null;
  };
}

let initialized = false;

export function initH5Ads(soundOn = true): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  window.adsbygoogle = window.adsbygoogle || [];

  if (!window.adBreak) {
    window.adBreak = function (o: AdBreakConfig) {
      window.adsbygoogle?.push(o);
    };
  }

  if (!window.adConfig) {
    window.adConfig = function (o) {
      window.adsbygoogle?.push(o);
    };
  }

  if (IS_LIVE_ADS) {
    window.adConfig({
      preloadAdBreaks: "on",
      sound: soundOn ? "on" : "off",
    });
  }
}

/**
 * Trigger an interstitial ad break between levels or on restart.
 * Automatically runs in mock preview mode when no AdSense Publisher ID is set.
 */
export function showInterstitialAd(name: string, callbacks?: { beforeAd?: () => void; afterAd?: () => void }): void {
  if (typeof window === "undefined") {
    callbacks?.afterAd?.();
    return;
  }
  initH5Ads();

  if (IS_LIVE_ADS && typeof window.adBreak === "function") {
    window.adBreak({
      type: "next",
      name,
      beforeAd: callbacks?.beforeAd,
      afterAd: callbacks?.afterAd,
      adBreakDone: () => callbacks?.afterAd?.(),
    });
    return;
  }

  // Mock preview flow
  callbacks?.beforeAd?.();
  if (mockListener) {
    mockListener({
      type: "interstitial",
      name,
      onComplete: () => {
        mockListener?.(null);
        callbacks?.afterAd?.();
      },
    });
  } else {
    callbacks?.afterAd?.();
  }
}

/**
 * Trigger a rewarded video ad for "Revive" or "2x Score".
 */
export function showRewardedAd(
  name: string,
  rewardLabel: string,
  callbacks: {
    beforeAd?: () => void;
    onRewarded: () => void;
    onDismissed?: () => void;
  }
): void {
  if (typeof window === "undefined") return;
  initH5Ads();

  if (IS_LIVE_ADS && typeof window.adBreak === "function") {
    window.adBreak({
      type: "reward",
      name,
      beforeAd: callbacks.beforeAd,
      beforeReward: (showAdFn) => showAdFn(),
      adViewed: () => callbacks.onRewarded(),
      adDismissed: () => callbacks.onDismissed?.(),
      adBreakDone: (info) => {
        if (info.breakStatus !== "viewed") {
          callbacks.onDismissed?.();
        }
      },
    });
    return;
  }

  // Mock preview flow
  callbacks.beforeAd?.();
  if (mockListener) {
    mockListener({
      type: "rewarded",
      name,
      rewardLabel,
      onComplete: (rewarded) => {
        mockListener?.(null);
        if (rewarded) {
          callbacks.onRewarded();
        } else {
          callbacks.onDismissed?.();
        }
      },
    });
  } else {
    callbacks.onRewarded();
  }
}
