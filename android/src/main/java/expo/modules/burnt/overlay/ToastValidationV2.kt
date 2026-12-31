package expo.modules.burnt.overlay

import org.json.JSONObject

internal object ToastValidationV2 {
  private val keys=setOf("title","message","duration","icon","haptic","testID","testIDs","accessibilityLabel")
  private fun duration(v:Any?)=(v as? Number)?.toDouble()?.let{it.isFinite()&&it in 0.0..60.0}==true
  private fun bundled(v:Any?)=v is String&&v.matches(Regex("[A-Za-z0-9_][A-Za-z0-9_. -]{0,127}"))&&!v.contains("..")
  private fun validIcon(value:Any?,assetOnly:Boolean=false):Boolean{
    val v=value as? JSONObject?:return false
    val type=v.opt("type") as? String?:return false
    val allowed=when(type){
      "none"->return !assetOnly&&v.length()==1
      "asset"->{
        if(!v.has("ios")&&!v.has("android"))return false
        if(v.has("ios")&&!bundled(v.opt("ios")))return false
        if(v.has("android")&&(v.opt("android") as? String)?.matches(Regex("[a-z][a-z0-9_]{0,127}"))!=true)return false
        if(v.has("mode")&&v.opt("mode") !in setOf("template","original"))return false
        setOf("type","ios","android","tint","size","mode")
      }
      "sfSymbol"->{
        if(assetOnly||!bundled(v.opt("name")))return false
        if(v.has("fallback")&&!validIcon(v.opt("fallback"),true))return false
        setOf("type","name","tint","size","fallback")
      }
      else->return false
    }
    if(v.keys().asSequence().any{it !in allowed})return false
    if(v.has("tint")&&(v.opt("tint") as? String)?.matches(Regex("#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?"))!=true)return false
    if(v.has("size")&&(v.opt("size") as? Number)?.toDouble()?.let{it.isFinite()&&it in 1.0..512.0}!=true)return false
    return true
  }
  fun validPatch(patch:JSONObject):Boolean{
    if(patch.length()==0||patch.keys().asSequence().any{it !in keys})return false
    return patch.keys().asSequence().all{k->
      val v=patch.opt(k)
      when(k){
        "title"->DialogValidationV2.validString(v,2048,true)
        "message"->DialogValidationV2.validString(v,16384)
        "duration"->duration(v)
        "icon"->validIcon(v)
        "haptic"->v in setOf("none","success","warning","error")
        "testIDs"->v is JSONObject&&v.keys().asSequence().all{it in setOf("title","message","icon","content")&&DialogValidationV2.validString(v.opt(it),256,true)}
        "testID"->DialogValidationV2.validString(v,256,true)
        "accessibilityLabel"->DialogValidationV2.validString(v,2048)
        else->false
      }
    }
  }
  fun valid(d:OverlayDescriptorV2):Boolean{
    val o=d.options
    if(!DialogValidationV2.validString(o.opt("title"),2048,true)||!duration(o.opt("duration")))return false
    if(o.has("layout")&&o.opt("layout") !in setOf("pill","banner"))return false
    val patch=JSONObject()
    o.keys().forEach{if(it in keys)patch.put(it,o.get(it))}
    return validPatch(patch)
  }
}
