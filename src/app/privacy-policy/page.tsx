import type { Metadata } from "next";
import Link from "@/components/Link";
import { ADS_BUILT, SITE_NAME } from "@/data/games";

export const metadata: Metadata = { title: "Privacy", description: `What ${SITE_NAME} saves in your browser, what our host processes, how ads and cookies are handled, and the rights you have.`, alternates: { canonical: "/privacy-policy/" } };
export default function Privacy() {
  return (
    <article className="prose">
      <h1>Privacy</h1>
      <p>Last updated 30 December 2026.</p>
      <h2>What stays on your device</h2>
      <p>{SITE_NAME} has no accounts. These things are saved in your browser’s local storage and are never sent to us:</p>
      <ul>
        <li>best scores, level stars, coins and unlocked looks</li>
        <li>recently played games and favourites</li>
        <li>sound and colour settings{ADS_BUILT ? ", and your cookie choice" : ""}</li>
      </ul>
      <p>Clearing your browser data removes all of it.</p>
      <h2>Hosting</h2>
      <p>The site is served by Cloudflare. Like any web host, it processes your IP address and basic browser details to deliver pages and stop abuse.</p>
      <h2>Ads</h2>
      {ADS_BUILT ? (
        <>
          <p>
            If you agree, Google AdSense loads and shows ads. Google and its partners, as third-party vendors, use cookies to serve ads based on your visits to this and other sites. If you do not agree, the ad script is not loaded at all.
          </p>
          <ul>
            <li>Change your mind any time with “Cookie choices” at the bottom of the page. Reload to take effect.</li>
            <li>
              Manage personalised ads in <a href="https://adssettings.google.com/">Google Ads Settings</a> or at <a href="https://www.aboutads.info/choices/">aboutads.info</a>.
            </li>
            <li>
              Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses data from sites like this one</a>.
            </li>
          </ul>
        </>
      ) : (
        <p>The site does not show ads, load ad scripts or use tracking cookies at the moment. If that changes, this page will change first and you will be asked before any ad cookie is set.</p>
      )}
      <h2>Children</h2>
      <p>We do not knowingly collect personal information from anyone, children included.</p>
      <h2>Your rights</h2>
      <p>
        Depending on where you live you may have the right to see, correct or delete data about you. We hold none ourselves, but you can <Link href="/contact/">contact us</Link> with any question.
      </p>
    </article>
  );
}
