import Foundation
import UIKit
import SPIndicator
import SPAlert

enum AlertPreset: String {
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


enum AlertHaptic: String {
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

struct AlertLayout {

  var iconSize: IconSize?
}

struct AlertOptions {

  var title: String = ""

  var message: String?

  var preset: AlertPreset = AlertPreset.done

  var duration: TimeInterval?

  var shouldDismissByTap: Bool = true

  var haptic: AlertHaptic = .none

  var layout: AlertLayout?

  var icon: Icon? = nil
}
struct Icon {

  var name: String? = nil

  var color: UIColor = .systemGray
}

struct IconSize {

  var width: Int

  var height: Int
}

struct ToastMargins {

  var top: CGFloat?

  var left: CGFloat?

  var bottom: CGFloat?

  var right: CGFloat?
}

struct ToastLayout {

  var iconSize: IconSize?

  var margins: ToastMargins?
}

struct ToastOptions {

  var title: String = ""

  var message: String?

  var preset: ToastPreset = ToastPreset.done

  var duration: TimeInterval?

  var layout: ToastLayout?

  var shouldDismissByDrag: Bool = true

  var haptic: ToastHaptic = .none

  var from: ToastPresentSide = .top

  var icon: Icon? = nil
}

enum ToastHaptic: String {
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
enum ToastPreset: String {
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

enum ToastPresentSide: String {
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



private func legacyIcon(_ raw:[String:Any])->Icon?{
  guard let data=raw["icon"] as? [String:Any] else{return nil}
  var icon=Icon();icon.name=data["name"] as? String
  if let value=data["color"] as? NSNumber {
    let argb=UInt32(truncatingIfNeeded:value.int64Value)
    icon.color=UIColor(red:CGFloat((argb>>16)&255)/255,green:CGFloat((argb>>8)&255)/255,blue:CGFloat(argb&255)/255,alpha:CGFloat((argb>>24)&255)/255)
  }
  return icon
}
private func legacySize(_ raw:[String:Any])->IconSize?{
  guard let layout=raw["layout"] as? [String:Any],let size=layout["iconSize"] as? [String:Any],
    let width=size["width"] as? Int,let height=size["height"] as? Int else{return nil}
  return IconSize(width:width,height:height)
}

@objc(BurntNativeCore)
public final class BurntNativeCore:NSObject {
  private let lifetimeLock=NSLock()
  private var destroyed=false
  private var isDestroyed:Bool{lifetimeLock.lock();defer{lifetimeLock.unlock()};return destroyed}
  private var legacy:OverlayCoordinator?
  private var custom:OverlayCoordinatorV2?
  @objc public var emit: ((String,[String:Any])->Void)?
  @objc public static func capabilities()->[String:Any] {
    ["apiVersion":2,"schemaVersion":2,"dialogTheming":true,"dialogHandles":true,
     "dialogEvents":true,"toastBanner":true,"toastEvents":true,"lifecycleResume":true]
  }
  private func legacyCoordinator()->OverlayCoordinator {
    if let existing=legacy{return existing}
    let next=OverlayCoordinator();legacy=next;return next
  }
  private func coordinator()->OverlayCoordinatorV2 {
    if let existing=custom{return existing}
    let next=OverlayCoordinatorV2{[weak self] kind,event in
      guard let self=self,!self.isDestroyed else{return}
      self.emit?(kind=="dialog" ? "burnt.onDialogEvent":"burnt.onToastEvent",event)
    };custom=next;return next
  }
  @objc public func invalidate(){
    lifetimeLock.lock();destroyed=true;lifetimeLock.unlock()
    let cleanup={self.custom?.dispose();self.custom=nil;self.legacy?.dispose();self.legacy=nil;self.emit=nil}
    if Thread.isMainThread{cleanup()}else{DispatchQueue.main.async(execute:cleanup)}
  }
  @objc public func invoke(_ method:String,arguments:[Any],resolve:@escaping (Any?)->Void,reject:@escaping (String,String)->Void){
    // All UIKit access and coordinator commands are serialized on main.
    if !Thread.isMainThread{DispatchQueue.main.async{self.invoke(method,arguments:arguments,resolve:resolve,reject:reject)};return}
    guard !isDestroyed else{reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return}
    func string(_ index:Int)->String?{arguments.indices.contains(index) ? arguments[index] as? String:nil}
    func raw()->[String:Any]?{arguments.first as? [String:Any]}
    func settle(_ code:String?){if let code=code{reject(code,"Native overlay command rejected.")}else{resolve(nil)}}
    switch method {
    case "showDialogV2","showToastV2":
      guard let json=string(0) else{reject("ERR_INVALID_OPTIONS","Invalid descriptor.");return}
      if method=="showDialogV2",legacy?.isBusy==true{reject("ERR_DIALOG_ACTIVE","Legacy dialog is active.");return}
      settle(coordinator().show(json,expected:method=="showDialogV2" ? .dialog:.toast))
    case "dismissDialogV2","dismissToastV2":
      guard let id=string(0) else{reject("ERR_INVALID_OPTIONS","Invalid identifier.");return}
      custom?.dismiss(method=="dismissDialogV2" ? .dialog:.toast,id:id,instanceId:string(1));resolve(nil)
    case "dismissAllDialogsV2":
      legacy?.dismissAll();custom?.dismissAll(.dialog);resolve(nil)
    case "dismissAllToastsV2":
      custom?.dismissAll(.toast);resolve(nil)
    case "updateToastV2":
      guard let id=string(0),let json=string(2) else{reject("ERR_INVALID_OPTIONS","Invalid toast patch.");return}
      guard let current=custom else{reject("ERR_HOST_UNAVAILABLE","Toast unavailable.");return}
      settle(current.updateToast(id:id,instanceId:string(1),json:json))
    case "dialogAsync":
      guard let raw=raw() else{reject("ERR_INVALID_OPTIONS","Invalid dialog options.");return}
      if custom?.hasDialog==true{reject("ERR_DIALOG_ACTIVE","Custom dialog is active.");return}
      do{legacyCoordinator().enqueue(try NativeDialogOptions.decode(raw),promise:BurntLegacyCompletion(resolve:resolve,reject:reject))}
      catch{reject("ERR_INVALID_OPTIONS","Invalid legacy dialog options.")}
    case "dismissAllDialogsAsync":legacy?.dismissAll();resolve(nil)
    case "toastAsync","alertAsync":
      guard let raw=raw() else{reject("ERR_INVALID_OPTIONS","Invalid notification options.");return}
      do{
        if method=="toastAsync"{try presentToast(raw)}else{try presentAlert(raw)}
        resolve(nil)
      }catch{reject("ERR_INVALID_OPTIONS","Invalid legacy notification options.")}
    case "dismissAllAlertsAsync":SPAlert.dismiss();resolve(nil)
    default:reject("ERR_UNSUPPORTED_CAPABILITY","Unknown native method.")
    }
  }
  private func presentToast(_ raw:[String:Any]) throws {
    var options=ToastOptions()
    options.title=raw["title"] as? String ?? "";options.message=raw["message"] as? String
    options.preset=ToastPreset(rawValue:raw["preset"] as? String ?? "done") ?? .done
    options.duration=raw["duration"] as? Double
    options.shouldDismissByDrag=raw["shouldDismissByDrag"] as? Bool ?? true
    options.haptic=ToastHaptic(rawValue:raw["haptic"] as? String ?? "none") ?? .none
    options.from=ToastPresentSide(rawValue:raw["from"] as? String ?? "top") ?? .top
    options.icon=legacyIcon(raw);options.layout=ToastLayout(iconSize:legacySize(raw),margins:nil)
      var preset: SPIndicatorIconPreset?
      do {
        preset = try options.preset.toSPIndicatorPreset(options)
      } catch {
        throw error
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

  }
  private func presentAlert(_ raw:[String:Any]) throws {
    var options=AlertOptions()
    options.title=raw["title"] as? String ?? "";options.message=raw["message"] as? String
    options.preset=AlertPreset(rawValue:raw["preset"] as? String ?? "done") ?? .done
    options.duration=raw["duration"] as? Double
    options.shouldDismissByTap=raw["shouldDismissByTap"] as? Bool ?? true
    options.haptic=AlertHaptic(rawValue:raw["haptic"] as? String ?? "none") ?? .none
    options.icon=legacyIcon(raw);options.layout=AlertLayout(iconSize:legacySize(raw))
      var preset: SPAlertIconPreset?
      do {
        preset = try options.preset.toSPAlertIconPreset(options)
      } catch {
        throw error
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

  }
}
