// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
// Takes the background out of pictures with the Mac's Vision engine.
// swift scripts/cut-out.swift <folder for the results> <picture>...
import Vision
import CoreImage
import Foundation
import ImageIO
let a = CommandLine.arguments; let ctx = CIContext()
for f in a.dropFirst(2) {
  let u = URL(fileURLWithPath: f)
  guard let ci = CIImage(contentsOf: u, options:[.applyOrientationProperty:true]) else { print("bad", f); continue }
  let h = VNImageRequestHandler(ciImage: ci); let r = VNGenerateForegroundInstanceMaskRequest()
  do { try h.perform([r]); guard let o = r.results?.first else { print("none", f); continue }
    let b = try o.generateMaskedImage(ofInstances: o.allInstances, from: h, croppedToInstancesExtent: true)
    let c = CIImage(cvPixelBuffer: b); let out = URL(fileURLWithPath: a[1]).appendingPathComponent(u.deletingPathExtension().lastPathComponent + ".png")
    try ctx.writePNGRepresentation(of: c, to: out, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!); print("ok", out.lastPathComponent, Int(c.extent.width), Int(c.extent.height))
  } catch { print("err", f, error) }
}
