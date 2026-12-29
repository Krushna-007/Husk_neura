// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
// Photographs the film frame by frame: node video/tools/render.mjs sound.wav out.mp4 [workers]
// Every frame is the mean of eight moments over half a frame's time, which is a real 180 degree shutter.
import { createRequire } from "module";
import { mkdtempSync, writeFileSync } from "fs";
import { spawn, execFileSync } from "child_process";
import { tmpdir } from "os";
const { chromium } = createRequire("/opt/homebrew/lib/node_modules/")("playwright");
const [sound, out, workers = "6"] = process.argv.slice(2);
const [FPS, LENGTH, PARTS, PIECE] = [60, 38.4, 8, 48];
const frames = Math.round(LENGTH * FPS);
const folder = mkdtempSync(`${tmpdir()}/neura-film-`);
const pieces = Array.from({ length: Math.ceil(frames / PIECE) }, (_, i) => i);
const started = Date.now();
let made = 0;

async function work() {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => { console.error(e.message); process.exit(1); });
  await page.goto("http://localhost:5183/video/index.html");
  await page.evaluate(() => window.ready);
  const cdp = await page.context().newCDPSession(page);
  for (let piece; (piece = pieces.shift()) !== undefined; ) {
    const film = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS * PARTS), "-c:v", "mjpeg", "-i", "-",
      "-vf", `tmix=frames=${PARTS},select='eq(mod(n\\,${PARTS})\\,${PARTS - 1})',setpts=N/(${FPS}*TB),scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p`,
      "-r", String(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      `${folder}/${String(piece).padStart(3, "0")}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
    const end = new Promise((done) => film.on("close", done));
    for (let frame = piece * PIECE; frame < Math.min(frames, (piece + 1) * PIECE); frame++) {
      for (let i = 0; i < PARTS; i++) {
        const now = frame / FPS;
        await page.evaluate(([t, at]) => window.seek(t, at), [Math.max(0, now + (i - (PARTS - 1) / 2) / (FPS * 2 * PARTS)), now]);
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, optimizeForSpeed: true });
        if (!film.stdin.write(Buffer.from(data, "base64"))) await new Promise((next) => film.stdin.once("drain", next));
      }
      made++;
    }
    film.stdin.end();
    await end;
    console.log(`${made}/${frames} frames, ${Math.round((Date.now() - started) / 1000)} s`);
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Number(workers) }, work));
writeFileSync(`${folder}/list.txt`, Array.from({ length: Math.ceil(frames / PIECE) }, (_, i) => `file '${folder}/${String(i).padStart(3, "0")}.mp4'`).join("\n"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${folder}/list.txt`, "-i", sound, "-map", "0:v", "-map", "1:a",
  "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", out], { stdio: "inherit" });
console.log("done", out);
