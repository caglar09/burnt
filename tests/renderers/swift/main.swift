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
