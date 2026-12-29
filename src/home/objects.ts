// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The museum objects on the posters. Sources: docs/image-sources.md. */

export interface PosterObject {
  id: string;
  name: string;
  /** What it is, as the museum tells it. */
  label: string;
  museum: string;
  href: string;
  width: number;
  height: number;
  ground: string;
  /** Where the lens rests, as a share of the picture. */
  look: [x: number, y: number];
  /** Height on the poster, as a share of the stage. */
  tall: number;
}

const CLEVELAND = "The Cleveland Museum of Art";
const MET = "The Metropolitan Museum of Art";

export const OBJECTS: PosterObject[] = [
  { id: "horse", name: "Horse", label: "Statuette of a horse, bronze", museum: CLEVELAND, href: "https://clevelandart.org/art/1991.49", width: 1090, height: 1100, ground: "var(--poster-tomato)", look: [0.3, 0.2], tall: 1.02 },
  { id: "rabbit", name: "Rabbit", label: "Rabbit, jade", museum: CLEVELAND, href: "https://clevelandart.org/art/1966.449", width: 1100, height: 773, ground: "var(--poster-pink)", look: [0.32, 0.3], tall: 0.8 },
  { id: "owl", name: "Owl", label: "Owl, porcelain", museum: MET, href: "https://www.metmuseum.org/art/collection/search/203559", width: 602, height: 1100, ground: "var(--poster-sky)", look: [0.55, 0.17], tall: 1.12 },
  { id: "hippo", name: "Hippo", label: "Hippopotamus figurine, Egyptian", museum: MET, href: "https://www.metmuseum.org/art/collection/search/545886", width: 1100, height: 571, ground: "var(--poster-marigold)", look: [0.78, 0.45], tall: 0.6 },
  { id: "astrolabe", name: "Astrolabe", label: "Astrolabe, brass", museum: MET, href: "https://www.metmuseum.org/art/collection/search/923639", width: 732, height: 1000, ground: "var(--poster-mint)", look: [0.5, 0.6], tall: 1.08 },
];

export const pictureOf = (id: string) => `/objects/${id}.webp`;
