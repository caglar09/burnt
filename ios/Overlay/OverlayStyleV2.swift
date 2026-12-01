import UIKit
import CoreFoundation

typealias V2Map = [String: Any]
enum OverlayStyleV2 {
  static func group(_ map: V2Map, _ key: String) -> V2Map { map[key] as? V2Map ?? [:] }
  static func text(_ map: V2Map, _ key: String) -> String? { map[key] as? String }
  static func number(_ value: Any?, _ fallback: CGFloat, min: CGFloat = 0, max: CGFloat = 4096) -> CGFloat {
    guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite else { return fallback }
    return Swift.min(max, Swift.max(min, CGFloat(n.doubleValue)))
  }
  static func width(_ value: Any?, available: CGFloat, fallback: CGFloat) -> CGFloat {
    if let s = value as? String {
      if s == "full" { return available }
      if s.hasSuffix("%"), let n = Double(s.dropLast()), n.isFinite, n > 0, n <= 100 { return available * CGFloat(n / 100) }
    }
    return min(available, number(value, fallback, min: 1))
  }
  static func insets(_ value: Any?, fallback: CGFloat = 12) -> UIEdgeInsets {
    if let map = value as? V2Map {
      return UIEdgeInsets(top: number(map["top"],0,max:512), left: number(map["left"],0,max:512), bottom: number(map["bottom"],0,max:512), right: number(map["right"],0,max:512))
    }
    let n = number(value,fallback,max:512)
    return UIEdgeInsets(top:n,left:n,bottom:n,right:n)
  }
  static func color(_ value: Any?, _ fallback: UIColor = .clear) -> UIColor {
    guard let s = value as? String, s.hasPrefix("#"), s.count == 7 || s.count == 9,
          let raw = UInt64(s.dropFirst(),radix:16) else { return fallback }
    let v = s.count == 7 ? (raw << 8) | 255 : raw
    return UIColor(red:CGFloat((v >> 24)&255)/255,green:CGFloat((v >> 16)&255)/255,blue:CGFloat((v >> 8)&255)/255,alpha:CGFloat(v&255)/255)
  }
  static func font(_ style: V2Map, defaultSize: CGFloat = 16, traits: UITraitCollection? = nil) -> UIFont {
    let size = number(style["fontSize"],defaultSize,min:1,max:128)
    let weight: UIFont.Weight
    switch style["fontWeight"] as? String {
    case "100": weight = .ultraLight
    case "200": weight = .thin
    case "300": weight = .light
    case "500": weight = .medium
    case "600": weight = .semibold
    case "bold","700": weight = .bold
    case "800": weight = .heavy
    case "900": weight = .black
    default: weight = .regular
    }
    let named = group(group(style,"font"),"ios")["family"] as? String
    let base = named.flatMap { UIFont(name:$0,size:size) } ?? UIFont.systemFont(ofSize:size,weight:weight)
    return UIFontMetrics.default.scaledFont(for:base,compatibleWith:traits)
  }
  static func alignment(_ style: V2Map) -> NSTextAlignment {
    switch style["alignment"] as? String { case "center": return .center; case "end": return UIView.userInterfaceLayoutDirection(for:.unspecified) == .rightToLeft ? .left : .right; default: return .natural }
  }
  static func attributed(_ text: String, _ style: V2Map, defaultSize: CGFloat = 16, fallback: UIColor = .label, traits: UITraitCollection? = nil) -> NSAttributedString {
    let f = font(style,defaultSize:defaultSize,traits:traits)
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = alignment(style)
    if style["lineHeight"] != nil {
      paragraph.minimumLineHeight = max(f.lineHeight, UIFontMetrics.default.scaledValue(for:number(style["lineHeight"],f.lineHeight,min:1,max:256),compatibleWith:traits))
    }
    return NSAttributedString(string:text,attributes:[.font:f,.foregroundColor:color(style["color"],fallback),.paragraphStyle:paragraph])
  }
  static func label(_ text: String, _ style: V2Map, size: CGFloat = 16, fallback: UIColor = .label, traits: UITraitCollection? = nil) -> UILabel {
    let l = UILabel()
    l.numberOfLines = Int(number(style["numberOfLines"],0,max:100))
    l.lineBreakMode = .byWordWrapping
    l.attributedText = attributed(text,style,defaultSize:size,fallback:fallback,traits:traits)
    l.adjustsFontForContentSizeCategory = true
    return l
  }
  static func surface(_ view: UIView, _ style: V2Map, fallback: UIColor = .systemBackground) {
    view.backgroundColor = color(style["backgroundColor"],fallback)
    view.layer.cornerRadius = number(style["cornerRadius"],0,max:512)
    view.layer.borderWidth = number(style["borderWidth"],0,max:32)
    view.layer.borderColor = color(style["borderColor"]).cgColor
  }
  static func icon(_ options: V2Map, _ style: V2Map) -> UIImageView? {
    var descriptor = options["icon"] as? V2Map ?? style["descriptor"] as? V2Map ?? [:]
    if let legacy = options["icon"] as? String {
      let names = ["info":"info.circle.fill","success":"checkmark.circle.fill","warning":"exclamationmark.triangle.fill","error":"xmark.octagon.fill"]
      guard let name = names[legacy] else { return nil }
      descriptor = ["type":"sfSymbol","name":name]
    }
    let type = descriptor["type"] as? String
    var image: UIImage?
    if type == "sfSymbol", let name = descriptor["name"] as? String {
      image = UIImage(systemName:name)
      if image == nil { let fallback = group(descriptor,"fallback"); if let asset = fallback["ios"] as? String { image = UIImage(named:asset) } }
    } else if type == "asset", let asset = descriptor["ios"] as? String { image = UIImage(named:asset) }
    guard let resolved = image else { return nil }
    let view = UIImageView(image:resolved.withRenderingMode(descriptor["mode"] as? String == "original" ? .alwaysOriginal : .alwaysTemplate))
    view.tintColor = color(descriptor["tint"] ?? style["tint"],.systemBlue)
    view.alpha = number(style["opacity"],1,max:1)
    view.contentMode = .scaleAspectFit
    view.isAccessibilityElement = false
    view.isUserInteractionEnabled = false
    let n = number(descriptor["size"] ?? style["size"],32,min:1,max:512)
    view.translatesAutoresizingMaskIntoConstraints = false
    view.heightAnchor.constraint(equalToConstant:n).isActive = true
    let width = view.widthAnchor.constraint(equalToConstant:n); width.priority = .defaultHigh; width.isActive = true
    return view
  }
  static func duration(_ animation: V2Map) -> TimeInterval {
    if UIAccessibility.isReduceMotionEnabled || animation["reduceMotion"] as? String == "always" || animation["transition"] as? String == "none" { return 0 }
    return TimeInterval(number(animation["duration"],180,max:2000)/1000)
  }
  static func animate(_ view: UIView, style: V2Map, bottom: Bool = false, completion: @escaping () -> Void) {
    let seconds = duration(style)
    guard seconds > 0 else { completion(); return }
    view.alpha = 0
    switch style["transition"] as? String {
    case "scale": view.transform = CGAffineTransform(scaleX:0.94,y:0.94)
    case "slide": view.transform = CGAffineTransform(translationX:0,y:bottom ? 16 : -16)
    default: break
    }
    UIView.animate(withDuration:seconds,delay:0,options:[.beginFromCurrentState,.allowUserInteraction],animations:{view.alpha=1;view.transform = .identity}) { _ in completion() }
  }
  static func truncate(_ value: String, limit: Int) -> String {
    guard value.utf16.count > limit else { return value }
    var units = Array(value.utf16.prefix(max(0,limit)))
    if let last = units.last, (0xD800...0xDBFF).contains(last) { units.removeLast() }
    return String(decoding:units,as:UTF16.self)
  }
}
