import type { Metadata, Viewport } from "next";
import { Lilita_One, Rubik } from "next/font/google";
import { Consent } from "@/components/Consent";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ADS_BUILT, PUB_ID, SITE_NAME, SITE_URL } from "@/data/games";
import "./globals.css";

const body = Rubik({ subsets: ["latin"], variable: "--font-body" });
const title = Lilita_One({ subsets: ["latin"], weight: "400", variable: "--font-title" });

const headline = `${SITE_NAME}: free online games, no download`;
const text = "Play free browser games on your phone or computer. Chess, ludo, cricket, racing, puzzles and two-player games. No download, no sign-up.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: headline, template: `%s | ${SITE_NAME}` },
  description: text,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: headline, description: text, url: "/", images: [{ url: "/games/bopzi-wide.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
  // Lets Google check that the AdSense account owns this site.
  ...(ADS_BUILT && { other: { "google-adsense-account": PUB_ID } }),
};
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d9f5e5" },
    { media: "(prefers-color-scheme: dark)", color: "#0c2b2a" },
  ],
};

// Runs before first paint so the page never flashes the wrong colours.
const themeScript = `try{var t=JSON.parse(localStorage.getItem("bz_theme"))}catch(e){}document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;

// Fetch a page as soon as its link is hovered or touched, so it opens at once.
const ahead = JSON.stringify({ prefetch: [{ where: { href_matches: "/*" }, eagerness: "moderate" }] });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${title.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: ahead }} />
      </head>
      <body className="antialiased">
        <Header />
        <main className="wrap">{children}</main>
        <Footer />
        <Consent />
      </body>
    </html>
  );
}
