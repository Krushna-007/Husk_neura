// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * The end of the home page: who made it. The lens crosses the words once, rests,
 * and follows the pointer. Inside it are the letters after one filter.
 */
import { useEffect, useRef } from "react";

import { Icon } from "../components/ui/icon";
import { colourOf } from "../lessons/digits/picture";
import { applyKernel, KERNELS, loudness, toGrey } from "../lib/kernel";
import { pictureOf } from "./objects";

const PROFILE = "https://www.linkedin.com/in/krushna-parmar-0b55411b3";
/** Values from the top of a line of text to its bottom. */
const ROWS = 40;
/** Milliseconds to cover most of the way: strolling by itself, and after a pointer. */
const STROLL = 620;
const FOLLOW = 110;
/** Where the lens rests, as a share of the words. */
const REST = { x: 0.44, y: 0.73 };

/** Draw the words exactly where the page has them, filter them, and paint the answers. */
function paintWords(canvas: HTMLCanvasElement, words: HTMLElement) {
  const box = words.getBoundingClientRect();
  const style = getComputedStyle(words);
  const cell = parseFloat(style.fontSize) / ROWS;
  const width = Math.ceil(box.width / cell);
  const height = Math.ceil(box.height / cell);
  const page = document.createElement("canvas");
  page.width = width;
  page.height = height;
  const ink = page.getContext("2d", { willReadFrequently: true });
  const context = canvas.getContext("2d");
  if (!ink || !context || width < 1) return;

  ink.scale(1 / cell, 1 / cell);
  ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ink.fillStyle = "#fff";
  const ascent = ink.measureText("M").fontBoundingBoxAscent;
  const range = document.createRange();
  const texts = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
  // Letter by letter, so spacing and line breaks are the ones on the page.
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const at = range.getBoundingClientRect();
      ink.fillText(text.data[i], at.left - box.left, at.top - box.top + ascent);
    }
  }

  const answer = applyKernel(toGrey(ink.getImageData(0, 0, width, height)), KERNELS[0].kernel);
  const loud = loudness(answer);
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width * cell}px`;
  canvas.style.height = `${height * cell}px`;
  const image = context.createImageData(width, height);
  answer.forEach((value, i) => image.data.set([...colourOf(value / loud), 255], i * 4));
  context.putImageData(image, 0, 0);
}

export function Credit() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const [section, stage, words, canvas] = [sectionRef.current!, stageRef.current!, wordsRef.current!, canvasRef.current!];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const at = { x: 0, y: 0, aimX: 0, aimY: 0, pace: STROLL, then: 0, frame: 0, seen: false, followed: false };

    const draw = () => {
      stage.style.setProperty("--x", `${at.x}px`);
      stage.style.setProperty("--y", `${at.y}px`);
    };
    const step = (now: number) => {
      const share = 1 - Math.exp(-Math.max(0, now - at.then) / at.pace);
      at.then = now;
      at.x += (at.aimX - at.x) * share;
      at.y += (at.aimY - at.y) * share;
      draw();
      at.frame = Math.hypot(at.aimX - at.x, at.aimY - at.y) < 0.3 ? 0 : requestAnimationFrame(step);
    };
    const aim = (x: number, y: number, pace: number) => {
      at.aimX = Math.min(words.offsetWidth, Math.max(0, x));
      at.aimY = Math.min(words.offsetHeight * 0.8, Math.max(words.offsetHeight * 0.2, y));
      at.pace = pace;
      if (still.matches) {
        at.x = at.aimX;
        at.y = at.aimY;
        draw();
      } else if (!at.frame) {
        at.then = performance.now();
        at.frame = requestAnimationFrame(step);
      }
    };
    const rest = () => aim(words.offsetWidth * REST.x, words.offsetHeight * REST.y, STROLL);

    const arrival = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || at.seen) return;
      at.seen = true;
      at.x = -section.clientWidth * 0.3;
      at.y = words.offsetHeight * 0.4;
      rest();
    }, { threshold: 0.45 });
    arrival.observe(section);

    let isCurrent = true;
    const repaint = () => {
      paintWords(canvas, words);
      if (at.seen && !at.followed) rest();
    };
    const size = new ResizeObserver(repaint);
    void document.fonts.ready.then(() => isCurrent && size.observe(words));

    const follow = (event: PointerEvent) => {
      if (!at.seen) return;
      const box = words.getBoundingClientRect();
      at.followed = true;
      aim(event.clientX - box.left, event.clientY - box.top, FOLLOW);
    };
    const leave = () => {
      at.followed = false;
      if (at.seen) rest();
    };
    section.addEventListener("pointermove", follow);
    section.addEventListener("pointerdown", follow);
    section.addEventListener("pointerleave", leave);
    return () => {
      isCurrent = false;
      arrival.disconnect();
      size.disconnect();
      cancelAnimationFrame(at.frame);
      section.removeEventListener("pointermove", follow);
      section.removeEventListener("pointerdown", follow);
      section.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <footer ref={sectionRef} className="group/credit relative touch-pan-y overflow-hidden bg-[var(--poster-sky)] text-on-poster">
      <div className="mx-auto flex max-w-[1320px] flex-col px-6 pb-20 pt-24 max-lg:pb-[250px] max-sm:px-4 max-sm:pt-16">
        <div ref={stageRef} className="credit-stage relative z-10 w-fit text-[clamp(60px,14vw,176px)] lg:text-[clamp(60px,11.6vw,176px)]">
          <h2 ref={wordsRef} className="font-poster cursor-default select-none leading-[0.92]">
            Made with
            <br />
            curiosity
          </h2>
          <div aria-hidden className="lens-inside pointer-events-none absolute" style={{ background: `rgb(${colourOf(0).join(" ")})` }}>
            <div>
              <canvas ref={canvasRef} className="pixels max-w-none" />
            </div>
          </div>
          <div aria-hidden className="lens-rim pointer-events-none absolute left-0 top-0 rounded-full border-[7px] border-on-poster max-sm:border-[5px]" />
        </div>
        <p className="font-poster relative z-20 mt-10 text-[clamp(28px,3.3vw,48px)] leading-tight max-sm:mt-8">
          by{" "}
          <a
            href={PROFILE}
            target="_blank"
            rel="me noopener noreferrer"
            aria-label="Krushna Parmar on LinkedIn, opens in a new tab"
            className="credit-link group/name inline-flex items-center gap-[0.22em] whitespace-nowrap rounded-sm outline-offset-8 focus-visible:outline-on-poster"
          >
            <span>Krushna Parmar</span>
            <Icon name="arrow-right" className="size-[0.72em] -rotate-45 transition-transform duration-300 ease-out-soft group-hover/name:-translate-y-[3px] group-hover/name:translate-x-[3px]" />
          </a>
        </p>
      </div>
      <img
        src={pictureOf("owl")}
        alt=""
        loading="lazy"
        className="pointer-events-none absolute right-[5vw] top-[9%] h-[150%] w-auto max-w-none origin-bottom transition-transform duration-700 ease-out-soft group-has-[a:hover]/credit:-rotate-3 max-lg:bottom-[-190px] max-lg:right-4 max-lg:top-auto max-lg:h-[420px]"
      />
    </footer>
  );
}
