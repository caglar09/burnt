import Foundation
import CoreFoundation

// Transport boundary only; deliberately not connected to the legacy renderer.
struct OverlayDescriptorV2 {
  enum Kind: String { case dialog, toast }
  enum DecodeError: Error { case invalidSchema }
  let kind: Kind
  let id: String
  let instanceId: String
  let options: [String: Any]
  let theme: [String: Any]

  static func decode(_ json: String) throws -> OverlayDescriptorV2 {
    let data = Data(json.utf8)
    guard data.count <= 262144,
          let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          Set(root.keys) == Set(["schemaVersion", "kind", "id", "instanceId", "options", "theme"]),
          let version = root["schemaVersion"] as? NSNumber,
          CFGetTypeID(version) != CFBooleanGetTypeID(), version.doubleValue == 2,
          let rawKind = root["kind"] as? String, let kind = Kind(rawValue: rawKind),
          let id = root["id"] as? String, validID(id),
          let instanceId = root["instanceId"] as? String, validID(instanceId),
          let options = root["options"] as? [String: Any],
          let theme = root["theme"] as? [String: Any],
          safeJSON(root, depth: 0) else { throw DecodeError.invalidSchema }
    return OverlayDescriptorV2(kind: kind, id: id, instanceId: instanceId, options: options, theme: theme)
  }
  private static func validID(_ value: String) -> Bool {
    return !["__proto__", "constructor", "prototype"].contains(value)
      && value.range(of: "^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$", options: .regularExpression) != nil
  }
  private static func safeJSON(_ value: Any, depth: Int) -> Bool {
    guard depth <= 16 else { return false }
    if let object = value as? [String: Any] {
      return object.count <= 128 && object.allSatisfy {
        !["__proto__", "constructor", "prototype"].contains($0.key) && safeJSON($0.value, depth: depth + 1)
      }
    }
    if let array = value as? [Any] {
      return array.count <= 128 && array.allSatisfy { safeJSON($0, depth: depth + 1) }
    }
    if let number = value as? NSNumber { return number.doubleValue.isFinite }
    return value is String || value is NSNull
  }
}
