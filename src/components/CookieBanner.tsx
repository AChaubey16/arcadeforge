"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { getCookiePreferences, setCookiePreferences } from "@/lib/storage";
import { usePortal } from "./ThemeProvider";

export function CookieBanner() {
  const { cookieModalRequested, clearCookieModalRequest } = usePortal();
  const [visible, setVisible] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [advertising, setAdvertising] = useState(true);

  useEffect(() => {
    const existing = getCookiePreferences();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalytics(existing.analytics);
      setAdvertising(existing.advertising);
    }
  }, []);

  useEffect(() => {
    if (cookieModalRequested) {
      setShowModal(true);
      clearCookieModalRequest();
    }
  }, [cookieModalRequested, clearCookieModalRequest]);

  const handleAcceptAll = () => {
    setCookiePreferences({ analytics: true, advertising: true });
    setAnalytics(true);
    setAdvertising(true);
    setVisible(false);
    setShowModal(false);
  };

  const handleEssentialOnly = () => {
    setCookiePreferences({ analytics: false, advertising: false });
    setAnalytics(false);
    setAdvertising(false);
    setVisible(false);
    setShowModal(false);
  };

  const handleSavePreferences = () => {
    setCookiePreferences({ analytics, advertising });
    setVisible(false);
    setShowModal(false);
  };

  return (
    <>
      {visible && !showModal && (
        <div
          role="dialog"
          aria-label="Cookie consent"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-4xl rounded-2xl border p-4 shadow-2xl backdrop-blur-xl sm:p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: "rgba(99, 102, 241, 0.16)", color: "var(--accent-indigo)" }}
              >
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  Your privacy matters at ArcadeForge
                </p>
                <p className="mt-0.5 text-xs sm:text-sm">
                  We use <strong className="font-medium">localStorage</strong> to save high scores and car skins, and optional cookies for analytics &amp; Google AdSense ads. Read our{" "}
                  <Link href="/privacy-policy/" className="underline underline-offset-2" style={{ color: "var(--accent-cyan)" }}>
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--bg-surface-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Manage
              </button>
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: "transparent",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                style={{
                  background: "linear-gradient(135deg, var(--accent-indigo), var(--accent-cyan))",
                }}
              >
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Manage cookie preferences"
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                Privacy &amp; Cookie Preferences
              </h2>
              <button
                type="button"
                aria-label="Close privacy preferences"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 transition hover:opacity-80"
                style={{ backgroundColor: "var(--bg-surface-elevated)", color: "var(--text-secondary)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Customize how ArcadeForge uses browser storage and third-party advertising technologies. Preferences are saved locally inside your browser.
            </p>

            <div className="mt-5 space-y-3">
              <div
                className="flex items-center justify-between rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
              >
                <div className="pr-4">
                  <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    Essential Storage
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Stores game high scores, unlocked skins, theme choice, and audio mute state.
                  </p>
                </div>
                <span className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/15">
                  Always On
                </span>
              </div>

              <label
                className="flex cursor-pointer items-center justify-between rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
              >
                <div className="pr-4">
                  <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    Performance &amp; Analytics
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Helps us measure load speed, game frame stability, and popular genres.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>

              <label
                className="flex cursor-pointer items-center justify-between rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
              >
                <div className="pr-4">
                  <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    Personalized Advertising (Google AdSense)
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Allows Google and DoubleClick partners to serve relevant ads that keep all games free.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={advertising}
                  onChange={(e) => setAdvertising(e.target.checked)}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="rounded-xl border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={handleSavePreferences}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--accent-indigo)" }}
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
