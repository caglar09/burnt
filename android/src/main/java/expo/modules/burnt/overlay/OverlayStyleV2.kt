package expo.modules.burnt.overlay

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.widget.ImageView
import android.widget.TextView
import org.json.JSONObject
import kotlin.math.roundToInt

internal object OverlayStyleV2 {
  fun group(value: JSONObject, key: String) = value.optJSONObject(key) ?: JSONObject()
  fun text(value: JSONObject, key: String) = value.opt(key) as? String
  fun number(value: Any?, fallback: Double, min: Double = 0.0, max: Double = 4096.0) =
    (value as? Number)?.toDouble()?.takeIf { it.isFinite() }?.coerceIn(min,max) ?: fallback
  fun dp(context: Context,value: Double) = (value*context.resources.displayMetrics.density).roundToInt()
  fun width(context: Context,value: Any?,available: Int,fallbackDp: Double): Int {
    if(value is String){
      if(value=="full") return available
      if(value.endsWith("%")) value.dropLast(1).toDoubleOrNull()?.takeIf{it.isFinite()&&it>0&&it<=100}?.let{return (available*it/100).roundToInt().coerceAtLeast(1)}
    }
    return dp(context,number(value,fallbackDp,1.0)).coerceIn(1,available.coerceAtLeast(1))
  }
  fun padding(view: View,value: Any?,fallback: Double=12.0){
    val c=view.context
    if(value is JSONObject) view.setPadding(dp(c,number(value.opt("left"),0.0,max=512.0)),dp(c,number(value.opt("top"),0.0,max=512.0)),dp(c,number(value.opt("right"),0.0,max=512.0)),dp(c,number(value.opt("bottom"),0.0,max=512.0)))
    else {val p=dp(c,number(value,fallback,max=512.0));view.setPadding(p,p,p,p)}
  }
  // Native Color.parseColor expects AARRGGBB; the contract is RRGGBBAA.
  fun color(value: Any?,fallback: Int=Color.TRANSPARENT): Int {
    val s=value as? String ?: return fallback
    if(!s.matches(Regex("#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?"))) return fallback
    return try {Color.parseColor(if(s.length==9) "#"+s.takeLast(2)+s.substring(1,7) else s)}catch(_:IllegalArgumentException){fallback}
  }
  fun shape(context: Context,style: JSONObject,fallback:Int=Color.WHITE,radius:Double?=null)=GradientDrawable().apply{
    setColor(color(style.opt("backgroundColor"),fallback))
    cornerRadius=dp(context,radius?:number(style.opt("cornerRadius"),0.0,max=512.0)).toFloat()
    val border=dp(context,number(style.opt("borderWidth"),0.0,max=32.0))
    if(border>0) setStroke(border,color(style.opt("borderColor")))
  }
  private fun weight(style:JSONObject)=when(text(style,"fontWeight")){"bold"->700;"normal"->400;else->text(style,"fontWeight")?.toIntOrNull()?.coerceIn(100,900)?:400}
  fun applyText(view:TextView,style:JSONObject,size:Double=16.0,fallback:Int=Color.BLACK) {
    view.textSize=number(style.opt("fontSize"),size,1.0,128.0).toFloat()
    view.setTextColor(color(style.opt("color"),fallback))
    val resource=group(group(style,"font"),"android").opt("resource") as? String
    val c=view.context
    val font=if(Build.VERSION.SDK_INT>=26&&resource!=null&&resource.matches(Regex("[a-z][a-z0-9_]{0,127}"))) try {
      val id=c.resources.getIdentifier(resource,"font",c.packageName)
      if(id!=0)c.resources.getFont(id)else null
    }catch(_:Exception){null}else null
    val base=font?:Typeface.DEFAULT
    view.typeface=if(Build.VERSION.SDK_INT>=28)Typeface.create(base,weight(style),false)else Typeface.create(base,if(weight(style)>=600)Typeface.BOLD else Typeface.NORMAL)
    view.gravity=Gravity.CENTER_VERTICAL or when(text(style,"alignment")){"center"->Gravity.CENTER_HORIZONTAL;"end"->Gravity.END;else->Gravity.START}
    val lines=number(style.opt("numberOfLines"),0.0,max=100.0).toInt()
    if(lines>0){view.maxLines=lines;view.ellipsize=TextUtils.TruncateAt.END}
    if(style.has("lineHeight")){
      val target=(number(style.opt("lineHeight"),size,1.0,256.0)*c.resources.displayMetrics.scaledDensity).roundToInt()
      view.setLineSpacing((target-view.lineHeight).coerceAtLeast(0).toFloat(),1f)
    }
  }
  fun label(c:Context,value:String,style:JSONObject,size:Double=16.0,fallback:Int=Color.BLACK)=TextView(c).apply{text=value;applyText(this,style,size,fallback)}
  private fun drawable(c:Context,name:String?):Drawable? {
    if(name==null||!name.matches(Regex("[a-z][a-z0-9_]{0,127}")))return null
    return try{val id=c.resources.getIdentifier(name,"drawable",c.packageName);if(id==0)null else c.getDrawable(id)}catch(_:Exception){null}
  }
  fun icon(c:Context,options:JSONObject,style:JSONObject):View? {
    val legacy=text(options,"icon")
    if(legacy!=null){
      val symbol=mapOf("info" to "ⓘ","success" to "✓","warning" to "⚠","error" to "✕")[legacy]?:return null
      return TextView(c).apply{text=symbol;textSize=number(style.opt("size"),32.0,1.0,512.0).toFloat();setTextColor(color(style.opt("tint"),Color.BLUE));gravity=Gravity.CENTER;importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO}
    }
    val d=options.optJSONObject("icon")?:style.optJSONObject("descriptor")?:return null
    val asset=when(text(d,"type")){"asset"->d;"sfSymbol"->d.optJSONObject("fallback")?:return null;else->return null}
    val image=drawable(c,text(asset,"android"))?:return null
    val size=dp(c,number(d.opt("size")?:style.opt("size"),32.0,1.0,512.0))
    return ImageView(c).apply{
      setImageDrawable(image.mutate())
      if(text(asset,"mode")!="original")setColorFilter(color(d.opt("tint")?:asset.opt("tint")?:style.opt("tint"),Color.BLUE))
      scaleType=ImageView.ScaleType.FIT_CENTER;alpha=number(style.opt("opacity"),1.0,max=1.0).toFloat()
      layoutParams=android.widget.LinearLayout.LayoutParams(size,size)
      importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
  }
  fun merge(a:JSONObject,b:JSONObject)=JSONObject(a.toString()).apply{b.keys().forEach{put(it,b.get(it))}}
  fun animationDuration(c:Context,style:JSONObject):Long {
    if(text(style,"reduceMotion")=="always"||text(style,"transition")=="none")return 0
    val enabled=if(Build.VERSION.SDK_INT>=26)android.animation.ValueAnimator.areAnimatorsEnabled() else try{Settings.Global.getFloat(c.contentResolver,Settings.Global.ANIMATOR_DURATION_SCALE,1f)>0}catch(_:Exception){true}
    return if(enabled)number(style.opt("duration"),180.0,max=2000.0).toLong()else 0
  }
  fun animate(view:View,style:JSONObject,bottom:Boolean=false,completion:()->Unit){
    val duration=animationDuration(view.context,style)
    if(duration==0L){completion();return}
    view.alpha=0f
    when(text(style,"transition")){"scale"->{view.scaleX=.94f;view.scaleY=.94f};"slide"->view.translationY=dp(view.context,if(bottom)16.0 else -16.0).toFloat()}
    view.animate().alpha(1f).scaleX(1f).scaleY(1f).translationY(0f).setDuration(duration).withEndAction{completion()}.start()
  }
  fun truncate(value:String,limit:Int):String{
    if(value.length<=limit)return value
    var end=limit.coerceAtLeast(0)
    if(end>0&&Character.isHighSurrogate(value[end-1])&&Character.isLowSurrogate(value[end]))end--
    return value.substring(0,end)
  }
}
