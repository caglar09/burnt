import ExpoModulesCore
import SPIndicator
import SPAlert


enum AlertPreset: String, Enumerable {
  case done
  case error
  case heart
  case spinner
  case custom
  
  func toSPAlertIconPreset(_ options: AlertOptions?) throws -> SPAlertIconPreset {
    switch self {
      case .done:
        return .done
      case .error:
        return .error
      case .heart:
        return .heart
      case .spinner:
        return .spinner
      case .custom:
        guard let image = UIImage.init( systemName: options?.icon?.name ?? "swift") else {
          throw BurntError.invalidSystemName
        }
        return .custom((image.withTintColor(options?.icon?.color ?? .systemBlue, renderingMode: .alwaysOriginal)))
    }
  }
}


enum AlertHaptic: String, Enumerable {
  case success
  case warning
  case error
  case none
  
  func toSPAlertHaptic() -> SPAlertHaptic {
    switch self {
      case .success:
        return .success
      case .warning:
        return .warning
      case .error:
        return .error
      case .none:
        return .none
    }
  }
}

struct AlertLayout: Record {
  @Field
  var iconSize: IconSize?
}

struct AlertOptions: Record {
  @Field
  var title: String = ""
  
  @Field
  var message: String?
  
  @Field
  var preset: AlertPreset = AlertPreset.done
  
  @Field
  var duration: TimeInterval?
  
  @Field
  var shouldDismissByTap: Bool = true
  
  @Field
  var haptic: AlertHaptic = .none
  
  @Field
  var layout: AlertLayout?
  
  @Field
  var icon: Icon? = nil
}
struct Icon: Record {
  @Field
  var name: String? = nil
  
  @Field
  var color: UIColor = .systemGray
}

struct IconSize: Record {
  @Field
  var width: Int
  
  @Field
  var height: Int
}

struct ToastMargins: Record {
  @Field
  var top: CGFloat?
  
  @Field
  var left: CGFloat?
  
  @Field
  var bottom: CGFloat?
  
  @Field
  var right: CGFloat?
}

struct ToastLayout: Record {
  @Field
  var iconSize: IconSize?
  
  @Field
  var margins: ToastMargins?
}

struct ToastOptions: Record {
  @Field
  var title: String = ""
  
  @Field
  var message: String?
  
  @Field
  var preset: ToastPreset = ToastPreset.done
  
  @Field
  var duration: TimeInterval?
  
  @Field
  var layout: ToastLayout?
  
  @Field
  var shouldDismissByDrag: Bool = true
  
  @Field
  var haptic: ToastHaptic = .none
  
  @Field
  var from: ToastPresentSide = .top
  
  @Field
  var icon: Icon? = nil
}

enum ToastHaptic: String, Enumerable {
  case success
  case warning
  case error
  case none
  
  func toSPIndicatorHaptic() -> SPIndicatorHaptic {
    switch self {
      case .success:
        return .success
      case .warning:
        return .warning
      case .error:
        return .error
      case .none:
        return .none
    }
  }
}
enum BurntError: Error {
  case invalidSystemName
}
enum ToastPreset: String, Enumerable {
  case done
  case error
  case none
  case custom
  
  func toSPIndicatorPreset(_ options: ToastOptions?) throws -> SPIndicatorIconPreset? {
    switch self {
      case .done:
        return .done
      case .error:
        return .error
      case .none:
        return .none
      case .custom:
        guard let image = UIImage.init( systemName: options?.icon?.name ?? "swift") else {
          throw BurntError.invalidSystemName
        }
        return .custom(image.withTintColor(options?.icon?.color ?? .systemBlue, renderingMode: .alwaysOriginal))
    }
  }
}

enum ToastPresentSide: String, Enumerable {
  case top
  case bottom
  
  func toSPIndicatorPresentSide() -> SPIndicatorPresentSide {
    switch self {
      case .top:
        return .top
      case .bottom:
        return .bottom
    }
  }
}

public class BurntModule: Module {
  // Accessed only on main. No static ownership of a JS runtime.
  private let lifetimeLock=NSLock()
  private var destroyed=false
  private var isDestroyed:Bool{lifetimeLock.lock();defer{lifetimeLock.unlock()};return destroyed}
  private let legacyCoordinator=OverlayCoordinator()
  private var coordinatorV2: OverlayCoordinatorV2?
  private func probeCoordinator() -> OverlayCoordinatorV2 {
    if let existing = coordinatorV2 { return existing }
    let new = OverlayCoordinatorV2 { [weak self] kind, event in
      guard let self=self,!self.isDestroyed else{return}
      self.sendEvent(kind == "dialog" ? "onDialogEvent" : "onToastEvent",event)
      // Probe history never includes prompt values.
      var meta = event; meta.removeValue(forKey: "result")
      self.sendEvent("onCoordinatorProbeEvent", meta.merging(["kind": kind]) { _, next in next })
    }
    coordinatorV2 = new
    return new
  }

  private func capabilityDescriptor() -> [String: Any] {
    return [
        "apiVersion": 2, "schemaVersion": 2,
        "dialogTheming": true, "dialogHandles": true, "dialogEvents": true,
        "toastBanner": true, "toastEvents": true, "lifecycleResume": true
      ]
  }

  public func definition() -> ModuleDefinition {
    Name("Burnt")
    Events("onCoordinatorProbeEvent", "onDialogEvent", "onToastEvent")

    // Internal integration-fixture bridge; not public v2 rendering API.
    AsyncFunction("coordinatorProbeShow") { (json: String, promise: Promise) in
      guard !self.isDestroyed else{promise.reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return}
      if self.legacyCoordinator.isBusy, (try? OverlayDescriptorV2.decode(json))?.kind == .dialog { promise.reject("ERR_DIALOG_ACTIVE", "Legacy dialog is active."); return }
      if let code = self.probeCoordinator().show(json) { promise.reject(code, "Coordinator probe rejected.") }
      else { promise.resolve(nil) }
    }.runOnQueue(.main)
    AsyncFunction("coordinatorProbeDismiss") { (kind: String, id: String, instanceId: String?, promise: Promise) in
      guard kind == "dialog" || kind == "toast" else { promise.reject("ERR_INVALID_OPTIONS", "Invalid lane."); return }
      self.coordinatorV2?.dismiss(kind == "dialog" ? .dialog : .toast, id: id, instanceId: instanceId)
      promise.resolve(nil)
    }.runOnQueue(.main)
    AsyncFunction("coordinatorProbeDismissAll") { (kind: String, promise: Promise) in
      guard kind == "dialog" || kind == "toast" else { promise.reject("ERR_INVALID_OPTIONS", "Invalid lane."); return }
      self.coordinatorV2?.dismissAll(kind == "dialog" ? .dialog : .toast)
      promise.resolve(nil)
    }.runOnQueue(.main)
    AsyncFunction("coordinatorProbeUpdateToast") { (id: String, instanceId: String?, json: String, promise: Promise) in
      if let coordinator = self.coordinatorV2 {
        if let code = coordinator.updateToast(id: id, instanceId: instanceId, json: json) { promise.reject(code, "Coordinator probe update rejected.") }
        else { promise.resolve(nil) }
      } else { promise.reject("ERR_HOST_UNAVAILABLE", "No active probe.") }
    }.runOnQueue(.main)
    OnDestroy {
      self.lifetimeLock.lock();self.destroyed=true;self.lifetimeLock.unlock()
      let cleanup={self.coordinatorV2?.dispose();self.coordinatorV2=nil;self.legacyCoordinator.dispose()}
      if Thread.isMainThread {cleanup()} else {DispatchQueue.main.async(execute:cleanup)}
    }


    AsyncFunction("showDialogV2") { (json: String, promise: Promise) in
      guard !self.isDestroyed else{promise.reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return}
      if self.legacyCoordinator.isBusy { promise.reject("ERR_DIALOG_ACTIVE", "Legacy dialog is active."); return }
      if let code = self.probeCoordinator().show(json, expected: .dialog) { promise.reject(code, "Dialog request rejected.") }
      else { promise.resolve(nil) }
    }.runOnQueue(.main)
    AsyncFunction("dismissDialogV2") { (id: String, instanceId: String?, promise: Promise) in
      self.coordinatorV2?.dismiss(.dialog, id: id, instanceId: instanceId); promise.resolve(nil)
    }.runOnQueue(.main)
    AsyncFunction("dismissAllDialogsV2") { () -> Void in
      self.legacyCoordinator.dismissAll()
      self.coordinatorV2?.dismissAll(.dialog)
    }.runOnQueue(.main)

    AsyncFunction("showToastV2") { (json:String,promise:Promise) in
      guard !self.isDestroyed else{promise.reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return}
      if let code=self.probeCoordinator().show(json,expected:.toast){promise.reject(code,"Toast request rejected.")}
      else{promise.resolve(nil)}
    }.runOnQueue(.main)
    AsyncFunction("dismissToastV2") { (id:String,instanceId:String?,promise:Promise) in
      self.coordinatorV2?.dismiss(.toast,id:id,instanceId:instanceId);promise.resolve(nil)
    }.runOnQueue(.main)
    AsyncFunction("dismissAllToastsV2") { () -> Void in self.coordinatorV2?.dismissAll(.toast) }.runOnQueue(.main)
    AsyncFunction("updateToastV2") { (id:String,instanceId:String?,json:String,promise:Promise) in
      guard let coordinator=self.coordinatorV2 else{promise.reject("ERR_HOST_UNAVAILABLE","Toast unavailable.");return}
      if let code=coordinator.updateToast(id:id,instanceId:instanceId,json:json){promise.reject(code,"Toast update rejected.")}
      else{promise.resolve(nil)}
    }.runOnQueue(.main)

    // Candidate resume supports same-scene, same-runtime return only.
    Constants { ["burntCapabilities": self.capabilityDescriptor()] }
    Function("getCapabilities") { () -> [String: Any] in self.capabilityDescriptor() }
    
    AsyncFunction("toastAsync") { (options: ToastOptions) -> Void in
      var preset: SPIndicatorIconPreset?
      do {
        preset = try options.preset.toSPIndicatorPreset(options)
      } catch {
        log.error("Burnt Toast error: \(error)")
      }
      let view = (preset != nil) ? SPIndicatorView(title: options.title, message: options.message, preset: preset ?? .done):  SPIndicatorView(title: options.title, message: options.message)
      
      if let duration = options.duration {
        view.duration = duration
      }
      
      if let icon = options.layout?.iconSize {
        view.layout.iconSize = .init(width: icon.width, height: icon.height)
      }
      
      view.dismissByDrag = options.shouldDismissByDrag
      
      view.presentSide = options.from.toSPIndicatorPresentSide();
      
      view.present(haptic: options.haptic.toSPIndicatorHaptic())
    }.runOnQueue(.main)
    
    AsyncFunction("alertAsync")  { (options: AlertOptions) -> Void in
      var preset: SPAlertIconPreset?
      do {
        preset = try options.preset.toSPAlertIconPreset(options)
      } catch {
        log.error("Burnt Alert error: \(error)")
      }
      
      let view = SPAlertView(
        title: options.title,
        message: options.message,
        preset: preset ?? .done)
      
      if let duration = options.duration {
        view.duration = duration
      }
      
      view.dismissByTap = options.shouldDismissByTap
      
      if let icon = options.layout?.iconSize {
        view.layout.iconSize = .init(width: icon.width, height: icon.height)
      }
      
      view.present(
        haptic: options.haptic.toSPAlertHaptic())
    }.runOnQueue(.main)
    
    AsyncFunction("dialogAsync") { (options: NativeDialogOptions, promise: Promise) in
      guard !self.isDestroyed else{promise.reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return}
      if self.coordinatorV2?.hasDialog == true { promise.reject("ERR_DIALOG_ACTIVE", "Custom dialog is active."); return }
      self.legacyCoordinator.enqueue(options, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("dismissAllDialogsAsync") { () -> Void in
      self.legacyCoordinator.dismissAll()
    }.runOnQueue(.main)

    AsyncFunction("dismissAllAlertsAsync") {
      return SPAlert.dismiss()
    }.runOnQueue(.main)
  }
}
