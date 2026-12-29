import type { Metadata } from "next";
import Link from "next/link";
import { Code2, Cpu, ShieldCheck, Zap } from "lucide-react";
import { SITE_NAME } from "@/data/games";

export const metadata: Metadata = {
  title: "About ArcadeForge",
  description:
    "Learn about ArcadeForge's independent HTML5 game engineering mission, zero-download browser technology, and commitment to original arcade experiences.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: "var(--accent-cyan)" }}>
          About Our Studio
        </p>
        <h1 className="font-display mt-2 text-3xl font-black tracking-tight sm:text-4xl" style={{ color: "var(--text-primary)" }}>
          Built for Instant Play. Engineered From Scratch.
        </h1>
        <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {SITE_NAME} is an independent browser gaming portal dedicated to delivering ultra-responsive, original HTML5 arcade games directly to your screen—without installers, app-store walls, heavy downloads, or mandatory user accounts.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            icon: Code2,
            title: "100% Original Codebase",
            body: "Every game playable on ArcadeForge—from isometric drift engines to tactile block puzzles and trap platformers—is written directly in TypeScript and HTML5 Canvas without scraped assets or cloned binaries.",
          },
          {
            icon: Cpu,
            title: "Procedural Web Audio",
            body: "Rather than shipping bulky MP3 sound packs that delay startup, our shared audio synthesizer generates drift screeches, synthwave basslines, chimes, and impact effects live via the Web Audio API.",
          },
          {
            icon: Zap,
            title: "Edge-First Performance",
            body: "Compiled as a pure static bundle and delivered over global edge infrastructure, pages load rapidly on desktop Chromebooks, office laptops, tablets, and mobile phones alike.",
          },
          {
            icon: ShieldCheck,
            title: "Player-First Ad Hygiene",
            body: "We support free gameplay through non-intrusive advertising separated from playable controls by wide non-clickable safety buffers, preventing accidental clicks and preserving full focus on the game.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <section
              key={item.title}
              className="rounded-2xl border p-5"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "rgba(99, 102, 241, 0.14)", color: "var(--accent-indigo)" }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display mt-3 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {item.body}
              </p>
            </section>
          );
        })}
      </div>

      <section
        className="space-y-4 rounded-2xl border p-6 sm:p-8 text-sm leading-relaxed"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
      >
        <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          Our Roadmap to 500+ Original Browser Games
        </h2>
        <p>
          Classic web gaming portals proved that a five-minute arcade break should feel effortless: click a colorful tile, press Space, and immediately enter flow state. Modern web platforms can now match native desktop frame rates while staying accessible from any browser URL.
        </p>
        <p>
          Our portal architecture separates metadata, audio synthesis, local score saving, pause overlays, fullscreen scaling, and policy-compliant ad placements into one shared engine (<code className="rounded px-1.5 py-0.5 text-xs" style={{ backgroundColor: "var(--bg-surface-elevated)" }}>GameShell</code>). That lets our small team focus intensely on crafting crisp mechanics, playful visual juice, and rock-solid mobile controls across every new release.
        </p>
        <p>
          Have feedback on a track curve, spotted a frame hiccup on your device, or want to suggest the next genre we should build? Reach out anytime through our{" "}
          <Link href="/contact/" className="underline underline-offset-2 text-cyan-400">
            Contact &amp; Feedback page
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
