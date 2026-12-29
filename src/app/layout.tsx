import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { CookieBanner } from "@/components/CookieBanner";
import { PortalShell } from "@/components/PortalShell";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SITE_NAME, SITE_URL } from "@/data/games";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Free Instant HTML5 Browser Games`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Play original, zero-download HTML5 arcade games instantly in your browser. Drift across synthwave skylines, blast neon blocks, conquer troll traps, and slice energy cores.",
  keywords: [
    "free browser games",
    "HTML5 games",
    "instant play arcade",
    "neon drift skyline",
    "unblocked drift game",
    "no download games",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Free Instant HTML5 Browser Games`,
    description:
      "Fast, original, zero-download browser games engineered for desktop and mobile.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Free Instant HTML5 Browser Games`,
    description:
      "Play Neon Drift: Skyline, Blocky Neon Blast, Troll Trap Dash, and Orbital Slice right in your browser.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ThemeProvider>
          <PortalShell>{children}</PortalShell>
          <CookieBanner />
        </ThemeProvider>
      </body>
    </html>
  );
}
