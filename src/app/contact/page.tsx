import type { Metadata } from "next";
import { CONTACT_EMAIL, SITE_NAME } from "@/data/games";

export const metadata: Metadata = { title: "Contact", description: `Contact ${SITE_NAME}: how to report a bug in a game, ask a question, or tell us about a copyright problem.`, alternates: { canonical: "/contact/" } };
export default function Contact() {
  return (
    <article className="prose">
      <h1>Contact</h1>
      {CONTACT_EMAIL ? (
        <p>
          Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      ) : (
        <p>We are still setting up our inbox. The address will be on this page as soon as it works.</p>
      )}
      <h2>Reporting a bug</h2>
      <p>Tell us the game, the device and browser you were using, and what happened just before it broke.</p>
      <h2>Copyright</h2>
      <p>If you think something here infringes your work, include a link to the page and to the original so we can look at it.</p>
    </article>
  );
}
