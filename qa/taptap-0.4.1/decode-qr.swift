import Foundation
import Vision
import AppKit
let u=URL(fileURLWithPath:CommandLine.arguments[1])
let req=VNDetectBarcodesRequest()
req.symbologies=[.qr]
try VNImageRequestHandler(url:u,options:[:]).perform([req])
let s=req.results?.first?.payloadStringValue ?? ""
let c=URLComponents(string:s)
let report:[String:Any]=["decoded": !s.isEmpty,"scheme": c?.scheme ?? "","host": c?.host ?? "","path":c?.path ?? "","query":Dictionary(uniqueKeysWithValues:(c?.queryItems ?? []).filter{["id","type","version_id"].contains($0.name)}.map{($0.name,$0.value ?? "")}),"matchesApp":s.contains("1038654"),"matchesVersion":s.contains("447742")]
let d=try JSONSerialization.data(withJSONObject:report,options:.sortedKeys)
print(String(data:d,encoding:.utf8)!)
