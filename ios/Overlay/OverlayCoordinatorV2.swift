import UIKit
import CoreFoundation

// Module-owned native hosts for the v2 renderers; all mutations on main.
final class OverlayCoordinatorV2 {
  private let dialog = OverlayLaneV2(.dialog)
  private let toast = OverlayLaneV2(.toast)
  private weak var scene: UIWindowScene?
  private weak var legacyHost: UIWindow?
  private var descriptors: [String: OverlayDescriptorV2] = [:]
  private var dialogWindow: UIWindow?
  private var toastWindow: PassthroughToastWindow?
  private weak var priorKey: UIWindow?
  private weak var priorResponder: UIView?
  private var timer: DispatchWorkItem?
  private var observers: [NSObjectProtocol] = []
  private var disposed = false
  private var backgrounded = false
  private var dialogEpoch = 0
  private var toastEpoch = 0
  private var timerEpoch = 0
  private var watchdogs: [OverlayLaneV2.Kind: DispatchWorkItem] = [:]
  private let emit: (String, [String: Any]) -> Void

  init(emit: @escaping (String, [String: Any]) -> Void) {
    self.emit = emit
    let center = NotificationCenter.default
    for name in [UIScene.didEnterBackgroundNotification, UIScene.didDisconnectNotification] {
      observers.append(center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        guard let self = self, let owner = self.scene, (note.object as? UIScene) === owner else { return }
        if name == UIScene.didDisconnectNotification { self.drain(reason: "hostLost") }
        else { self.suspend() }
      })
    }
    observers.append(center.addObserver(forName: UIScene.didActivateNotification, object: nil, queue: .main) { [weak self] note in
      guard let self=self, let owner=self.scene, (note.object as? UIScene) === owner else{return}
      self.resume()
    })
    observers.append(center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
      if self?.scene?.activationState == .background || self?.legacyHost != nil { self?.suspend() }
    })
    observers.append(center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
      if self?.legacyHost != nil { self?.resume() }
    })
    observers.append(center.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main) { [weak self] _ in
      if self?.backgrounded == true { self?.drain(reason:"lifecycle") }
    })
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
  // AppDelegate-only applications do not register UIWindowScene. Never use this
  // fallback if scene-based windows exist (including inactive/ambiguous scenes).
  private func eligibleLegacyHost() -> UIWindow? {
    let app=UIApplication.shared
    guard app.connectedScenes.compactMap({$0 as? UIWindowScene}).isEmpty, app.applicationState == .active else {return nil}
    if let host=legacyHost, !host.isHidden, host.rootViewController != nil {return host}
    return app.windows.first(where: {$0.isKeyWindow && !$0.isHidden && $0.windowScene == nil && $0.rootViewController != nil && $0.windowLevel == .normal})
  }
  private var ownerActive: Bool {
    if let owner=scene {return owner.activationState == .foregroundActive}
    guard let host=legacyHost else{return false}
    return UIApplication.shared.applicationState == .active && !host.isHidden && host.rootViewController != nil && host.windowScene == nil
  }
  private var ownerWindows: [UIWindow] {scene?.windows ?? (legacyHost != nil ? UIApplication.shared.windows : [])}
  private func duration(_ options: [String: Any]) -> Double? {
    guard let n = options["duration"] as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(),
          n.doubleValue.isFinite, (0...60).contains(n.doubleValue) else { return nil }
    return n.doubleValue
  }
  var hasDialog: Bool { !dialog.isEmpty }
  func show(_ json: String, expected: OverlayDescriptorV2.Kind? = nil) -> String? {
    guard !disposed, !backgrounded else { return "ERR_HOST_UNAVAILABLE" }
    guard let d = try? OverlayDescriptorV2.decode(json) else { return "ERR_INVALID_OPTIONS" }
    if let expected=expected, d.kind != expected { return "ERR_INVALID_OPTIONS" }
    if d.kind == .dialog && !DialogValidationV2.valid(d) { return "ERR_INVALID_OPTIONS" }
    if d.kind == .toast && !ToastValidationV2.valid(d) { return "ERR_INVALID_OPTIONS" }
    let owner = eligibleScene()
    let fallback = owner == nil ? eligibleLegacyHost() : nil
    guard owner != nil || fallback != nil else {return "ERR_HOST_UNAVAILABLE"}
    if !dialog.isEmpty || !toast.isEmpty {
      guard scene === owner, legacyHost === fallback else {return "ERR_HOST_UNAVAILABLE"}
    }
    guard !descriptors.keys.contains(d.instanceId) else { return "ERR_INVALID_OPTIONS" }
    let lifecycle = d.options["lifecycle"] as? String ?? "dismiss"
    guard ["dismiss","resume"].contains(lifecycle) else { return "ERR_INVALID_OPTIONS" }
    let kind: OverlayLaneV2.Kind = d.kind == .dialog ? .dialog : .toast
    let seconds: Double? = kind == .toast ? duration(d.options) : 0
    guard let seconds = seconds else { return "ERR_INVALID_OPTIONS" }
    tick()
    scene = owner; legacyHost = fallback
    let request = OverlayLaneV2.Request(id: d.id, instanceId: d.instanceId, enqueuedAt: now, duration: seconds, resumeOnBackground: lifecycle == "resume")
    let admission = lane(kind).admit(request, policy: d.options["queuePolicy"] as? String ?? "enqueue")
    if let error = admission.error { schedule(); return error }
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
    var options = old.options.merging(patch) { _, new in new }
    if let ids=patch["testIDs"] as? [String:Any]{options["testIDs"]=(old.options["testIDs"] as? [String:Any] ?? [:]).merging(ids){_,new in new}}
    let updated=OverlayDescriptorV2(kind: old.kind, id: old.id, instanceId: old.instanceId, options: options, theme: old.theme)
    descriptors[request.instanceId] = updated
    if toast.active?.instanceId == request.instanceId, let controller = toastWindow?.rootViewController as? CustomToastV2 {
      controller.update(updated,playHaptic:request.shown && patch["haptic"] != nil)
    }
    tick(); schedule()
    return nil
  }
  private func tick() { let time=now; apply(.dialog,dialog.tick(now:time)); apply(.toast, toast.tick(now:time)) }
  private func schedule() {
    timer?.cancel(); timer = nil; timerEpoch += 1
    idle()
    guard !disposed, let deadline = [dialog.nextDeadline,toast.nextDeadline].compactMap({$0}).min() else { return }
    let epoch=timerEpoch
    let work = DispatchWorkItem { [weak self] in
      guard let self=self,self.timerEpoch==epoch,!self.disposed else{return}
      self.tick(); self.schedule()
    }
    timer = work
    DispatchQueue.main.asyncAfter(deadline: .now() + max(0.001, deadline - now), execute: work)
  }
  private func idle() { if dialog.isEmpty && toast.isEmpty { scene = nil; legacyHost = nil; backgrounded=false; _=dialog.drain(reason:"lifecycle"); _=toast.drain(reason:"lifecycle") } }
  private func finish(_ kind: OverlayLaneV2.Kind, _ instanceId: String, reason: String, result: [String: Any]? = nil, code: String? = nil) {
    // Expire queued toasts before promoting a pending request.
    tick()
    apply(kind, lane(kind).finish(instanceId, reason: reason, result: result, code: code)); schedule()
  }
  private func shown(_ kind: OverlayLaneV2.Kind, _ instanceId: String) {
    guard lane(kind).active?.instanceId == instanceId, !backgrounded else { return }
    watchdogs.removeValue(forKey:kind)?.cancel()
    apply(kind, lane(kind).markShown(instanceId, now: now)); schedule()
  }
  private func apply(_ kind: OverlayLaneV2.Kind, _ effects: [OverlayLaneV2.Effect]) {
    for effect in effects {
      switch effect {
      case .present(let request):
        guard lane(kind).active?.instanceId == request.instanceId, !backgrounded, ownerActive, let d = descriptors[request.instanceId] else {
          apply(kind, lane(kind).finish(request.instanceId, reason: "hostLost", code: "ERR_HOST_UNAVAILABLE")); continue
        }
        present(kind, request, d)
      case .remove:
        if kind == .dialog { removeDialog() } else { removeToast() }
      case .event(let request, let event):
        if ["hidden","failed"].contains(event["state"] as? String ?? "") { descriptors.removeValue(forKey: request.instanceId) }
        if !disposed { emit(kind == .dialog ? "dialog" : "toast", event) }
      }
    }
  }
  private func present(_ kind: OverlayLaneV2.Kind, _ request: OverlayLaneV2.Request, _ d: OverlayDescriptorV2) {
    let epoch: Int
    if kind == .dialog { dialogEpoch += 1; epoch=dialogEpoch } else { toastEpoch += 1; epoch=toastEpoch }
    if kind == .dialog {
      priorKey = ownerWindows.first(where: { $0.isKeyWindow }) ?? legacyHost
      priorResponder = priorKey.flatMap { findResponder($0) }
      let window = scene.map { UIWindow(windowScene:$0) } ?? UIWindow(frame: legacyHost?.bounds ?? .zero)
      window.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.alert.rawValue + 2)
      let controller = CustomDialogV2(d)
      controller.onFinish = { [weak self] reason, result in
        guard let self=self,self.matches(.dialog,request.instanceId,epoch) else{return}
        self.finish(.dialog,request.instanceId,reason:reason,result:result)
      }
      window.rootViewController = controller
      window.backgroundColor = .clear
      dialogWindow = window
      window.makeKeyAndVisible()
    } else {
      let window = scene.map { PassthroughToastWindow(windowScene:$0) } ?? PassthroughToastWindow(frame:legacyHost?.bounds ?? .zero)
      let controller=CustomToastV2(d)
      controller.onDismiss = { [weak self] reason in
        guard let self=self,self.matches(.toast,request.instanceId,epoch) else{return}
        self.finish(.toast,request.instanceId,reason:reason)
      }
      window.rootViewController = controller
      window.banner = controller.banner
      window.backgroundColor = .clear
      let overlay = d.theme["overlay"] as? [String: Any]
      window.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.alert.rawValue + (overlay?["toastLayer"] as? String == "belowDialog" ? 1 : 3))
      toastWindow = window
      window.isHidden = false // Never make toast key.
    }
    // Watchdog covers lost animation/attachment completions, not toast lifetime.
    armWatchdog(kind,request.instanceId,epoch)
    // Entrance completion is the shown/resumed boundary.
    DispatchQueue.main.async { [weak self] in
      guard let self = self, self.matches(kind,request.instanceId,epoch) else { return }
      let window: UIWindow? = kind == .dialog ? self.dialogWindow : self.toastWindow
      guard let host = window, !host.isHidden, self.ownerActive, host.windowScene === self.scene else {
        self.finish(kind, request.instanceId, reason: "hostLost", code: "ERR_HOST_UNAVAILABLE"); return
      }
      if let renderer = host.rootViewController as? CustomDialogV2 {
        renderer.animateIn { [weak self] in
          guard let self=self,self.matches(kind,request.instanceId,epoch) else{return}
          self.shown(kind, request.instanceId)
        }
      } else if let renderer=host.rootViewController as? CustomToastV2 {
        renderer.animateIn { [weak self, weak renderer] in
          guard let self=self,self.matches(kind,request.instanceId,epoch),self.toastWindow?.rootViewController === renderer else{return}
          if self.toast.active?.shown == false {renderer?.haptic()};self.shown(kind,request.instanceId)
        }
      } else { self.shown(kind, request.instanceId) }
    }
  }
  private func matches(_ kind:OverlayLaneV2.Kind,_ instance:String,_ epoch:Int)->Bool {
    !disposed && !backgrounded && lane(kind).active?.instanceId == instance && (kind == .dialog ? dialogEpoch : toastEpoch)==epoch
  }
  private func armWatchdog(_ kind:OverlayLaneV2.Kind,_ instance:String,_ epoch:Int){
    watchdogs.removeValue(forKey:kind)?.cancel()
    let work=DispatchWorkItem { [weak self] in
      guard let self=self,self.matches(kind,instance,epoch),let active=self.lane(kind).active,(!active.shown || active.resuming) else{return}
      self.finish(kind,instance,reason:"hostLost",code:"ERR_HOST_UNAVAILABLE")
    }
    watchdogs[kind]=work
    DispatchQueue.main.asyncAfter(deadline:.now()+5,execute:work)
  }
  private func suspend(){
    guard !disposed,!backgrounded,(scene != nil || legacyHost != nil) else{return}
    backgrounded=true
    if let active=dialog.active,active.resumeOnBackground,active.shown,
       let renderer=dialogWindow?.rootViewController as? CustomDialogV2,let d=descriptors[active.instanceId] {
      let values=renderer.snapshotValues()
      var options=d.options
      options["fields"]=(options["fields"] as? [V2Map] ?? []).map { field in
        var value=field;if let id=field["id"] as? String,let text=values[id]{value["value"]=text};return value
      }
      descriptors[active.instanceId]=OverlayDescriptorV2(kind:d.kind,id:d.id,instanceId:d.instanceId,options:options,theme:d.theme)
    }
    let time=now
    let ds=dialog.suspend(now:time),ts=toast.suspend(now:time)
    apply(.toast,ts);apply(.dialog,ds);schedule()
  }
  private func resume(){
    guard !disposed,backgrounded else{return}
    guard ownerActive else{drain(reason:"hostLost");return}
    backgrounded=false
    let time=now
    apply(.dialog,dialog.resume(now:time));apply(.toast,toast.resume(now:time));schedule()
  }
  private func findResponder(_ view: UIView) -> UIView? {
    if view.isFirstResponder { return view }
    for child in view.subviews { if let responder = findResponder(child) { return responder } }
    return nil
  }
  private func removeDialog() {
    dialogEpoch += 1;watchdogs.removeValue(forKey:.dialog)?.cancel()
    guard let window = dialogWindow else { return }
    (window.rootViewController as? CustomDialogV2)?.invalidate()
    let wasKey = window.isKeyWindow
    window.endEditing(true); window.isHidden = true; window.rootViewController = nil; dialogWindow = nil
    if wasKey, let prior = priorKey, !prior.isHidden, prior.windowScene === scene,
       ownerActive,
       !ownerWindows.contains(where: { $0.isKeyWindow && $0 !== prior && $0 !== window }) {
      prior.makeKey()
      if let responder = priorResponder, responder.window === prior { _ = responder.becomeFirstResponder() }
    }
    priorKey = nil; priorResponder = nil
  }
  private func removeToast() { toastEpoch += 1;watchdogs.removeValue(forKey:.toast)?.cancel();(toastWindow?.rootViewController as? CustomToastV2)?.invalidate();toastWindow?.isHidden = true; toastWindow?.rootViewController = nil; toastWindow = nil }
  private func drain(reason: String) {
    timer?.cancel(); timer = nil;timerEpoch += 1
    let ds=dialog.drain(reason:reason),ts=toast.drain(reason:reason)
    apply(.toast,ts);apply(.dialog,ds)
    removeToast();removeDialog();descriptors.removeAll(); scene = nil;legacyHost=nil;backgrounded=false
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
