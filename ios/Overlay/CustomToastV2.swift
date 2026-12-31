import UIKit

final class CustomToastV2:UIViewController {
  private var d:OverlayDescriptorV2
  let banner=UIControl()
  private let content=UIStackView()
  private var widthConstraint:NSLayoutConstraint?
  private var maxWidthConstraint:NSLayoutConstraint?
  private var finished=false
  var onDismiss:((String)->Void)?
  init(_ d:OverlayDescriptorV2){self.d=d;super.init(nibName:nil,bundle:nil)}
  required init?(coder:NSCoder){return nil}
  private var surface:V2Map{OverlayStyleV2.group(d.theme,"surface")}
  private var layout:V2Map{OverlayStyleV2.group(d.theme,"layout")}
  private var interaction:V2Map{OverlayStyleV2.group(d.theme,"interaction")}
  private var bottom:Bool{layout["position"] as? String=="bottom"}
  private var pill:Bool{(d.options["layout"] as? String ?? layout["variant"] as? String)=="pill"}
  private var tap:Bool{interaction["tapToDismiss"] as? Bool ?? true}
  private var swipe:Bool{interaction["swipeToDismiss"] as? Bool ?? true}
  override func viewDidLoad(){
    super.viewDidLoad();view.backgroundColor = .clear
    banner.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(banner)
    OverlayStyleV2.surface(banner,surface,fallback:.darkGray)
    content.translatesAutoresizingMaskIntoConstraints=false;content.axis = .horizontal;content.alignment = .center;content.spacing=8
    content.isUserInteractionEnabled=false;banner.addSubview(content)
    let safe=view.safeAreaLayoutGuide
    let padding=OverlayStyleV2.insets(surface["padding"])
    let offset=OverlayStyleV2.number(layout["safeAreaOffset"],8,max:512)
    let maxWidth=banner.widthAnchor.constraint(lessThanOrEqualToConstant:360)
    maxWidthConstraint=maxWidth
    let width=banner.widthAnchor.constraint(equalToConstant:300);width.priority = pill ? .defaultLow : .required
    widthConstraint=width
    NSLayoutConstraint.activate([
      banner.centerXAnchor.constraint(equalTo:safe.centerXAnchor),width,maxWidth,
      banner.leadingAnchor.constraint(greaterThanOrEqualTo:safe.leadingAnchor,constant:8),
      banner.trailingAnchor.constraint(lessThanOrEqualTo:safe.trailingAnchor,constant:-8),
      bottom ? banner.bottomAnchor.constraint(equalTo:safe.bottomAnchor,constant:-offset):banner.topAnchor.constraint(equalTo:safe.topAnchor,constant:offset),
      content.topAnchor.constraint(equalTo:banner.topAnchor,constant:padding.top),content.bottomAnchor.constraint(equalTo:banner.bottomAnchor,constant:-padding.bottom),
      content.leadingAnchor.constraint(equalTo:banner.leadingAnchor,constant:padding.left),content.trailingAnchor.constraint(equalTo:banner.trailingAnchor,constant:-padding.right)
    ])
    let shadow=OverlayStyleV2.group(surface,"shadow")
    banner.layer.shadowColor=OverlayStyleV2.color(shadow["color"],.black).cgColor
    banner.layer.shadowOpacity=Float(OverlayStyleV2.number(shadow["opacity"],0,max:1))
    banner.layer.shadowRadius=OverlayStyleV2.number(shadow["radius"],0,max:64)
    banner.layer.shadowOffset=CGSize(width:OverlayStyleV2.number(shadow["offsetX"],0,max:64),height:OverlayStyleV2.number(shadow["offsetY"],0,max:64))
    banner.isUserInteractionEnabled=tap||swipe
    banner.addTarget(self,action:#selector(tapped),for:.touchUpInside)
    if swipe {
      let pan=UIPanGestureRecognizer(target:self,action:#selector(panned(_:)));pan.cancelsTouchesInView=true;banner.addGestureRecognizer(pan)
    }
    render()
  }
  private func render(){
    for child in content.arrangedSubviews{content.removeArrangedSubview(child);child.removeFromSuperview()}
    let iconStyle=OverlayStyleV2.group(d.theme,"icon")
    let ids=d.options["testIDs"] as? V2Map ?? [:]
    content.accessibilityIdentifier=ids["content"] as? String
    if let image=OverlayStyleV2.icon(d.options,iconStyle){image.accessibilityIdentifier=ids["icon"] as? String;if image.accessibilityIdentifier != nil{image.isAccessibilityElement=true};content.addArrangedSubview(image)}
    let textStack=UIStackView();textStack.axis = .vertical;textStack.spacing=3
    let typography=OverlayStyleV2.group(d.theme,"typography")
    let wrap=typography["wrap"] as? Bool ?? true
    let maxLines=Int(OverlayStyleV2.number(typography["maxLines"],3,min:1,max:100))
    for key in ["title","message"]{
      guard let value=d.options[key] as? String,!value.isEmpty else{continue}
      let style=OverlayStyleV2.group(typography,key=="title" ? "titleStyle":"messageStyle")
      let label=OverlayStyleV2.label(value,style,size:key=="title" ? 16:14,fallback:.white,traits:traitCollection)
      label.numberOfLines=wrap ? (label.numberOfLines==0 ? maxLines:min(maxLines,label.numberOfLines)):1
      label.lineBreakMode=typography["truncation"] as? String=="clip" ? .byClipping:.byTruncatingTail
      label.setContentCompressionResistancePriority(.defaultLow,for:.horizontal)
      label.accessibilityIdentifier=ids[key] as? String
      textStack.addArrangedSubview(label)
    }
    content.addArrangedSubview(textStack)
    banner.isAccessibilityElement=ids.isEmpty
    banner.accessibilityTraits=tap ? [.button]:[.staticText]
    banner.accessibilityLabel=d.options["accessibilityLabel"] as? String ?? [d.options["title"] as? String,d.options["message"] as? String].compactMap{$0}.joined(separator:", ")
    banner.accessibilityIdentifier=d.options["testID"] as? String
    view.setNeedsLayout()
  }
  override func viewDidLayoutSubviews(){
    super.viewDidLayoutSubviews()
    let available=max(1,view.safeAreaLayoutGuide.layoutFrame.width-16)
    let w=min(OverlayStyleV2.width(layout["width"],available:available,fallback:available),OverlayStyleV2.width(layout["maxWidth"],available:available,fallback:480))
    maxWidthConstraint?.constant=w;widthConstraint?.constant=w
    if pill {banner.layer.cornerRadius=banner.bounds.height/2}
    banner.layer.shadowPath=UIBezierPath(roundedRect:banner.bounds,cornerRadius:banner.layer.cornerRadius).cgPath
  }
  func update(_ value:OverlayDescriptorV2,playHaptic:Bool){d=value;if isViewLoaded{render();if playHaptic{haptic()}}}
  func animateIn(completion:@escaping()->Void){
    view.layoutIfNeeded()
    OverlayStyleV2.animate(banner,style:OverlayStyleV2.group(interaction,"animation"),bottom:bottom,completion:completion)
  }
  func invalidate(){finished=true;onDismiss=nil;banner.layer.removeAllAnimations()}
  func haptic(){
    let kind=d.options["haptic"] as? String
    let value:UINotificationFeedbackGenerator.FeedbackType
    switch kind{case "success":value = .success;case "warning":value = .warning;case "error":value = .error;default:return}
    UINotificationFeedbackGenerator().notificationOccurred(value)
  }
  @objc private func tapped(){if tap{end("tap")}}
  @objc private func panned(_ g:UIPanGestureRecognizer){
    guard swipe,g.state == .ended else{return}
    let delta=g.translation(in:banner)
    if abs(delta.x)>=40 || abs(delta.y)>=40{end("swipe")}
  }
  override func accessibilityPerformEscape()->Bool{guard tap||swipe else{return false};end(tap ? "tap":"swipe");return true}
  private func end(_ reason:String){guard !finished else{return};finished=true;onDismiss?(reason)}
}
