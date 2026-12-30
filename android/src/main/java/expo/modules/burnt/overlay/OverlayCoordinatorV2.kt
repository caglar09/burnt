package expo.modules.burnt.overlay

import android.app.Activity
import android.app.Application
import android.app.Dialog
import android.content.ComponentCallbacks2
import android.content.res.Configuration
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
internal class OverlayCoordinatorV2(private val emit: (String, Map<String, Any>) -> Unit) : Application.ActivityLifecycleCallbacks, ComponentCallbacks2 {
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
  private var observedDecor: View? = null
  // Activities that handle rotation/resizing themselves keep the same banner window.
  private val hostLayout = View.OnLayoutChangeListener { view,left,_,right,_,oldLeft,_,oldRight,_ ->
    if(right-left!=oldRight-oldLeft) view.post { relayoutToast() }
  }
  private var backgrounded=false
  private var lifecycleEpoch=0L
  private var dialogEpoch=0L
  private var toastEpoch=0L
  private val watchdogs=mutableMapOf<OverlayLaneV2.Kind,Runnable>()
  private val deadline = Runnable { tick(); schedule() }
  private val now get() = SystemClock.elapsedRealtime() / 1000.0
  private fun lane(kind: OverlayLaneV2.Kind) = if(kind == OverlayLaneV2.Kind.dialog) dialog else toast
  private fun valid(activity: Activity?) = activity != null && !activity.isFinishing && !activity.isDestroyed && activity.window.decorView.isAttachedToWindow && activity.window.decorView.windowVisibility==View.VISIBLE
  private fun duration(options: JSONObject): Double? = (options.opt("duration") as? Number)?.toDouble()?.takeIf { it.isFinite() && it in 0.0..60.0 }

  val hasDialog get() = !dialog.isEmpty
  private var dialogRenderer: CustomDialogV2? = null
  fun show(activity: Activity?, json: String, expected: OverlayDescriptorV2.Kind? = null): String? {
    if (disposed || backgrounded || !valid(activity)) return "ERR_HOST_UNAVAILABLE"
    val host = activity ?: return "ERR_HOST_UNAVAILABLE"
    val d = try { OverlayDescriptorV2.decode(json) } catch (_: Exception) { return "ERR_INVALID_OPTIONS" }
    if(expected!=null&&d.kind!=expected)return "ERR_INVALID_OPTIONS"
    if(d.kind==OverlayDescriptorV2.Kind.dialog&&!DialogValidationV2.valid(d))return "ERR_INVALID_OPTIONS"
    if(d.kind==OverlayDescriptorV2.Kind.toast&&!ToastValidationV2.valid(d))return "ERR_INVALID_OPTIONS"
    if (owner.get()?.let { it !== host } == true) return "ERR_HOST_UNAVAILABLE"
    if (descriptors.containsKey(d.instanceId)) return "ERR_INVALID_OPTIONS"
    val lifecycle=d.options.optString("lifecycle","dismiss")
    if(lifecycle !in setOf("dismiss","resume"))return "ERR_INVALID_OPTIONS"
    val kind = if (d.kind == OverlayDescriptorV2.Kind.dialog) OverlayLaneV2.Kind.dialog else OverlayLaneV2.Kind.toast
    val seconds = if (kind == OverlayLaneV2.Kind.toast) duration(d.options) ?: return "ERR_INVALID_OPTIONS" else 0.0
    tick()
    owner = WeakReference(host)
    if(application == null) { application = host.application; host.application.registerActivityLifecycleCallbacks(this);host.application.registerComponentCallbacks(this) }
    val request = OverlayLaneV2.Request(d.id,d.instanceId,now,seconds,resumeOnBackground=lifecycle=="resume")
    val admission = lane(kind).admit(request,d.options.optString("queuePolicy","enqueue"))
    admission.error?.let { schedule(); return it }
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
  private fun tick() { val time=now;apply(OverlayLaneV2.Kind.dialog,dialog.tick(time));apply(OverlayLaneV2.Kind.toast,toast.tick(time)) }
  private fun schedule() {
    handler.removeCallbacks(deadline); idle()
    if(!disposed) listOfNotNull(dialog.nextDeadline,toast.nextDeadline).minOrNull()?.let { handler.postDelayed(deadline,((it-now)*1000).toLong().coerceAtLeast(1)) }
  }
  private fun idle() {
    if(dialog.isEmpty && toast.isEmpty) { application?.unregisterActivityLifecycleCallbacks(this);application?.unregisterComponentCallbacks(this); application=null; owner.clear();backgrounded=false;dialog.drain("lifecycle");toast.drain("lifecycle") }
  }
  private fun finish(kind: OverlayLaneV2.Kind, instanceId: String, reason: String, code: String? = null, result: Map<String,Any>? = null) {
    tick(); apply(kind,lane(kind).finish(instanceId,reason,result=result,code=code)); schedule()
  }
  private fun shown(kind: OverlayLaneV2.Kind, instanceId: String) { cancelWatchdog(kind);apply(kind,lane(kind).markShown(instanceId,now)); schedule() }
  private fun apply(kind: OverlayLaneV2.Kind,effects: List<OverlayLaneV2.Effect>) {
    for(effect in effects) when(effect) {
      is OverlayLaneV2.Effect.Present -> {
        val host=owner.get(); val d=descriptors[effect.request.instanceId]
        if(backgrounded||lane(kind).active?.instanceId!=effect.request.instanceId||!valid(host)||host==null||d==null) { apply(kind,lane(kind).finish(effect.request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE")); continue }
        try {
          if(kind==OverlayLaneV2.Kind.dialog) {
            showDialog(host,effect.request,d)
            refreshToastLayer()
          } else showToast(host,effect.request,d)
          if(kind==OverlayLaneV2.Kind.toast)continue // toast attachment/animation is handled by showToast, including rehosts
          val epoch=dialogEpoch
          val attached = dialogWindow?.window?.decorView
          if(attached==null || !attached.post {
            if(matches(kind,effect.request.instanceId,epoch)) {
              val current=if(kind==OverlayLaneV2.Kind.dialog) dialogWindow?.window?.decorView else bannerText
              if(current?.isAttachedToWindow==true) {
                val renderer=if(kind==OverlayLaneV2.Kind.dialog)dialogRenderer else null
                if(renderer!=null) renderer.animateIn { if(matches(kind,effect.request.instanceId,epoch))shown(kind,effect.request.instanceId) } else shown(kind,effect.request.instanceId)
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
        if(effect.payload["state"] in setOf("hidden","failed")) descriptors.remove(effect.request.instanceId)
        if(!disposed) emit(kind.name,effect.payload)
      }
    }
  }
  private fun dp(activity: Activity,n: Int) = (n*activity.resources.displayMetrics.density+0.5f).toInt()
  private fun showDialog(host: Activity,request: OverlayLaneV2.Request,d: OverlayDescriptorV2) {
    val epoch=++dialogEpoch
    val renderer=CustomDialogV2(host,d){reason,result->if(matches(OverlayLaneV2.Kind.dialog,request.instanceId,epoch))finish(OverlayLaneV2.Kind.dialog,request.instanceId,reason,result=result)}
    dialogRenderer=renderer
    dialogWindow=renderer.dialog
    renderer.show()
    armWatchdog(OverlayLaneV2.Kind.dialog,request.instanceId,epoch)
  }
  private fun below(d: OverlayDescriptorV2) = d.theme.optJSONObject("overlay")?.optString("toastLayer")=="belowDialog"
  private fun showToast(host:Activity,request:OverlayLaneV2.Request,d:OverlayDescriptorV2) {
    val epoch=++toastEpoch
    val banner=CustomToastV2(host,d){reason->if(matches(OverlayLaneV2.Kind.toast,request.instanceId,epoch))finish(OverlayLaneV2.Kind.toast,request.instanceId,reason)}
    bannerText=banner
    val (width,offset)=toastPlacement(host,banner)
    observedDecor=host.window.decorView.also{it.addOnLayoutChangeListener(hostLayout)}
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
      window.setOnDismissListener{if(matches(OverlayLaneV2.Kind.toast,request.instanceId,epoch))finish(OverlayLaneV2.Kind.toast,request.instanceId,"hostLost")}
      window.show();w.setLayout(width,WindowManager.LayoutParams.WRAP_CONTENT)
    }
    // A rehost preserves instance, timer, and the single shown/haptic boundary.
    if(!request.shown||request.resuming){
      armWatchdog(OverlayLaneV2.Kind.toast,request.instanceId,epoch)
      if(!banner.post{
        if(matches(OverlayLaneV2.Kind.toast,request.instanceId,epoch)&&bannerText===banner){
          if(!banner.isAttachedToWindow)finish(OverlayLaneV2.Kind.toast,request.instanceId,"hostLost","ERR_HOST_UNAVAILABLE")
          else banner.animateIn{
            if(matches(OverlayLaneV2.Kind.toast,request.instanceId,epoch)&&bannerText===banner){
              if(toast.active?.shown==false)banner.haptic();shown(OverlayLaneV2.Kind.toast,request.instanceId)
            }
          }
        }
      })throw IllegalStateException("Unable to attach toast")
    }
  }
  private fun toastPlacement(host:Activity,banner:CustomToastV2):Pair<Int,Int> {
    val insets=if(android.os.Build.VERSION.SDK_INT>=23)host.window.decorView.rootWindowInsets else null
    val offset=banner.safeOffset+(if(banner.bottom)insets?.systemWindowInsetBottom else insets?.systemWindowInsetTop).let{it?:0}
    val available=(host.window.decorView.width.takeIf{it>0}?:host.resources.displayMetrics.widthPixels)-dp(host,16)
    return banner.width(available.coerceAtLeast(1)) to offset
  }
  private fun relayoutToast() {
    val host=owner.get() ?: return
    val banner=bannerText ?: return
    if(disposed||backgrounded||!valid(host))return
    val (width,offset)=toastPlacement(host,banner)
    toastWindow?.window?.let { w ->
      w.attributes=w.attributes.apply{y=offset}
      w.setLayout(width,WindowManager.LayoutParams.WRAP_CONTENT)
    }
    (decorBanner?.layoutParams as? FrameLayout.LayoutParams)?.let { params ->
      params.width=width
      if(banner.bottom)params.bottomMargin=offset else params.topMargin=offset
      decorBanner?.layoutParams=params
    }
    banner.requestLayout()
  }
  private fun refreshToastLayer() {
    if(disposed||backgrounded||bannerText==null) return
    val request=toast.active ?: return
    val host=owner.get() ?: return
    val d=descriptors[request.instanceId] ?: return
    // Reattach without a new shown event or timer reset. Public window ordering
    // is only a candidate; later RN Modals cannot be observed reliably here.
    try { removeToast(); showToast(host,request,d) }
    catch (_: Exception) { apply(OverlayLaneV2.Kind.toast,toast.finish(request.instanceId,"hostLost",code="ERR_HOST_UNAVAILABLE")) }
  }
  private fun removeDialog() {
    dialogEpoch++;cancelWatchdog(OverlayLaneV2.Kind.dialog);dialogRenderer?.invalidate()
    val w=dialogWindow; dialogWindow=null; dialogRenderer=null
    w?.setOnCancelListener(null); w?.setOnDismissListener(null); w?.dismiss()
  }
  private fun removeToast() {
    observedDecor?.removeOnLayoutChangeListener(hostLayout);observedDecor=null
    toastEpoch++;cancelWatchdog(OverlayLaneV2.Kind.toast);bannerText?.invalidatePresentation()
    val w=toastWindow; toastWindow=null
    w?.setOnDismissListener(null); w?.dismiss()
    decorBanner?.let { (it.parent as? android.view.ViewGroup)?.removeView(it) }
    decorBanner=null; bannerText=null
  }
  private fun drain(reason: String) {
    lifecycleEpoch++
    handler.removeCallbacks(deadline)
    // Commit both lane transitions before removing either host.
    val toasts=toast.drain(reason); val dialogs=dialog.drain(reason)
    apply(OverlayLaneV2.Kind.toast,toasts); apply(OverlayLaneV2.Kind.dialog,dialogs)
    removeToast();removeDialog();descriptors.clear();backgrounded=false;idle()
  }
  private fun matches(kind:OverlayLaneV2.Kind,id:String,epoch:Long)=!disposed&&!backgrounded&&lane(kind).active?.instanceId==id&&(if(kind==OverlayLaneV2.Kind.dialog)dialogEpoch else toastEpoch)==epoch
  private fun cancelWatchdog(kind:OverlayLaneV2.Kind){watchdogs.remove(kind)?.let{handler.removeCallbacks(it)}}
  private fun armWatchdog(kind:OverlayLaneV2.Kind,id:String,epoch:Long){
    cancelWatchdog(kind)
    val work=Runnable {
      val active=lane(kind).active
      if(matches(kind,id,epoch)&&active!=null&&(!active.shown||active.resuming))finish(kind,id,"hostLost","ERR_HOST_UNAVAILABLE")
    }
    watchdogs[kind]=work;handler.postDelayed(work,5000)
  }
  private fun suspend(){
    lifecycleEpoch++
    if(disposed||backgrounded||owner.get()==null)return
    backgrounded=true
    val active=dialog.active
    if(active!=null&&active.resumeOnBackground&&active.shown){
      val d=descriptors[active.instanceId]
      val values=dialogRenderer?.snapshotValues()
      if(d!=null&&values!=null){
        val options=JSONObject(d.options.toString())
        val fields=options.optJSONArray("fields")
        if(fields!=null)for(i in 0 until fields.length()){
          val field=fields.optJSONObject(i)?:continue
          values[field.optString("id")]?.let{field.put("value",it)}
        }
        descriptors[active.instanceId]=d.copy(options=options)
      }
    }
    val time=now;val ds=dialog.suspend(time);val ts=toast.suspend(time)
    apply(OverlayLaneV2.Kind.toast,ts);apply(OverlayLaneV2.Kind.dialog,ds);schedule()
  }
  private fun resume(activity:Activity){
    if(disposed||!backgrounded||owner.get()!==activity)return
    // Activity visibility may not yet be updated inside onActivityResumed.
    val weak=WeakReference(activity)
    val epoch=++lifecycleEpoch
    handler.post {
      val host=weak.get()
      if(disposed||!backgrounded||lifecycleEpoch!=epoch||host==null||owner.get()!==host)return@post
      if(!valid(host)){drain("hostLost");return@post}
      backgrounded=false
      val time=now;apply(OverlayLaneV2.Kind.dialog,dialog.resume(time));apply(OverlayLaneV2.Kind.toast,toast.resume(time));schedule()
    }
  }
  fun dispose() { disposed=true; drain("lifecycle") }
  override fun onActivityStopped(activity: Activity) { if(owner.get()===activity) suspend() }
  override fun onActivityDestroyed(activity: Activity) { if(owner.get()===activity) drain("hostLost") }
  override fun onActivityCreated(activity: Activity,state: Bundle?) {}
  override fun onActivityStarted(activity: Activity) {}
  override fun onActivityResumed(activity: Activity) { resume(activity) }
  override fun onActivityPaused(activity: Activity) {}
  override fun onActivitySaveInstanceState(activity: Activity,state: Bundle) {}
  override fun onConfigurationChanged(newConfig: Configuration) {}
  override fun onLowMemory(){if(backgrounded)drain("lifecycle")}
  override fun onTrimMemory(level:Int){if(backgrounded&&(level==ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL||level>=ComponentCallbacks2.TRIM_MEMORY_COMPLETE))drain("lifecycle")}
}
