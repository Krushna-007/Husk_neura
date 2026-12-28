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
- **Every layer shows its output**: A sample digit runs through your network and
  each layer draws what it computes. The weights are random until you train
- **Edit in place**: Move a slider and every layer after it redraws
- **Quick add**: Press Cmd or Ctrl + K, or point at a wire, to add a layer
- **Readable by default**: Text colours meet WCAG AA on every surface

### 🔧 **Quality-of-Life Magic**
- **Export to JSON**: Save your work, share with teammates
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

1. **Click layers** in the library to chain them, or drag them onto the stage
2. **Connect them** by dragging from the right side of one to the left of another
3. **Watch the code** generate in real-time on the right
4. **Copy & run** in your Jupyter notebook or Python script

**Pro tip:** Press Shift + T to tidy the layout and Shift + F to fit it on screen. Your future self will thank you.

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

## 🎨 Design

A dark editor where the network is the picture: everything that is not data
stays quiet. The rules are in [design.md](design.md), the colours in
`src/styles/tokens.css`, and the forward pass behind the pictures in
`src/lib/activations`.

---

## 🔬 Model Inspector

The right panel has two views: the generated code, and an inspector that shows
what the architecture on the canvas actually costs.

- Trainable parameters per layer, with the arithmetic shown — a Conv2D reads
  `5x5 x 32 x 64 + 64 bias`
- Output shape and activation bytes per layer, from the same shape inference
  the canvas uses for validation, so the two cannot disagree
- Model totals: parameters, weight storage and activation memory at float32
- The output of each layer for the current sample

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
