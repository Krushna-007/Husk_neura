# Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
# No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
"""The soundtrack: the song cut on its bar lines, and short sounds on what the hand and the cards do.

python3 -I video/tools/sound.py song.m4a out.wav     (needs numpy and ffmpeg)
"""
import subprocess
import sys
import wave

import numpy as np

RATE = 48000
BEAT = 60 / 134
BAR = 4 * BEAT
LENGTH = 38.4
DROP = 57.84  # where the drop lands in the song
random = np.random.default_rng(7)

song_path, out_path = sys.argv[1:3]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", song_path, "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
song = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
at = lambda seconds: int(round(seconds * RATE))
total = at(LENGTH)
mix = np.zeros((total, 2))


def lay(start, film_from, film_to, fade_in, fade_out):
    """Put song seconds from `start` at film_from. Fades have equal power."""
    first, last = at(film_from), min(total, at(film_to))
    piece = song[at(start) : at(start) + last - first].copy()
    if fade_in:
        n = at(fade_in)
        piece[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    if fade_out:
        n = at(fade_out)
        piece[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None]
    mix[first:last] += piece


CUT = 12 * BAR  # bar 12 of the film: the jump to the last eight bars
JOIN = 0.02
second = DROP + 82 * BAR + 8 * BAR
lay(DROP - 4 * BAR, 0, CUT + JOIN / 2, 0.05, JOIN)
lay(second - JOIN / 2, CUT - JOIN / 2, LENGTH, JOIN, 1.2)
effects = np.zeros((total, 2))


def noise(seconds, low, high):
    n = at(seconds)
    spectrum = np.fft.rfft(random.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / RATE)
    spectrum *= np.exp(-((np.log(np.maximum(f, 1)) - np.log((low * high) ** 0.5)) ** 2) / (2 * (np.log(high / low) / 2) ** 2))
    sound = np.fft.irfft(spectrum, n)
    return sound / np.abs(sound).max()


def put(sound, beat, level, side=0.0):
    """The loudest point of a sound lands on the beat."""
    start = at(beat * BEAT) - int(np.abs(sound).argmax())
    cut = max(0, -start)
    end = min(total, start + len(sound))
    if end > start + cut:
        for channel, pan in ((0, 1 - max(0, side)), (1, 1 + min(0, side))):
            effects[start + cut : end, channel] += sound[cut : end - start] * level * pan


def tick(low, high, fall):
    sound = noise(0.09, low, high)
    return sound * np.exp(-np.arange(len(sound)) / RATE / fall)


def thud():
    t = np.arange(at(0.16)) / RATE
    return np.sin(2 * np.pi * (92 * t + 26 * (1 - np.exp(-t * 40)) / 40 * 6)) * np.exp(-t / 0.035) + 0.25 * np.pad(tick(700, 2600, 0.008), (0, len(t)))[: len(t)]


def sweep(seconds, peak):
    n = at(seconds)
    x = np.linspace(0, 1, n)
    shape = np.where(x < peak, (x / peak) ** 2.2, ((1 - x) / (1 - peak)) ** 2)
    return noise(seconds, 500, 3800) * shape


for i in range(9):  # the cards
    put(thud(), 24 + i if i < 8 else 31.5, 0.34, 0.25)
for beat in (34, 46):  # the clicks
    put(tick(1800, 5200, 0.006), beat, 0.4)
    put(tick(1500, 4000, 0.006), beat + 0.2, 0.2)
for i in range(8):  # the slider
    put(tick(2400, 6500, 0.005), 37 + i / 2, 0.2 + 0.015 * i, 0.3)
for i in range(4):  # one filter after another, and the dive
    put(tick(900, 3000, 0.012), 12 + i, 0.16)
put(sweep(1.1, 0.86), 15.98, 0.2)
put(sweep(0.7, 0.55), 2.3, 0.09, 0.4)
put(sweep(0.8, 0.6), 31.9, 0.13)
for i in range(7):  # the flight
    put(sweep(0.4, 0.45), 52.25 + i, 0.12, 0.5 if i % 2 else -0.5)
put(sweep(0.6, 0.6), 76.1, 0.12, 0.4)

both = mix * 0.8 + effects
peak = np.abs(both).max()
both *= min(1, 0.6 / peak)
with wave.open(out_path, "wb") as file:
    file.setnchannels(2)
    file.setsampwidth(2)
    file.setframerate(RATE)
    file.writeframes((np.clip(both, -1, 1) * 32767).astype("<i2").tobytes())
print(f"{LENGTH} s, peak {peak:.2f} before levelling")
