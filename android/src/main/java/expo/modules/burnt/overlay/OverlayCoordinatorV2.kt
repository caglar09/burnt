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
  private var decorBanner: TextView? = null
  private var bannerText: TextView? = null
  private var disposed = false
  private val deadline = Runnable { tick(); schedule() }
  private val now get() = SystemClock.elapsedRealtime() / 1000.0
  private fun lane(kind: OverlayLaneV2.Kind) = if(kind == OverlayLaneV2.Kind.dialog) dialog else toast
  private fun valid(activity: Activity?) = activity != null && !activity.isFinishing && !activity.isDestroyed && activity.window.decorView.isAttachedToWindow
  private fun duration(options: JSONObject): Double? = (options.opt("duration") as? Number)?.toDouble()?.takeIf { it.isFinite() && it in 0.0..60.0 }

  fun show(activity: Activity?, json: String): String? {
    if (disposed || !valid(activity)) return "ERR_HOST_UNAVAILABLE"
    val host = activity ?: return "ERR_HOST_UNAVAILABLE"
    val d = try { OverlayDescriptorV2.decode(json) } catch (_: Exception) { return "ERR_INVALID_OPTIONS" }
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
    val patch = try { JSONObject(json) } catch (_: Exception) { return "ERR_INVALID_OPTIONS" }
    if(patch.length()==0 || patch.keys().asSequence().any { it !in setOf("title","message","duration") }) return "ERR_INVALID_OPTIONS"
    if(patch.has("title") && (patch.opt("title") as? String)?.let { it.isNotBlank() && it.length<=2048 } != true) return "ERR_INVALID_OPTIONS"
    if(patch.has("message") && (patch.opt("message") as? String)?.let { it.length<=16384 } != true) return "ERR_INVALID_OPTIONS"
    if(patch.has("duration") && duration(patch)==null) return "ERR_INVALID_OPTIONS"
    tick()
    val request=toast.updateDuration(id,instanceId,duration(patch),now) ?: run { schedule(); return "ERR_HOST_UNAVAILABLE" }
    val old=descriptors[request.instanceId] ?: run { schedule(); return "ERR_HOST_UNAVAILABLE" }
    val options=JSONObject(old.options.toString())
    patch.keys().forEach { options.put(it,patch.get(it)) }
    descriptors[request.instanceId]=old.copy(options=options)
    if(toast.active?.instanceId==request.instanceId) bannerText?.text=text(options)
    tick(); schedule(); return null
  }
  private fun text(options: JSONObject) = listOfNotNull(options.opt("title") as? String ?: "Toast probe",options.opt("message") as? String).joinToString("\n")
  private fun tick() { apply(OverlayLaneV2.Kind.toast,toast.tick(now)) }
  private fun schedule() {
    handler.removeCallbacks(deadline); idle()
    if(!disposed) toast.nextDeadline?.let { handler.postDelayed(deadline,((it-now)*1000).toLong().coerceAtLeast(1)) }
  }
  private fun idle() {
    if(dialog.isEmpty && toast.isEmpty) { application?.unregisterActivityLifecycleCallbacks(this); application=null; owner.clear() }
  }
  private fun finish(kind: OverlayLaneV2.Kind, instanceId: String, reason: String, code: String? = null) {
    tick(); apply(kind,lane(kind).finish(instanceId,reason,code=code)); schedule()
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
          val attached = if(kind==OverlayLaneV2.Kind.dialog) dialogWindow?.window?.decorView else bannerText
          if(attached==null || !attached.post {
            if(lane(kind).active?.instanceId==effect.request.instanceId) {
              val current=if(kind==OverlayLaneV2.Kind.dialog) dialogWindow?.window?.decorView else bannerText
              if(current?.isAttachedToWindow==true) shown(kind,effect.request.instanceId)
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
    val window=Dialog(host)
    dialogWindow=window
    val box=LinearLayout(host).apply {
      orientation=LinearLayout.VERTICAL; setPadding(dp(host,20),dp(host,20),dp(host,20),dp(host,20))
      setBackgroundColor(Color.WHITE)
      addView(TextView(host).apply { text=d.options.optString("title","Dialog probe"); setTextColor(Color.BLACK) })
      addView(EditText(host).apply { hint="Keyboard / focus probe"; setSingleLine(true) })
      addView(Button(host).apply { text="Close probe"; setOnClickListener { finish(OverlayLaneV2.Kind.dialog,request.instanceId,"programmatic") } })
    }
    window.setContentView(box)
    val back=d.options.optBoolean("dismissOnBack",true)
    val backdrop=d.options.optBoolean("dismissOnBackdrop",false)
    window.setCancelable(back||backdrop); window.setCanceledOnTouchOutside(backdrop)
    window.setOnKeyListener { _,key,event ->
      if(key!=KeyEvent.KEYCODE_BACK) false else {
        if(back && event.action==KeyEvent.ACTION_UP) finish(OverlayLaneV2.Kind.dialog,request.instanceId,"back")
        true
      }
    }
    window.setOnCancelListener { finish(OverlayLaneV2.Kind.dialog,request.instanceId,"backdrop") }
    window.setOnDismissListener { finish(OverlayLaneV2.Kind.dialog,request.instanceId,"hostLost") }
    window.show()
    window.window?.apply {
      setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
      addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND); setDimAmount(0.45f)
      setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
      setLayout(minOf(host.resources.displayMetrics.widthPixels-dp(host,32),dp(host,360)).coerceAtLeast(1),WindowManager.LayoutParams.WRAP_CONTENT)
    }
  }
  private fun below(d: OverlayDescriptorV2) = d.theme.optJSONObject("overlay")?.optString("toastLayer")=="belowDialog"
  private fun showToast(host: Activity,request: OverlayLaneV2.Request,d: OverlayDescriptorV2) {
    val tap=d.theme.optJSONObject("interaction")?.optBoolean("tapToDismiss",true) ?: true
    val bottom=d.theme.optJSONObject("layout")?.optString("position")=="bottom"
    val label=TextView(host).apply {
      text=this@OverlayCoordinatorV2.text(d.options); setTextColor(Color.WHITE); setBackgroundColor(Color.DKGRAY)
      setPadding(dp(host,16),dp(host,12),dp(host,16),dp(host,12)); gravity=Gravity.CENTER; maxLines=3
      maxWidth=minOf(dp(host,360),host.resources.displayMetrics.widthPixels-dp(host,24)).coerceAtLeast(1)
      if(tap) setOnClickListener { finish(OverlayLaneV2.Kind.toast,request.instanceId,"tap") }
    }
    bannerText=label
    val insets=if(android.os.Build.VERSION.SDK_INT>=23) host.window.decorView.rootWindowInsets else null
    val offset=dp(host,12)+(if(bottom) insets?.systemWindowInsetBottom else insets?.systemWindowInsetTop).let { it?:0 }
    val gravity=(if(bottom) Gravity.BOTTOM else Gravity.TOP) or Gravity.CENTER_HORIZONTAL
    if(below(d) && dialogWindow!=null) {
      // Public fallback: below Burnt dialog via Activity decor, not above RN Modal.
      val decor=host.window.decorView as? FrameLayout ?: throw IllegalStateException("No decor host")
      decorBanner=label
      decor.addView(label,FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,FrameLayout.LayoutParams.WRAP_CONTENT,gravity).apply {
        if(bottom) bottomMargin=offset else topMargin=offset
      })
    } else {
      val window=Dialog(host)
      toastWindow=window
      window.setContentView(label); window.setCancelable(false); window.setCanceledOnTouchOutside(false)
      val w=requireNotNull(window.window)
      w.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
      w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL)
      if(!tap) w.addFlags(WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
      w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
      w.setGravity(gravity); w.attributes=w.attributes.apply { y=offset }
      window.setOnDismissListener { finish(OverlayLaneV2.Kind.toast,request.instanceId,"hostLost") }
      window.show(); w.setLayout(WindowManager.LayoutParams.WRAP_CONTENT,WindowManager.LayoutParams.WRAP_CONTENT)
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
    val w=dialogWindow; dialogWindow=null
    w?.setOnCancelListener(null); w?.setOnDismissListener(null); w?.dismiss()
  }
  private fun removeToast() {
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
