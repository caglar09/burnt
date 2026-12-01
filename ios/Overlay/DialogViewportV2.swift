import Foundation

// Shared behavior with Android: fit intrinsic content, reserve fixed chrome,
// and fall back to the outer scroll if the body would become unusable.
struct DialogViewportV2 {
  let height: CGFloat
  let bodyHeight: CGFloat
  let wholeCardScroll: Bool

  static func resolve(cap:CGFloat, fixed:CGFloat, body:CGFloat, minimumBody:CGFloat = 44) -> Self {
    let available=max(1,cap), chrome=max(0,fixed), content=max(0,body)
    let remaining=max(0,available-chrome)
    let fallback=chrome>available || (content>0 && remaining<min(content,minimumBody))
    return Self(height:min(available,max(1,chrome+content)),
                bodyHeight:fallback ? content:min(content,remaining),
                wholeCardScroll:fallback)
  }
}
