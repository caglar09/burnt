package expo.modules.burnt.overlay

import android.app.Activity
import android.app.Application
import android.app.Dialog
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import java.lang.ref.WeakReference

// Main-thread only; one owning Activity per module/runtime. No reflection or overlay permission.
internal class OverlayCoordinatorV2(private val emit: (String, Map<String, Any>) -> Unit) : Application.ActivityLifecycleCallbacks {
  private val dialog = OverlayLaneV2(OverlayLaneV2.Kind.dialog)
  private val toast = OverlayLaneV2(OverlayLaneV2.Kind.toast)
  private val descriptors = mutableMapOf<String, OverlayDescriptorV2>()
  private val handler = Handler(Looper.getMainLooper())
  private var owner = WeakReference<Activity>(null)
  private var application: Application? = null
  private var dialogWindow: Dialog? = null
  private var toastWindow: Dialog? = null
  private var decorBanner: View? = null
  private var bannerText: CustomToastV2? = null
  private var disposed = false
  private val deadline = Runnable { tick(); schedule() }
  private val now get() = SystemClock.elapsedRealtime() / 1000.0
  private fun lane(kind: OverlayLaneV2.Kind) = if(kind == OverlayLaneV2.Kind.dialog) dialog else toast
  private fun valid(activity: Activity?) = activity != null && !activity.isFinishing && !activity.isDestroyed && activity.window.decorView.isAttachedToWindow
  private fun duration(options: JSONObject): Double? = (options.opt("duration") as? Number)?.toDouble()?.takeIf { it.isFinite() && it in 0.0..60.0 }

  val hasDialog get() = !dialog.isEmpty
  private var dialogRenderer: CustomDialogV2? = null
  fun show(activity: Activity?, json: String, expected: OverlayDescriptorV2.Kind? = null): String? {
    if (disposed || !valid(activity)) return "ERR_HOST_UNAVAILABLE"
    val host = activity ?: return "ERR_HOST_UNAVAILABLE"
    val d = try { OverlayDescriptorV2.decode(json) } catch (_: Exception) { return "ERR_INVALID_OPTIONS" }
    if(expected!=null&&d.kind!=expected)return "ERR_INVALID_OPTIONS"
    if(d.kind==OverlayDescriptorV2.Kind.dialog&&!DialogValidationV2.valid(d))return "ERR_INVALID_OPTIONS"
    if(d.kind==OverlayDescriptorV2.Kind.toast&&!ToastValidationV2.valid(d))return "ERR_INVALID_OPTIONS"
    if (owner.get()?.let { it !== host } == true) return "ERR_HOST_UNAVAILABLE"
    if (descriptors.containsKey(d.instanceId)) return "ERR_INVALID_OPTIONS"
    if (d.options.optString("lifecycle","dismiss") != "dismiss") return "ERR_UNSUPPORTED_CAPABILITY"
    val kind = if (d.kind == OverlayDescriptorV2.Kind.dialog) OverlayLaneV2.Kind.dialog else OverlayLaneV2.Kind.toast
    val seconds = if (kind == OverlayLaneV2.Kind.toast) duration(d.options) ?: return "ERR_INVALID_OPTIONS" else 0.0
    tick()
    owner = WeakReference(host)
    if(application == null) { application = host.application; host.application.registerActivityLifecycleCallbacks(this) }
    val request = OverlayLaneV2.Request(d.id,d.instanceId,now,seconds)
    val admission = lane(kind).admit(request,d.options.optString("queuePolicy","enqueue"))
    admission.error?.let { idle(); return it }
    descriptors[d.instanceId] = d
    apply(kind,admission.effects); schedule()
    return null
  }
  fun dismiss(kind: OverlayLaneV2.Kind,id: String,instanceId: String?) { tick(); apply(kind,lane(kind).dismiss(id,instanceId)); schedule() }
  fun dismissAll(kind: OverlayLaneV2.Kind) { apply(kind,lane(kind).drain("programmatic")); schedule() }
  fun updateToast(id: String, instanceId: String?, json: String): String? {
    if(json.toByteArray(Charsets.UTF_8).size > 262144) return "ERR_INVALID_OPTIONS"
    val patch = try {
      val tokener=org.json.JSONTokener(json)
      val value=tokener.nextValue() as? JSONObject ?: return "ERR_INVALID_OPTIONS"
      if(tokener.nextClean()!='\u0000')return "ERR_INVALID_OPTIONS"
      value
    } catch (_: Exception) { return "ERR_INVALID_OPTIONS" }
    if(!ToastValidationV2.validPatch(patch))return "ERR_INVALID_OPTIONS"
    tick()
    val request=toast.updateDuration(id,instanceId,duration(patch),now) ?: run { schedule(); return "ERR_HOST_UNAVAILABLE" }
    val old=descriptors[request.instanceId] ?: run { schedule(); return "ERR_HOST_UNAVAILABLE" }
    val options=JSONObject(old.options.toString())
    patch.keys().forEach { options.put(it,patch.get(it)) }
    val updated=old.copy(options=options)
    descriptors[request.instanceId]=updated
    if(toast.active?.instanceId==request.instanceId)bannerText?.update(updated,request.shown&&patch.has("haptic"))
    tick(); schedule(); return null
  }
  private fun tick() { apply(OverlayLaneV2.Kind.toast,toast.tick(now)) }
  private fun schedule() {
    handler.removeCallbacks(deadline); idle()
    if(!disposed) toast.nextDeadline?.let { handler.postDelayed(deadline,((it-now)*1000).toLong().coerceAtLeast(1)) }
  }
  private fun idle() {
    if(dialog.isEmpty && toast.isEmpty) { application?.unregisterActivityLifecycleCallbacks(this); application=null; owner.clear() }
  }
  private fun finish(kind: OverlayLaneV2.Kind, instanceId: String, reason: String, code: String? = null, result: Map<String,Any>? = null) {
    tick(); apply(kind,lane(kind).finish(instanceId,reason,result=result,code=code)); schedule()
  }
  private fun shown(kind: OverlayLaneV2.Kind, instanceId: String) { apply(kind,lane(kind).markShown(instanceId,now)); schedule() }
  private fun apply(kind: OverlayLaneV2.Kind,effects: List<OverlayLaneV2.Effect>) {
    for(effect in effects) when(effect) {
      is OverlayLaneV2.Effect.Present -> {
        val host=owner.get(); val d=descriptors[effect.request.instanceId]
        if(!valid(host)||host==null||d==null) { apply(kind,lane(kind).finish(effect.request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE")); continue }
        try {
          if(kind==OverlayLaneV2.Kind.dialog) {
            showDialog(host,effect.request,d)
            refreshToastLayer()
          } else showToast(host,effect.request,d)
          if(kind==OverlayLaneV2.Kind.toast)continue // toast attachment/animation is handled by showToast, including rehosts
          val attached = dialogWindow?.window?.decorView
          if(attached==null || !attached.post {
            if(lane(kind).active?.instanceId==effect.request.instanceId) {
              val current=if(kind==OverlayLaneV2.Kind.dialog) dialogWindow?.window?.decorView else bannerText
              if(current?.isAttachedToWindow==true) {
                val renderer=if(kind==OverlayLaneV2.Kind.dialog)dialogRenderer else null
                if(renderer!=null) renderer.animateIn { shown(kind,effect.request.instanceId) } else shown(kind,effect.request.instanceId)
              }
              else finish(kind,effect.request.instanceId,"hostLost","ERR_HOST_UNAVAILABLE")
            }
          }) apply(kind,lane(kind).finish(effect.request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE"))
        } catch (_: Exception) { apply(kind,lane(kind).finish(effect.request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE")) }
      }
      is OverlayLaneV2.Effect.Remove -> {
        if(kind==OverlayLaneV2.Kind.dialog) { removeDialog(); refreshToastLayer() } else removeToast()
      }
      is OverlayLaneV2.Effect.Event -> {
        if(effect.payload["state"]!="shown") descriptors.remove(effect.request.instanceId)
        if(!disposed) emit(kind.name,effect.payload)
      }
    }
  }
  private fun dp(activity: Activity,n: Int) = (n*activity.resources.displayMetrics.density+0.5f).toInt()
  private fun showDialog(host: Activity,request: OverlayLaneV2.Request,d: OverlayDescriptorV2) {
    val renderer=CustomDialogV2(host,d){reason,result->finish(OverlayLaneV2.Kind.dialog,request.instanceId,reason,result=result)}
    dialogRenderer=renderer
    dialogWindow=renderer.dialog
    renderer.show()
  }
  private fun below(d: OverlayDescriptorV2) = d.theme.optJSONObject("overlay")?.optString("toastLayer")=="belowDialog"
  private fun showToast(host:Activity,request:OverlayLaneV2.Request,d:OverlayDescriptorV2) {
    val banner=CustomToastV2(host,d){reason->finish(OverlayLaneV2.Kind.toast,request.instanceId,reason)}
    bannerText=banner
    val insets=if(android.os.Build.VERSION.SDK_INT>=23)host.window.decorView.rootWindowInsets else null
    val offset=banner.safeOffset+(if(banner.bottom)insets?.systemWindowInsetBottom else insets?.systemWindowInsetTop).let{it?:0}
    val available=(host.window.decorView.width.takeIf{it>0}?:host.resources.displayMetrics.widthPixels)-dp(host,16)
    val width=banner.width(available.coerceAtLeast(1))
    val gravity=(if(banner.bottom)Gravity.BOTTOM else Gravity.TOP) or Gravity.CENTER_HORIZONTAL
    if(below(d)&&dialogWindow!=null){
      // Public fallback may be occluded by unrelated RN Modal windows.
      val decor=host.window.decorView as? FrameLayout?:throw IllegalStateException("No decor host")
      decorBanner=banner
      decor.addView(banner,FrameLayout.LayoutParams(width,FrameLayout.LayoutParams.WRAP_CONTENT,gravity).apply{
        if(banner.bottom)bottomMargin=offset else topMargin=offset
      })
    }else{
      val window=Dialog(host)
      toastWindow=window
      window.setContentView(banner);window.setCancelable(false);window.setCanceledOnTouchOutside(false)
      val w=requireNotNull(window.window)
      w.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
      w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL)
      if(!banner.interactive)w.addFlags(WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
      w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
      w.setGravity(gravity);w.attributes=w.attributes.apply{y=offset}
      window.setOnDismissListener{finish(OverlayLaneV2.Kind.toast,request.instanceId,"hostLost")}
      window.show();w.setLayout(width,WindowManager.LayoutParams.WRAP_CONTENT)
    }
    // A rehost preserves instance, timer, and the single shown/haptic boundary.
    if(!request.shown){
      if(!banner.post{
        if(toast.active?.instanceId==request.instanceId&&bannerText===banner){
          if(!banner.isAttachedToWindow)finish(OverlayLaneV2.Kind.toast,request.instanceId,"hostLost","ERR_HOST_UNAVAILABLE")
          else banner.animateIn{
            if(toast.active?.instanceId==request.instanceId&&bannerText===banner&&toast.active?.shown==false){
              banner.haptic();shown(OverlayLaneV2.Kind.toast,request.instanceId)
            }
          }
        }
      })throw IllegalStateException("Unable to attach toast")
    }
  }
  private fun refreshToastLayer() {
    if(disposed) return
    val request=toast.active ?: return
    val host=owner.get() ?: return
    val d=descriptors[request.instanceId] ?: return
    // Reattach without a new shown event or timer reset. Public window ordering
    // is only a candidate; later RN Modals cannot be observed reliably here.
    try { removeToast(); showToast(host,request,d) }
    catch (_: Exception) { apply(OverlayLaneV2.Kind.toast,toast.finish(request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE")) }
  }
  private fun removeDialog() {
    val w=dialogWindow; dialogWindow=null; dialogRenderer=null
    w?.setOnCancelListener(null); w?.setOnDismissListener(null); w?.dismiss()
  }
  private fun removeToast() {
    bannerText?.animate()?.cancel()
    val w=toastWindow; toastWindow=null
    w?.setOnDismissListener(null); w?.dismiss()
    decorBanner?.let { (it.parent as? android.view.ViewGroup)?.removeView(it) }
    decorBanner=null; bannerText=null
  }
  private fun drain(reason: String) {
    handler.removeCallbacks(deadline)
    // Commit both lane transitions before removing either host.
    val toasts=toast.drain(reason); val dialogs=dialog.drain(reason)
    apply(OverlayLaneV2.Kind.toast,toasts); apply(OverlayLaneV2.Kind.dialog,dialogs)
    descriptors.clear(); idle()
  }
  fun dispose() { disposed=true; drain("lifecycle") }
  override fun onActivityStopped(activity: Activity) { if(owner.get()===activity) drain("lifecycle") }
  override fun onActivityDestroyed(activity: Activity) { if(owner.get()===activity) drain("hostLost") }
  override fun onActivityCreated(activity: Activity,state: Bundle?) {}
  override fun onActivityStarted(activity: Activity) {}
  override fun onActivityResumed(activity: Activity) {}
  override fun onActivityPaused(activity: Activity) {}
  override fun onActivitySaveInstanceState(activity: Activity,state: Bundle) {}
}
