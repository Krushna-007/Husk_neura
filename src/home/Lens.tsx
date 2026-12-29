// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * An object with a lens over it. Inside the lens is the same picture after one
 * filter, value by value. Movement follows 21st "Lens reveal": pointer, finger
 * or arrow keys.
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { applyKernel, loudness, toGrey, type Grey, type Kernel } from "../lib/kernel";
import { colourOf } from "../lessons/digits/picture";
import { pictureOf, type PosterObject } from "./objects";

/** Rows of values for an object as tall as the stage. */
const ROWS = 150;
/** The lens covers most of the way to the pointer in this many milliseconds. */
const FOLLOW = 95;
const KEY_STEP = 32;

const greys = new Map<string, Promise<Grey>>();

function loadGrey({ id, width, height, tall }: PosterObject): Promise<Grey> {
  let grey = greys.get(id);
  if (!grey) {
    grey = (async () => {
      const image = new Image();
      image.src = pictureOf(id);
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.height = Math.round(ROWS * tall);
      canvas.width = Math.round((canvas.height * width) / height);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return toGrey(context.getImageData(0, 0, canvas.width, canvas.height));
    })();
    // A picture that did not load can be asked for again.
    grey.catch(() => greys.delete(id));
    greys.set(id, grey);
  }
  return grey;
}

function paint(canvas: HTMLCanvasElement, grey: Grey, kernel: Kernel) {
  const answer = applyKernel(grey, kernel);
  const loud = loudness(answer);
  canvas.width = grey.width;
  canvas.height = grey.height;
  const context = canvas.getContext("2d");
  if (!context) return;
  const image = context.createImageData(grey.width, grey.height);
  answer.forEach((value, i) => image.data.set([...colourOf(value / loud), 255], i * 4));
  context.putImageData(image, 0, 0);
}

export function Lens({ object, kernel }: { object: PosterObject; kernel: Kernel }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const place = useRef({ x: 0, y: 0, aimX: 0, aimY: 0, frame: 0, then: 0, touched: false });

  useEffect(() => {
    let isCurrent = true;
    loadGrey(object)
      .then((grey) => {
        if (isCurrent && canvasRef.current) paint(canvasRef.current, grey, kernel);
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [object, kernel]);

  const draw = () => {
    const { x, y } = place.current;
    stageRef.current?.style.setProperty("--x", `${x}px`);
    stageRef.current?.style.setProperty("--y", `${y}px`);
  };

  const step = (now: number) => {
    const at = place.current;
    const share = 1 - Math.exp(-Math.max(0, now - at.then) / FOLLOW);
    at.then = now;
    at.x += (at.aimX - at.x) * share;
    at.y += (at.aimY - at.y) * share;
    draw();
    const isThere = Math.hypot(at.aimX - at.x, at.aimY - at.y) < 0.3;
    at.frame = isThere ? 0 : requestAnimationFrame(step);
  };

  const aim = (x: number, y: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const at = place.current;
    // The lens keeps clear of the text: beside it on a wide page, above and below it on a narrow one.
    const radius = (stage.querySelector<HTMLElement>(".lens-rim")?.offsetWidth ?? 0) / 2;
    const isWide = window.matchMedia("(min-width: 1024px)").matches;
    const [left, top] = isWide ? [radius * 0.85, radius * 0.6] : [radius * 0.6, radius];
    at.aimX = Math.min(stage.clientWidth - radius * 0.6, Math.max(left, x));
    at.aimY = Math.min(stage.clientHeight - top, Math.max(top, y));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      at.x = at.aimX;
      at.y = at.aimY;
      draw();
    } else if (!at.frame) {
      at.then = performance.now();
      at.frame = requestAnimationFrame(step);
    }
  };

  // Rest on the part worth looking at, also after the window changes size.
  useEffect(() => {
    const stage = stageRef.current;
    const box = boxRef.current;
    if (!stage || !box) return;
    const at = place.current;
    at.touched = false;
    const rest = () => {
      if (at.touched) return;
      const [frame, picture] = [stage.getBoundingClientRect(), box.getBoundingClientRect()];
      aim(picture.left - frame.left + picture.width * object.look[0], picture.top - frame.top + picture.height * object.look[1]);
    };
    if (at.x === 0 && at.y === 0) {
      at.x = stage.clientWidth;
      at.y = stage.clientHeight * 0.7;
      draw();
    }
    rest();
    const observer = new ResizeObserver(rest);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(at.frame);
      at.frame = 0;
    };
  }, [object]);

  const follow = (event: PointerEvent) => {
    const box = stageRef.current!.getBoundingClientRect();
    place.current.touched = true;
    aim(event.clientX - box.left, event.clientY - box.top);
  };

  const handleKey = (event: KeyboardEvent) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!move) return;
    event.preventDefault();
    place.current.touched = true;
    aim(place.current.aimX + move[0] * KEY_STEP, place.current.aimY + move[1] * KEY_STEP);
  };

  const box = { "--shape": object.width / object.height, "--tall": object.tall } as CSSProperties;

  return (
    <div
      ref={stageRef}
      role="group"
      tabIndex={0}
      aria-label={`${object.label}. Move the lens with the arrow keys.`}
      onPointerDown={follow}
      onPointerMove={follow}
      onKeyDown={handleKey}
      className="lens-stage relative size-full touch-pan-y select-none outline-none max-lg:overflow-hidden"
    >
      <div ref={boxRef} className="lens-object" style={box}>
        <img key={object.id} src={pictureOf(object.id)} alt="" draggable={false} className="size-full animate-fade-in" />
      </div>
      <div aria-hidden className="lens-inside absolute" style={{ background: `rgb(${colourOf(0).join(" ")})` }}>
        <div>
          <div className="lens-object" style={box}>
            <canvas ref={canvasRef} className="pixels size-full" />
          </div>
        </div>
      </div>
      <div aria-hidden className="lens-rim pointer-events-none absolute left-0 top-0 rounded-full border-[7px] border-on-poster" />
    </div>
  );
}
