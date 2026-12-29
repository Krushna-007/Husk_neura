// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Which place of the app is open. Kept in the address, so links and Back work. */
import { useSyncExternalStore } from "react";

export type Page = "home" | "playground" | "digits" | "courses";

export interface Route {
  page: Page;
  /** What comes after the page: a lesson step or a course. */
  part?: string;
  query: URLSearchParams;
}

const PAGES: Page[] = ["home", "playground", "digits", "courses"];

export function parseRoute(hash: string): Route {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  const [page, part] = path.split("/").filter(Boolean);
  return {
    page: PAGES.find((name) => name === page) ?? "home",
    part: part && decodeURIComponent(part),
    query: new URLSearchParams(query),
  };
}

export const hrefOf = (page: Page, part?: string | number) =>
  page === "home" ? "#/" : `#/${page}${part === undefined ? "" : `/${part}`}`;

export const go = (page: Page, part?: string | number) => {
  window.location.hash = hrefOf(page, part);
};

/** Change the address without adding a step to Back. */
export const settle = (page: Page, part?: string | number) => {
  window.history.replaceState(null, "", hrefOf(page, part));
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
}
