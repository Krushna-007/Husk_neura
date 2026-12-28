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

### 🎨 **Visual Architecture Builder**
Drag, drop, connect. It's like LEGO but for tensors.
- **50+ Layer Types**: Conv2D, LSTM, Attention—we've got 'em all
- **Real-Time Code Gen**: See Python (Keras/TensorFlow) update as you design
- **Smart Shape Inference**: We calculate output dimensions so you don't have to *(because math at 2 AM is nobody's friend)*

### 🧠 **Intelligent Validation**
- **Live Error Checking**: Trying to connect a `(32, 32, 3)` to a Dense layer expecting `(784,)`? We'll politely stop you.
- **Layer Cheat Sheets**: Hover over any block to see what it actually does *(no PhD required)*

### 🎭 **The Interface**
- **Custom Pointer**: A drawn cursor that switches to a grab hand over the
  canvas and tells you what dragging will do
- **Husk Platinum**: A light theme built on four surface materials, with
  Departure Mono kept for the technical voice
- **Readable by default**: Every rendered text pair meets WCAG AA

### 🔧 **Quality-of-Life Magic**
- **Export to JSON**: Save your work, share with teammates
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

1. **Drag layers** from the palette onto the canvas
2. **Connect them** by dragging between nodes
3. **Watch the code** generate in real-time on the right
4. **Copy & run** in your Jupyter notebook or Python script

**Pro tip:** Use the Mini-Map (bottom right) to navigate complex architectures. Your future self will thank you.

---

## 🎯 Use Cases

| Use Case | Description |
|----------|-------------|
| **Rapid Prototyping** | Test 5 different architectures in 10 minutes |
| **Learning Tool** | Visualize how CNNs, RNNs, and Transformers connect |
| **Teaching** | Show students *why* dimensions matter |
| **Debugging** | Spot shape mismatches before writing a single line of code |
| **Documentation** | Export architecture diagrams for papers/presentations |

---

## 🎨 Design system — Husk Platinum

The UI runs on a light theme built from four surface materials, each with a
fixed job. Every colour is an OKLCH token in `src/styles/tokens.css`, wired to
utility names in `tailwind.config.js`; no component hardcodes a colour.

| Material | Lightness | Used for |
| --- | --- | --- |
| `sunken` | 84.5 | the canvas well |
| `paper` | 93.2 | recessed things: inputs, chips, tab tracks |
| `chrome` | 98.4 | header, sidebar, right panel |
| `raised` | 99.4 | cards, nodes, menus |

Greys carry a little cool chroma (hue 255) so they read as chosen rather than
dead, and nothing is pure `#fff` or `#000`. Type is Geist for the interface and
Departure Mono for the technical voice — layer parameters, generated code, the
wordmark.

**Contrast.** Every rendered text node is checked against its effective
background; the app currently passes WCAG AA on all 83 of them.

**Motion.** Five primitives, all reporting state rather than decorating:
`pulse`, `fade-in`, `spin`, the canvas grid, and the dialog transitions.
`prefers-reduced-motion` collapses them.

---

## 🔬 Model Inspector

The right panel has two views: the generated code, and an inspector that shows
what the architecture on the canvas actually costs.

- Trainable parameters per layer, with the arithmetic shown — a Conv2D reads
  `5x5 x 32 x 64 + 64 bias`
- Output shape and activation bytes per layer, from the same shape inference
  the canvas uses for validation, so the two cannot disagree
- Model totals: parameters, weight storage and activation memory at float32
- A tensor glyph per layer, scaled against the largest in the model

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
- **Icons**: [Lucide React](https://lucide.dev)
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
