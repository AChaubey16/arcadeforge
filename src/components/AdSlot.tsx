"use client";

import React, { useEffect } from "react";
import { ADSENSE_PUB_ID, IS_LIVE_ADS } from "@/lib/h5ads";

interface AdSlotProps {
  format: "leaderboard" | "rectangle" | "responsive";
  slotId?: string;
  label?: string;
  className?: string;
}

/**
 * Policy-compliant Google AdSense container.
 * Always reserves fixed min-height to prevent Cumulative Layout Shift (CLS)
 * and renders a clearly labeled preview box until NEXT_PUBLIC_ADSENSE_PUB_ID is set.
 */
export function AdSlot({ format, slotId = "0000000000", label = "Advertisement", className = "" }: AdSlotProps) {
  useEffect(() => {
    if (!IS_LIVE_ADS) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense script not ready
    }
  }, []);

  const dims =
    format === "leaderboard"
      ? "min-h-[90px] w-full max-w-[728px]"
      : format === "rectangle"
      ? "min-h-[250px] w-full max-w-[300px]"
      : "min-h-[100px] w-full";

  const sizeText =
    format === "leaderboard"
      ? "728 × 90 Leaderboard"
      : format === "rectangle"
      ? "300 × 250 Display Unit"
      : "Responsive Display Slot";

  return (
    <aside
      aria-label={label}
      className={`mx-auto flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-3 text-center transition-colors ${dims} ${className}`}
      style={{
        backgroundColor: "var(--ad-zone-bg)",
        borderColor: "var(--ad-zone-border)",
      }}
    >
      <span
        className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em]"
        style={{ color: "var(--text-muted)" }}
      >
        {label}
      </span>

      {IS_LIVE_ADS ? (
        <ins
          className="adsbygoogle block w-full"
          style={{ display: "block" }}
          data-ad-client={ADSENSE_PUB_ID}
          data-ad-slot={slotId}
          data-ad-format={format === "responsive" ? "auto" : undefined}
          data-full-width-responsive={format === "responsive" ? "true" : undefined}
        />
      ) : (
        <div className="flex flex-col items-center gap-1">
          <span className="font-mono-num text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Google AdSense Slot · {sizeText}
          </span>
          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Safe margin buffer active · Set <code className="rounded px-1 py-0.5 text-[10px]" style={{ backgroundColor: "var(--bg-surface-elevated)" }}>NEXT_PUBLIC_ADSENSE_PUB_ID</code> to go live
          </span>
        </div>
      )}
    </aside>
  );
}
