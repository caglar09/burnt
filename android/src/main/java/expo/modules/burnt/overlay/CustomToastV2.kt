package expo.modules.burnt.overlay

import android.app.Activity
import android.graphics.Color
import android.os.Build
import android.text.TextUtils
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import kotlin.math.abs

internal class CustomToastV2(private val activity:Activity,private var d:OverlayDescriptorV2,private val onDismiss:(String)->Unit):LinearLayout(activity){
  private val s=OverlayStyleV2
  private val surface get()=s.group(d.theme,"surface")
  private val layout get()=s.group(d.theme,"layout")
  private val interaction get()=s.group(d.theme,"interaction")
  val bottom get()=s.text(layout,"position")=="bottom"
  val pill get()=(s.text(d.options,"layout")?:s.text(layout,"variant"))=="pill"
  private val tap get()=interaction.optBoolean("tapToDismiss",true)
  private val swipe get()=interaction.optBoolean("swipeToDismiss",true)
  val interactive get()=tap||swipe
  val safeOffset get()=s.dp(activity,s.number(layout.opt("safeAreaOffset"),8.0,max=512.0))
  private var maxWidthPx=1
  private var startX=0f;private var startY=0f
  private var finished=false
  init{
    orientation=HORIZONTAL;gravity=Gravity.CENTER_VERTICAL
    isFocusable=false;isFocusableInTouchMode=false
    s.padding(this,surface.opt("padding"))
    background=s.shape(activity,surface,Color.DKGRAY)
    val shadow=s.group(surface,"shadow")
    elevation=if(s.number(shadow.opt("opacity"),0.0,max=1.0)>0)s.dp(activity,s.number(shadow.opt("radius"),0.0,max=64.0)).toFloat()else 0f
    if(Build.VERSION.SDK_INT>=28&&elevation>0){
      val color=s.color(shadow.opt("color"),Color.BLACK)
      outlineAmbientShadowColor=color;outlineSpotShadowColor=color
    }
    isClickable=tap
    importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_YES
    accessibilityLiveRegion=View.ACCESSIBILITY_LIVE_REGION_POLITE
    render()
  }
  fun width(available:Int):Int{
    val w=minOf(s.width(activity,layout.opt("width"),available,480.0),s.width(activity,layout.opt("maxWidth"),available,480.0))
    maxWidthPx=w
    return if(pill)ViewGroup.LayoutParams.WRAP_CONTENT else w
  }
  override fun onMeasure(widthMeasureSpec:Int,heightMeasureSpec:Int){
    val size=MeasureSpec.getSize(widthMeasureSpec)
    val cap=if(size>0)minOf(size,maxWidthPx)else maxWidthPx
    super.onMeasure(MeasureSpec.makeMeasureSpec(cap,if(pill)MeasureSpec.AT_MOST else MeasureSpec.EXACTLY),heightMeasureSpec)
  }
  override fun onSizeChanged(w:Int,h:Int,oldw:Int,oldh:Int){
    super.onSizeChanged(w,h,oldw,oldh)
    if(pill&&h>0)background=s.shape(activity,surface,Color.DKGRAY,h/(2.0*resources.displayMetrics.density))
  }
  private fun render(){
    removeAllViews()
    val icon=s.icon(activity,d.options,s.group(d.theme,"icon"))
    if(icon!=null){
      OverlayAccessibilityV2.assign(icon,OverlayAccessibilityV2.element(d.options,"icon"))
      val n=s.dp(activity,s.number((d.options.optJSONObject("icon")?:s.group(s.group(d.theme,"icon"),"descriptor")).opt("size")?:s.group(d.theme,"icon").opt("size"),24.0,1.0,512.0))
      addView(icon,LayoutParams(n,n).apply{marginEnd=s.dp(activity,8.0)})
    }
    val texts=LinearLayout(activity).apply{orientation=VERTICAL;OverlayAccessibilityV2.assign(this,OverlayAccessibilityV2.element(d.options,"content"))}
    val typo=s.group(d.theme,"typography")
    val maxLines=s.number(typo.opt("maxLines"),3.0,1.0,100.0).toInt()
    val wrap=typo.optBoolean("wrap",true)
    for(key in listOf("title","message")){
      val value=s.text(d.options,key)?.takeIf{it.isNotEmpty()}?:continue
      val style=s.group(typo,if(key=="title")"titleStyle" else "messageStyle")
      val label=s.label(activity,value,style,if(key=="title")16.0 else 14.0,Color.WHITE)
      val count=s.number(style.opt("numberOfLines"),0.0,max=100.0).toInt()
      label.maxLines=if(!wrap)1 else if(count==0)maxLines else minOf(count,maxLines)
      label.ellipsize=if(s.text(typo,"truncation")=="clip")null else TextUtils.TruncateAt.END
      label.importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO
      OverlayAccessibilityV2.assign(label,OverlayAccessibilityV2.element(d.options,key))
      texts.addView(label,LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT).apply{if(key=="message")topMargin=s.dp(activity,3.0)})
    }
    addView(texts,LayoutParams(if(pill)ViewGroup.LayoutParams.WRAP_CONTENT else 0,ViewGroup.LayoutParams.WRAP_CONTENT,if(pill)0f else 1f))
    contentDescription=s.text(d.options,"accessibilityLabel")?:listOfNotNull(s.text(d.options,"title"),s.text(d.options,"message")).joinToString(", ")
    OverlayAccessibilityV2.assign(this,s.text(d.options,"testID"))
    if(d.options.optJSONObject("testIDs")?.length()!=null && d.options.optJSONObject("testIDs")!!.length()>0 && !tap)contentDescription=s.text(d.options,"accessibilityLabel")
    requestLayout()
  }
  fun update(value:OverlayDescriptorV2,playHaptic:Boolean){d=value;render();if(playHaptic)haptic()}
  fun animateIn(completion:()->Unit)=s.animate(this,s.group(interaction,"animation"),bottom,completion)
  fun invalidatePresentation(){finished=true;animate().cancel()}
  fun haptic(){
    val kind=s.text(d.options,"haptic")
    val feedback=when(kind){
      "success"->if(Build.VERSION.SDK_INT>=30)HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.VIRTUAL_KEY
      "warning","error"->if(Build.VERSION.SDK_INT>=30)HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS
      else->return
    }
    performHapticFeedback(feedback)
  }
  override fun onTouchEvent(event:MotionEvent):Boolean{
    if(!interactive)return false
    when(event.actionMasked){
      MotionEvent.ACTION_DOWN->{startX=event.rawX;startY=event.rawY;return true}
      MotionEvent.ACTION_MOVE->return true
      MotionEvent.ACTION_UP->{
        val distance=maxOf(abs(event.rawX-startX),abs(event.rawY-startY))
        if(swipe&&distance>=s.dp(activity,40.0))end("swipe")
        else if(tap&&distance<=s.dp(activity,12.0))performClick()
        return true
      }
      MotionEvent.ACTION_CANCEL->return true
    }
    return true
  }
  override fun performClick():Boolean{super.performClick();if(tap)end("tap");return true}
  private fun end(reason:String){if(finished)return;finished=true;onDismiss(reason)}
}
