// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Counts visits for the owner's private page at /stats/. No cookies, and
 * nothing that says who somebody is. The server side is public/stats/hit.php.
 */
import { hrefOf, parseRoute } from "./router";

const COLLECTOR = "/stats/hit.php";
/** Set by the statistics page in the owner's own browser. */
const SKIP = "neura_skip_visits";
const BEAT_MS = 15_000;
/** Someone who has not touched the page for this long has walked away. */
const AWAY_MS = 120_000;

export type Action =
  | "opened template"
  | "copied code"
  | "downloaded code"
  | "exported network"
  | "copied share link"
  | "answered digits question"
  | "finished course task";

let view: { key: string; page: string; seconds: number; since: number | null; sent: number } | null = null;
let lastTouch = 0;

const isCounted = () => {
  if (!import.meta.env.PROD || navigator.webdriver) return false;
  try {
    return localStorage.getItem(SKIP) === null;
  } catch {
    return true;
  }
};

const send = (message: Record<string, unknown>) => {
  navigator.sendBeacon?.(COLLECTOR, JSON.stringify(message));
};

/** The address as the statistics name it: "/digits/3". A shared network is never part of it. */
export function pageName(hash: string) {
  const { page, part } = parseRoute(hash);
  return hrefOf(page, part).slice(1);
}

const isHere = () => document.visibilityState === "visible" && Date.now() - lastTouch < AWAY_MS;

/** Add the time since the last look, and start or stop the clock. */
function tick() {
  if (!view) return;
  const now = Date.now();
  if (view.since !== null) view.seconds += (now - view.since) / 1000;
  view.since = isHere() ? now : null;
}

function report() {
  tick();
  if (!view) return;
  const seconds = Math.round(view.seconds);
  if (seconds === view.sent) return;
  view.sent = seconds;
  send({ kind: "time", key: view.key, seconds });
}

function open() {
  const page = pageName(window.location.hash);
  if (view?.page === page) return;
  report();
  lastTouch = Date.now();
  view = {
    key: Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join(""),
    page,
    seconds: 0,
    since: document.visibilityState === "visible" ? Date.now() : null,
    sent: 0,
  };
  const query = new URLSearchParams(window.location.search);
  send({
    kind: "view",
    key: view.key,
    page,
    from: document.referrer,
    source: query.get("utm_source") ?? query.get("ref") ?? "",
    campaign: query.get("utm_campaign") ?? "",
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    width: window.screen.width,
    touch: navigator.maxTouchPoints > 1,
  });
}

/** Something worth knowing that is not a page: a template opened, code copied. */
export function note(action: Action, detail = "") {
  if (view) send({ kind: "action", key: view.key, action, detail });
}

export function startCounting() {
  if (!isCounted()) return;
  const touched = () => {
    const wasAway = !isHere();
    lastTouch = Date.now();
    if (wasAway) tick();
  };
  open();
  window.addEventListener("hashchange", open);
  for (const event of ["pointermove", "pointerdown", "keydown", "wheel", "touchmove"]) {
    window.addEventListener(event, touched, { passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") lastTouch = Date.now();
    report();
  });
  window.addEventListener("pagehide", report);
  window.setInterval(report, BEAT_MS);
}
