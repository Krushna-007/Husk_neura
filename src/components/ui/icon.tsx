// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Control icons: the outline set from Rune Icons, drawn in the text colour.
 */
import { cn } from "@/lib/utils";

const files = import.meta.glob("../../assets/icons/*.svg", {
  as: "raw",
  eager: true,
});

const icons = Object.fromEntries(
  Object.entries(files).map(([path, svg]) => [
    path.split("/").pop()!.replace(".svg", ""),
    svg
      .replace(/<defs>[\s\S]*?<\/defs>/g, "")
      .replace(/ clip-path="[^"]*"/g, "")
      .replace(/(stroke|fill)="(black|#[0-9a-fA-F]{3,6})"/g, '$1="currentColor"')
      .replace(/<svg width="\d+" height="\d+"/, '<svg width="100%" height="100%"'),
  ])
);

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-4 shrink-0 [&>svg]:block", className)}
      dangerouslySetInnerHTML={{ __html: icons[name] ?? "" }}
    />
  );
}
