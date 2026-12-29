// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * The launch film. window.seek(t) draws the frame at t seconds; tools/render.mjs photographs every one.
 * The filters, the digit network and the pictures come from the app itself.
 */
import { OBJECTS } from "../src/home/objects";
import { applyKernel, KERNELS, loudness, toGrey, type Grey } from "../src/lib/kernel";
import { EXAMPLES, percent, read, TEST_ACCURACY, type Reading, type Tensor } from "../src/lessons/digits/network";
import { colourOf, inkOn, peakOf } from "../src/lessons/digits/picture";
import playground from "./assets/ui/playground.json";
import kerasCode from "./assets/ui/code-keras.txt?raw";
import torchCode from "./assets/ui/code-pytorch.txt?raw";
import { BEAT, both, clamp, into, LENGTH, mix, out, part, spring, Track } from "./time";

const INK = "#17130f";
const PAPER = "#fff7da";
const COLOUR = { tomato: "#f2603f", pink: "#f2a7bd", sky: "#7db2f2", marigold: "#f3b53a", mint: "#86cfae" };
const UI = "/video/assets/ui/";
const b = (beat: number) => beat * BEAT;

/* ---------------------------------------------------------------- building */

const film = document.getElementById("film")!;
type Style = Partial<Record<keyof CSSStyleDeclaration, string | number>>;
const set = (el: HTMLElement, style: Style) => {
  for (const [name, value] of Object.entries(style)) {
    const isLength = ["left", "top", "width", "height", "right", "bottom"].includes(name);
    (el.style as unknown as Record<string, string>)[name] = typeof value === "number" && isLength ? `${value}px` : String(value);
  }
};
function make<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, className = "", style: Style = {}): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  set(el, style);
  parent.append(el);
  return el;
}
const waiting: Promise<unknown>[] = [];
function picture(parent: HTMLElement, src: string, style: Style = {}) {
  const img = make("img", parent, "", style);
  img.src = src;
  waiting.push(img.decode());
  return img;
}

const scenes: { el: HTMLElement; from: number; to: number; draw: (t: number) => void }[] = [];
function scene(from: number, to: number, background: string, build: (el: HTMLElement) => (t: number) => void) {
  const el = make("section", film, "scene", { background });
  scenes.push({ el, from: b(from), to: to === Infinity ? Infinity : b(to), draw: build(el) });
}

/** The moment of the whole frame. Things that switch use it, so the parts of a blurred frame agree. */
let frame = 0;
/** Scenes are already moving when they are cut to. */
const EARLY = 0.15;

/** Words that come into focus one after another, stay still, and leave together. */
function title(parent: HTMLElement, lines: string[], from: number, to: number, style: Style = {}, gap = 0.07) {
  const el = make("h1", parent, "title", style);
  const words = lines.flatMap((line, i) => {
    if (i) el.append(document.createElement("br"));
    return line.split(" ").map((word, w) => {
      const span = make("span", el);
      span.textContent = (w ? " " : "") + word;
      return span;
    });
  });
  return (t: number) => {
    const gone = into(part(t, b(to) - 0.13, b(to)), 2);
    words.forEach((word, i) => {
      const here = from < 0 ? 1 : out(part(t, b(from) - EARLY + i * gap, b(from) - EARLY + i * gap + 0.22), 3);
      const blur = (1 - here) * 14 + gone * 12;
      set(word, { opacity: here * (1 - gone), filter: blur > 0.05 ? `blur(${blur}px)` : "none" });
    });
  };
}

function cursor(parent: HTMLElement, size = 84) {
  const el = make("div", parent, "abs", { left: 0, top: 0, width: size, height: size, transformOrigin: "12% 8%", zIndex: 9 });
  el.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M3 1.6 20.4 13l-7.6 1.2 4.3 7.1-3.4 1.9-4.2-7.3L4.2 21z" fill="#17130f" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  return (x: number, y: number, t: number, clicks: number[] = []) => {
    const press = clicks.reduce((sum, at) => sum + Math.exp(-(((t - at) / 0.05) ** 2)), 0);
    set(el, { transform: `translate(${x}px, ${y}px) scale(${1 - 0.18 * press})` });
  };
}

/* ------------------------------------------------------ objects and filters */

const greys = new Map<string, Grey>();
const images = new Map<string, HTMLImageElement>();
const ROWS = 165;

async function loadObjects() {
  await Promise.all(OBJECTS.map(async ({ id, width, height, tall }) => {
    const image = new Image();
    image.src = `/objects/${id}.webp`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.height = Math.round(ROWS * Math.min(1, tall));
    canvas.width = Math.round((canvas.height * width) / height);
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    images.set(id, image);
    greys.set(id, toGrey(context.getImageData(0, 0, canvas.width, canvas.height)));
  }));
}

/** What a filter answers for an object, from -1 to 1, and the same as a picture. */
function answerOf(id: string, kernel: number) {
  const grey = greys.get(id)!;
  const answer = applyKernel(grey, KERNELS[kernel].kernel);
  const loud = loudness(answer);
  const values = answer.map((value) => clamp(value / loud, -1, 1));
  return { width: grey.width, height: grey.height, values, picture: paint(values, grey.width, grey.height) };
}
function paint(values: ArrayLike<number>, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  Array.from(values).forEach((value, i) => image.data.set([...colourOf(value), 255], i * 4));
  context.putImageData(image, 0, 0);
  return canvas;
}
type Answer = ReturnType<typeof answerOf>;

/** An object with the lens on it, drawn on one canvas so both always agree. */
function drawObject(
  context: CanvasRenderingContext2D, id: string, answer: Answer,
  { x, y, height, lensX, lensY, radius, rim = 14 }: { x: number; y: number; height: number; lensX: number; lensY: number; radius: number; rim?: number }
) {
  const image = images.get(id)!;
  const width = (height * image.width) / image.height;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x, y, width, height);
  if (radius < 1) return;
  context.save();
  context.beginPath();
  context.arc(lensX, lensY, radius, 0, 7);
  context.clip();
  context.fillStyle = `rgb(${colourOf(0).join(" ")})`;
  context.fillRect(0, 0, 1920, 1080);
  context.imageSmoothingEnabled = false;
  context.drawImage(answer.picture, x, y, (height * answer.width) / answer.height, height);
  context.restore();
  context.lineWidth = rim;
  context.strokeStyle = INK;
  context.beginPath();
  context.arc(lensX, lensY, radius + rim / 2 - 1, 0, 7);
  context.stroke();
}
function stage(parent: HTMLElement) {
  const canvas = make("canvas", parent, "", { left: 0, top: 0 });
  canvas.width = 1920;
  canvas.height = 1080;
  return canvas.getContext("2d")!;
}

/* -------------------------------------------------------------------- code */

const WORDS = /(#.*)|('[^']*'|"[^"]*")|\b(import|as|from|def|return|for|in|if|with|not|print|True|False|None)\b|\b(\d[\d.]*)\b/g;
const safe = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function coloured(line: string) {
  let html = "";
  let from = 0;
  for (const match of line.matchAll(WORDS)) {
    const kind = match[1] ? "c" : match[2] ? "s" : match[3] ? "k" : "n";
    html += `${safe(line.slice(from, match.index))}<i class="${kind}">${safe(match[0])}</i>`;
    from = match.index! + match[0].length;
  }
  return html + safe(line.slice(from));
}

/* ------------------------------------------------------------------ scenes */

async function build() {
  await Promise.all([loadObjects(), document.fonts.load("100px Poligrapher"), document.fonts.load("500 30px Geist"), document.fonts.load("30px 'Geist Mono'")]);

  /* 0-16: the horse, the lens, the numbers. */
  scene(0, 16, COLOUR.tomato, (el) => {
    const context = stage(el);
    const first = title(el, ["You see", "a horse."], -1, 6, { left: 110, top: 330 });
    const second = title(el, ["A network", "sees numbers."], 6, 10.4, { left: 110, top: 330, fontSize: "150px" });
    const answers = [0, 1, 2].map((kernel) => answerOf("horse", kernel));
    const { width, height } = answers[0];
    // The last pixel is a bright one near the head: it fills the frame just before the drop.
    let [fx, fy, best] = [0, 0, -1];
    for (let y = Math.round(height * 0.13); y < height * 0.3; y++)
      for (let x = Math.round(width * 0.2); x < width * 0.42; x++)
        if (answers[2].values[y * width + x] > best) [fx, fy, best] = [x, y, answers[2].values[y * width + x]];
    const lensX = new Track(2300).to(b(1.5), 1330, 9, 0.84).to(b(5.5), 1480, 7);
    const lensY = new Track(980).to(b(1.5), 400, 9, 0.88).to(b(5.5), 470, 7);

    return (t) => {
      const open = both(part(t, b(10.1), b(12.2)));
      const push = 1 + 0.05 * part(t, 0, b(10.1));
      const cell = (1500 / height) * push;
      // Zoom in steps of size, not of pixels, so its speed looks even.
      const size = Math.exp(mix(Math.log(cell), Math.log(132), both(part(t, b(10.2), b(13.5)))) + 0.2 * part(t, b(13.4), b(15)) + 3.6 * into(part(t, b(14.8), b(16)), 2.4));
      const x0 = 1330 - 0.3 * width * cell;
      const y0 = 400 - 0.2 * height * cell;
      const share = part(Math.log(size), Math.log(cell), Math.log(132));
      const focusX = mix(x0 + (fx + 0.5) * cell, 960, both(share));
      const focusY = mix(y0 + (fy + 0.5) * cell, 540, both(share));
      const x = focusX - (fx + 0.5) * size;
      const y = focusY - (fy + 0.5) * size;
      const answer = answers[t < b(13) ? 0 : t < b(14) ? 1 : 2];
      context.clearRect(0, 0, 1920, 1080);
      drawObject(context, "horse", answer, { x, y, height: height * size, lensX: mix(lensX.at(t), 960, open), lensY: mix(lensY.at(t), 540, open), radius: mix(262, 1500, open) });

      const ink = part(size, 34, 80) * (1 - part(size, 900, 2400));
      if (ink > 0) {
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = `500 ${size * 0.27}px "Geist Mono"`;
        for (let row = Math.max(0, Math.floor(-y / size)); row < Math.min(height, (1080 - y) / size); row++)
          for (let column = Math.max(0, Math.floor(-x / size)); column < Math.min(width, (1920 - x) / size); column++) {
            const value = answer.values[row * width + column];
            context.fillStyle = inkOn(value);
            context.globalAlpha = ink * (Math.abs(value) < 0.02 ? 0.35 : 1);
            context.fillText(value.toFixed(2).replace("-0.00", "0.00").replace("0.", "."), x + (column + 0.5) * size, y + (row + 0.53) * size);
          }
        context.globalAlpha = 0.5 * ink;
        context.fillStyle = "#08090a";
        for (let c = Math.floor(-x / size); c < (1920 - x) / size; c++) context.fillRect(x + c * size - 1, 0, 2, 1080);
        for (let r = Math.floor(-y / size); r < (1080 - y) / size; r++) context.fillRect(0, y + r * size - 1, 1920, 2);
        context.globalAlpha = 1;
      }
      first(t);
      second(t);
    };
  });

  /* 16-21: the lens stays, the world changes. */
  const words = ["See", "what", "a neural", "network", "sees"];
  const kernels = [0, 2, 1, 0, 3];
  const heights = [1500, 1150, 1650, 940, 1500];
  OBJECTS.forEach((object, i) => {
    const from = 16 + i;
    scene(from, from + 1, COLOUR[["tomato", "pink", "sky", "marigold", "mint"][i] as keyof typeof COLOUR], (el) => {
      const context = stage(el);
      const word = make("h1", el, "title", { left: 90, top: 728, fontSize: "320px" });
      word.textContent = words[i];
      const answer = answerOf(object.id, kernels[i]);
      const turn = i % 2 ? 1 : -1;
      return (t) => {
        const since = t - b(from);
        const land = spring(since, 20, 0.9);
        const height = heights[i] * mix(1.16, 1, land) * (1 + since * 0.05);
        const width = (height * object.width) / object.height;
        const kick = Math.exp(-since * 13) * 26;
        const [lensX, lensY] = [1340, 400];
        context.clearRect(0, 0, 1920, 1080);
        drawObject(context, object.id, answer, {
          x: lensX - object.look[0] * width + turn * (1 - land) * 260, y: lensY - object.look[1] * height, height, lensX, lensY, radius: 280 + kick, rim: 16,
        });
        set(word, { transform: `translateX(${(1 - land) * -turn * 90}px)` });
      };
    });
  });

  /* 21-24: the lens becomes the mark. */
  scene(21, 24, COLOUR.tomato, (el) => {
    const mark = make("div", el, "", { overflow: "hidden", background: INK });
    const logo = picture(mark, "/favicon.svg", { width: "100%", height: "100%" });
    const wrap = make("div", el, "", { left: 690, top: 300, width: 1150, height: 480, overflow: "hidden" });
    const name = make("h1", wrap, "title abs", { left: 0, top: 50, fontSize: "380px", lineHeight: "1" });
    name.textContent = "Neura";
    return (t) => {
      const go = spring(t - b(21), 15, 0.86);
      const size = mix(592, 350, go);
      const [x, y] = [mix(1340, 470, go), mix(400, 540, go)];
      set(mark, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: `${mix(50, 22.2, clamp(go))}%`, transform: `rotate(${(1 - go) * 90}deg)` });
      set(logo, { opacity: part(t, b(21), b(21.4)) });
      const arrive = out(part(t, b(21.3), b(22.4)), 5);
      set(name, { transform: `translateX(${(1 - arrive) * -1050}px)` });
    };
  });

  /* 24-36: the cards, the app. World units are the app's own pixels. */
  scene(24, 36, COLOUR.sky, (el) => {
    const world = make("div", el, "world");
    const app = make("div", world, "", { left: 0, top: 0, width: 1600, height: 900, overflow: "hidden" });
    picture(app, UI + "app-plate.png", { width: 1600, height: 900 });
    const cards = playground.nodes.map(({ box: [left, top, width, height] }, i) => {
      const card = make("div", world, "card", { left, top, width, height });
      picture(card, `${UI}card-${i}.png`);
      return card;
    });
    const wires = playground.nodes.slice(1).map(({ box: [left, top, width] }, i) => {
      const [, above, , tall] = playground.nodes[i].box;
      return make("div", world, "", { left: left + width / 2 - 1.2, top: above + tall, width: 2.4, height: top - above - tall, background: INK, transformOrigin: "50% 0" });
    });
    const full = picture(world, UI + "app-full.png", { left: 0, top: 0, width: 1600, height: 900 });
    const chosen = picture(world, UI + "app-selected.png", { left: 0, top: 0, width: 1600, height: 900 });
    const words = title(el, ["Stack", "the", "layers."], 24.4, 31.2, { left: 100, top: 300, fontSize: "176px" });
    const point = cursor(el);
    const landing = (i: number) => (i < 8 ? 24 + i : 31.5);
    const middle = (i: number) => playground.nodes[i].box[1] + playground.nodes[i].box[3] / 2;
    const cy = new Track(middle(0));
    for (let i = 1; i < 8; i++) cy.to(b(landing(i)) - 0.2, middle(i) - 22, 15);
    cy.to(b(31.2), 450, 7.5).to(b(34.4), 330, 7);
    const cx = new Track(622).to(b(31.2), 800, 7.5).to(b(34.4), 1092, 7);
    const zoom = new Track(Math.log(3.75)).to(b(31.2), Math.log(1.2), 7.5).to(b(34.4), Math.log(1.9), 7);
    const handX = new Track(1750).to(b(32.7), 754, 9).to(b(34.6), 1392, 8);
    const handY = new Track(860).to(b(32.7), 350, 9).to(b(34.6), 178, 8);

    return (t) => {
      const z = Math.exp(zoom.at(t));
      set(world, { transform: `translate(960px, 540px) scale(${z}) translate(${-cx.at(t)}px, ${-cy.at(t)}px)` });
      cards.forEach((card, i) => {
        const since = t - b(landing(i)) + 0.07;
        const land = spring(since, 21, 0.72);
        set(card, {
          opacity: part(since, 0, 0.06),
          transform: `translateY(${(1 - land) * -70}px) rotate(${(1 - land) * (i % 2 ? 7 : -7)}deg) scale(${mix(1.25, 1, land)})`,
          visibility: t > b(33) ? "hidden" : "visible",
        });
        if (i) set(wires[i - 1], { transform: `scaleY(${out(part(t, b(landing(i)) - 0.02, b(landing(i)) + 0.16))})`, background: t > b(31.4) ? "#6b6c70" : INK });
      });
      // The app opens from behind the cards to its real size.
      const open = both(part(t, b(31.2), b(32.5)));
      set(app, { clipPath: `inset(${mix(300, 0, open)}px ${mix(745, 0, open)}px ${mix(300, 0, open)}px ${mix(615, 0, open)}px round ${mix(20, 0, open)}px)`, opacity: t < b(31.2) ? 0 : 1 });
      set(full, { opacity: t > b(33) ? 1 : 0 });
      set(chosen, { opacity: t > b(34) ? 1 : 0 });
      point(960 + (handX.at(t) - cx.at(t)) * z, 540 + (handY.at(t) - cy.at(t)) * z, t, [b(34)]);
      words(t);
    };
  });

  /* 36-48: one number, then the whole file. */
  scene(36, 48, COLOUR.marigold, (el) => {
    const first = title(el, ["Change", "one", "number."], 36.1, 40.9, { left: 100, top: 290, fontSize: "164px" });
    const second = title(el, ["The code", "writes", "itself."], 41, 48.5, { left: 100, top: 290, fontSize: "164px" });
    const panel = make("div", el, "sheet", { left: 860, top: 110, width: 1140, height: 190 });
    make("div", panel, "abs", { left: 44, top: 40, width: 980, height: 110, background: "#08090a", borderRadius: "16px", overflow: "hidden" });
    const fill = make("div", panel, "abs", { left: 44, top: 40, height: 110, background: "#2a241a", borderRight: "6px solid #ffcf7a", borderRadius: "16px 0 0 16px" });
    make("div", panel, "abs", { left: 80, top: 68, font: "400 42px/54px Geist" }).textContent = "Filters";
    const count = make("div", panel, "abs mono", { right: 150, top: 68, fontSize: "42px", lineHeight: "54px" });
    const sheet = make("div", el, "sheet", { left: 860, width: 1140 });
    const tabs = make("div", sheet, "abs", { left: 48, top: 30, font: "500 34px/50px Geist" });
    const torch = make("span", tabs);
    torch.textContent = "PyTorch";
    const keras = make("span", tabs, "", { marginLeft: "44px" });
    keras.textContent = "Keras";
    const files = [torchCode, kerasCode.replace("Conv2D(32", "Conv2D(64")].map((code, i) => {
      const pre = make("div", sheet, "abs code", { left: 48, top: 104 });
      return code.trimEnd().split("\n").map((line, n) => {
        const row = make("div", pre);
        row.innerHTML = coloured(line) || "&nbsp;";
        return { row, line, isLive: i === 0 && line.includes("32") && line.includes("Conv2d"), n };
      });
    });
    const bar = make("div", sheet, "abs", { left: 0, bottom: 0, width: 1140, height: 132, background: "#131416" });
    const copy = make("div", bar, "abs", { left: 48, top: 26, padding: "0 34px", height: 80, borderRadius: "14px", font: "500 34px/80px Geist" });
    const point = cursor(el);
    const ends = { x: 44, width: 980 };
    // Eight steps of four filters, one on every half beat.
    const stepAt = (n: number) => b(37 + n * 0.5);
    const line = new Track(0);
    for (let n = 0; n < 8; n++) line.to(stepAt(n) - 0.06, n + 1, 26, 0.9);
    const handX = new Track(1980).to(b(36.1), 1395, 14).to(b(41.6), 1900, 9).to(b(45.3), 1020, 11);
    const handY = new Track(620).to(b(36.1), 215, 14).to(b(41.6), 760, 9).to(b(45.3), 925, 11);
    let shown = "";

    return (t) => {
      first(t);
      second(t);
      const steps = line.at(t);
      const filters = 32 + 4 * Array.from({ length: 8 }).filter((_, n) => frame >= stepAt(n)).length;
      const share = mix(0.47, 0.68, steps / 8);
      count.textContent = String(filters);
      set(fill, { width: ends.width * share });
      if (shown !== String(filters)) {
        shown = String(filters);
        for (const { row, line: text, isLive } of files[0]) if (isLive) row.innerHTML = coloured(text.replace("32", shown));
      }
      const flash = Math.exp(-Math.max(0, t - Math.max(...Array.from({ length: 8 }, (_, n) => (t >= stepAt(n) ? stepAt(n) : -9)))) * 9);
      for (const { row, isLive } of files[0]) if (isLive) set(row, { background: `rgb(255 207 122 / ${0.3 * flash})` });

      const enter = spring(t - b(36) + EARLY, 13, 0.88);
      const grow = both(part(t, b(40.8), b(41.9)));
      set(panel, { transform: `translateX(${(1 - enter) * 1200 + grow * 1200}px)` });
      const later = spring(t - b(36) + EARLY - 0.05, 13, 0.88);
      const top = mix(336, 90, grow);
      set(sheet, { top, height: 1080 - top + 40 - 40 * grow - 90 * grow, transform: `translateX(${(1 - later) * 1200}px)` });

      const isKeras = frame >= b(44);
      files.forEach((rows, i) => {
        const isOn = (i === 1) === isKeras;
        const start = i ? b(44) : -9;
        const roll = i ? 0 : -46 * (4 + 20 * both(part(t, b(41.6), b(44.2))));
        for (const { row, n } of rows) {
          const come = i ? out(part(t, start + n * 0.022, start + n * 0.022 + 0.18), 3) : 1;
          set(row, { display: isOn ? "block" : "none", opacity: come, transform: `translate(${(1 - come) * 70}px, ${roll}px)`, visibility: 104 + n * 46 + roll < 96 ? "hidden" : "visible" });
        }
      });
      set(torch, { color: isKeras ? "#87888c" : "#eceae4" });
      set(keras, { color: isKeras ? "#eceae4" : "#87888c" });
      const isCopied = frame >= b(46);
      copy.textContent = isCopied ? "Copied" : "Copy code";
      set(copy, { background: isCopied ? "#ffcf7a" : "#26272c", color: isCopied ? "#1d1608" : "#eceae4" });
      set(bar, { opacity: grow });
      const drag = 860 + ends.x + ends.width * share - 8;
      const held = part(t, b(36.5), b(36.9)) * (1 - part(t, b(41.2), b(41.6)));
      point(mix(handX.at(t), drag, held), handY.at(t), t, [b(46)]);
    };
  });

  digits();

  /* 64-72: the lesson and the courses, in the app. */
  const shows: [number, number, string, string[], string, [number, number, number], [number, number, number]][] = [
    [64, 68, COLOUR.sky, ["Nine steps inside", "a real network."], "digits.png", [240, 440, 1.3], [-330, 390, 1.3]],
    [68, 72, COLOUR.pink, ["Courses that check", "your work."], "courses.png", [300, 460, 1.2], [180, 395, 1.2]],
  ];
  for (const [from, to, ground, lines, file, start, end] of shows) {
    scene(from, to, ground, (el) => {
      const words = title(el, lines, from, to + 0.4, { left: 100, top: 70, fontSize: "138px" }, 0.05);
      const frame = make("div", el, "", { left: 0, top: 0, width: 1600, height: 900, borderRadius: "14px", overflow: "hidden", transformOrigin: "0 0" });
      picture(frame, UI + file, { width: 1600, height: 900 });
      return (t) => {
        const since = t - b(from);
        const rise = spring(since + EARLY, 12, 0.9);
        const pan = both(part(t, b(from + 0.9), b(to)));
        const [x, y, z] = start.map((value, i) => mix(value, end[i], pan));
        set(frame, { transform: `translate(${x}px, ${y + (1 - rise) * 760}px) scale(${z})` });
        words(t);
      };
    });
  }

  /* 72-76: hard cuts. */
  const claims: [number, number, string, number, string[]][] = [
    [72, 73, COLOUR.marigold, 3, ["No", "install."]],
    [73, 74, COLOUR.mint, 4, ["No", "account."]],
    [74, 76, COLOUR.sky, 2, ["Just", "open it."]],
  ];
  for (const [from, to, ground, which, lines] of claims) {
    scene(from, to, ground, (el) => {
      const object = OBJECTS[which];
      const context = stage(el);
      const answer = answerOf(object.id, which === 2 ? 1 : 3);
      const text = make("h1", el, "title", { left: 100, top: 300, fontSize: "236px" });
      text.innerHTML = lines.join("<br>");
      const height = [0, 0, 1560, 800, 1210][which];
      const width = (height * object.width) / object.height;
      return (t) => {
        const since = t - b(from);
        const land = spring(since, 19, 0.88);
        const x = (which === 3 ? 1080 : 1500 - width / 2) + (1 - land) * 420;
        const y = [0, 0, 60, 190, -60][which];
        context.clearRect(0, 0, 1920, 1080);
        const sweep = both(clamp(since / b(to - from)));
        drawObject(context, object.id, answer, { x, y, height, lensX: mix(1240, 1620, sweep) + (1 - land) * 420, lensY: mix(760, 360, sweep), radius: 190 });
      };
    });
  }

  /* 76 to the end: the promise and the address. */
  scene(76, Infinity, COLOUR.tomato, (el) => {
    const context = stage(el);
    const answer = answerOf("horse", 0);
    const brand = make("div", el, "", { left: 100, top: 84, display: "flex", gap: "22px", alignItems: "center" });
    const logo = make("img", brand, "", { width: 84, height: 84 });
    logo.src = "/favicon.svg";
    waiting.push(logo.decode());
    make("div", brand, "title", { fontSize: "84px", lineHeight: "84px" }).textContent = "Neura";
    const words = title(el, ["See what", "a neural", "network sees"], 76, 999, { left: 96, top: 262, fontSize: "172px" }, 0.075);
    const pill = make("div", el, "", { left: 100, top: 868, height: 104, padding: "0 44px", borderRadius: "18px", background: INK, color: PAPER, font: "500 42px/104px Geist", whiteSpace: "nowrap" });
    pill.textContent = "neura-huskml.maverickspectrum.com";
    const lensX = new Track(2300).to(b(76) - EARLY, 1452, 9, 0.84);
    const lensY = new Track(980).to(b(76) - EARLY, 330, 9, 0.88);
    return (t) => {
      const land = spring(t - b(76) + EARLY, 13, 0.92);
      const height = 1180;
      const width = (height * 1090) / 1100;
      context.clearRect(0, 0, 1920, 1080);
      drawObject(context, "horse", answer, { x: 1452 - 0.3 * width + (1 - land) * 500 + 40, y: 330 - 0.2 * height, height, lensX: lensX.at(t), lensY: lensY.at(t), radius: 225 });
      words(t);
      const come = out(part(t, b(77.9), b(78.6)), 5);
      set(pill, { clipPath: `inset(0 ${(1 - come) * 100}% 0 0 round 18px)` });
      set(brand, { opacity: 1 });
    };
  });

  await Promise.all(waiting);
}

/* ------------------------------------------------------- inside the network */

function digits() {
  const seven = EXAMPLES[7].pixels;
  /** The order a hand would write it in: the bar from the left, then the stroke down. */
  const inked = Array.from(seven, (value, i) => ({ value, i })).filter(({ value }) => value > 0.03);
  const top = Math.min(...inked.map(({ i }) => Math.floor(i / 28)));
  const [left, right] = [Math.min(...inked.map(({ i }) => i % 28)), Math.max(...inked.map(({ i }) => i % 28))];
  const order = (i: number) => {
    const [x, y] = [i % 28, Math.floor(i / 28)];
    return y < top + 5 ? x - left : right - left + (y - top - 4) * 1.4;
  };
  const last = Math.max(...inked.map(({ i }) => order(i)));
  const STEPS = 48;
  const drafts = Array.from({ length: STEPS + 1 }, (_, n) => {
    const reach = (n / STEPS) * (last + 2);
    const pixels = seven.map((value, i) => value * clamp((reach - order(i)) / 2));
    return { pixels, reading: read(Float32Array.from(pixels)) };
  });
  const done = read(seven);

  /* 48-52: writing it. */
  scene(48, 52, "#0c0d0f", (el) => {
    const context = stage(el);
    const words = title(el, ["Draw", "a seven."], 48, 51.4, { left: 100, top: 250, fontSize: "210px", color: "#eceae4" });
    const guess = make("div", el, "", { left: 106, top: 750, font: "400 64px/80px Geist", color: "#9a9b9e", whiteSpace: "pre" });
    const point = cursor(el, 96);
    return (t) => {
      const share = both(part(t, b(48.35), b(51))) * 0.35 + part(t, b(48.35), b(51)) * 0.65;
      const { pixels, reading } = drafts[Math.round(share * STEPS)];
      const move = both(part(t, b(51.1), b(52)));
      const cell = 32;
      const x = mix(990, 960 - 14 * cell, move);
      const y = 540 - 14 * cell;
      context.clearRect(0, 0, 1920, 1080);
      pixels.forEach((value, i) => {
        context.fillStyle = `rgb(${colourOf(value).join(" ")})`;
        context.fillRect(x + (i % 28) * cell, y + Math.floor(i / 28) * cell, cell - 2, cell - 2);
      });
      const isInk = share > 0.04;
      guess.innerHTML = isInk ? `The network reads <span style="font:400 110px/80px Poligrapher;color:#ffcf7a">${reading.guess}</span>` : "";
      set(guess, { opacity: 1 - part(t, b(51.1), b(51.5)) });
      const reach = share * (last + 2);
      const near = inked.filter(({ i, value }) => value > 0.4 && Math.abs(order(i) - reach + 1) < 1.6);
      const tip = near.length ? near : inked.slice(-3);
      const mean = (of: (i: number) => number) => tip.reduce((sum, { i }) => sum + of(i), 0) / tip.length;
      point(x + (smooth(share, (i) => i % 28, mean) + 0.5) * cell, y + (smooth(share, (i) => Math.floor(i / 28), mean) + 0.5) * cell + part(t, b(51), b(51.6)) * 700, t);
      words(t);
    };
    function smooth(share: number, of: (i: number) => number, fallback: (of: (i: number) => number) => number) {
      // The mean of the ink around the tip, over a few nearby moments, so the hand does not jump.
      let [sum, weight] = [0, 0];
      const reach = share * (last + 2) - 1;
      for (const { i, value } of inked) {
        const w = value * Math.exp(-(((order(i) - reach) / 1.8) ** 2));
        sum += of(i) * w;
        weight += w;
      }
      return weight > 1e-4 ? sum / weight : fallback(of);
    }
  });

  /* 52-60: the flight. Every map is a sheet standing in space; the camera goes through the middle. */
  const mapsOf = ({ shape, data }: Tensor) => {
    const [height, width, maps] = shape.length === 3 ? shape : [1, 1, shape[0]];
    const loudest = peakOf(data);
    return Array.from({ length: maps }, (_, map) => {
      const values = Array.from({ length: height * width }, (_, i) => data[i * maps + map]);
      const peak = Math.max(loudest * 0.25, peakOf(values));
      const scaled = values.map((value) => value / peak);
      const energy = scaled.reduce((sum, value) => sum + Math.abs(value), 0) / scaled.length;
      return { picture: paint(scaled, width, height), energy };
    });
  };
  const plans: [keyof Reading, string, string, number, number][] = [
    // layer, name, size, sheets side by side, size of one sheet
    ["conv1", "Convolution", "28×28×8", 4, 330],
    ["relu1", "ReLU", "28×28×8", 4, 330],
    ["pool1", "Max pooling", "14×14×8", 4, 330],
    ["conv2", "Convolution", "14×14×16", 8, 175],
    ["pool2", "Max pooling", "7×7×16", 8, 175],
    ["dense1", "Dense", "32", 8, 150],
    ["output", "Answer", "10", 5, 270],
  ];
  const DEPTH = 1500;
  const layers = plans.map(([id, name, size, columns, side], n) => {
    const maps = mapsOf(done[id] as Tensor);
    const rows = Math.ceil(maps.length / columns);
    const gap = side * 0.12;
    const sheets = maps.map((map, i) => ({
      ...map,
      x: ((i % columns) - (columns - 1) / 2) * (side + gap),
      y: (Math.floor(i / columns) - (rows - 1) / 2) * (side + gap),
    }));
    const most = Math.max(...sheets.map(({ energy }) => energy));
    for (const sheet of sheets) sheet.energy /= most;
    return { name, size, side, sheets, z: (n + 1) * DEPTH, at: 52.6 + n };
  });

  scene(52, 60, "#0c0d0f", (el) => {
    const context = stage(el);
    const labels = layers.map(({ name, size }) => {
      const label = make("div", el, "", { left: 80, bottom: 64, color: "#eceae4", padding: "20px 34px 22px", background: "#0c0d0f", borderRadius: "18px" });
      make("div", label, "title", { fontSize: "104px", lineHeight: "1" }).textContent = name;
      make("div", label, "mono", { fontSize: "40px", lineHeight: "56px", color: "#ffcf7a" }).textContent = size;
      return label;
    });
    const LENS = 1000;
    const eye = new Track(-LENS);
    // On every beat the camera leaves for the next layer and slows down in front of it.
    layers.forEach(({ z }, n) => eye.to(b(52 + n) - 0.02, z - (n === 6 ? 900 : 850), 11.5));
    return (t) => {
      const camera = eye.at(t);
      const roll = 0.035 * Math.sin((t - b(52)) * 1.5);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, 1920, 1080);
      context.translate(960, 540 - 50 * part(t, b(52), b(52.6)));
      context.rotate(roll);
      const place = (x: number, y: number, z: number) => {
        const away = Math.max(1, z - camera);
        const scale = LENS / away;
        // Close sheets step aside and let the camera through.
        const aside = 1 + 2.2 * into(1 - part(away, 0, 700), 2);
        return { x: x * scale * aside, y: y * scale * aside, scale, away };
      };
      const fog = (away: number) => (1 - part(away, 1550, 2250)) * part(away, 60, 330);

      // Threads run from each sheet to the ones behind it.
      for (let n = layers.length - 1; n > 0; n--) {
        const [near, far] = [layers[n - 1], layers[n]];
        if (far.z - camera < 60) continue;
        const each = Math.max(1, Math.round((near.sheets.length * far.sheets.length) / 90));
        near.sheets.forEach((from, i) => far.sheets.forEach((to, j) => {
          if ((i * far.sheets.length + j * 7) % each) return;
          const share = clamp((camera + 130 - near.z) / DEPTH);
          const start = place(mix(from.x, to.x, share), mix(from.y, to.y, share), mix(near.z, far.z, share));
          const end = place(to.x, to.y, far.z);
          const strength = from.energy * to.energy;
          context.globalAlpha = fog(end.away) * (0.12 + 0.5 * strength);
          context.strokeStyle = `rgb(${colourOf(0.3 + 0.35 * strength).join(" ")})`;
          context.lineWidth = clamp(end.scale * 3, 0.8, 5);
          context.beginPath();
          context.moveTo(start.x, start.y);
          context.lineTo(end.x, end.y);
          context.stroke();
        }));
      }
      context.imageSmoothingEnabled = false;
      for (const layer of [...layers].reverse()) {
        for (const [i, sheet] of layer.sheets.entries()) {
          const at = place(sheet.x, sheet.y, layer.z);
          if (layer.z - camera < 20) continue;
          const side = layer.side * at.scale;
          context.globalAlpha = fog(at.away);
          context.fillStyle = "#14151a";
          context.drawImage(sheet.picture, at.x - side / 2, at.y - side / 2, side, side);
          if (layer.name === "Answer") {
            context.fillStyle = i === done.guess ? "#14151a" : "#eceae4";
            context.font = `400 ${side * 0.62}px Poligrapher`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.fillText(String(i), at.x, at.y + side * 0.04);
          }
        }
      }
      // The digit itself, taken apart as the camera goes through it.
      if (-camera > 20) {
        const away = -camera;
        const apart = 1 + 1.6 * into(1 - part(away, 60, LENS), 2);
        const scale = LENS / away;
        context.globalAlpha = part(away, 60, 420);
        seven.forEach((value, i) => {
          if (value < 0.03 && away < LENS - 4) return;
          context.fillStyle = `rgb(${colourOf(value).join(" ")})`;
          context.fillRect(((i % 28) - 14) * 32 * scale * apart, (Math.floor(i / 28) - 14) * 32 * scale * apart, 30 * scale, 30 * scale);
        });
      }
      context.globalAlpha = 1;
      labels.forEach((label, n) => {
        const from = b(52 + n) + 0.16;
        const isOn = frame >= from && (n === labels.length - 1 || frame < b(53 + n) + 0.16);
        set(label, { display: isOn ? "block" : "none" });
      });
    };
  });

  /* 60-64: the answer, and how often it is right. */
  scene(60, 62, COLOUR.tomato, (el) => {
    const seven = make("h1", el, "title", { left: 1010, top: -60, fontSize: "1240px", lineHeight: "1" });
    seven.textContent = String(done.guess);
    const words = title(el, ["It reads", "a seven."], 60, 62.4, { left: 100, top: 300, fontSize: "190px" }, 0.05);
    const sure = make("div", el, "", { left: 108, top: 720, font: "500 54px/70px Geist" });
    sure.textContent = `${percent(done.confidence)} sure`;
    return (t) => {
      const land = spring(t - b(60), 18, 0.7);
      set(seven, { transform: `scale(${mix(0.55, 1, land)}) rotate(${(1 - land) * -14}deg)`, transformOrigin: "50% 55%" });
      set(sure, { opacity: part(t, b(60.6), b(60.9)) });
      words(t);
    };
  });
  scene(62, 64, COLOUR.mint, (el) => {
    const number = make("h1", el, "title", { left: 84, top: 250, fontSize: "520px", lineHeight: "1" });
    const words = make("div", el, "", { left: 112, top: 800, font: "500 64px/80px Geist" });
    words.textContent = "of 10,000 test digits read correctly";
    return (t) => {
      const count = TEST_ACCURACY * 100 * out(part(frame, b(62) - 0.1, b(62.8)), 4);
      number.textContent = `${count.toFixed(2)}%`;
      set(words, { clipPath: `inset(0 ${100 * (1 - out(part(t, b(62.3), b(63)), 4))}% 0 0)` });
    };
  });
}

/* -------------------------------------------------------------------- time */

declare global {
  interface Window { /** `now` picks the scene, so the parts of one blurred frame never mix two scenes. */
    seek: (t: number, now?: number) => void;
    ready: Promise<void> }
}

window.seek = (t, now = t) => {
  frame = now;
  for (const { el, from, to, draw } of scenes) {
    const isOn = now >= from && now < to;
    el.style.display = isOn ? "block" : "none";
    if (isOn) draw(t);
  }
};
window.ready = build().then(() => window.seek(0));

// Opened by a person: play it. ?at=12.5 shows one moment.
const asked = new URLSearchParams(location.search);
window.ready.then(() => {
  if (asked.has("at")) return window.seek(Number(asked.get("at")));
  if (!asked.has("play")) return;
  const start = performance.now();
  const step = () => {
    window.seek(((performance.now() - start) / 1000) % LENGTH);
    requestAnimationFrame(step);
  };
  step();
});
