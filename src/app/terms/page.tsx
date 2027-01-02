import type { Metadata } from "next";
import Link from "@/components/Link";
import { SITE_NAME } from "@/data/games";

export const metadata: Metadata = { title: "Terms", description: `The terms for playing on ${SITE_NAME}: what you may do with the games, how coins and looks work, and what we cannot promise.`, alternates: { canonical: "/terms/" } };
export default function Terms() {
  return (
    <article className="prose">
      <h1>Terms</h1>
      <p>Last updated 30 December 2026.</p>
      <p>
        By using {SITE_NAME} you agree to these terms and to the <Link href="/privacy-policy/">privacy page</Link>.
      </p>
      <h2>Playing</h2>
      <p>The games are free for personal, non-commercial use. Please do not copy, re-host or sell them, run bots against the site or its ads, or try to break it for other people.</p>
      <h2>Coins and looks</h2>
      <p>Coins and looks have no cash value, cannot be bought or traded, and live only in your browser. They are lost if you clear its data.</p>
      <h2>No guarantees</h2>
      <p>The site is provided as is. We work to keep it running well, but cannot promise it will always be available or work in every browser.</p>
      <h2>Changes</h2>
      <p>
        We may update these terms as the site grows. Questions go to the <Link href="/contact/">contact page</Link>.
      </p>
    </article>
  );
}
