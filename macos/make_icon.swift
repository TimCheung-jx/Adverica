import AppKit
import CoreGraphics

let size = 1024.0
let img = NSImage(size: NSSize(width: size, height: size))
img.lockFocus()
guard let ctx = NSGraphicsContext.current?.cgContext else { exit(1) }

// Background rounded square (macOS squircle-like proportions)
let inset = 84.0
let rect = CGRect(x: inset, y: inset, width: size - inset * 2, height: size - inset * 2)
let path = CGPath(roundedRect: rect, cornerWidth: 196, cornerHeight: 196, transform: nil)
ctx.saveGState()
ctx.addPath(path)
ctx.clip()

let colors = [
    CGColor(red: 0.259, green: 0.212, blue: 0.737, alpha: 1.0), // #4236bc
    CGColor(red: 0.353, green: 0.310, blue: 0.906, alpha: 1.0)  // #5a4fe7
] as CFArray
let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1])!
ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: size, y: size), options: [])
ctx.restoreGState()

// Subtle inner highlight border
ctx.saveGState()
ctx.addPath(path)
ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.22))
ctx.setLineWidth(6)
ctx.strokePath()
ctx.restoreGState()

// Shield outline in crisp white
let shield = CGMutablePath()
shield.move(to: CGPoint(x: 512, y: 748))
shield.addLine(to: CGPoint(x: 706, y: 676))
shield.addCurve(to: CGPoint(x: 512, y: 274), control1: CGPoint(x: 706, y: 472), control2: CGPoint(x: 626, y: 342))
shield.addCurve(to: CGPoint(x: 318, y: 676), control1: CGPoint(x: 398, y: 342), control2: CGPoint(x: 318, y: 472))
shield.closeSubpath()

ctx.saveGState()
ctx.addPath(shield)
ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.96))
ctx.setLineWidth(44)
ctx.setLineJoin(.round)
ctx.setLineCap(.round)
ctx.strokePath()
ctx.restoreGState()

// Checkmark inside shield
let check = CGMutablePath()
check.move(to: CGPoint(x: 428, y: 514))
check.addLine(to: CGPoint(x: 492, y: 448))
check.addLine(to: CGPoint(x: 610, y: 576))

ctx.saveGState()
ctx.addPath(check)
ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.96))
ctx.setLineWidth(44)
ctx.setLineJoin(.round)
ctx.setLineCap(.round)
ctx.strokePath()
ctx.restoreGState()

img.unlockFocus()

guard let tiff = img.tiffRepresentation,
      let rep = NSBitmapImageRep(data: tiff),
      let png = rep.representation(using: .png, properties: [:]) else { exit(1) }

try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
