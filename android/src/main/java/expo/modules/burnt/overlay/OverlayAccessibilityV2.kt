package expo.modules.burnt.overlay

import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

internal object OverlayAccessibilityV2 {
  fun element(options:JSONObject,key:String):String? =
    options.optJSONObject("testIDs")?.opt(key) as? String

  fun assign(view:View,id:String?) {
    view.tag=id
    if(id==null)return
    view.importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_YES
    view.accessibilityDelegate=object:View.AccessibilityDelegate(){
      override fun onInitializeAccessibilityNodeInfo(host:View,info:AccessibilityNodeInfo){
        super.onInitializeAccessibilityNodeInfo(host,info)
        info.viewIdResourceName=id
      }
    }
  }
}
