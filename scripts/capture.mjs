/**
 * Makes a game's cover, wide art and hover clip from the real game, played by its own bot.
 * Needs Playwright and ffmpeg, and the site running locally:
 *   npm run dev
 *   node scripts/capture.mjs http://localhost:3000 hill-truck wave-dash bubble-pop:9
 * A number after the colon films that level.
 * Writes public/games/<slug>.webp, <slug>-wide.jpg and <slug>.mp4.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [base, ...slugs] = process.argv.slice(2);
const OUT = new URL("../public/games/", import.meta.url).pathname;
const BARE = ".stage{position:fixed!important;z-index:9999}.over,.hud,.toast,.cookie,nextjs-portal{display:none!important}";

const ffmpeg = (args, frames) =>
  new Promise((ok, no) => {
    const p = spawn("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["pipe", "inherit", "inherit"] });
    p.on("close", (c) => (c ? no(new Error(`ffmpeg exited with ${c}`)) : ok()));
    void (async () => {
      for await (const f of frames) p.stdin.write(f);
      p.stdin.end();
    })();
  });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
async function open(slug, level, width, height, deviceScaleFactor) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(`${base}/play/${slug}/#capture`);
  await page.addStyleTag({ content: BARE });
  await page.waitForFunction("window.__bopzi && window.__bopzi.w === innerWidth");
  await page.evaluate((n) => Object.assign(window.__bopzi, { level: n, clean: true }), level);
  return page;
}
for (const arg of slugs) {
  const [slug, level] = [arg.split(":")[0], Number(arg.split(":")[1] || 1)];
  for (const [w, h, name] of [[320, 320, ".webp"], [600, 315, "-wide.jpg"]]) {
    const page = await open(slug, level, w, h, 2);
    await page.evaluate(() => {
      const r = window.__bopzi;
      r.start();
      r.steps(300);
      r.game.poster?.();
    });
    const png = await page.screenshot();
    await ffmpeg(["-f", "image2pipe", "-i", "-", "-q:v", name === ".webp" ? "84" : "3", "-frames:v", "1", OUT + slug + name], [png]);
    await page.close();
  }
  // The bot sometimes crashes early; film again rather than ship a short loop.
  let frames = 0;
  for (let take = 0; take < 5 && frames < 120; take++) {
    const page = await open(slug, level, 320, 320, 1.25);
    await page.evaluate(() => {
      const r = window.__bopzi;
      for (let k = 0; k < 12 && r.phase !== "play"; k++) {
        r.start();
        r.steps(200);
      }
    });
    frames = 0;
    await ffmpeg(
      ["-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${OUT}${slug}.mp4`],
      (async function* () {
        for (let i = 0; i < 150; i++) {
          const live = await page.evaluate(() => {
            const r = window.__bopzi;
            r.steps(2);
            return r.phase === "play";
          });
          if (!live && i > 60) return;
          frames++;
          yield await page.screenshot({ type: "jpeg", quality: 92 });
        }
      })()
    );
    await page.close();
  }
  console.log("captured", slug);
}
await browser.close();
