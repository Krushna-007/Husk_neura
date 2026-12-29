// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Python colours for the code panel. */
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { EditorView } from "@uiw/react-codemirror";

export const codeTheme = [
  EditorView.theme({
    "&": { backgroundColor: "transparent", color: "var(--color-ink-2)", fontSize: "12.5px" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
    ".cm-content": { padding: "4px 0 16px" },
    ".cm-gutters": {
      backgroundColor: "var(--color-chrome)",
      color: "var(--color-ink-faint)",
      border: "none",
      paddingLeft: "8px",
    },
    ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "transparent" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
      backgroundColor: "var(--color-rule) !important",
    },
  }),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: [tags.keyword, tags.operatorKeyword], color: "var(--code-keyword)" },
      { tag: tags.string, color: "var(--code-string)" },
      { tag: [tags.number, tags.bool, tags.null], color: "var(--code-number)" },
      { tag: [tags.function(tags.variableName), tags.className], color: "var(--code-name)" },
      { tag: tags.comment, color: "var(--color-ink-faint)" },
    ])
  ),
];
