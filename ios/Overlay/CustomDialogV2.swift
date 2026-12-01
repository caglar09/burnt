import UIKit

// Generic renderer. Host owns the window and terminal settlement.
final class CustomDialogV2: UIViewController, UITextFieldDelegate, UITextViewDelegate {
  private let d: OverlayDescriptorV2
  private let card = UIView()
  private let scroll = UIScrollView()
  private let stack = UIStackView()
  private let header = UIStackView()
  private let buttons = UIStackView()
  private var fieldErrors: [ObjectIdentifier: UILabel] = [:]
  private var fields: [(V2Map, UIView)] = []
  private var actions: [V2Map] = []
  private var placeholders: [ObjectIdentifier: UILabel] = [:]
  private var finished = false
  private var widthConstraint: NSLayoutConstraint?
  private var heightConstraint: NSLayoutConstraint?
  private var keyboardBottom: NSLayoutConstraint?
  private var center: NSLayoutConstraint?
  private var keyboardOverlap: CGFloat = 0
  var onFinish: ((String, V2Map?) -> Void)?
  init(_ descriptor: OverlayDescriptorV2) { d = descriptor; super.init(nibName:nil,bundle:nil) }
  required init?(coder: NSCoder) { return nil }
  private var surface: V2Map { OverlayStyleV2.group(d.theme,"surface") }
  private var layout: V2Map { OverlayStyleV2.group(d.theme,"layout") }
  private var typography: V2Map { OverlayStyleV2.group(d.theme,"typography") }
  private var actionStyle: V2Map { OverlayStyleV2.group(d.theme,"actions") }
  private var fieldStyle: V2Map { OverlayStyleV2.group(d.theme,"fields") }
  private var iconStyle: V2Map { OverlayStyleV2.group(d.theme,"icon") }
  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .clear
    let backdrop = UIControl()
    let backdropStyle = OverlayStyleV2.group(d.theme,"backdrop")
    backdrop.backgroundColor = OverlayStyleV2.color(backdropStyle["color"],.black).withAlphaComponent(OverlayStyleV2.number(backdropStyle["opacity"],0.4,max:1))
    backdrop.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(backdrop)
    backdrop.addTarget(self,action:#selector(backdropTap),for:.touchUpInside)
    OverlayStyleV2.surface(card,surface)
    card.clipsToBounds = true
    card.accessibilityViewIsModal = true
    let accessibility = OverlayStyleV2.group(d.theme,"accessibility")
    card.accessibilityIdentifier = d.options["testID"] as? String ?? accessibility["identifier"] as? String
    card.accessibilityLabel = d.options["accessibilityLabel"] as? String ?? accessibility["label"] as? String
    card.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(card)
    scroll.translatesAutoresizingMaskIntoConstraints = false
    scroll.keyboardDismissMode = .interactive
    scroll.alwaysBounceVertical = false
    scroll.showsVerticalScrollIndicator = true
    scroll.contentInsetAdjustmentBehavior = .never
    scroll.isScrollEnabled = layout["scrollable"] as? Bool ?? true
    card.addSubview(scroll)
    stack.axis = .vertical; stack.spacing = OverlayStyleV2.number(layout["spacing"],12,max:512)
    stack.isLayoutMarginsRelativeArrangement = true
    stack.layoutMargins = OverlayStyleV2.insets(surface["padding"],fallback:20)
    stack.translatesAutoresizingMaskIntoConstraints = false
    scroll.addSubview(stack)
    let safe = view.safeAreaLayoutGuide
    widthConstraint = card.widthAnchor.constraint(equalToConstant:300)
    heightConstraint = card.heightAnchor.constraint(lessThanOrEqualToConstant:400)
    center = card.centerYAnchor.constraint(equalTo:safe.centerYAnchor)
    center?.priority = .defaultHigh
    keyboardBottom = card.bottomAnchor.constraint(lessThanOrEqualTo:safe.bottomAnchor,constant:-8)
    // The viewport may shrink, but the intrinsic content must not shrink with it.
    // Below vertical compression resistance (750) so long labels retain all lines.
    let fit = card.heightAnchor.constraint(equalTo:stack.heightAnchor)
    fit.priority = UILayoutPriority(749)
    NSLayoutConstraint.activate([
      backdrop.topAnchor.constraint(equalTo:view.topAnchor),backdrop.bottomAnchor.constraint(equalTo:view.bottomAnchor),
      backdrop.leadingAnchor.constraint(equalTo:view.leadingAnchor),backdrop.trailingAnchor.constraint(equalTo:view.trailingAnchor),
      card.centerXAnchor.constraint(equalTo:safe.centerXAnchor),center!,widthConstraint!,heightConstraint!,fit,keyboardBottom!,
      card.topAnchor.constraint(greaterThanOrEqualTo:safe.topAnchor,constant:8),
      scroll.topAnchor.constraint(equalTo:card.topAnchor),scroll.bottomAnchor.constraint(equalTo:card.bottomAnchor),
      scroll.leadingAnchor.constraint(equalTo:card.leadingAnchor),scroll.trailingAnchor.constraint(equalTo:card.trailingAnchor),
      stack.topAnchor.constraint(equalTo:scroll.contentLayoutGuide.topAnchor),stack.bottomAnchor.constraint(equalTo:scroll.contentLayoutGuide.bottomAnchor),
      stack.leadingAnchor.constraint(equalTo:scroll.contentLayoutGuide.leadingAnchor),stack.trailingAnchor.constraint(equalTo:scroll.contentLayoutGuide.trailingAnchor),
      stack.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor)
    ])
    buildHeader(); buildFields(); buildActions()
    NotificationCenter.default.addObserver(self,selector:#selector(keyboard(_:)),name:UIResponder.keyboardWillChangeFrameNotification,object:nil)
    NotificationCenter.default.addObserver(self,selector:#selector(keyboard(_:)),name:UIResponder.keyboardWillHideNotification,object:nil)
  }
  deinit { NotificationCenter.default.removeObserver(self) }
  private func buildHeader() {
    let texts = UIStackView(); texts.axis = .vertical
    let headerStyle = OverlayStyleV2.group(d.theme,"header")
    texts.spacing = OverlayStyleV2.number(headerStyle["spacing"],8,max:512)
    for key in ["title","message"] {
      guard let value = d.options[key] as? String,!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else { continue }
      var style = OverlayStyleV2.group(typography,key)
      if style["alignment"] == nil { style["alignment"] = layout["alignment"] }
      let label = OverlayStyleV2.label(value,style,size:key == "title" ? 20:16,traits:traitCollection)
      label.setContentCompressionResistancePriority(.required,for:.vertical)
      if key == "title" { label.accessibilityTraits.insert(.header) }
      texts.addArrangedSubview(label)
    }
    header.axis = .vertical; header.spacing = texts.spacing
    if let image = OverlayStyleV2.icon(d.options,iconStyle) {
      let placement = iconStyle["placement"] as? String ?? "top"
      let variant = layout["variant"] as? String ?? "standard"
      if variant == "watermark" || placement == "watermark" {
        let watermark = UIView()
        watermark.addSubview(image); texts.translatesAutoresizingMaskIntoConstraints=false; watermark.addSubview(texts)
        // Opacity follows the theme; watermark consumers can use a low value.
        NSLayoutConstraint.activate([image.centerXAnchor.constraint(equalTo:watermark.centerXAnchor),image.centerYAnchor.constraint(equalTo:watermark.centerYAnchor),image.widthAnchor.constraint(lessThanOrEqualTo:watermark.widthAnchor),texts.topAnchor.constraint(equalTo:watermark.topAnchor),texts.bottomAnchor.constraint(equalTo:watermark.bottomAnchor),texts.leadingAnchor.constraint(equalTo:watermark.leadingAnchor),texts.trailingAnchor.constraint(equalTo:watermark.trailingAnchor),watermark.heightAnchor.constraint(greaterThanOrEqualTo:image.heightAnchor)])
        header.addArrangedSubview(watermark)
      } else if variant == "leading" || placement == "leading" {
        header.axis = .horizontal; header.alignment = .center
        image.setContentHuggingPriority(.required,for:.horizontal)
        header.addArrangedSubview(image);header.addArrangedSubview(texts)
      } else {
        let container=UIView();container.addSubview(image)
        NSLayoutConstraint.activate([image.centerXAnchor.constraint(equalTo:container.centerXAnchor),image.topAnchor.constraint(equalTo:container.topAnchor),image.bottomAnchor.constraint(equalTo:container.bottomAnchor),image.widthAnchor.constraint(lessThanOrEqualTo:container.widthAnchor)])
        header.addArrangedSubview(container); header.addArrangedSubview(texts)
      }
    } else { header.addArrangedSubview(texts) }
    stack.addArrangedSubview(header)
    let separator = OverlayStyleV2.group(headerStyle,"separator")
    if separator["visible"] as? Bool == true {
      let line=UIView();line.backgroundColor=OverlayStyleV2.color(separator["color"],.separator)
      line.heightAnchor.constraint(equalToConstant:OverlayStyleV2.number(separator["width"],1,max:32)).isActive=true
      stack.addArrangedSubview(line)
    }
  }
  private func buildFields() {
    let style=OverlayStyleV2.group(typography,"field")
    let placeholderStyle=OverlayStyleV2.group(typography,"placeholder")
    for f in d.options["fields"] as? [V2Map] ?? [] {
      if let label=f["label"] as? String {
        let caption=OverlayStyleV2.label(label,style,traits:traitCollection)
        caption.setContentCompressionResistancePriority(.required,for:.vertical)
        stack.addArrangedSubview(caption)
      }
      let error=UILabel()
      error.numberOfLines=0;error.isHidden=true
      // Keep the validation message next to its field, not at the end of a long form.
      error.setContentCompressionResistancePriority(UILayoutPriority(751),for:.vertical)
      stack.addArrangedSubview(error)
      let value=f["value"] as? String ?? ""
      let input:UIView
      if f["type"] as? String == "textarea" {
        let v=UITextView();v.text=value;v.delegate=self;v.font=OverlayStyleV2.font(style,traits:traitCollection);v.textColor=OverlayStyleV2.color(style["color"],.label)
        v.textContainerInset=OverlayStyleV2.insets(fieldStyle["padding"]);v.keyboardType=keyboardType(f);v.autocapitalizationType=capitalization(f)
        if let hint=f["placeholder"] as? String,!hint.isEmpty {
          let label=OverlayStyleV2.label(hint,placeholderStyle,fallback:.placeholderText,traits:traitCollection)
          label.translatesAutoresizingMaskIntoConstraints=false;label.isUserInteractionEnabled=false;label.isAccessibilityElement=false
          label.isHidden = !value.isEmpty
          v.addSubview(label);v.accessibilityHint=hint
          NSLayoutConstraint.activate([
            label.topAnchor.constraint(equalTo:v.frameLayoutGuide.topAnchor,constant:v.textContainerInset.top),
            label.leadingAnchor.constraint(equalTo:v.frameLayoutGuide.leadingAnchor,constant:v.textContainerInset.left+5),
            label.trailingAnchor.constraint(lessThanOrEqualTo:v.frameLayoutGuide.trailingAnchor,constant:-v.textContainerInset.right-5)
          ])
          placeholders[ObjectIdentifier(v)]=label
        }
        // A bounded textarea scrolls internally rather than expanding without limit.
        v.isScrollEnabled=true
        v.heightAnchor.constraint(equalToConstant:OverlayStyleV2.number(fieldStyle["textareaHeight"],112,min:44,max:4096)).isActive=true
        input=v
      } else {
        let v=UITextField();v.text=value;v.delegate=self;v.font=OverlayStyleV2.font(style,traits:traitCollection);v.textColor=OverlayStyleV2.color(style["color"],.label)
        if let hint=f["placeholder"] as? String {v.attributedPlaceholder=OverlayStyleV2.attributed(hint,placeholderStyle,fallback:.placeholderText,traits:traitCollection)}
        let padding=OverlayStyleV2.insets(fieldStyle["padding"])
        v.leftView=UIView(frame:CGRect(x:0,y:0,width:padding.left,height:1));v.leftViewMode = .always
        v.rightView=UIView(frame:CGRect(x:0,y:0,width:padding.right,height:1));v.rightViewMode = .always
        v.keyboardType=keyboardType(f);v.autocapitalizationType=capitalization(f)
        v.addTarget(self,action:#selector(textChanged(_:)),for:.editingChanged)
        v.heightAnchor.constraint(greaterThanOrEqualToConstant:OverlayStyleV2.number(fieldStyle["minHeight"],48,min:44,max:512)).isActive=true
        input=v
      }
      OverlayStyleV2.surface(input,fieldStyle)
      input.accessibilityIdentifier=f["testID"] as? String
      input.accessibilityLabel=f["accessibilityLabel"] as? String ?? f["label"] as? String ?? f["placeholder"] as? String
      input.setContentCompressionResistancePriority(.required,for:.vertical)
      fieldErrors[ObjectIdentifier(input)]=error
      fields.append((f,input));stack.addArrangedSubview(input)
    }
  }
  private func keyboardType(_ f:V2Map)->UIKeyboardType {
    switch f["keyboardType"] as? String {case "email-address":return .emailAddress;case "numeric":return .numberPad;case "decimal-pad":return .decimalPad;case "phone-pad":return .phonePad;case "url":return .URL;default:return .default}
  }
  private func capitalization(_ f:V2Map)->UITextAutocapitalizationType {
    switch f["autoCapitalize"] as? String {case "none":return .none;case "words":return .words;case "characters":return .allCharacters;default:return .sentences}
  }
  private func buildActions() {
    actions=d.options["actions"] as? [V2Map] ?? []
    buttons.axis = .vertical;buttons.spacing=OverlayStyleV2.number(actionStyle["gap"],8,max:512);buttons.distribution = .fillEqually
    let appearances=OverlayStyleV2.group(actionStyle,"appearances")
    for (index,a) in actions.enumerated() {
      let appearance=OverlayStyleV2.group(appearances,a["appearance"] as? String ?? a["role"] as? String ?? "default")
      let style=OverlayStyleV2.group(typography,"action").merging(OverlayStyleV2.group(appearance,"text")){_,new in new}
      let button=UIButton(type:.system);button.tag=index
      button.setAttributedTitle(OverlayStyleV2.attributed(a["title"] as? String ?? "",style,traits:traitCollection),for:.normal)
      button.titleLabel?.numberOfLines=actionStyle["wrap"] as? Bool == false ? 1 : 0;button.titleLabel?.lineBreakMode = actionStyle["wrap"] as? Bool == false ? .byTruncatingTail : .byWordWrapping;button.titleLabel?.textAlignment = .center
      button.contentEdgeInsets=UIEdgeInsets(top:8,left:8,bottom:8,right:8)
      OverlayStyleV2.surface(button,appearance.merging(["cornerRadius":actionStyle["radius"] ?? 10]){_,new in new})
      button.heightAnchor.constraint(greaterThanOrEqualToConstant:OverlayStyleV2.number(actionStyle["minHeight"],48,min:44,max:512)).isActive=true
      button.accessibilityIdentifier=a["testID"] as? String;button.accessibilityLabel=a["accessibilityLabel"] as? String
      let loading=a["loading"] as? Bool == true
      button.isEnabled = !loading && (a["disabled"] as? Bool != true)
      if !button.isEnabled { button.alpha=0.55 }
      if loading {
        let spinner=UIActivityIndicatorView(style:.medium);spinner.translatesAutoresizingMaskIntoConstraints=false;button.addSubview(spinner)
        NSLayoutConstraint.activate([spinner.trailingAnchor.constraint(equalTo:button.trailingAnchor,constant:-6),spinner.centerYAnchor.constraint(equalTo:button.centerYAnchor)])
        spinner.startAnimating()
      }
      button.addTarget(self,action:#selector(actionTap(_:)),for:.touchUpInside);buttons.addArrangedSubview(button)
    }
    stack.addArrangedSubview(buttons)
  }
  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let safe=view.safeAreaLayoutGuide.layoutFrame
    let w=max(1,safe.width-16),h=max(1,safe.height-keyboardOverlap-16)
    widthConstraint?.constant=min(OverlayStyleV2.width(surface["width"],available:w,fallback:w*0.9),OverlayStyleV2.width(surface["maxWidth"],available:w,fallback:440))
    heightConstraint?.constant=OverlayStyleV2.width(surface["maxHeight"],available:h,fallback:h)
    // Even scrollable:false cannot make overflow (including the actions) inaccessible.
    let overflow=stack.bounds.height > scroll.bounds.height+1 || scroll.contentSize.height > scroll.bounds.height+1
    scroll.isScrollEnabled=(layout["scrollable"] as? Bool ?? true) || overflow
    let preferred=actionStyle["layout"] as? String ?? "auto"
    let count=max(1,actions.count)
    let padding=OverlayStyleV2.insets(surface["padding"],fallback:20)
    let contentWidth=max(1,(widthConstraint?.constant ?? w)-padding.left-padding.right-OverlayStyleV2.number(actionStyle["gap"],8)*CGFloat(count-1))
    let fits = contentWidth/CGFloat(count) >= 112 && !traitCollection.preferredContentSizeCategory.isAccessibilityCategory
    buttons.axis = preferred == "column" || !fits || (preferred == "auto" && count>2) ? .vertical:.horizontal
  }
  @objc private func keyboard(_ notification:Notification) {
    guard let frame=notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else{return}
    let local=view.convert(frame,from:nil)
    keyboardOverlap=notification.name == UIResponder.keyboardWillHideNotification ? 0:max(0,view.safeAreaLayoutGuide.layoutFrame.maxY-local.minY)
    keyboardBottom?.constant = -8-keyboardOverlap;center?.constant = -keyboardOverlap/2
    view.setNeedsLayout();view.layoutIfNeeded()
    if let input=fields.first(where:{$0.1.isFirstResponder})?.1 { reveal(input) }
  }
  private func reveal(_ input:UIView) {
    view.layoutIfNeeded()
    var target=input.convert(input.bounds,to:scroll)
    if let error=fieldErrors[ObjectIdentifier(input)],!error.isHidden {
      let combined=target.union(error.convert(error.bounds,to:scroll))
      if combined.height+24 <= scroll.bounds.height {target=combined}
    }
    // Large textareas may exceed the viewport; reveal their top, not the whole view.
    target.size.height=min(target.height,max(1,scroll.bounds.height-24))
    scroll.scrollRectToVisible(target.insetBy(dx:0,dy:-12),animated:true)
  }
  func textFieldDidBeginEditing(_ textField:UITextField){reveal(textField)}
  func textViewDidBeginEditing(_ textView:UITextView){reveal(textView)}
  private func limit(_ input:UIView)->Int? {fields.first(where:{$0.1===input})?.0["maxLength"] as? Int ?? 16384}
  @objc private func textChanged(_ input:UITextField) {guard input.markedTextRange==nil,let max=limit(input) else{return};let value=input.text ?? "";if value.utf16.count>max{input.text=OverlayStyleV2.truncate(value,limit:max)}}
  func textViewDidChange(_ input:UITextView){placeholders[ObjectIdentifier(input)]?.isHidden = !input.text.isEmpty;guard input.markedTextRange==nil,let max=limit(input) else{return};if input.text.utf16.count>max{input.text=OverlayStyleV2.truncate(input.text,limit:max)}}
  @objc private func actionTap(_ sender:UIButton) {
    guard !finished,actions.indices.contains(sender.tag),sender.isEnabled else{return}
    let a=actions[sender.tag];var values:[String:String]=[:]
    for error in fieldErrors.values {error.isHidden=true}
    for (field,input) in fields {
      guard let id=field["id"] as? String else{continue}
      if let text=input as? UITextField,text.markedTextRange != nil{return}
      if let text=input as? UITextView,text.markedTextRange != nil{return}
      var value=(input as? UITextField)?.text ?? (input as? UITextView)?.text ?? ""
      value=OverlayStyleV2.truncate(value,limit:field["maxLength"] as? Int ?? 16384)
      if (a["validatesFields"] as? Bool ?? (a["role"] as? String != "cancel")),field["required"] as? Bool == true,value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {
        let message=field["validationMessage"] as? String ?? fieldStyle["validationMessage"] as? String ?? "Please complete all required fields."
        if let error=fieldErrors[ObjectIdentifier(input)] {
          error.attributedText=OverlayStyleV2.attributed(message,OverlayStyleV2.group(typography,"error"),fallback:.systemRed,traits:traitCollection)
          error.isHidden=false
        }
        view.setNeedsLayout();view.layoutIfNeeded()
        input.becomeFirstResponder();reveal(input);UIAccessibility.post(notification:.announcement,argument:message);return
      }
      values[id]=value
    }
    guard let id=a["id"] as? String else{return}
    finish("programmatic",["status":"action","actionId":id,"values":values])
  }
  @objc private func backdropTap(){if d.options["dismissOnBackdrop"] as? Bool == true{finish("backdrop",nil)}}
  override func accessibilityPerformEscape()->Bool {guard d.options["dismissOnBack"] as? Bool ?? true else{return false};finish("back",nil);return true}
  private func finish(_ reason:String,_ result:V2Map?){guard !finished else{return};finished=true;view.endEditing(true);onFinish?(reason,result)}
  func snapshotValues()->[String:String] {
    var result:[String:String]=[:]
    for (field,input) in fields {
      if let id=field["id"] as? String {
        let value=(input as? UITextField)?.text ?? (input as? UITextView)?.text ?? ""
        result[id]=OverlayStyleV2.truncate(value,limit:field["maxLength"] as? Int ?? 16384)
      }
    }
    return result
  }
  func invalidate(){finished=true;onFinish=nil;card.layer.removeAllAnimations();view.endEditing(true);NotificationCenter.default.removeObserver(self)}
  func animateIn(completion:@escaping()->Void){view.layoutIfNeeded();OverlayStyleV2.animate(card,style:OverlayStyleV2.group(d.theme,"animation"),completion:completion)}
}
