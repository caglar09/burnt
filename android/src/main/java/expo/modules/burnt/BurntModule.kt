package expo.modules.burnt

import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import expo.modules.burnt.overlay.*

class BurntModule(private val context:ReactApplicationContext):ReactContextBaseJavaModule(context) {
  private val main=Handler(Looper.getMainLooper())
  @Volatile private var destroyed=false
  private var legacy:OverlayCoordinator?=null
  private var custom:OverlayCoordinatorV2?=null
  override fun getName()="Burnt"
  override fun getConstants():Map<String,Any> = mapOf("burntCapabilities" to mapOf(
    "apiVersion" to 2,"schemaVersion" to 2,"dialogTheming" to true,"dialogHandles" to true,
    "dialogEvents" to true,"toastBanner" to true,"toastEvents" to true,"lifecycleResume" to true))
  private fun coordinator():OverlayCoordinatorV2 {
    custom?.let{return it}
    return OverlayCoordinatorV2{kind,event->
      if(!destroyed&&context.hasActiveReactInstance()){
        context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(if(kind=="dialog")"burnt.onDialogEvent" else "burnt.onToastEvent",Arguments.makeNativeMap(event))
      }
    }.also{custom=it}
  }
  private fun legacyCoordinator()=legacy?:OverlayCoordinator().also{legacy=it}
  private fun execute(promise:Promise,command:()->Unit){
    main.post{
      if(destroyed){promise.reject("ERR_HOST_UNAVAILABLE","Runtime destroyed.");return@post}
      try{command()}catch(e:Exception){promise.reject("ERR_NATIVE_PROTOCOL","Native command failed.",e)}
    }
  }
  private fun settle(promise:Promise,code:String?){if(code==null)promise.resolve(null)else promise.reject(code,"Native overlay command rejected.")}
  @ReactMethod fun showDialogV2(json:String,promise:Promise)=execute(promise){
    if(legacy?.isBusy==true)settle(promise,"ERR_DIALOG_ACTIVE")
    else settle(promise,coordinator().show(context.currentActivity,json,OverlayDescriptorV2.Kind.dialog))
  }
  @ReactMethod fun showToastV2(json:String,promise:Promise)=execute(promise){settle(promise,coordinator().show(context.currentActivity,json,OverlayDescriptorV2.Kind.toast))}
  @ReactMethod fun dismissDialogV2(id:String,instanceId:String?,promise:Promise)=execute(promise){custom?.dismiss(OverlayLaneV2.Kind.dialog,id,instanceId);promise.resolve(null)}
  @ReactMethod fun dismissToastV2(id:String,instanceId:String?,promise:Promise)=execute(promise){custom?.dismiss(OverlayLaneV2.Kind.toast,id,instanceId);promise.resolve(null)}
  @ReactMethod fun dismissAllDialogsV2(promise:Promise)=execute(promise){legacy?.dismissAll();custom?.dismissAll(OverlayLaneV2.Kind.dialog);promise.resolve(null)}
  @ReactMethod fun dismissAllToastsV2(promise:Promise)=execute(promise){custom?.dismissAll(OverlayLaneV2.Kind.toast);promise.resolve(null)}
  @ReactMethod fun updateToastV2(id:String,instanceId:String?,json:String,promise:Promise)=execute(promise){val owner=custom;settle(promise,if(owner==null)"ERR_HOST_UNAVAILABLE" else owner.updateToast(id,instanceId,json))}
  @ReactMethod fun dialogAsync(raw:ReadableMap,promise:Promise)=execute(promise){
    val options=try{decodeLegacyDialog(raw.toHashMap())}catch(e:IllegalArgumentException){promise.reject("ERR_INVALID_OPTIONS","Invalid legacy dialog options.");return@execute}
    val activity=context.currentActivity
    if(activity==null){promise.resolve(Arguments.makeNativeMap(mapOf("status" to "dismissed","reason" to "lifecycle")));return@execute}
    if(custom?.hasDialog==true){settle(promise,"ERR_DIALOG_ACTIVE");return@execute}
    legacyCoordinator().enqueue(activity,options,BurntLegacyCompletion({promise.resolve(Arguments.makeNativeMap(it))},{code,message->promise.reject(code,message)}))
  }
  @ReactMethod fun dismissAllDialogsAsync(promise:Promise)=execute(promise){legacy?.dismissAll();promise.resolve(null)}
  // Required by NativeEventEmitter. Native callbacks are scoped to this runtime.
  @ReactMethod fun addListener(eventName:String){}
  @ReactMethod fun removeListeners(count:Int){}
  override fun invalidate(){
    destroyed=true
    main.post{custom?.dispose();custom=null;legacy?.dispose();legacy=null}
    super.invalidate()
  }
}
