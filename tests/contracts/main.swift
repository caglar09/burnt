import Foundation

let root = CommandLine.arguments[1]
for kind in ["dialog", "toast"] {
  let url = URL(fileURLWithPath: root).appendingPathComponent("v2-\(kind).json")
  let json = try String(contentsOf: url, encoding: .utf8)
  let value = try OverlayDescriptorV2.decode(json)
  precondition(value.kind.rawValue == kind && value.id == "fixture-\(kind)")
  precondition(value.instanceId == (kind == "dialog" ? "instance-1" : "instance-2"))
  precondition(!value.theme.isEmpty && !value.options.isEmpty)
  var bad = try JSONSerialization.jsonObject(with: Data(json.utf8)) as! [String: Any]
  bad["schemaVersion"] = 3
  let badJSON = String(data: try JSONSerialization.data(withJSONObject: bad), encoding: .utf8)!
  do {
    _ = try OverlayDescriptorV2.decode(badJSON)
    fatalError("Wrong schema accepted")
  } catch OverlayDescriptorV2.DecodeError.invalidSchema {}
}
print("Swift v2 envelope fixtures passed")
