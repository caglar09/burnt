package expo.modules.burnt.overlay


enum class DialogIcon(val raw: String) {
  none("none"), info("info"), success("success"), warning("warning"), error("error")
}
enum class DialogPolicy(val raw: String) {
  enqueue("enqueue"), replace("replace"), reject("reject")
}
enum class DialogActionStyle(val raw: String) {
  `default`("default"), cancel("cancel"), destructive("destructive")
}
enum class DialogFieldType(val raw: String) {
  text("text"), textarea("textarea")
}

class DialogAction {
  var id: String = ""
  var title: String = ""
  var style: DialogActionStyle = DialogActionStyle.default
}
class DialogField {
  var id: String = ""
  var type: DialogFieldType = DialogFieldType.text
  var placeholder: String? = null
  var value: String = ""
  var required: Boolean = false
  var maxLength: Int? = null
}
class DialogOptions {
  var title: String = ""
  var message: String? = null
  var icon: DialogIcon = DialogIcon.none
  var fields: List<DialogField> = emptyList()
  var actions: List<DialogAction> = emptyList()
  var dismissOnBackdrop: Boolean = false
  var dismissOnBack: Boolean = true
  var queuePolicy: DialogPolicy = DialogPolicy.enqueue
}

internal fun decodeLegacyDialog(raw:Map<String,Any?>):DialogOptions {
  val result=DialogOptions()
  result.title=(raw["title"] as? String)?.takeIf{it.isNotBlank()}?:throw IllegalArgumentException("Invalid title")
  result.message=raw["message"] as? String
  result.icon=DialogIcon.values().firstOrNull{it.raw==raw["icon"]}?:DialogIcon.none
  result.queuePolicy=DialogPolicy.values().firstOrNull{it.raw==raw["queuePolicy"]}?:DialogPolicy.enqueue
  result.dismissOnBackdrop=raw["dismissOnBackdrop"] as? Boolean?:false
  result.dismissOnBack=raw["dismissOnBack"] as? Boolean?:true
  result.actions=(raw["actions"] as? List<*>?:emptyList<Any>()).map{
    val item=it as? Map<*,*>?:throw IllegalArgumentException("Invalid action")
    DialogAction().apply{
      id=(item["id"] as? String)?.takeIf{it.isNotBlank()}?:throw IllegalArgumentException("Invalid id")
      title=(item["title"] as? String)?.takeIf{it.isNotBlank()}?:throw IllegalArgumentException("Invalid action title")
      style=DialogActionStyle.values().firstOrNull{it.raw==item["style"]}?:DialogActionStyle.default
    }
  }
  require(result.actions.isNotEmpty()&&result.actions.map{it.id}.distinct().size==result.actions.size)
  result.fields=(raw["fields"] as? List<*>?:emptyList<Any>()).map{
    val item=it as? Map<*,*>?:throw IllegalArgumentException("Invalid field")
    DialogField().apply{
      id=(item["id"] as? String)?.takeIf{it.isNotBlank()}?:throw IllegalArgumentException("Invalid id")
      type=DialogFieldType.values().firstOrNull{it.raw==item["type"]}?:throw IllegalArgumentException("Invalid field type")
      placeholder=item["placeholder"] as? String;value=item["value"] as? String?:""
      required=item["required"] as? Boolean?:false
      maxLength=(item["maxLength"] as? Number)?.toInt()?.also{require(it>0)}
    }
  }
  require(result.fields.map{it.id}.distinct().size==result.fields.size)
  return result
}
