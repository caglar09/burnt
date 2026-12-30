import Foundation
let root=CommandLine.arguments[1]
let url=URL(fileURLWithPath:root).appendingPathComponent("v2-dialog.json")
let d=try OverlayDescriptorV2.decode(String(contentsOf:url,encoding:.utf8))
precondition(DialogValidationV2.valid(d))
func patch(_ options:[String:Any])->OverlayDescriptorV2 {
  OverlayDescriptorV2(kind:d.kind,id:d.id,instanceId:d.instanceId,options:d.options.merging(options){_,b in b},theme:d.theme)
}
precondition(!DialogValidationV2.valid(patch(["actions":[]])))
precondition(!DialogValidationV2.valid(patch(["title":NSNull(),"message":" "])))
precondition(!DialogValidationV2.valid(patch(["fields":[["id":"x","type":"text","maxLength":0]]])))
precondition(!DialogValidationV2.valid(patch(["actions":[["id":"x","title":"OK","appearance":"unknown"]]])))
precondition(!DialogValidationV2.valid(patch(["actions":[["id":"x","title":"OK"],["id":"x","title":"Again"]]])))
print("Swift dialog admission tests passed")

let toast=try OverlayDescriptorV2.decode(String(contentsOf:URL(fileURLWithPath:root).appendingPathComponent("v2-toast.json"),encoding:.utf8))
precondition(ToastValidationV2.valid(toast))
precondition(ToastValidationV2.validPatch(["duration":0,"icon":["type":"none"],"haptic":"warning","testID":"updated"]))
precondition(!ToastValidationV2.validPatch(["duration":61]))
precondition(!ToastValidationV2.validPatch(["duration":true]))
precondition(!ToastValidationV2.validPatch(["title":" "]))
precondition(!ToastValidationV2.validPatch(["layout":"pill"]))
precondition(!ToastValidationV2.validPatch(["icon":["type":"asset","ios":"https://example.com/a"]]))
precondition(!ToastValidationV2.validPatch(["icon":["type":"sfSymbol","name":"checkmark","fallback":["type":"none"]]]))
print("Swift toast admission/patch tests passed")

// Mirror Android viewport policy in logical points/dp (44 minimum body).
func viewport(_ cap:CGFloat,_ fixed:CGFloat,_ body:CGFloat,_ height:CGFloat,_ viewport:CGFloat,_ fallback:Bool){
  let r=DialogViewportV2.resolve(cap:cap,fixed:fixed,body:body)
  precondition(r.height==height && r.bodyHeight==viewport && r.wholeCardScroll==fallback)
}
viewport(600,150,40,190,40,false) // short content
viewport(600,150,1200,600,450,false) // long body, pinned chrome
viewport(300,150,1200,300,150,false) // keyboard
viewport(180,150,1200,180,1200,true) // insufficient body space
viewport(180,200,0,180,0,true) // only chrome, actions overflow
viewport(180,150,20,170,20,false) // tiny body still fits
viewport(200,156,1000,200,44,false) // exact threshold
viewport(200,157,1000,200,1000,true) // one point below threshold
viewport(600,150,0,150,0,false) // no body
for cap in 1...900 {
  let r=DialogViewportV2.resolve(cap:CGFloat(cap),fixed:150,body:1200)
  precondition(r.height<=CGFloat(cap))
  if !r.wholeCardScroll {precondition(150+r.bodyHeight<=r.height && r.bodyHeight>=44)}
  else {precondition(r.bodyHeight==1200)}
}
print("Swift pinned chrome viewport policy passed (9 cases + 900 height sweep)")
