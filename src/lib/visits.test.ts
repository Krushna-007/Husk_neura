// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { pageName } from "./visits";

describe("pageName", () => {
  it("names every place", () => {
    expect(["", "#/", "#/playground", "#/digits/3", "#/courses/neural-network-101"].map(pageName)).toEqual([
      "/", "/", "/playground", "/digits/3", "/courses/neural-network-101",
    ]);
  });

  it("never includes a shared network", () => {
    expect(pageName("#/playground?n=secret")).toBe("/playground");
  });
});
