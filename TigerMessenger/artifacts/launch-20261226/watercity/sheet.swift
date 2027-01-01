import AppKit
let dir=URL(fileURLWithPath:NSHomeDirectory()+"/Downloads/OskarStalburg")
let files=try FileManager.default.contentsOfDirectory(at:dir,includingPropertiesForKeys:nil).filter{$0.pathExtension=="png"}.sorted{$0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending}
try files.map{$0.lastPathComponent}.joined(separator:"\n").write(toFile:"index.txt",atomically:true,encoding:.utf8)
for k in stride(from:0,to:files.count,by:36){
let sheet=NSImage(size:NSSize(width:1080,height:630))
sheet.lockFocus()
for i in k..<min(k+36,files.count){autoreleasepool{
let img=NSImage(contentsOf:files[i])!
let j=i-k
img.draw(in:NSRect(x:j%6*180,y:(5-j/6)*105,width:179,height:104))
}}
sheet.unlockFocus()
try NSBitmapImageRep(data:sheet.tiffRepresentation!)!.representation(using:.jpeg,properties:[.compressionFactor:0.84])!.write(to:URL(fileURLWithPath:"/tmp/oskar-\(k).jpg"))
}
