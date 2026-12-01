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
