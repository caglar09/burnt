package expo.modules.burntprobe

import android.app.Activity
import android.app.Application
import android.app.Dialog
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.WindowManager
import android.widget.TextView
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Fixture-only feasibility experiment. Not packaged or exposed by Burnt.
class BannerProbeModule : Module(), Application.ActivityLifecycleCallbacks {
  private val handler = Handler(Looper.getMainLooper())
  private var active: Dialog? = null
  private var owner: Activity? = null
  private val timeout = Runnable { clear() }

  override fun definition() = ModuleDefinition {
    Name("BurntBannerProbe")
    AsyncFunction("showAsync") { promise: Promise ->
      handler.post {
        clear()
        val activity = appContext.currentActivity
        if (activity == null || activity.isFinishing || activity.isDestroyed) {
          promise.reject("ERR_HOST_UNAVAILABLE", "No active host", null)
          return@post
        }
        try {
          val dialog = Dialog(activity)
          active = dialog
          owner = activity
          activity.application.registerActivityLifecycleCallbacks(this@BannerProbeModule)
          val text = TextView(activity).apply {
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.DKGRAY)
            text = "Banner probe — tap to dismiss"
            setPadding(32, 24, 32, 24)
            setOnClickListener { clear() }
          }
          dialog.setContentView(text)
          dialog.setCanceledOnTouchOutside(false)
          val window = requireNotNull(dialog.window)
          window.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
          window.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL)
          window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
          window.setGravity(Gravity.TOP or Gravity.CENTER_HORIZONTAL)
          window.attributes = window.attributes.apply { y = (80 * activity.resources.displayMetrics.density).toInt() }
          dialog.show()
          window.setLayout(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT)
          handler.postDelayed(timeout, 8000)
          promise.resolve("window attached; visual ordering not yet verified")
        } catch (e: Exception) {
          clear()
          promise.reject("ERR_HOST_UNAVAILABLE", "Probe window failed", e)
        }
      }
    }
    AsyncFunction("dismissAsync") { promise: Promise -> handler.post { clear(); promise.resolve(null) } }
    OnDestroy { handler.post { clear() } }
  }

  private fun clear() {
    handler.removeCallbacks(timeout)
    val dialog = active
    active = null
    owner?.application?.unregisterActivityLifecycleCallbacks(this)
    owner = null
    dialog?.dismiss()
  }
  override fun onActivityStopped(activity: Activity) { if (activity === owner) clear() }
  override fun onActivityDestroyed(activity: Activity) { if (activity === owner) clear() }
  override fun onActivityCreated(activity: Activity, state: Bundle?) {}
  override fun onActivityStarted(activity: Activity) {}
  override fun onActivityResumed(activity: Activity) {}
  override fun onActivityPaused(activity: Activity) {}
  override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
}
