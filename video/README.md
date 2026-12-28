# Launch film

`film.ts` draws the film: every frame is a function of its time. The storyboard is in
`STORYBOARD.md`. Why it is made this way, what went wrong and how to make the next one: `HOW_WE_MADE_IT.md`.

```bash
npx vite --port 5183 --strictPort
```

Then open `http://localhost:5183/video/index.html?play` to watch it without sound, or `?at=12.5` for one moment.

| Step | Command |
|---|---|
| Photograph the app again | `node video/tools/capture.mjs` |
| Look at some beats | `node video/tools/frames.mjs sheet.jpg 4 0 16.5 24 60` |
| Sound | `python3 -I video/tools/sound.py song.m4a sound.wav` |
| Film | `node video/tools/render.mjs sound.wav video/out/neura-launch.mp4` |

Needs Google Chrome, ffmpeg, numpy and a global Playwright.
