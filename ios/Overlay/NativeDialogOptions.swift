import Foundation

enum NativeDialogIcon: String {
  case none, info, success, warning, error
}
enum NativeDialogPolicy: String {
  case enqueue, replace, reject
}
enum NativeDialogActionStyle: String {
  case `default`, cancel, destructive
}
enum NativeDialogFieldType: String {
  case text, textarea
}
struct NativeDialogAction {
  var id: String = ""
  var title: String = ""
  var style: NativeDialogActionStyle = .default
}
struct NativeDialogField {
  var id: String = ""
  var type: NativeDialogFieldType = .text
  var placeholder: String?
  var value: String = ""
  var required: Bool = false
  var maxLength: Int?
}
struct NativeDialogOptions {
  var title: String = ""
  var message: String?
  var icon: NativeDialogIcon = .none
  var fields: [NativeDialogField] = []
  var actions: [NativeDialogAction] = []
  var dismissOnBackdrop: Bool = false
  var dismissOnBack: Bool = true
  var queuePolicy: NativeDialogPolicy = .enqueue
}

extension NativeDialogOptions {
  static func decode(_ raw:[String:Any]) throws -> NativeDialogOptions {
    let invalid=NSError(domain:"Burnt",code:1,userInfo:[NSLocalizedDescriptionKey:"Invalid legacy dialog options."])
    guard let title=raw["title"] as? String,!title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
      let actions=raw["actions"] as? [[String:Any]],!actions.isEmpty else{throw invalid}
    var result=NativeDialogOptions()
    result.title=title;result.message=raw["message"] as? String
    result.icon=NativeDialogIcon(rawValue:raw["icon"] as? String ?? "none") ?? .none
    result.queuePolicy=NativeDialogPolicy(rawValue:raw["queuePolicy"] as? String ?? "enqueue") ?? .enqueue
    result.dismissOnBackdrop=raw["dismissOnBackdrop"] as? Bool ?? false
    result.dismissOnBack=raw["dismissOnBack"] as? Bool ?? true
    for item in actions {
      guard let id=item["id"] as? String,!id.isEmpty,let title=item["title"] as? String,!title.isEmpty,
        !result.actions.contains(where:{$0.id==id}) else{throw invalid}
      var action=NativeDialogAction();action.id=id;action.title=title
      action.style=NativeDialogActionStyle(rawValue:item["style"] as? String ?? "default") ?? .default
      result.actions.append(action)
    }
    for item in raw["fields"] as? [[String:Any]] ?? [] {
      guard let id=item["id"] as? String,!id.isEmpty,!result.fields.contains(where:{$0.id==id}),
        let type=NativeDialogFieldType(rawValue:item["type"] as? String ?? "") else{throw invalid}
      var field=NativeDialogField();field.id=id;field.type=type
      field.placeholder=item["placeholder"] as? String;field.value=item["value"] as? String ?? ""
      field.required=item["required"] as? Bool ?? false
      if let limit=item["maxLength"] as? Int {guard limit>0 else{throw invalid};field.maxLength=limit}
      result.fields.append(field)
    }
    return result
  }
}
