import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/data/games";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "GDPR and CCPA-ready Privacy Policy for ArcadeForge disclosing Google AdSense, DoubleClick DART cookies, localStorage game saves, and ad personalization opt-outs.",
};

export default function PrivacyPolicyPage() {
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
          Legal &amp; Compliance
        </p>
        <h1 className="font-display mt-2 text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
          Effective Date: December 29, 2026 · Last Updated: December 29, 2026
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          1. Overview &amp; Scope
        </h2>
        <p>
          Welcome to {SITE_NAME} ({SITE_URL}). We respect your privacy and are committed to explaining clearly what information is processed when you visit our portal and play our original HTML5 browser games. This policy is designed to align with the General Data Protection Regulation (GDPR), the UK GDPR, and the California Consumer Privacy Act (CCPA/CPRA).
        </p>
        <p>
          {SITE_NAME} does <strong>not</strong> require user registration, accounts, passwords, or payment details to play any game on our website.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          2. Browser localStorage &amp; Essential Game Saves
        </h2>
        <p>
          To give you a seamless arcade experience without logins, our games store small, non-personally-identifiable values locally inside your own browser&apos;s <code className="rounded px-1.5 py-0.5 text-xs" style={{ backgroundColor: "var(--bg-surface-elevated)" }}>localStorage</code>:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Local high scores for each game (e.g., <code className="text-xs">af_highscore_neon-drift-skyline</code>).</li>
          <li>In-game orb balances, best drift combos, and unlocked cosmetic car skins.</li>
          <li>Your interface preferences: Dark/Light theme selection and global sound mute state.</li>
          <li>Your Cookie Consent banner choices so we do not repeatedly prompt you.</li>
        </ul>
        <p>
          This data never leaves your device and is never transmitted to an ArcadeForge user database. You can erase it at any time by clearing your browser&apos;s site data.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          3. Google AdSense &amp; DoubleClick DART Cookies
        </h2>
        <p>
          To keep every game on {SITE_NAME} 100% free to play, we partner with third-party advertising networks including <strong>Google AdSense</strong> and <strong>Google H5 Games Ads</strong>.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Third-party vendors, including Google, use cookies (including the <strong>DoubleClick DART cookie</strong>) to serve ads based on a user&apos;s prior visits to this website or other websites on the internet.
          </li>
          <li>
            Google&apos;s use of advertising cookies enables it and its partners to serve ads to our visitors based on their visits to {SITE_NAME} and/or other sites across the web.
          </li>
          <li>
            These advertising partners may collect anonymized technical signals such as IP address, browser type, device category, screen resolution, and approximate region to measure ad performance, prevent click fraud, and comply with frequency caps.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          4. How to Opt Out of Personalized Advertising
        </h2>
        <p>You retain full control over personalized advertising preferences:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Use our built-in <strong>Cookie Settings</strong> button in the site footer to disable optional analytics and advertising personalization at any time.
          </li>
          <li>
            Visit{" "}
            <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer" className="underline text-cyan-400">
              Google Ad Settings
            </a>{" "}
            to manage or opt out of personalized ads served by Google.
          </li>
          <li>
            Visit{" "}
            <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" className="underline text-cyan-400">
              aboutads.info
            </a>{" "}
            or{" "}
            <a href="https://www.youronlinechoices.com/" target="_blank" rel="noopener noreferrer" className="underline text-cyan-400">
              Your Online Choices (EU)
            </a>{" "}
            to opt out of third-party vendors&apos; cookies for personalized advertising.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          5. GDPR (EEA/UK) &amp; CCPA/CPRA (California) Rights
        </h2>
        <p>
          Depending on your jurisdiction, you have the right to request access to, correction of, deletion of, or restriction over personal data processed about you, as well as the right to withdraw consent for non-essential cookies and opt out of the &ldquo;sale&rdquo; or &ldquo;sharing&rdquo; of personal information for cross-context behavioral advertising.
        </p>
        <p>
          Because {SITE_NAME} does not maintain user accounts or store personal profiles on our servers, any privacy request related to third-party advertising identifiers can be exercised using the opt-out links above or by emailing us directly.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          6. Children&apos;s Privacy
        </h2>
        <p>
          {SITE_NAME} provides family-friendly arcade entertainment and does not knowingly collect personally identifiable information from children under 13 years of age. If a parent or guardian believes a child has provided personal data to us via our contact channel, please reach out so we can promptly remove it.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          7. Contact Us
        </h2>
        <p>
          For privacy questions, GDPR/CCPA requests, or policy clarifications, please email{" "}
          <span className="font-semibold text-cyan-400">support@arcadeforge.pages.dev</span> or visit our{" "}
          <Link href="/contact/" className="underline text-cyan-400">
            Contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
