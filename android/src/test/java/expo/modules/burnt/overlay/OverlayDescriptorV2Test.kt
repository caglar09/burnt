package expo.modules.burnt.overlay

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class OverlayDescriptorV2Test {
  @Test fun sharedFixturesAndVersionGuard() {
    for (kind in listOf("dialog", "toast")) {
      val json = requireNotNull(javaClass.classLoader?.getResourceAsStream("v2-$kind.json"))
        .bufferedReader().use { it.readText() }
      val payload = OverlayDescriptorV2.decode(json)
      assertEquals(kind, payload.kind.name)
      assertEquals("fixture-$kind", payload.id)
      assertEquals(if (kind == "dialog") "instance-1" else "instance-2", payload.instanceId)
      assertTrue(payload.options.length() > 0 && payload.theme.length() > 0)
      val bad = JSONObject(json).put("schemaVersion", 3)
      try {
        OverlayDescriptorV2.decode(bad.toString())
        fail("Wrong schema accepted")
      } catch (_: IllegalArgumentException) {}
      try {
        OverlayDescriptorV2.decode(json + " extra")
        fail("Trailing input accepted")
      } catch (_: IllegalArgumentException) {}
    }
  }
}
