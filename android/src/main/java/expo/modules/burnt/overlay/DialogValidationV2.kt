package expo.modules.burnt.overlay

import org.json.JSONObject

internal object DialogValidationV2 {
  fun validID(v:Any?)=v is String&&v.matches(Regex("[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}"))&&v !in setOf("__proto__","constructor","prototype")
  fun validString(v:Any?,max:Int,nonblank:Boolean=false)=v is String&&v.length<=max&&(!nonblank||v.isNotBlank())
  private fun optionalBool(o:JSONObject,key:String)=!o.has(key)||o.opt(key) is Boolean
  fun valid(d:OverlayDescriptorV2):Boolean{
    val o=d.options
    for(key in listOf("title","message"))if(o.has(key)&&!o.isNull(key)&&!validString(o.opt(key),if(key=="title")2048 else 16384))return false
    if(!validString(o.opt("title"),2048,true)&&!validString(o.opt("message"),16384,true))return false
    val actions=o.optJSONArray("actions")?:return false
    if(actions.length() !in 1..16||!optionalBool(o,"dismissOnBack")||!optionalBool(o,"dismissOnBackdrop"))return false
    val appearances=d.theme.optJSONObject("actions")?.optJSONObject("appearances")?:return false
    val ids=mutableSetOf<String>()
    for(i in 0 until actions.length()){
      val a=actions.optJSONObject(i)?:return false
      if(!validID(a.opt("id"))||!ids.add(a.getString("id"))||!validString(a.opt("title"),2048,true))return false
      val role=a.optString("role","default");val appearance=a.optString("appearance",role)
      if(role !in setOf("default","cancel","destructive")||appearances.optJSONObject(appearance)==null||listOf("disabled","loading","validatesFields").any{!optionalBool(a,it)})return false
    }
    if(o.has("fields")&&o.optJSONArray("fields")==null)return false
    val fields=o.optJSONArray("fields")?:return true
    if(fields.length()>16)return false
    ids.clear()
    for(i in 0 until fields.length()){
      val field=fields.optJSONObject(i)?:return false
      if(!validID(field.opt("id"))||!ids.add(field.getString("id"))||field.optString("type") !in setOf("text","textarea")||!optionalBool(field,"required"))return false
      if(field.has("value")&&!validString(field.opt("value"),16384))return false
      if(field.has("maxLength")){
        val n=(field.opt("maxLength") as? Number)?.toDouble()?:return false
        if(n !in 1.0..16384.0||n%1!=0.0)return false
      }
    }
    return true
  }
}
