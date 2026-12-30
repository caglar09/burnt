package expo.modules.burnt.overlay
import java.io.File
import org.json.JSONObject
import org.json.JSONArray

fun main(args:Array<String>){
  val d=OverlayDescriptorV2.decode(File(args[0],"v2-dialog.json").readText())
  check(DialogValidationV2.valid(d))
  fun patch(key:String,value:Any)=d.copy(options=JSONObject(d.options.toString()).put(key,value))
  check(!DialogValidationV2.valid(patch("actions",JSONArray())))
  check(!DialogValidationV2.valid(patch("message"," ")))
  check(!DialogValidationV2.valid(patch("fields",JSONArray("[{\"id\":\"x\",\"type\":\"text\",\"maxLength\":0}]"))))
  check(!DialogValidationV2.valid(patch("actions",JSONArray("[{\"id\":\"x\",\"title\":\"OK\",\"appearance\":\"unknown\"}]"))))
  check(!DialogValidationV2.valid(patch("actions",JSONArray("[{\"id\":\"x\",\"title\":\"OK\"},{\"id\":\"x\",\"title\":\"Again\"}]"))))
  println("Kotlin dialog admission tests passed")
  val toast=OverlayDescriptorV2.decode(File(args[0],"v2-toast.json").readText())
  check(ToastValidationV2.valid(toast))
  check(ToastValidationV2.validPatch(JSONObject("""{"duration":0,"icon":{"type":"none"},"haptic":"warning","testID":"updated"}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"duration":61}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"duration":true}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"title":" "}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"layout":"pill"}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"icon":{"type":"asset","ios":"https://example.com/a"}}""")))
  check(!ToastValidationV2.validPatch(JSONObject("""{"icon":{"type":"sfSymbol","name":"checkmark","fallback":{"type":"none"}}}""")))
  println("Kotlin toast admission/patch tests passed")
  fun viewport(cap:Int,fixed:Int,body:Int,height:Int,viewport:Int,fallback:Boolean){
    check(DialogViewportV2.resolve(cap,fixed,body,44)==DialogViewportV2(height,viewport,fallback))
  }
  viewport(600,150,40,190,40,false)
  viewport(600,150,1200,600,450,false)
  viewport(300,150,1200,300,150,false)
  viewport(180,150,1200,180,1200,true)
  viewport(180,200,0,180,0,true)
  viewport(180,150,20,170,20,false)
  viewport(200,156,1000,200,44,false)
  viewport(200,157,1000,200,1000,true)
  viewport(600,150,0,150,0,false)
  for(cap in 1..900){
    val r=DialogViewportV2.resolve(cap,150,1200,44)
    check(r.height<=cap)
    if(!r.wholeCardScroll)check(150+r.bodyHeight<=r.height&&r.bodyHeight>=44)
    else check(r.bodyHeight==1200)
  }
  println("Kotlin pinned chrome viewport policy passed (9 cases + 900 height sweep)")
}
