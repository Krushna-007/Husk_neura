// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { memo, useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import type { Tensor } from "./network";
import { paintSheet, sheetSize, type Sheet } from "./picture";

interface PixelSheetProps extends Partial<Sheet> {
  tensor: Tensor;
  /** Screen pixels for each value. */
  scale: number;
  className?: string;
}

/** A layer's values as pictures. */
export const PixelSheet = memo(function PixelSheet({ tensor, scale, columns = 1, gap = 1, className }: PixelSheetProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintSheet(ref.current, tensor, { columns, gap });
  }, [tensor, columns, gap]);
  const { width, height } = sheetSize(tensor.shape, { columns, gap });
  return (
    <canvas
      ref={ref}
      aria-hidden
      width={width}
      height={height}
      className={cn("pixels max-w-none", className)}
      style={{ width: width * scale, height: height * scale }}
    />
  );
});
