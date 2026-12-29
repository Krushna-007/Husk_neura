# Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
# No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
"""Train the small network used by the handwritten digits lesson.

Reads MNIST from an ARFF file (OpenML "mnist_784"), trains with small shifts, turns and
zooms so it copes with digits people draw themselves, and writes:
  src/lessons/digits/weights.json   int8 weights, base64, one scale per tensor
  src/lessons/digits/samples.json   test digits for the lesson, with a few it gets wrong

  uv run --with torch --with numpy scripts/train-digits.py path/to/mnist_784.arff.gz
"""
import base64, gzip, json, sys, time
from pathlib import Path
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

OUT = Path(__file__).resolve().parent.parent / "src/lessons/digits"
torch.manual_seed(7)
np.random.seed(7)


def load(path):
    with gzip.open(path, "rt") as f:
        for line in f:
            if line.strip().lower() == "@data":
                break
        rows = np.loadtxt((l.replace("'", "") for l in f), delimiter=",", dtype=np.uint8)
    x = torch.tensor(rows[:, :784]).float().view(-1, 1, 28, 28) / 255
    y = torch.tensor(rows[:, 784]).long()
    return x[:60000], y[:60000], x[60000:], y[60000:]


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv1 = nn.Conv2d(1, 8, 5, padding=2)
        self.conv2 = nn.Conv2d(8, 16, 3, padding=1)
        self.dense1 = nn.Linear(16 * 7 * 7, 32)
        self.dense2 = nn.Linear(32, 10)

    def forward(self, x, drop=0.0):
        x = F.max_pool2d(F.relu(self.conv1(x)), 2)
        x = F.max_pool2d(F.relu(self.conv2(x)), 2)
        # Channels last, the order Keras and the app use.
        x = F.dropout(x.permute(0, 2, 3, 1).flatten(1), drop)
        return self.dense2(F.relu(self.dense1(x)))


def vary(x):
    n = len(x)
    turn = (torch.rand(n) - 0.5) * 0.5
    zoom = 1 + (torch.rand(n) - 0.5) * 0.4
    move = (torch.rand(n, 2) - 0.5) * 0.3
    theta = torch.stack([
        torch.stack([zoom * turn.cos(), -zoom * turn.sin(), move[:, 0]], 1),
        torch.stack([zoom * turn.sin(), zoom * turn.cos(), move[:, 1]], 1)], 1)
    return F.grid_sample(x, F.affine_grid(theta, x.shape, align_corners=False), align_corners=False)


def accuracy(net, x, y):
    with torch.no_grad():
        return (net(x).argmax(1) == y).float().mean().item()


def pack(t):
    scale = t.abs().max().item() / 127
    q = torch.round(t / scale).to(torch.int8).contiguous().numpy()
    return {"shape": list(t.shape), "scale": scale, "data": base64.b64encode(q.tobytes()).decode()}, torch.tensor(q).float() * scale


x, y, tx, ty = load(sys.argv[1])
print("loaded", x.shape, tx.shape, flush=True)
net, epochs, batch = Net(), 8, 128
opt = torch.optim.Adam(net.parameters())
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=epochs * (len(x) // batch + 1))
start = time.time()
for epoch in range(epochs):
    for idx in torch.randperm(len(x)).split(batch):
        loss = F.cross_entropy(net(vary(x[idx]), 0.15), y[idx])
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
    print(epoch, round(accuracy(net, tx, ty), 4), round(time.time() - start), "s", flush=True)

layers = {}
with torch.no_grad():
    for name, layer in [("conv1", net.conv1), ("conv2", net.conv2), ("dense1", net.dense1), ("dense2", net.dense2)]:
        # Keras layout: kernels (height, width, in, out), dense (in, out).
        order = (2, 3, 1, 0) if layer.weight.dim() == 4 else (1, 0)
        kernel, used = pack(layer.weight.permute(*order))
        layer.weight.copy_(used.permute(3, 2, 0, 1) if len(order) == 4 else used.T)
        bias, used_bias = pack(layer.bias)
        layer.bias.copy_(used_bias)
        layers[name] = {"kernel": kernel, "bias": bias}
    test = accuracy(net, tx, ty)
    probs = net(tx).softmax(1)

OUT.mkdir(parents=True, exist_ok=True)
(OUT / "weights.json").write_text(json.dumps({"testAccuracy": round(test, 4), "layers": layers}))

guess, sure = probs.argmax(1), probs.max(1).values
samples = []
for d in range(10):
    right = ((ty == d) & (guess == d) & (sure > 0.98)).nonzero().flatten()[:3]
    samples += [(int(i), "clear") for i in right]
wrong = (guess != ty).nonzero().flatten()
samples += [(int(i), "wrong") for i in wrong[sure[wrong].argsort(descending=True)][:6]]
(OUT / "samples.json").write_text(json.dumps([
    {"label": int(ty[i]), "guess": int(guess[i]), "kind": kind, "confidence": round(float(sure[i]), 4),
     "pixels": base64.b64encode((tx[i] * 255).byte().numpy().tobytes()).decode()} for i, kind in samples]))
print("int8 test accuracy", test, "parameters", sum(p.numel() for p in net.parameters()))
