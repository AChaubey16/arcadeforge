import Link from "@/components/Link";
import { ADS_BUILT, CATEGORIES, SITE_NAME } from "@/data/games";
import { CookieButton } from "./Consent";

export function Footer() {
  return (
    <footer className="foot wrap cookie-pad mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 border-t py-7 font-semibold" style={{ borderColor: "var(--line)", color: "var(--soft)" }}>
      <span className="title text-xl" style={{ color: "var(--ink)" }}>
        {SITE_NAME}
      </span>
      {CATEGORIES.map((c) => (
        <Link key={c.id} href={`/c/${c.id}/`}>
          {c.name}
        </Link>
      ))}
      <span className="grow" />
      <Link href="/about/">About</Link>
      <Link href="/contact/">Contact</Link>
      <Link href="/privacy-policy/">Privacy</Link>
      <Link href="/terms/">Terms</Link>
      {ADS_BUILT && <CookieButton />}
    </footer>
  );
}
