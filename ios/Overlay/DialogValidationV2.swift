import Foundation
import CoreFoundation

// Admission checks for nested renderer inputs, independent of UIKit.
enum DialogValidationV2 {
  static func validID(_ value: Any?) -> Bool {
    guard let s=value as? String else{return false}
    return !["__proto__","constructor","prototype"].contains(s) && s.range(of:"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$",options:.regularExpression) != nil
  }
  static func validString(_ value:Any?,max:Int,nonblank:Bool=false)->Bool{
    guard let s=value as? String,s.utf16.count<=max else{return false}
    return !nonblank || !s.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty
  }
  static func optionalBool(_ value:Any?)->Bool{
    guard let value=value else{return true}
    guard let n=value as? NSNumber else{return false}
    return CFGetTypeID(n)==CFBooleanGetTypeID()
  }
  static func valid(_ d:OverlayDescriptorV2)->Bool {
    let o=d.options
    for key in ["title","message"] {
      if let v=o[key],!(v is NSNull),!validString(v,max:key=="title" ? 2048:16384){return false}
    }
    guard validString(o["title"],max:2048,nonblank:true) || validString(o["message"],max:16384,nonblank:true),
          let actions=o["actions"] as? [[String:Any]],(1...16).contains(actions.count),
          optionalBool(o["dismissOnBack"]),optionalBool(o["dismissOnBackdrop"]) else{return false}
    let appearances=((d.theme["actions"] as? [String:Any])?["appearances"] as? [String:Any]) ?? [:]
    var ids=Set<String>()
    for a in actions{
      guard validID(a["id"]),let id=a["id"] as? String,ids.insert(id).inserted,validString(a["title"],max:2048,nonblank:true) else{return false}
      let role=a["role"] as? String ?? "default"
      let appearance=a["appearance"] as? String ?? role
      guard ["default","cancel","destructive"].contains(role),appearances[appearance] is [String:Any],
            optionalBool(a["disabled"]),optionalBool(a["loading"]),optionalBool(a["validatesFields"]) else{return false}
    }
    if o["fields"] != nil && !(o["fields"] is [[String:Any]]){return false}
    let fields=o["fields"] as? [[String:Any]] ?? []
    guard fields.count<=16 else{return false}
    ids.removeAll()
    for field in fields{
      guard validID(field["id"]),let id=field["id"] as? String,ids.insert(id).inserted,
            let type=field["type"] as? String,["text","textarea"].contains(type),optionalBool(field["required"]) else{return false}
      if let value=field["value"],!validString(value,max:16384){return false}
      if let max=field["maxLength"]{
        guard let n=max as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID(),n.doubleValue.rounded()==n.doubleValue,(1...16384).contains(n.doubleValue) else{return false}
      }
    }
    return true
  }
}
