# Neura design

Locked before the UI was rebuilt. Change this file first, then the code.

## Genre
A product app: a dark editor where the network is the picture. Everything that is not data stays quiet.

## The idea
Every layer shows what it computes. A sample goes in on the left and its real activations appear in each
layer, so the picture changes when the network does. Nothing on the stage is decoration: if it glows, it is a value.
Weights are random and seeded, and the interface says "untrained" wherever that matters.

## Shell
- Top bar, 48px: project actions.
- Stage: the network, left to right. Status at the top left, view tools at the top right.
- Layer bar: the settings of the selected layer, floating at the bottom of the stage. Always in the same place.
- Library strip along the bottom, 132px: layers and templates.
- Right panel, 380px: code and Inspector.
- Panels are split by 1px lines, not floated as cards. Below 1024px the right panel lies over the stage.

## Drawing outputs
| Output | Drawn as |
|---|---|
| Image (height, width, channels) | One picture per channel, up to 32, eight to a column |
| Sequence (steps, features) | A heat map, time across |
| Vector | A column of cells |
| Output layer, up to 16 values | Labelled bars |
| Unknown or too large | An empty frame that says why |

Brightness is magnitude. Pixels are never smoothed. Wires leave from the rows they carry, and brighter rows have
stronger wires. Layers that mix all of their input fan out; layers that pass it on run straight across.

## Colour
One neutral, near black. One activation scale: near black, indigo, magenta, coral, amber, cream. The accent is its
amber end and marks the one next action, the selected layer and slider fills. Coral red is only for errors.
No category colours, no gradients on chrome.

## Type
Geist for everything, Geist Mono for shapes, settings and code. 13px body, 15px layer names, 24 to 40px for the one big
number or question on a screen. Weights 400 and 500.

## Surfaces
Radius 4, 6 and 10. Only things that float have an edge and a short shadow.

## Motion
Values change at once. Panels rise once, 220ms, `cubic-bezier(.23, 1, .32, 1)`. Press is `scale(.97)`. Nothing moves
under reduced motion.

## Copy
Sentence case. Buttons say verb and object. An empty state says what is missing and what to do.
