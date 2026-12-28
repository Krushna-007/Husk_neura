# Neura design

Change this file first, then the code.

## Genre
A product app for people learning and building neural networks. Dark and calm, with colour that means something.

## Structure
| Place | Address | Job |
|---|---|---|
| Home | `#/` | Choose what to do, or carry on |
| Playground | `#/playground` | Full control over a network, and the code for it |
| Handwritten digits | `#/digits` | A guided look inside one trained network |
| Courses | `#/courses` | Lessons that end in a network the student built |

Each place has its own picture language. The playground draws **shapes**: what size the data is. The digits lesson draws
**activations**: what the values are. They are never mixed on one screen.

## Playground
- Palette, 264px: search, layers by category, templates. Click to add, drag to place.
- Stage: cards that flow from top to bottom.
- Panel, 392px, in two halves. Top: the selected layer, or training settings. Bottom: the code or the summary.
  Both are visible together, so a change and its effect on the code are seen at once.
- A card shows the layer, its name, the shape in and out, its main settings and its parameters. Nothing is cut off.
- Everything a layer can do is in the panel: rename, every setting, turn off, duplicate, delete.

### Settings
The row is the control. A number row fills as it is dragged and takes an exact value when clicked. Yes or no is a switch.
A choice opens a menu. Changes apply at once and are one undo step each.

### Shape drawings
An image is a stack of sheets: more channels, more sheets; bigger image, bigger sheet. A sequence is a wide grid.
A vector is a bar. They come from the real shape, in the colour of the category.

## Handwritten digits
- Guide on the left, 400px. One idea per step: a sentence or two, something to try, one question.
- Stage on the right: the trained network, left to right. Each step moves the view to its layer.
- A pad is always there. Draw, and every layer follows.
- Warm values are positive, cold values are negative. Brightness is size. Pixels are never smoothed.
- Accuracy shown is measured on the 10,000 MNIST test digits by `scripts/train-digits.py`.

## Colour
One neutral, near black. Amber is the one next action, the selection and slider fills. Coral red is only for errors.
Seven category hues mark kinds of layers in the palette, on cards, in drawings and in the summary, and nothing else:
input and output green, core amber-orange, convolution blue, pooling teal, reshape yellow, regularization rose, sequence orchid.

## Type
Geist, and Geist Mono for shapes, numbers and code. 13px body, 15px names, 20 to 52px titles. Weights 400 and 500.

## Surfaces
Radius 6, 8 and 12. A raised thing has a 1px ring and a short dark drop. No glass, no glow, no gradients on chrome.

## Motion
Values change at once. Panels rise once, 220ms, `cubic-bezier(.23, 1, .32, 1)`. The lesson camera takes 700ms.
Press is `scale(.97)`. Nothing moves under reduced motion.

## Imagery
| Source | Job |
|---|---|
| Rune Icons outline | Controls |
| `LayerGlyph` | One drawing per layer type, showing what it does |
| `ShapeGlyph` | Data sizes |
| Activations | Digits lesson only |

## Patterns borrowed
Settings rows from 21st "Outline Inspector Panel". Card anatomy from 21st "Workflow Node Card".
Block list with coloured tiles from Plain. Research: `research/visual-builders-2026-12-28.md`.

## Copy
Sentence case. Buttons say verb and object. An empty state says what is missing and what to do.
