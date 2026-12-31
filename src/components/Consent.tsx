"use client";
import Link from "@/components/Link";
import { useEffect } from "react";
import { ADS_BUILT } from "@/data/games";
import { loadAds } from "@/lib/ads";
import { K, useMounted, useStored, write } from "@/lib/store";

/** Only needed when the site is built with ads: without them there are no optional cookies. */
export function Consent() {
  const mounted = useMounted();
  const v = useStored<string>(K.consent, "");
  useEffect(() => {
    if (v === "all") loadAds();
  }, [v]);
  if (!ADS_BUILT || !mounted || v) return null;
  return (
    <div className="cookie" role="region" aria-label="Cookies">
      <p>
        Ads keep the games free. Are you OK with Google using cookies to show them?{" "}
        <Link href="/privacy-policy/" className="underline">
          Details
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button className="btn grow" onClick={() => write(K.consent, "none")}>
          No thanks
        </button>
        <button className="btn go grow" onClick={() => write(K.consent, "all")}>
          That’s OK
        </button>
      </div>
    </div>
  );
}
export function CookieButton() {
  return (
    <button
      onClick={() => {
        write(K.consent, "");
      }}
    >
      Cookie choices
    </button>
  );
}
