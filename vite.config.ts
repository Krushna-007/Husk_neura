// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const notice = "/*! Neura. Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. No copying, no AI training. Some parts: MPL-2.0. https://github.com/Krushna-007/Husk_neura */";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: { target: "es2015", rollupOptions: { output: { banner: notice } } },
});
