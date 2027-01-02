import type { Metadata } from "next";
import Link from "@/components/Link";
import { GAMES, SITE_NAME } from "@/data/games";

export const metadata: Metadata = { title: "About", description: `${SITE_NAME} is a collection of ${GAMES.length} free browser games made for this site. How scores, coins and saves work, and what to do if a game runs slowly.`, alternates: { canonical: "/about/" } };
export default function About() {
  return (
    <article className="prose">
      <h1>About {SITE_NAME}</h1>
      <p>
        {SITE_NAME} is a small collection of games you can start in a couple of seconds. There are {GAMES.length} right now, all made for this site, and they work on phones, tablets and computers.
      </p>
      <h2>No accounts</h2>
      <p>Scores, coins, stars and looks are saved in your browser. Clear your browser data and they reset. They do not follow you to another device.</p>
      <h2>Coins</h2>
      <p>You pick up coins while playing and spend them on looks: characters, cars, balls and boards. Looks never make a game easier, and coins cannot be bought with money.</p>
      <h2>If a game runs slowly</h2>
      <p>The 3D games lower their resolution on their own when a device struggles. Closing other tabs helps too.</p>
      <p>
        Found a bug? <Link href="/contact/">Tell us</Link>.
      </p>
    </article>
  );
}
