package expo.modules.burnt.overlay

import org.json.JSONArray
import org.json.JSONObject

// Transport boundary only; deliberately not connected to the legacy renderer.
internal data class OverlayDescriptorV2(
  val kind: Kind,
  val id: String,
  val instanceId: String,
  val options: JSONObject,
  val theme: JSONObject,
) {
  enum class Kind { dialog, toast }
  companion object {
    private val forbidden = setOf("__proto__", "constructor", "prototype")
    private val idPattern = Regex("^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$")
    private val keys = setOf("schemaVersion", "kind", "id", "instanceId", "options", "theme")
    private fun validID(value: String) = value !in forbidden && idPattern.matches(value)
    fun decode(json: String): OverlayDescriptorV2 {
      require(json.toByteArray(Charsets.UTF_8).size <= 262144) { "Invalid overlay schema" }
      val root = JSONObject(json)
      require(root.keys().asSequence().toSet() == keys && (root.opt("schemaVersion") as? Number)?.toDouble() == 2.0 && safeJSON(root, 0)) { "Invalid overlay schema" }
      val rawKind = root.opt("kind") as? String ?: throw IllegalArgumentException("Invalid overlay schema")
      val kind = Kind.values().firstOrNull { it.name == rawKind } ?: throw IllegalArgumentException("Invalid overlay schema")
      val id = root.opt("id") as? String ?: throw IllegalArgumentException("Invalid overlay schema")
      val instanceId = root.opt("instanceId") as? String ?: throw IllegalArgumentException("Invalid overlay schema")
      require(validID(id) && validID(instanceId)) { "Invalid overlay schema" }
      return OverlayDescriptorV2(kind, id, instanceId, root.getJSONObject("options"), root.getJSONObject("theme"))
    }
    private fun safeJSON(value: Any?, depth: Int): Boolean {
      if (depth > 16) return false
      return when (value) {
        is JSONObject -> value.length() <= 128 && value.keys().asSequence().all { it !in forbidden && safeJSON(value.opt(it), depth + 1) }
        is JSONArray -> value.length() <= 128 && (0 until value.length()).all { safeJSON(value.opt(it), depth + 1) }
        is Number -> value.toDouble().isFinite()
        is String, is Boolean -> true
        else -> value == JSONObject.NULL
      }
    }
  }
}
