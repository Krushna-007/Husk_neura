# Assets

| Pack in the library | Files here | Job |
|---|---|---|
| `geist` | `public/fonts/Geist.woff2`, `public/fonts/GeistMono.woff2` | All type |
| `runeicons` (outline) | `src/assets/icons/*.svg` | Control icons |
| `poligrapher-grotesk` | `public/fonts/Poligrapher-Bold.woff2` | Page titles |

Pictures: seven museum objects in `public/objects`, listed with their sources in `research/image-sources.md`.

Everything else is drawn from data:

| Drawing | Code | Job |
|---|---|---|
| Layer glyphs | `src/components/LayerGlyph.tsx` | One per layer type, showing what it does |
| Shape glyphs | `src/components/ShapeGlyph.tsx` | How big the data is |
| Activations | `src/lessons/digits` | The digits lesson, from trained weights |

Launch film (`video/`): the same fonts and museum objects, and photographs of the app in `video/assets/ui`, made by
`video/tools/capture.mjs`. Music: "Celtic Rumors", Approaching Nirvana.
