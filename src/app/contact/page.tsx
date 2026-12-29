import type { Metadata } from "next";
import { Mail, MessageSquare, ShieldAlert } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact & DMCA",
  description:
    "Contact the ArcadeForge team for game feedback, bug reports, advertising inquiries, or DMCA copyright notices.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: "var(--accent-cyan)" }}>
          Support &amp; Inquiries
        </p>
        <h1 className="font-display mt-2 text-3xl font-black tracking-tight sm:text-4xl" style={{ color: "var(--text-primary)" }}>
          Contact ArcadeForge
        </h1>
        <p className="mt-2 text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
          Found a bug, want to suggest a brand-new HTML5 game mechanic, or need to reach our publisher team? Drop us a message below and we will respond within 1–2 business days.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_290px]">
        <div
          className="rounded-2xl border p-6"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <ContactForm />
        </div>

        <aside className="space-y-4">
          <div
            className="rounded-2xl border p-5"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <Mail className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display mt-2.5 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Direct Support Email
            </h2>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              support@arcadeforge.pages.dev
            </p>
          </div>

          <div
            className="rounded-2xl border p-5"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <MessageSquare className="h-5 w-5 text-indigo-400" />
            <h2 className="font-display mt-2.5 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Helpful Bug Details
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              When reporting gameplay glitches, please mention the game title, browser name, and whether you are playing on desktop or mobile touch.
            </p>
          </div>

          <div
            className="rounded-2xl border p-5"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <ShieldAlert className="h-5 w-5 text-amber-400" />
            <h2 className="font-display mt-2.5 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              DMCA &amp; Copyright
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              All ArcadeForge titles are built from original source code. If you believe any content infringes a protected work, email <strong className="font-semibold">dmca@arcadeforge.pages.dev</strong> with the URL and ownership documentation for immediate review.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
