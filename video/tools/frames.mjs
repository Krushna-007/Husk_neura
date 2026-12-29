// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
// Looks at single moments: node video/tools/frames.mjs out.jpg columns beat beat beat ...
import { createRequire } from "module";
import { mkdtempSync } from "fs";
import { execFileSync } from "child_process";
import { tmpdir } from "os";
const { chromium } = createRequire("/opt/homebrew/lib/node_modules/")("playwright");
const [out, columns, ...beats] = process.argv.slice(2);
const folder = mkdtempSync(`${tmpdir()}/neura-frames-`);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 300)));
await page.goto("http://localhost:5183/video/index.html");
await page.evaluate(() => window.ready);
for (const [i, beat] of beats.entries()) {
  await page.evaluate((t) => window.seek(t), (Number(beat) * 60) / 134);
  await page.screenshot({ path: `${folder}/${String(i).padStart(3, "0")}.jpg`, type: "jpeg", quality: 88 });
}
await browser.close();
const rows = Math.ceil(beats.length / columns);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${folder}/%03d.jpg`, "-vf", `scale=${Math.floor(1980 / columns)}:-1,tile=${columns}x${rows}:padding=6`, "-frames:v", "1", out]);
