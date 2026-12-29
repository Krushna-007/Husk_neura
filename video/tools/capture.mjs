// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
// Photographs the real app for the film: the playground without its cards, every card alone, the
// generated code, the digits lesson and the courses. Needs the dev server: npx vite --port 5183 --strictPort
import { createRequire } from "module";
import { writeFileSync } from "fs";
const { chromium } = createRequire("/opt/homebrew/lib/node_modules/")("playwright");
const OUT = new URL("../assets/ui/", import.meta.url).pathname;
const APP = "http://localhost:5183/#/";
const browser = await chromium.launch({ channel: "chrome" });
const open = async (path, scale = 3, height = 900) => {
  const context = await browser.newContext({ viewport: { width: 1600, height }, deviceScaleFactor: scale, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(APP + path);
  await page.waitForTimeout(1500);
  return page;
};
const lenet = async (page) => {
  await page.getByText("Image Classifier (LeNet)").first().click();
  await page.waitForTimeout(1200);
};

async function playground() {
  const page = await open("playground");
  await lenet(page);
  await page.getByText("PyTorch", { exact: true }).click();
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const box = (el) => { const b = el.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; };
    const nodes = [...document.querySelectorAll(".react-flow__node")].map((el) => ({ box: box(el), name: el.querySelector("h3").textContent }));
    const edges = [...document.querySelectorAll(".react-flow__edge-path")].map((el) => ({ d: el.getAttribute("d"), stroke: getComputedStyle(el).stroke, width: getComputedStyle(el).strokeWidth }));
    return { nodes, edges, view: document.querySelector(".react-flow__viewport").style.transform, stage: box(document.querySelector(".react-flow")), panel: box(document.querySelector('[aria-label="Settings and code"]')) };
  });
  await page.screenshot({ path: OUT + "app-full.png" });
  await page.addStyleTag({ content: ".react-flow__node,.react-flow__edges{opacity:0!important}.react-flow__node *{visibility:hidden!important}" });
  await page.screenshot({ path: OUT + "app-plate.png" });
  // One card at a time, large. The film rounds the corners.
  const big = await open("playground", 6, 1600);
  await lenet(big);
  await big.addStyleTag({ content: ".react-flow__edges,.react-flow__panel,[role=toolbar],.react-flow__handle{display:none!important}" });
  for (const [i, { box: [x, y] }] of info.nodes.entries()) {
    const at = await big.locator(".react-flow__node").nth(i).boundingBox();
    await big.screenshot({ path: `${OUT}card-${i}.png`, clip: at });
  }
  writeFileSync(OUT + "playground.json", JSON.stringify(info, null, 1));
  console.log(JSON.stringify(info.nodes), info.view, info.edges.length, info.panel);
}

async function code() {
  const page = await open("playground", 1, 3000);
  await lenet(page);
  for (const name of ["PyTorch", "Keras"]) {
    await page.getByText(name, { exact: true }).click();
    await page.waitForTimeout(500);
    writeFileSync(`${OUT}code-${name.toLowerCase()}.txt`, await page.evaluate(() => [...document.querySelectorAll(".cm-line")].map((line) => line.textContent).join("\n")));
  }
}

async function pages() {
  await Promise.all([["courses", "courses"], ["digits/9", "digits"]].map(async ([path, name]) => {
    const page = await open(path, 2.4);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}${name}.png` });
  }));
}
const jobs = { playground, code, pages };
const asked = process.argv.slice(2);
await Promise.all((asked.length ? asked : Object.keys(jobs)).map((name) => jobs[name]().catch((e) => console.log(name, String(e).slice(0, 600)))));
await browser.close();
