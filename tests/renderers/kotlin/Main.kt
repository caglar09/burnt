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
}
