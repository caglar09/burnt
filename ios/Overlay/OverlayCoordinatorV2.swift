import UIKit
import CoreFoundation

// Module-owned native hosts for the v2 renderers; all mutations on main.
final class OverlayCoordinatorV2 {
  private let dialog = OverlayLaneV2(.dialog)
  private let toast = OverlayLaneV2(.toast)
  private weak var scene: UIWindowScene?
  private var descriptors: [String: OverlayDescriptorV2] = [:]
  private var dialogWindow: UIWindow?
  private var toastWindow: PassthroughToastWindow?
  private weak var priorKey: UIWindow?
  private weak var priorResponder: UIView?
  private var timer: DispatchWorkItem?
  private var observers: [NSObjectProtocol] = []
  private var disposed = false
  private let emit: (String, [String: Any]) -> Void

  init(emit: @escaping (String, [String: Any]) -> Void) {
    self.emit = emit
    let center = NotificationCenter.default
    for name in [UIScene.didEnterBackgroundNotification, UIScene.didDisconnectNotification] {
      observers.append(center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        guard let self = self, let owner = self.scene, (note.object as? UIScene) === owner else { return }
        self.drain(reason: name == UIScene.didDisconnectNotification ? "hostLost" : "lifecycle")
      })
    }
    observers.append(center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.drain(reason: "lifecycle") })
  }
  deinit { observers.forEach { NotificationCenter.default.removeObserver($0) }; timer?.cancel() }
  private var now: TimeInterval { ProcessInfo.processInfo.systemUptime }
  private func lane(_ kind: OverlayLaneV2.Kind) -> OverlayLaneV2 { kind == .dialog ? dialog : toast }
  private func eligibleScene() -> UIWindowScene? {
    let active = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.filter { $0.activationState == .foregroundActive }
    // No arbitrary choice in multi-scene apps.
    guard active.count == 1, let candidate = active.first,
          candidate.windows.contains(where: { $0.isKeyWindow && !$0.isHidden }) else { return nil }
    return candidate
  }
  private func duration(_ options: [String: Any]) -> Double? {
    guard let n = options["duration"] as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(),
          n.doubleValue.isFinite, (0...60).contains(n.doubleValue) else { return nil }
    return n.doubleValue
  }
  var hasDialog: Bool { !dialog.isEmpty }
  func show(_ json: String, expected: OverlayDescriptorV2.Kind? = nil) -> String? {
    guard !disposed else { return "ERR_HOST_UNAVAILABLE" }
    guard let d = try? OverlayDescriptorV2.decode(json) else { return "ERR_INVALID_OPTIONS" }
    if let expected=expected, d.kind != expected { return "ERR_INVALID_OPTIONS" }
    if d.kind == .dialog && !DialogValidationV2.valid(d) { return "ERR_INVALID_OPTIONS" }
    if d.kind == .toast && !ToastValidationV2.valid(d) { return "ERR_INVALID_OPTIONS" }
    guard let owner = eligibleScene() else { return "ERR_HOST_UNAVAILABLE" }
    guard scene == nil || scene === owner else { return "ERR_HOST_UNAVAILABLE" }
    guard !descriptors.keys.contains(d.instanceId) else { return "ERR_INVALID_OPTIONS" }
    if (d.options["lifecycle"] as? String ?? "dismiss") != "dismiss" { return "ERR_UNSUPPORTED_CAPABILITY" }
    let kind: OverlayLaneV2.Kind = d.kind == .dialog ? .dialog : .toast
    let seconds: Double? = kind == .toast ? duration(d.options) : 0
    guard let seconds = seconds else { return "ERR_INVALID_OPTIONS" }
    tick()
    scene = owner
    let request = OverlayLaneV2.Request(id: d.id, instanceId: d.instanceId, enqueuedAt: now, duration: seconds)
    let admission = lane(kind).admit(request, policy: d.options["queuePolicy"] as? String ?? "enqueue")
    if let error = admission.error { idle(); return error }
    descriptors[d.instanceId] = d
    apply(kind, admission.effects)
    schedule()
    return nil
  }
  func dismiss(_ kind: OverlayLaneV2.Kind, id: String, instanceId: String?) {
    tick(); apply(kind, lane(kind).dismiss(id: id, instanceId: instanceId)); schedule()
  }
  func dismissAll(_ kind: OverlayLaneV2.Kind) { apply(kind, lane(kind).drain(reason: "programmatic")); schedule() }
  func updateToast(id: String, instanceId: String?, json: String) -> String? {
    guard json.utf8.count <= 262144, let data = json.data(using: .utf8),
          let patch = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any], !patch.isEmpty,
          ToastValidationV2.validPatch(patch) else { return "ERR_INVALID_OPTIONS" }
    tick()
    guard let request = toast.updateDuration(id: id, instanceId: instanceId, duration: duration(patch), now: now),
          let old = descriptors[request.instanceId] else { schedule(); return "ERR_HOST_UNAVAILABLE" }
    let options = old.options.merging(patch) { _, new in new }
    let updated=OverlayDescriptorV2(kind: old.kind, id: old.id, instanceId: old.instanceId, options: options, theme: old.theme)
    descriptors[request.instanceId] = updated
    if toast.active?.instanceId == request.instanceId, let controller = toastWindow?.rootViewController as? CustomToastV2 {
      controller.update(updated,playHaptic:request.shown && patch["haptic"] != nil)
    }
    tick(); schedule()
    return nil
  }
  private func tick() { apply(.toast, toast.tick(now: now)) }
  private func schedule() {
    timer?.cancel(); timer = nil
    idle()
    guard !disposed, let deadline = toast.nextDeadline else { return }
    let work = DispatchWorkItem { [weak self] in self?.tick(); self?.schedule() }
    timer = work
    DispatchQueue.main.asyncAfter(deadline: .now() + max(0.001, deadline - now), execute: work)
  }
  private func idle() { if dialog.isEmpty && toast.isEmpty { scene = nil } }
  private func finish(_ kind: OverlayLaneV2.Kind, _ instanceId: String, reason: String, result: [String: Any]? = nil, code: String? = nil) {
    // Expire queued toasts before promoting a pending request.
    tick()
    apply(kind, lane(kind).finish(instanceId, reason: reason, result: result, code: code)); schedule()
  }
  private func shown(_ kind: OverlayLaneV2.Kind, _ instanceId: String) {
    guard lane(kind).active?.instanceId == instanceId else { return }
    apply(kind, lane(kind).markShown(instanceId, now: now)); schedule()
  }
  private func apply(_ kind: OverlayLaneV2.Kind, _ effects: [OverlayLaneV2.Effect]) {
    for effect in effects {
      switch effect {
      case .present(let request):
        guard let owner = scene, owner.activationState == .foregroundActive, let d = descriptors[request.instanceId] else {
          apply(kind, lane(kind).finish(request.instanceId, reason: "hostLost", code: "ERR_HOST_UNAVAILABLE")); continue
        }
        present(kind, request, d, owner)
      case .remove:
        if kind == .dialog { removeDialog() } else { removeToast() }
      case .event(let request, let event):
        if event["state"] as? String != "shown" { descriptors.removeValue(forKey: request.instanceId) }
        if !disposed { emit(kind == .dialog ? "dialog" : "toast", event) }
      }
    }
  }
  private func present(_ kind: OverlayLaneV2.Kind, _ request: OverlayLaneV2.Request, _ d: OverlayDescriptorV2, _ owner: UIWindowScene) {
    if kind == .dialog {
      priorKey = owner.windows.first(where: { $0.isKeyWindow })
      priorResponder = priorKey.flatMap { findResponder($0) }
      let window = UIWindow(windowScene: owner)
      window.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.alert.rawValue + 2)
      let controller = CustomDialogV2(d)
      controller.onFinish = { [weak self] reason, result in self?.finish(.dialog, request.instanceId, reason: reason, result: result) }
      window.rootViewController = controller
      window.backgroundColor = .clear
      dialogWindow = window
      window.makeKeyAndVisible()
    } else {
      let window = PassthroughToastWindow(windowScene: owner)
      let controller=CustomToastV2(d)
      controller.onDismiss = { [weak self] reason in self?.finish(.toast, request.instanceId, reason: reason) }
      window.rootViewController = controller
      window.banner = controller.banner
      window.backgroundColor = .clear
      let overlay = d.theme["overlay"] as? [String: Any]
      window.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.alert.rawValue + (overlay?["toastLayer"] as? String == "belowDialog" ? 1 : 3))
      toastWindow = window
      window.isHidden = false // Never make toast key.
    }
    // Attached/layout boundary for the probe, not a measured first visible frame.
    DispatchQueue.main.async { [weak self] in
      guard let self = self, self.lane(kind).active?.instanceId == request.instanceId else { return }
      let window: UIWindow? = kind == .dialog ? self.dialogWindow : self.toastWindow
      guard let host = window, !host.isHidden, host.windowScene === owner else {
        self.finish(kind, request.instanceId, reason: "hostLost", code: "ERR_HOST_UNAVAILABLE"); return
      }
      if let renderer = host.rootViewController as? CustomDialogV2 {
        renderer.animateIn { [weak self] in self?.shown(kind, request.instanceId) }
      } else if let renderer=host.rootViewController as? CustomToastV2 {
        renderer.animateIn { [weak self, weak renderer] in
          guard let self=self,self.toast.active?.instanceId == request.instanceId,self.toastWindow?.rootViewController === renderer else{return}
          renderer?.haptic();self.shown(kind,request.instanceId)
        }
      } else { self.shown(kind, request.instanceId) }
    }
  }
  private func findResponder(_ view: UIView) -> UIView? {
    if view.isFirstResponder { return view }
    for child in view.subviews { if let responder = findResponder(child) { return responder } }
    return nil
  }
  private func removeDialog() {
    guard let window = dialogWindow else { return }
    let wasKey = window.isKeyWindow
    window.endEditing(true); window.isHidden = true; window.rootViewController = nil; dialogWindow = nil
    if wasKey, let prior = priorKey, !prior.isHidden, prior.windowScene === scene,
       scene?.activationState == .foregroundActive,
       scene?.windows.contains(where: { $0.isKeyWindow && $0 !== prior && $0 !== window }) != true {
      prior.makeKey()
      if let responder = priorResponder, responder.window === prior { _ = responder.becomeFirstResponder() }
    }
    priorKey = nil; priorResponder = nil
  }
  private func removeToast() { toastWindow?.isHidden = true; toastWindow?.rootViewController = nil; toastWindow = nil }
  private func drain(reason: String) {
    timer?.cancel(); timer = nil
    apply(.dialog, dialog.drain(reason: reason)); apply(.toast, toast.drain(reason: reason))
    descriptors.removeAll(); scene = nil
  }
  func dispose() {
    disposed = true; drain(reason: "lifecycle")
    observers.forEach { NotificationCenter.default.removeObserver($0) }; observers.removeAll()
  }
}

private final class PassthroughToastWindow: UIWindow {
  weak var banner: UIView?
  @available(iOS 15.0, *)
  override var canBecomeKey: Bool { false }
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    guard let banner = banner, !banner.isHidden, banner.isUserInteractionEnabled,
          banner.bounds.contains(banner.convert(point, from: self)) else { return nil }
    return super.hitTest(point, with: event)
  }
}
