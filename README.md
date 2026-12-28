# 🧠 HuskML

> **"Because even neural networks deserve a GUI"**  
> *No more fighting with tensor dimensions at 3 AM. We've all been there.*

[![LinkedIn](https://img.shields.io/badge/Follow%20on-LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/company/huskml)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=for-the-badge)](LICENSE.md)
[![Live Demo](https://img.shields.io/badge/Try%20It-Live-gold?style=for-the-badge)](https://neura-huskml.maverickspectrum.com)

**Neura-HuskML** is a visual playground for designing deep learning architectures. Think Figma, but for neural networks—minus the design tears, plus the compile-time shape errors (we catch them early, promise 🙏).

---

## 🤔 Why Does This Exist?

Let's be honest: Writing `model.add()` 47 times to prototype a CNN feels like writing "I will not talk in class" on a blackboard. So we built this.

**Perfect for:**
- 🎓 **Students** learning ML who want to *see* what a ConvNet looks like before debugging PyTorch for 6 hours
- 🚀 **Researchers** rapidly prototyping architectures (no more forgetting which layer you just added)
- 👩‍🏫 **Educators** teaching DL concepts without students getting lost in boilerplate
- 🧪 **Hobbyists** who just want to build a cat classifier and move on with life

---

## ✨ Core Features

Neura has three places:

| Place | What it is for |
|---|---|
| **Playground** | Full control over a network, and the code for it |
| **Handwritten digits** | A guided walk through one trained network |
| **Courses** | Short lessons where you build as you read |

### 🔍 **The lens**
The home page starts with a museum object under a lens that runs a real 3 by 3 filter. Type other numbers and see
what they find. The code is in `src/home` and `src/lib/kernel.ts`.

### 🎨 **Playground**
Drag, drop, connect. It's like LEGO but for tensors.
- **28 layer types**: Dense, convolution, pooling, LSTM, embedding, merge and more
- **Every setting is editable**: Drag a row to change it, or click and type an exact value
- **Name layers, turn them off, duplicate them**: The code follows
- **Training settings**: Optimizer, learning rate, loss, epochs, batch size, validation and early stopping
- **Keras and PyTorch**: Both come with the network and a `train()` function
- **Live shape checks**: Every card shows the shape coming in and going out, and says why two layers do not fit
- **Several layers at once**: Hold Shift and drag, then duplicate, turn off or delete them together
- **Quick add**: Press Cmd or Ctrl + K, or point at a wire, to add a layer

### ✍️ **Handwritten digits**
Draw a digit and follow it through a network that reads 99.05% of the 10,000 MNIST test digits correctly.
- **Nine steps**: Pixels, filters, ReLU, pooling, combining patterns, flatten, dense, softmax and mistakes
- **Real numbers**: Point anywhere to see the sum behind a value
- **One question per step**, with an explanation

### 🔧 **Quality-of-Life Magic**
- **Share a link**: The link holds the whole network, nothing is uploaded
- **Export to JSON**: Save your work as a file
- **Autosave**: Your network is still there when you come back
- **Undo/Redo**: We all make mistakes (looking at you, accidental Dropout=0.99)
- **Templates**: Pre-built architectures so you don't start from scratch

---

## 🚀 Quick Start

### 🌐 Online (Zero Setup)
Just click → [huskml.maverickspectrum.com](https://neura-huskml.maverickspectrum.com)

### 💻 Local Development

```bash
# Clone this beauty
git clone https://github.com/Krushna-007/Husk_neura.git
cd Husk_neura

# Install dependencies
npm install

# Fire it up
npm run dev

# Open http://localhost:5173 (Vite will pick the next free port if busy)
```

**Tech Stack:** React + TypeScript + React Flow + Vite *(the good stuff)*

---

## 📖 How It Works

1. **Click layers** in the palette to chain them, or drag them onto the stage
2. **Connect them** by dragging from the dot under one to the dot above another
3. **Watch the code** generate in real-time on the right
4. **Copy & run** in your Jupyter notebook or Python script

**Pro tip:** Press Shift + T to tidy the layout and Shift + F to fit it on screen. Your future self will thank you.

---

## 🎯 Use Cases

| Use Case | Description |
|----------|-------------|
| **Rapid Prototyping** | Test 5 different architectures in 10 minutes |
| **Learning Tool** | See how CNNs and RNNs fit together |
| **Teaching** | Show students *why* dimensions matter |
| **Debugging** | Spot shape mismatches before writing a single line of code |

---

## 🎨 Design

A dark, calm editor where colour says what kind of layer something is. The rules
are in [design.md](design.md) and the colours in `src/styles/tokens.css`. The
digit network is trained by `scripts/train-digits.py` and runs in the browser
from `src/lessons/digits`.

Pictures come from open museum collections. `research/image-sources.md` lists where to find more.

---

## 📈 Visitors and going online

`./deploy.sh` tests, builds, keeps a copy of the version before and uploads the new one. `./deploy.sh --dry` only lists changes.

The site counts its own visits: `src/lib/visits.ts` sends them and `public/stats` keeps them in a SQLite file beside the
site. The page at `/stats/` shows visitors, sources, countries, pages, time and what people did. No cookies, no names, no
addresses: the code for a visitor changes every day. Set its password once, on the server:

```bash
php ~/neura-huskml.maverickspectrum.com/stats/set-password.php
```

Give links you share a name to see them apart: `?utm_source=linkedin&utm_campaign=launch`.

---

## 🔬 Summary

Next to the code is a summary that shows what the network on the stage costs.

- Trainable parameters per layer, with the arithmetic shown — a Conv2D reads
  `5x5 x 32 x 64 + 64 bias`
- Output shape and activation bytes per layer, from the same shape inference
  the canvas uses for validation, so the two cannot disagree
- Model totals: parameters, weight storage and activation memory at float32

Numbers are labelled with their provenance and nothing is invented: a layer
type the module does not model reports "not modelled", and a layer that shape
inference never reached reports "not connected". Those are different failures
and the totals report them separately, so a partial total never reads as a
complete one.

Verified against LeNet: 832 / 51,264 / 376,440 / 10,164 / 850 = **439,550
parameters**, matching both the Keras and PyTorch models it generates.

---

## 🙏 Attribution

- **Visual Concept Inspiration**: Shoutout to [blockdl.com](https://blockdl.com) for pioneering the drag-and-drop ML editor concept
- **Icons**: Rune Icons
- **Graph Engine**: [React Flow](https://reactflow.dev)
- **Vibes**: Countless cups of chai ☕

---

## 📜 License

**AGPL-3.0** — Use it, fork it, modify it. Just share your improvements back with the community.  
See [LICENSE.md](LICENSE.md) for the legal jazz.

---

## 🤝 Contributing

Found a bug? Want to add a feature? PRs are welcome!  
*(No judgment if it's your first one—we've all been there)*

---

## 💌 Made with ❤️ (and a lot of coffee)

Built by folks who got tired of manually writing `Conv2D((3, 3), activation='relu')` for the 100th time.

**Connect with us:**  
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Follow-0077B5?style=flat&logo=linkedin)](https://www.linkedin.com/company/huskml)

---

*P.S. If this saved you from a tensor shape error, consider giving us a ⭐ on GitHub. It fuels our dopamine receptors.*
