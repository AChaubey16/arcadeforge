import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/data/games";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service and Intellectual Property notice for ArcadeForge confirming all games are original HTML5 software provided free for personal browser play.",
};

export default function TermsPage() {
  return (
    <article
      className="mx-auto max-w-4xl space-y-6 rounded-2xl border p-6 sm:p-10 text-sm leading-relaxed"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-secondary)",
      }}
    >
      <header className="border-b pb-5" style={{ borderColor: "var(--border-subtle)" }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: "var(--accent-cyan)" }}>
          Terms &amp; Intellectual Property
        </p>
        <h1 className="font-display mt-2 text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
          Terms of Service
        </h1>
        <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
          Effective Date: December 29, 2026
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          1. Acceptance of Terms
        </h2>
        <p>
          By accessing or playing any game on {SITE_NAME} ({SITE_URL}), you agree to be bound by these Terms of Service and our{" "}
          <Link href="/privacy-policy/" className="underline text-cyan-400">
            Privacy Policy
          </Link>
          . If you do not agree with any part of these terms, please discontinue use of the site.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          2. Intellectual Property &amp; 100% Original Code Notice
        </h2>
        <p>
          All playable HTML5 games, canvas rendering engines, procedural Web Audio synthesizers, custom SVG cover illustrations, page layouts, editorial game guides, logos, and branding published on {SITE_NAME} are <strong>100% original intellectual property</strong> created by ArcadeForge Studio (unless explicitly credited otherwise).
        </p>
        <p>
          You may play every game freely in a standard web browser for personal, non-commercial entertainment. You may not copy, scrape, redistribute, re-host, frame inside competing ad portals, reverse-engineer, or sell our source code, artwork, or written guides without prior written authorization.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          3. Acceptable Use
        </h2>
        <p>When using {SITE_NAME}, you agree not to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Use automated bots, scripts, or click-fraud mechanisms against the portal or any displayed advertisement.</li>
          <li>Attempt to disrupt static hosting availability, overload endpoints, or bypass browser security sandboxes.</li>
          <li>Misrepresent ArcadeForge games as your own or redistribute modified versions containing malware or deceptive ads.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          4. Local Saves &amp; Virtual Items
        </h2>
        <p>
          High scores, unlocked car skins (such as those in Neon Drift: Skyline), and collected energy orbs are cosmetic, non-monetary values stored locally in your browser via <code className="text-xs">localStorage</code>. They hold zero real-world monetary value, cannot be traded or redeemed for cash, and may reset if you clear your browser storage or switch devices.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          5. Disclaimer of Warranties &amp; Limitation of Liability
        </h2>
        <p>
          {SITE_NAME} and its games are provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind, whether express or implied. While we engineer every title for smooth 60fps browser playback, we do not guarantee uninterrupted availability or compatibility with every legacy browser version.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          6. Updates &amp; Contact
        </h2>
        <p>
          We may update these Terms periodically as new games and features launch. Questions regarding licensing or DMCA notices should be directed to our{" "}
          <Link href="/contact/" className="underline text-cyan-400">
            Contact &amp; DMCA page
          </Link>{" "}
          or <span className="font-semibold text-cyan-400">support@arcadeforge.pages.dev</span>.
        </p>
      </section>
    </article>
  );
}
