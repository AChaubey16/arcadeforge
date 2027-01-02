import { ADS_BUILT, PUB_ID } from "@/data/games";

export const dynamic = "force-static";

/** Who may sell ads here. Filled in from NEXT_PUBLIC_ADSENSE_PUB_ID at build time. */
export function GET() {
  const line = ADS_BUILT ? `google.com, ${PUB_ID.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n` : "# No ad sellers yet.\n";
  return new Response(line, { headers: { "Content-Type": "text/plain" } });
}
