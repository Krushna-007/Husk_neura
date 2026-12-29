// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Time, springs and beats. Everything in the film is a function of the second it is at. */
export const BEAT = 60 / 134;
export const LENGTH = 38.4;

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** 0 before `from`, 1 after `to`. */
export const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const out = (x: number, power = 4) => 1 - (1 - x) ** power;
export const into = (x: number, power = 3) => x ** power;
export const both = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** A damped spring from 0 to 1, `since` seconds after it was let go. */
export function spring(since: number, stiffness = 18, damping = 0.82): number {
  if (since <= 0) return 0;
  if (damping >= 1) return 1 - Math.exp(-stiffness * since) * (1 + stiffness * since);
  const swing = stiffness * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * stiffness * since) * (Math.cos(swing * since) + ((damping * stiffness) / swing) * Math.sin(swing * since));
}

/** A value that is sent to new places over time. Each send adds one spring. */
export class Track {
  private sends: [at: number, change: number, stiffness: number, damping: number][] = [];
  private last: number;
  constructor(private start: number) { this.last = start; }
  to(at: number, value: number, stiffness = 14, damping = 1) {
    this.sends.push([at, value - this.last, stiffness, damping]);
    this.last = value;
    return this;
  }
  at(t: number) {
    return this.sends.reduce((sum, [at, change, stiffness, damping]) => sum + change * spring(t - at, stiffness, damping), this.start);
  }
}
