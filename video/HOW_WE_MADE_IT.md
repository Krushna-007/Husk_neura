# How we made the Neura launch film, and how to make the next one

Written on 28 December 2026, right after the first film, for whoever makes the next one: a person or an AI assistant with no
memory of this one. It says what we did, why, which numbers worked and what went wrong.

- The result: 38.4 seconds, 1920 x 1080, 60 fps, no voice, cut to music. 2,304 frames.
- `STORYBOARD.md` is the film beat by beat. `README.md` is the short list of commands.

## 1. The brief

> A launch video like six SaaS launch films on X. Real platform footage, creative visuals, cinematic, tuned to the music.
> Music: "Celtic Rumors" by Approaching Nirvana.

The six films: [1](https://x.com/Manixh02/status/2137186397023080774), [2](https://x.com/mynameisyahia/status/2136600291478798415),
[3](https://x.com/sumitthq/status/2135039347342926138), [4](https://x.com/ozzyxs1a/status/2134354831590769081),
[5](https://x.com/KrishKalaria/status/2134937448191066588), [6](https://x.com/saurra3h/status/2134553913915547839).

What they have in common, seen by looking at their frames and not by guessing:

| They do | We did |
|---|---|
| Flat grounds that flip on the beat | The five poster colours of the site, one per beat on the drop |
| One claim per shot, in very large type | 2 to 6 words, 150 to 320 px high |
| One thing stays in the middle while the world changes | The lens stays still, the object behind it changes |
| The real product, large and close | Photographs of the app, never a drawing of it |
| Numbers that count | 99.05%, from the real test score |
| A short last card: mark, line, address | The last bar and the ring out |

## 2. The order of work

1. Watch the references. Write down what each does well, in one line.
2. Choose the music. Measure its tempo and find its drop **before** writing a shot.
3. Find one idea that only this product could have.
4. Write the storyboard as a table with beats down the side.
5. Photograph the real app.
6. Build the film as a web page where every frame is a function of time.
7. Look at contact sheets. Fix. Look again. Most of the quality comes from here.
8. Make the sound.
9. Render, then check the **finished file**, not the page.

Do not swap 2 and 4. A film cut to music has its lengths decided by the music.

## 3. The idea

Neura's home page has a lens that shows what a network sees. So the film is a trip through that lens: a horse, the lens, the
pixels, one pixel, and out on the drop. Everything after it is the product, and it ends where it began.

Ask of an idea: could another company use this film by changing the logo? If yes, look further.

## 4. The music

### Measure it
- Decode to mono with ffmpeg and measure with numpy. "Celtic Rumors" is 134.0 BPM and does not drift.
- One beat = 60 / 134 = 0.44776 s. One bar = 4 beats = 1.791 s.
- The drop is at 57.84 s. The last bright section begins at 204.70 s, exactly 328 beats later. The song ends at 233.36 s.
- To find a tempo: take the energy above 2 kHz in 5 ms steps, look at how it rises, and test tempos until the rises line up
  over the whole song, not only over ten seconds.

### Cut it
The song is 7:29 and the film 38 s. Two pieces, joined on a bar line:

| Film | Song | What it is |
|---|---|---|
| 0 to 21.49 s | 50.68 to 72.17 s | Four quiet bars, the drop, eight bars |
| 21.49 to 38.4 s | 219.03 s to the end | The last eight bars and the ring out |

- The drop falls on beat 16 of the film (7.164 s), the second lift on beat 48, the last hit on beat 80.
- The join is a 20 ms crossfade of equal power on a bar line. It works because the tempo is constant and both sides are loud.
- Use the song's own ending. A fade in the middle of a phrase sounds unfinished.

### Keep the contrast
The first mix raised the quiet bars so phones would play them. The drop was then only 2 dB louder and lost its force. Without
that, it is about 4.5 dB louder. **Do not lift the quiet part.**

### Sounds on the picture
Short, quiet, made in `tools/sound.py`, no samples: a thud when a card lands, a tick for a click, small ticks for the slider, a
sweep into the drop and between layers. The loudest point of a sound goes on the beat, not its start.

### Loudness
-14.2 LUFS, peak -4.5 dBFS. About -14 LUFS with peaks under -1 is a safe target for social sites.

## 5. The storyboard

Time is written in beats. "24 to 32" survives a change of music; "10.7 s to 14.3 s" does not.

- One scene, one claim.
- A viewer needs about half a second plus 0.3 s a word to read a title. The only exception is one word per beat on the drop.
- Change the pace: slow opening, five cuts in five beats, a rest on the logo, then longer shots.
- Say what is real in every row. A row where nothing is real is a weak shot.

## 6. Real footage without a screen recording

Screen recordings are soft, have a fixed speed and a shaky hand. We photographed parts of the app and moved them ourselves.

`tools/capture.mjs` opens the dev server with Playwright and Chrome:
- 1600 x 900 window at scale 3, so we can zoom in closely and stay sharp.
- The app whole, the app **without** its cards, and every card alone. So cards can land one by one, and then the camera pulls
  back to show that they were in the app all along.
- The place and size of each card is saved to `playground.json`. The film uses the app's own pixels as its units.
- The generated code is saved as text and typeset again, so a number can change in it.

Traps:
- A card photographed with a clear background also shows what lies above it. Hide toolbars and handles first.
- The code editor only draws the lines you can see. Use a 3000 px high window to get all of them.

Even better than a photograph is the real code. The film imports `applyKernel` and the trained digit network from `src/`. The
numbers in the opening, the layers in the flight and the reading of the seven are computed, not drawn.

## 7. The engine

`film.ts` puts one function on the page: `window.seek(t)`. It draws the film at `t` seconds. No timers, no CSS animations, no
random numbers, nothing that remembers the frame before. That gives three things:
- the same frame every time,
- any moment can be looked at alone (`?at=12.5`),
- frames can be made in any order, by many browsers at once.

| Part | Job |
|---|---|
| `scene(from, to, ground, build)` | A shot between two beats. `build` returns its draw function |
| `title(parent, lines, from, to)` | Words that come into focus one after another and leave together |
| `Track` | A value sent to new places over time, one spring for each send. Cameras, cursors, the lens |
| `spring(since, stiffness, damping)` | 0 to 1 with a natural stop. 12 to 21 stiff, 0.72 to 1 damped |
| `cursor(parent)` | A pointer that presses on given moments |
| `drawObject(...)` | An object and its lens on one canvas, so they cannot come apart |

### Movement that worked
- Things that land: stiffness 21, damping 0.72, from 25% too large and turned 7 degrees.
- Cameras: stiffness 7, damping 1. They never swing past.
- Zooms move the **logarithm** of the scale. Otherwise a zoom looks fast at one end and slow at the other.
- A hold is never frozen: 5% of slow push over the shot.
- A title that has landed does not move at all.
- A scene is already moving when it is cut to. All entries begin 0.15 s early (`EARLY`). Without it, every cut opened on an
  empty colour for a few frames.

### Look
Flat poster colours, one heavy typeface, real objects, dark interface. No glow, gradients, glass or floating shapes.

## 8. Looking at it

```bash
node video/tools/frames.mjs sheet.jpg 4 0 5.8 12.3 16.5 24.8 33.9 46.3 57 72.6
```

One picture with those beats side by side. Look at three kinds of moments: the middle of each shot, the first frames after each
cut, and the middle of each move. The first full look found all of these:

| Seen | Cause | Fix |
|---|---|---|
| Two titles on top of each other | Their draw functions were never called | Call them |
| Cards cut off by the edge | The camera was centred on the card, not beside the title | Move the camera, zoom less |
| A window over a title | It rose too far | Lower it. Titles own their space |
| The hand beside the button | Positions typed by eye | Take positions from the page |
| Only noise in the lens | A filter that does not suit the object | Choose the filter for each object |
| Bits of the next layer in the gap | Everything in depth was visible | Show only the next layer |
| A small last row of digits | Ten in one line | Two rows of five |
| Empty colour after cuts | Entries began on the cut | Begin 0.15 s early |

## 9. Rendering

`tools/render.mjs`:
1. Splits the film into pieces of 48 frames and gives them to 6 browsers.
2. Photographs each frame **8 times** over half a frame of time and takes the mean. That is real motion blur, like a camera with
   a 180 degree shutter. With 4, fast things showed separate edges.
3. Sends the photographs straight to ffmpeg (H.264, CRF 14), then joins the pieces and adds the sound.

It took 216 s on this Mac for 2,304 frames, which are 18,432 photographs. With 4 per frame and 5 browsers it took 107 s, which is
right for drafts.

Traps, and each one cost a render:
- **Blur across a cut.** The parts of one frame must all belong to one scene. `seek(t, now)` takes the moment to draw and the
  moment that picks the scene.
- **Blurred counters.** Numbers and switches use the moment of the whole frame (`frame`), or "63%" and "68%" are drawn over each
  other.
- **Wrong colours.** Chrome's JPEG photographs use the BT.601 matrix and HD video uses BT.709. Without
  `in_color_matrix=bt601` everything comes out darker. Check one flat corner: tomato must be `#f2603f`; ours reads `#f1603d`.

## 10. Checking the finished file

| Check | How | Ours |
|---|---|---|
| Length and frames | `ffprobe` | 38.4 s, 2,304 |
| Cuts are on the beat | Difference between frames with `tblend` and `signalstats`, jumps against the beats | On the first frame of the beat, every one |
| Music is on the beat | Rises above 2 kHz around ten beats | 5 ms |
| Loudness | `ebur128` | -14.2 LUFS |
| Nothing frozen | Long stretches without any difference | Only where wanted |
| Look | A frame every half second, and three frames around each cut | Looked at one by one |

An assistant cannot hear. The numbers say the join is clean, but **a person has to listen**, above all at 0:21.

## 11. Tools we looked at

| Tool | Good for | Used |
|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) | HTML to video. Rules for story, sound and review | Its rules |
| [product-launch-motion](https://github.com/AbubakrChan/product-launch-motion) | Music first, springs, `seek(t)`, blur from part frames | Its method |
| filming-software, a skill in our own kits | Rhythm of shots, hard cuts | As the playbook |
| [motion-video-kit](https://github.com/echris6/motion-video-kit) | Patterns from 28 launch films | For ideas |
| [Remotion skills](https://github.com/remotion-dev/skills) | Video in React | No |
| DaVinci Resolve | Camera footage, colour, long edits | Not needed: nothing was filmed |
| 21st.dev | Its library of launch films is good for finding shots. It does not make a video from a prompt | For ideas |

Why our own page and not a framework: the film uses the app's code, fonts and pictures directly, and `seek(t)` is all that a
renderer needs. Take HyperFrames or Remotion when a film needs captions, a voice or templates.

## 12. The next film

**Same product, new feature.** Copy a scene in `film.ts`, photograph the new screen, keep the engine and the tools.

**Another product.** Take `time.ts`, `tools/` and the first 180 lines of `film.ts`. Replace colours, typeface and objects.

**Another song.** Change `BEAT` in `time.ts`, and `BEAT`, `DROP` and the pieces in `tools/sound.py`. The shots follow, because they
are written in beats. Then read every title again: a faster song gives less time to read.

**Tall, for Reels and Shorts.** Do not crop. Titles go on top, the picture below, and type gets about 30% smaller. The number
1920 x 1080 is in `index.html`, `film.ts`, `tools/frames.mjs` and `tools/render.mjs`.

**Shorter.** Beats 0 to 24 and 76 to the end already make a film of about 15 s: the lens, the drop, the name, the address. The
sound needs a new cut.

### Checklist
- [ ] References watched and described
- [ ] Tempo and drop measured
- [ ] One idea that belongs to this product
- [ ] Storyboard in beats, with what is real in every row
- [ ] App photographed at scale 3
- [ ] Contact sheets: middles, cuts, moves
- [ ] Every number in the film is true
- [ ] Rendered with 8 parts a frame
- [ ] Finished file: length, cuts, beat, loudness, colour
- [ ] A person listened to it once
- [ ] The artist's rules for using the music were read before posting

### A request to start from
> Make a launch film for [product], about [30] seconds, cut to [song]. Read `video/HOW_WE_MADE_IT.md` first and follow its order.
> Measure the music, then show me one idea and a storyboard in beats before you build. Use the real app and real numbers.
> Look: [three words]. Avoid: [what you do not want]. Finish with the checks in part 10.

## 13. What is not in this repository

The song and the finished film. The song was downloaded for this film only and stays on one Mac; the film is in `video/out`, which
git ignores. Before posting, read the artist's pages on
[using the music](https://www.approachingnirvana.com/youtube) and [exceptions](https://www.approachingnirvana.com/exceptions).
