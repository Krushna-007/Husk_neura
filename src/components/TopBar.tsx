// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** The bar every page shares: whose app this is, where you are, and the page's own tools. */
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { hrefOf, type Page } from "../lib/router";

const PLACES: { page: Page; name: string }[] = [
  { page: "playground", name: "Playground" },
  { page: "digits", name: "Handwritten digits" },
  { page: "courses", name: "Courses" },
];

export function TopBar({ page, children }: { page: Page; children?: ReactNode }) {
  const here = PLACES.find((place) => place.page === page);
  return (
    <header className="flex h-[52px] shrink-0 items-center gap-1 border-b border-rule-soft bg-chrome pl-4 pr-2 max-md:pl-3">
      <a href={hrefOf("home")} title="Neura home" className="flex items-center gap-2.5 rounded-sm">
        <img src="/favicon.svg" alt="" className="size-6" />
        <span className={cn("text-[15px] font-medium leading-none", here && "max-md:sr-only")}>Neura</span>
      </a>
      {here && (
        // A name that does not fit wraps out of sight, so it is whole or not there.
        <span className="ml-1.5 flex h-5 min-w-0 flex-1 flex-wrap overflow-hidden text-[13px] leading-5 md:hidden">
          <span className="h-5 w-px" />
          <span className="whitespace-nowrap">{here.name}</span>
        </span>
      )}
      <nav aria-label="Places" className="ml-4 flex gap-1 max-md:hidden">
        {PLACES.map((place) => (
          <a
            key={place.page}
            href={hrefOf(place.page)}
            aria-current={place.page === page ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-sm px-2.5 py-1.5 text-[13px] leading-5 transition-colors duration-150",
              place.page === page ? "bg-raised text-ink" : "text-ink-muted hover:text-ink"
            )}
          >
            {place.name}
          </a>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-0.5">{children}</div>
    </header>
  );
}
