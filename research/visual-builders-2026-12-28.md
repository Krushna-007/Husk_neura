# Visual network builders and digit explainers

Looked at on 28 December 2026. [verified] means seen running or read in the code or repository.
[reported] means the project says so. [unverified] means it could not be checked.

## Bottom line

1. Building and explaining are different jobs. Every good tool does one of them. Neura gets a home with a
   playground, a digits lesson and courses, instead of one screen that tries to be all three.
2. A builder is a palette, typed cards, a full settings panel and code that updates beside them. The activation
   pictures only work for one small fixed network.
3. An explainer needs a trained network, a place to draw, and steps that move the view to one layer at a time.

## Builders

| Tool | What it does well | What to avoid or do better |
|---|---|---|
| [BlockDL](https://github.com/Aryagm/blockdl), 87 stars | Home splits "Open Designer" and "Start Courses". Lessons limit the palette and check progress live [verified] | No training settings, no settings panel in view [verified]. Very close to old Neura, so Neura has to go further |
| [ENNUI](https://math.mit.edu/ennui/), MIT, [205 stars](https://github.com/martinjm97/ENNUI) | Optimizer, loss, learning rate, epochs and batch size are first-class. Trains in the browser. Copies a link to the model [verified] | Dated look, small unlabelled blocks [verified] |
| [NetBuilder](https://github.com/ashah1002/NetBuilder), 5 stars | Card shows in and out shapes. Parameter panel has a slider and an exact number. Layers can be named [verified] | Few layers [verified] |
| [NeuroBranch](https://github.com/sanjayrohith/NeuroBranch), 16 stars | Blocks, code and split views. Quiet dark look [verified from screenshots] | Desktop only [reported] |
| [DL-Playground](https://github.com/dsgiitr/DL-Playground), 31 stars | Turns a selection into a reusable block, exports an image [reported] | Needs a backend [reported] |
| [Deep Network Designer](https://www.mathworks.com/help/deeplearning/ref/deepnetworkdesigner-app.html) | Properties pane plus an Analyze step before training [reported] | Needs MATLAB |
| [VisionForge](https://visionforge.forgeopus.org), 15 stars | Import, save, validate and export in one bar [verified] | Neon landing page. The editor never finished loading [verified] |
| [Netron](https://github.com/lutzroeder/netron), 33.8k stars | The standard for reading a finished model: vertical flow, coloured headers [reported] | A viewer, not an editor |

## Explainers

| Tool | What it does well | Note |
|---|---|---|
| [TensorFlow Playground](https://playground.tensorflow.org/) | Data left, result right, short notes beside the parts they explain [verified] | |
| [CNN Explainer](https://poloclub.github.io/cnn-explainer/), 9.2k stars | One row per filter, click a map to see its sum [verified] | One fixed network, which is why it works |
| [CNN Explorer](https://moralesangel.github.io/cnn-explorer/) | Draw a digit, live prediction, steps that move the camera [verified]. 98.86% test accuracy [reported] | Long text in each step |

## Used in Neura

- Home with three ways in (BlockDL).
- Cards with in and out shapes, named layers, slider plus exact number (NetBuilder).
- Optimizer, loss, learning rate, epochs and batch size feeding the code, and a share link (ENNUI).
- Top to bottom flow with coloured categories (old Neura, Netron).
- Trained weights, a draw pad, camera steps, a sliding kernel, one question per step (CNN Explorer, CNN Explainer).

Not done: training in the browser, reusable blocks made from a selection.

## Conflicts and gaps

- buildaneuralnet.net was down, so [BuildANeuralNet](https://github.com/JavaNoTea/BuildANeuralNet) was only read, not run.
- [nn_vis](https://adamharley.com/nn_vis/) and the
  [Imperial CNN demo](https://transport-systems.imperial.ac.uk/tf/ml-demos/home-content.html) came up in search and were not opened.
- UI8 refuses automated reading, so its kits were compared from search listings only.
