import Foundation
import CoreFoundation

enum ToastValidationV2 {
  private static let patchKeys:Set<String>=["title","message","duration","icon","haptic","testID","testIDs","accessibilityLabel"]
  private static func duration(_ value:Any?)->Bool{
    guard let n=value as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID() else{return false}
    return n.doubleValue.isFinite && (0...60).contains(n.doubleValue)
  }
  private static func validIcon(_ value:Any?,assetOnly:Bool=false)->Bool{
    guard let v=value as? [String:Any],let type=v["type"] as? String else{return false}
    let allowed:Set<String>
    switch type {
    case "none":return !assetOnly && v.count==1
    case "asset":
      allowed=["type","ios","android","tint","size","mode"]
      let ios=v["ios"] as? String;let android=v["android"] as? String
      guard ios != nil || android != nil else{return false}
      if v["ios"] != nil && ios == nil{return false}
      if v["android"] != nil && android == nil{return false}
      if let ios=ios,ios.range(of:"^[A-Za-z0-9_][A-Za-z0-9_. -]{0,127}$",options:.regularExpression)==nil || ios.contains(".."){return false}
      if let android=android,android.range(of:"^[a-z][a-z0-9_]{0,127}$",options:.regularExpression)==nil{return false}
      if v["mode"] != nil && !["template","original"].contains(v["mode"] as? String ?? ""){return false}
    case "sfSymbol":
      guard !assetOnly,let name=v["name"] as? String,name.range(of:"^[A-Za-z0-9_][A-Za-z0-9_. -]{0,127}$",options:.regularExpression) != nil,!name.contains("..") else{return false}
      allowed=["type","name","tint","size","fallback"]
      if let fallback=v["fallback"],!validIcon(fallback,assetOnly:true){return false}
    default:return false
    }
    if !Set(v.keys).isSubset(of:allowed){return false}
    if let tint=v["tint"]{guard let s=tint as? String,s.range(of:"^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$",options:.regularExpression) != nil else{return false}}
    if let size=v["size"]{guard let n=size as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID(),(1...512).contains(n.doubleValue) else{return false}}
    return true
  }
  static func validPatch(_ patch:[String:Any])->Bool{
    guard !patch.isEmpty,Set(patch.keys).isSubset(of:patchKeys) else{return false}
    for (k,v) in patch{
      switch k {
      case "title":if !DialogValidationV2.validString(v,max:2048,nonblank:true){return false}
      case "message":if !DialogValidationV2.validString(v,max:16384){return false}
      case "duration":if !duration(v){return false}
      case "icon":if !validIcon(v){return false}
      case "haptic":if !["none","success","warning","error"].contains(v as? String ?? ""){return false}
      case "testIDs":guard let ids=v as? [String:Any],Set(ids.keys).isSubset(of:["title","message","icon","content"]),ids.values.allSatisfy({DialogValidationV2.validString($0,max:256,nonblank:true)}) else{return false}
      case "testID":if !DialogValidationV2.validString(v,max:256,nonblank:true){return false}
      case "accessibilityLabel":if !DialogValidationV2.validString(v,max:2048){return false}
      default:return false
      }
    }
    return true
  }
  static func valid(_ descriptor:OverlayDescriptorV2)->Bool{
    let o=descriptor.options
    guard DialogValidationV2.validString(o["title"],max:2048,nonblank:true),duration(o["duration"]) else{return false}
    if o["layout"] != nil && !["banner","pill"].contains(o["layout"] as? String ?? ""){return false}
    return validPatch(o.filter{patchKeys.contains($0.key)})
  }
}
