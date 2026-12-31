import Foundation

// Core completion has no dependency on either native module system.
struct BurntLegacyCompletion {
  let resolve: (Any?) -> Void
  let reject: (String,String) -> Void
}
