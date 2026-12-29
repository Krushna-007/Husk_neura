// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The space a layer's card takes. Known before it is drawn, so layouts can use it. */
import type { Node } from "@xyflow/react";

import type { LayerData } from "./dag-parser";
import { cardSettings } from "./layer-display";

export interface Size {
  width: number;
  height: number;
}

export const CARD_WIDTH = 288;
/** The name, and the shapes under it. */
const HEAD_HEIGHT = 92;
const SETTING_HEIGHT = 22;
const SETTINGS_PADDING = 17;

export function layerSize({ type, params }: LayerData): Size {
  const rows = Math.ceil(cardSettings(type, params).length / 2);
  return {
    width: CARD_WIDTH,
    height: HEAD_HEIGHT + (rows > 0 ? rows * SETTING_HEIGHT + SETTINGS_PADDING : 0),
  };
}

export const sizeOfNode = (node: Node): Size => layerSize(node.data as LayerData);
