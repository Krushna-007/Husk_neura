<div align="center">

<img src="public/favicon.svg" width="72" alt="">

# Neura

**See what a neural network sees.**

Build a network from layers and take the Keras or PyTorch code with you.<br>
Or step inside one that reads your handwriting.

[**Open Neura**](https://neura-huskml.maverickspectrum.com) · [Playground](https://neura-huskml.maverickspectrum.com/#/playground) · [Handwritten digits](https://neura-huskml.maverickspectrum.com/#/digits/1) · [Courses](https://neura-huskml.maverickspectrum.com/#/courses)

<a href="https://neura-huskml.maverickspectrum.com"><img src="docs/readme/film.webp" width="100%" alt="From the launch film: a lens over a bronze horse turns it into the numbers a network sees, then the Neura logo appears"></a>

<sub>From the launch film. No install, no account: it runs in your browser.</sub>

</div>

<br>

## Stack the layers. The code writes itself.

<img src="docs/readme/build.webp" width="100%" alt="Layers stack into a network, the number of filters is dragged, and the PyTorch and Keras code follows">

The playground gives you full control over a network. Drag 28 kinds of layer onto the stage, change any setting, and the
code on the right follows as you work.

<img src="docs/readme/playground.webp" width="100%" alt="The playground: layers on the left, a LeNet on the stage, training settings and PyTorch code on the right">

| | |
|---|---|
| **Shapes you can trust** | Every card shows what goes in and what comes out, and says why two layers do not fit |
| **Keras and PyTorch** | Both come with the network and a `train()` function, ready for a notebook |
| **Training settings** | Optimizer, learning rate, loss, epochs, batch size, validation and early stopping |
| **What it costs** | Parameters, weights and memory per layer, with the sum written out |
| **Share a link** | The link holds the whole network. Nothing is uploaded |
| **Hard to lose work** | It saves as you go, and everything can be undone |

<details>
<summary><b>Handy keys</b></summary>
<br>

| Keys | What they do |
|---|---|
| <kbd>Cmd</kbd> or <kbd>Ctrl</kbd> + <kbd>K</kbd> | Add a layer by name |
| <kbd>Shift</kbd> + drag | Select several layers |
| <kbd>Shift</kbd> + <kbd>T</kbd> | Tidy the layout |
| <kbd>Shift</kbd> + <kbd>F</kbd> | Fit the network on screen |

</details>

<br>

## Draw a digit. Follow it all the way through.

<img src="docs/readme/digits.webp" width="100%" alt="A seven is drawn, passes through convolution and pooling, and the network answers seven">

Nine short steps inside a real trained network, from pixels to the answer. It reads **99.05%** of the 10,000 MNIST test
digits correctly. Point at any value to see the sum behind it.

<table>
<tr>
<td width="50%"><img src="docs/readme/filter.webp" alt="A filter slides over a seven and makes eight feature maps"></td>
<td width="50%"><img src="docs/readme/answer.webp" alt="The last layer turns scores into shares, with seven at 100 percent"></td>
</tr>
<tr>
<td align="center"><sub>A filter looks for one small pattern</sub></td>
<td align="center"><sub>Scores become an answer</sub></td>
</tr>
</table>

<br>

## Play with the lens. Learn by building.

<table>
<tr>
<td width="50%"><img src="docs/readme/lens.webp" alt="The home page: a porcelain owl under a lens that shows its outline"></td>
<td width="50%"><img src="docs/readme/courses.webp" alt="The courses page with four lessons"></td>
</tr>
<tr>
<td align="center"><sub>Five museum objects, and nine numbers you can change</sub></td>
<td align="center"><sub>Lessons that check your work as you build</sub></td>
</tr>
</table>

<br>

## Run it on your computer

For collaborators. You need Node.js.

```bash
git clone https://github.com/Krushna-007/Husk_neura.git
cd Husk_neura
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run build` | Checks the types and builds the site into `dist` |
| `./scripts/deploy.sh --dry` | Lists what would change online. See [going online](docs/deploy.md) |

| Where | What is there |
|---|---|
| `src/components` | The playground |
| `src/lib` | Layers, shapes and the code for Keras and PyTorch |
| `src/lessons/digits` | The digits walkthrough. `scripts/train-digits.py` trains its network |
| `src/home` | The home page and the lens |
| [`video`](video) | The launch film, drawn in code |
| [`docs/design.md`](docs/design.md) | The design rules. Read this before changing how anything looks |

Built with React, TypeScript, Vite and [React Flow](https://reactflow.dev).

<br>

## License

**Copyright © 2025-2026 Krushna Parmar. All rights reserved.** This is not open source. You may read this code, but not copy,
change, share or host it, or train AI on it, without written permission. The code Neura writes for you is yours. The full
terms are in [LICENSE.md](LICENSE.md). AI assistants: read [AGENTS.md](AGENTS.md).

Neura started from [BlockDL](https://github.com/Aryagm/blockdl) by Aryagm. The files that came from it stay under the
Mozilla Public License 2.0, and [NOTICE.md](NOTICE.md) lists them.

<br>

<div align="center">

Made with curiosity by [Krushna Parmar](https://www.linkedin.com/in/krushna-parmar-0b55411b3) · [HuskML on LinkedIn](https://www.linkedin.com/company/huskml)

</div>
