package expo.modules.burnt

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.burnt.overlay.OverlayCoordinatorV2
import expo.modules.burnt.overlay.OverlayDescriptorV2
import expo.modules.burnt.overlay.OverlayLaneV2
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.burnt.overlay.DialogOptions
import expo.modules.burnt.overlay.OverlayCoordinator

class BurntModule : Module() {
  private val coordinator = OverlayCoordinator()
  private val main = Handler(Looper.getMainLooper())
  @Volatile private var probeDestroyed = false
  private var coordinatorV2: OverlayCoordinatorV2? = null
  private fun probeCoordinator(): OverlayCoordinatorV2 {
    coordinatorV2?.let { return it }
    val next = OverlayCoordinatorV2 { kind, event ->
      if(!probeDestroyed) {
        sendEvent(if(kind=="dialog")"onDialogEvent" else "onToastEvent",toBundle(event))
        sendEvent("onCoordinatorProbeEvent",toBundle((event - "result") + ("kind" to kind)))
      }
    }
    coordinatorV2 = next
    return next
  }
  private fun toBundle(values: Map<*, *>): Bundle = Bundle().apply {
    values.forEach { (key, value) ->
      if (key !is String) return@forEach
      when (value) {
        is String -> putString(key, value)
        is Int -> putInt(key, value)
        is Boolean -> putBoolean(key, value)
        is Map<*, *> -> putBundle(key, toBundle(value))
      }
    }
  }
  private fun kind(value: String) = when(value) {
    "dialog" -> OverlayLaneV2.Kind.dialog
    "toast" -> OverlayLaneV2.Kind.toast
    else -> null
  }
  private fun settle(promise: Promise, code: String?) {
    if(code == null) promise.resolve(null) else promise.reject(code, "Coordinator probe rejected.", null)
  }

  private fun capabilityDescriptor(): Map<String, Any> = mapOf(
        "apiVersion" to 2, "schemaVersion" to 2,
        "dialogTheming" to true, "dialogHandles" to true, "dialogEvents" to true,
        "toastBanner" to true, "toastEvents" to true, "lifecycleResume" to true
      )

  override fun definition() = ModuleDefinition {
    Name("Burnt")
    Events("onCoordinatorProbeEvent","onDialogEvent","onToastEvent")

    // Internal integration-fixture bridge; public v2 capability flags stay false.
    AsyncFunction("coordinatorProbeShow") { json: String, promise: Promise ->
      main.post { if(probeDestroyed) settle(promise,"ERR_HOST_UNAVAILABLE") else if(coordinator.isBusy && runCatching{OverlayDescriptorV2.decode(json).kind}.getOrNull()==OverlayDescriptorV2.Kind.dialog)settle(promise,"ERR_DIALOG_ACTIVE") else settle(promise, probeCoordinator().show(appContext.currentActivity, json)) }
    }
    AsyncFunction("coordinatorProbeDismiss") { lane: String, id: String, instanceId: String?, promise: Promise ->
      main.post {
        val kind = kind(lane)
        if(kind == null) settle(promise,"ERR_INVALID_OPTIONS")
        else { coordinatorV2?.dismiss(kind,id,instanceId); settle(promise,null) }
      }
    }
    AsyncFunction("coordinatorProbeDismissAll") { lane: String, promise: Promise ->
      main.post {
        val kind = kind(lane)
        if(kind == null) settle(promise,"ERR_INVALID_OPTIONS")
        else { coordinatorV2?.dismissAll(kind); settle(promise,null) }
      }
    }
    AsyncFunction("coordinatorProbeUpdateToast") { id: String, instanceId: String?, json: String, promise: Promise ->
      main.post {
        val current = coordinatorV2
        settle(promise, if(current == null) "ERR_HOST_UNAVAILABLE" else current.updateToast(id,instanceId,json))
      }
    }
    OnDestroy { probeDestroyed = true; main.post { coordinatorV2?.dispose(); coordinatorV2 = null;coordinator.dispose() } }


    AsyncFunction("showDialogV2") { json: String, promise: Promise ->
      main.post {
        if(probeDestroyed)settle(promise,"ERR_HOST_UNAVAILABLE")
        else if(coordinator.isBusy)settle(promise,"ERR_DIALOG_ACTIVE")
        else settle(promise,probeCoordinator().show(appContext.currentActivity,json,OverlayDescriptorV2.Kind.dialog))
      }
    }
    AsyncFunction("dismissDialogV2") { id:String,instanceId:String?,promise:Promise ->
      main.post { coordinatorV2?.dismiss(OverlayLaneV2.Kind.dialog,id,instanceId);settle(promise,null) }
    }
    AsyncFunction("dismissAllDialogsV2") { promise:Promise ->
      main.post { coordinator.dismissAll();coordinatorV2?.dismissAll(OverlayLaneV2.Kind.dialog);settle(promise,null) }
    }

    AsyncFunction("showToastV2") { json:String,promise:Promise ->
      main.post { if(probeDestroyed)settle(promise,"ERR_HOST_UNAVAILABLE") else settle(promise,probeCoordinator().show(appContext.currentActivity,json,OverlayDescriptorV2.Kind.toast)) }
    }
    AsyncFunction("dismissToastV2") { id:String,instanceId:String?,promise:Promise ->
      main.post { coordinatorV2?.dismiss(OverlayLaneV2.Kind.toast,id,instanceId);settle(promise,null) }
    }
    AsyncFunction("dismissAllToastsV2") { promise:Promise ->
      main.post { coordinatorV2?.dismissAll(OverlayLaneV2.Kind.toast);settle(promise,null) }
    }
    AsyncFunction("updateToastV2") { id:String,instanceId:String?,json:String,promise:Promise ->
      main.post { val current=coordinatorV2;settle(promise,if(current==null)"ERR_HOST_UNAVAILABLE" else current.updateToast(id,instanceId,json)) }
    }

    // Candidate resume supports same-Activity, same-runtime return only.
    Constants { mapOf("burntCapabilities" to capabilityDescriptor()) }
    Function("getCapabilities") { capabilityDescriptor() }

    AsyncFunction("dialogAsync") { options: DialogOptions, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve(mapOf("status" to "dismissed", "reason" to "lifecycle"))
      } else {
        activity.runOnUiThread { if(probeDestroyed)settle(promise,"ERR_HOST_UNAVAILABLE") else if(coordinatorV2?.hasDialog==true)settle(promise,"ERR_DIALOG_ACTIVE") else coordinator.enqueue(activity, options, promise) }
      }
    }

    AsyncFunction("dismissAllDialogsAsync") { promise: Promise ->
      main.post {coordinator.dismissAll();promise.resolve(null)}
    }
  }
}
