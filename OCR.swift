import Foundation
import Vision
import AppKit
import PDFKit
import ImageIO

struct Line: Codable {
    let text: String
    let box: [Double]
    let confidence: Float
    let angle: Int
}
struct Tile: Codable {
    let page: Int
    let offset: Int
    let width: Int
    let height: Int
    let sourceHeight: Int
    let image: String
    let lines: [Line]
}
func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data(("OCR_ERROR:" + message + "\n").utf8))
    exit(1)
}
let packaging = CommandLine.arguments.contains("--pack")
var tiles = [Tile]()
var pixels = 0
var outputBytes = 0
func recognize(_ image: CGImage, _ angle: Int) throws -> [Line] {
    let request = VNRecognizeTextRequest()
    request.recognitionLanguages = ["zh-Hans", "zh-Hant", "en-US"]
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    request.minimumTextHeight = 0.004
    let orientation: CGImagePropertyOrientation = [.up,.right,.down,.left][angle/90]
    try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])
    return (request.results ?? []).compactMap { observation in
        guard let c = observation.topCandidates(1).first else { return nil }
        let t = c.string.trimmingCharacters(in: .whitespacesAndNewlines)
        if t.isEmpty || (angle != 0 && (c.confidence < 0.35 || t.count < 2)) { return nil }
        let b = observation.boundingBox
        let x = b.minX, y = 1-b.maxY, w = b.width, h = b.height
        let a: [Double]
        switch angle {
        case 90: a = [y,1-x-w,h,w]
        case 180: a = [1-x-w,1-y-h,w,h]
        case 270: a = [1-y-h,x,h,w]
        default: a = [x,y,w,h]
        }
        return Line(text:t,box:a.map { min(1,max(0,$0)) },confidence:c.confidence,angle:angle)
    }
}
func overlaps(_ a: Line, _ b: Line) -> Bool {
    let x = a.box, y = b.box
    let w = min(x[0]+x[2],y[0]+y[2])-max(x[0],y[0])
    let h = min(x[1]+x[3],y[1]+y[3])-max(x[1],y[1])
    return w>0 && h>0 && w*h > 0.65*min(x[2]*x[3],y[2]*y[3])
}
func process(_ page: CGImage,_ number: Int) throws {
    let w = page.width, h = page.height
    pixels += w*h
    guard pixels <= 80000000 else { fail("渲染总量超过 8000 万像素，请拆分文件") }
    let height = h > 2600 ? 2100 : h, overlap = 240
    var top = 0
    while top < h {
        guard tiles.count < 40 else { fail("切片超过 40 张，请拆分文件") }
        let size = min(height,h-top)
        try autoreleasepool {
            guard let img = page.cropping(to:CGRect(x:0,y:top,width:w,height:size)) else { fail("图像分块失败") }
            var lines = [Line]()
            for angle in packaging ? [0,90,180,270] : [0] {
                let block = try recognize(img,angle)
                lines.append(contentsOf:block)
            }
            func score(_ l: Line) -> Float {
                l.confidence + (l.text.range(of:"[一-龥]",options:.regularExpression) != nil ? 0.45 : 0) + (l.angle==0 ? 0.04 : 0)
            }
            var accepted = [Line]()
            for line in lines.sorted(by:{score($0)>score($1)}) {
                if accepted.contains(where:{overlaps(line,$0)}) { continue }
                if let prev=tiles.last, prev.page==number, line.box[1]*Double(size)<Double(overlap),
                   prev.lines.contains(where:{ $0.text==line.text && abs(Double(prev.offset)+$0.box[1]*Double(prev.height)-Double(top)-line.box[1]*Double(size))<20 && abs($0.box[0]-line.box[0])<0.06 }) {continue}
                accepted.append(line)
            }
            accepted.sort { $0.box[1] < $1.box[1] }
            guard let jpg=NSBitmapImageRep(cgImage:img).representation(using:.jpeg,properties:[.compressionFactor:0.92]) else {fail("预览生成失败")}
            outputBytes += jpg.count
            guard outputBytes <= 44000000 else {fail("预览数据过大，请拆分文件")}
            tiles.append(Tile(page:number,offset:top,width:w,height:size,sourceHeight:h,image:"data:image/jpeg;base64,"+jpg.base64EncodedString(),lines:accepted))
        }
        if top+size>=h {break}
        top += size-overlap
    }
}
let data = FileHandle.standardInput.readDataToEndOfFile()
do {
    if data.starts(with:Data("%PDF-".utf8)) {
        guard let doc=PDFDocument(data:data), !doc.isLocked, (1...20).contains(doc.pageCount) else {fail("仅支持未加密的 1–20 页 PDF")}
        for i in 0..<doc.pageCount {
            try autoreleasepool {
                guard let p=doc.page(at:i) else {fail("无法读取 PDF 页面")}
                let b=p.bounds(for:.cropBox)
                guard b.width>0 && b.height>0 else {fail("PDF 页面尺寸无效")}
                let factor=2300/max(b.width,b.height)
                let thumb=p.thumbnail(of:NSSize(width:b.width*factor,height:b.height*factor),for:.cropBox)
                guard let img=thumb.cgImage(forProposedRect:nil,context:nil,hints:nil) else {fail("PDF 渲染失败")}
                try process(img,i+1)
            }
        }
    } else {
        guard let src=CGImageSourceCreateWithData(data as CFData,nil),
              let type=CGImageSourceGetType(src) as String?, ["public.png","public.jpeg"].contains(type),
              let props=CGImageSourceCopyPropertiesAtIndex(src,0,nil) as? [String:Any],
              let w=props[kCGImagePropertyPixelWidth as String] as? Int, let h=props[kCGImagePropertyPixelHeight as String] as? Int,
              w>0,h>0,w<=70000,h<=70000,w*h<=80000000 else {fail("请输入有效的 PNG、JPEG 或 PDF，图片限 8000 万像素，单边不超过 70000 像素")}
        let swap = (props[kCGImagePropertyOrientation as String] as? Int ?? 1)>4
        let maxSide = max(1,Int(Double(max(w,h))*min(1,2600/Double(swap ? h:w))))
        let options=[kCGImageSourceCreateThumbnailFromImageAlways:true,kCGImageSourceCreateThumbnailWithTransform:true,kCGImageSourceThumbnailMaxPixelSize:maxSide] as CFDictionary
        guard let img=CGImageSourceCreateThumbnailAtIndex(src,0,options) else {fail("图片解码失败")}
        try process(img,1)
    }
    FileHandle.standardOutput.write(try JSONEncoder().encode(tiles))
} catch {fail("系统文字识别失败，请检查 macOS 视觉识别支持或换用较小图片")}
