// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Says once that a small touch screen is a tight fit for this app. */
import { useState } from "react";

import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const isHandheld = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export function DeviceWarning() {
  const [isOpen, setIsOpen] = useState(isHandheld);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-sm">
        <DialogTitle className="text-2xl">Better on a bigger screen</DialogTitle>
        <DialogDescription>
          Neura needs room for the stage, and a mouse to drag wires. You can look around here, but
          building is easier on a computer.
        </DialogDescription>
        <Button className="mt-2 w-full" onClick={() => setIsOpen(false)}>
          Continue here
        </Button>
      </DialogContent>
    </Dialog>
  );
}
