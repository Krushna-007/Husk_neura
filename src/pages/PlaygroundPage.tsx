// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { Editor } from "../components/Editor";
import { ProjectTools } from "../components/ProjectTools";
import { PLAYGROUND } from "../lib/project-file";

export default function PlaygroundPage() {
  return <Editor page="playground" workspace={PLAYGROUND} tools={<ProjectTools />} />;
}
