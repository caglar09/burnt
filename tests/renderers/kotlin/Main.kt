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
}
