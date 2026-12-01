package expo.modules.burnt.overlay

// Pure state machine; effects run on UI thread after state changes.
internal class OverlayLaneV2(val kind: Kind) {
  enum class Kind { dialog, toast }
  data class Request(
    val id: String, val instanceId: String, val enqueuedAt: Double,
    val duration: Double, val sequence: Int = 0, val shown: Boolean = false,
    val deadline: Double? = null
  )
  sealed class Effect {
    data class Present(val request: Request): Effect()
    data class Remove(val request: Request): Effect()
    data class Event(val request: Request, val payload: Map<String, Any>): Effect()
  }
  data class Admission(val error: String?, val effects: List<Effect>)
  var active: Request? = null
    private set
  private val queue = mutableListOf<Request>()
  val pending: List<Request> get() = queue.toList()
  val isEmpty get() = active == null && queue.isEmpty()
  private val limit get() = if (kind == Kind.dialog) 16 else 8

  private fun event(request: Request, state: String, extra: Map<String, Any> = emptyMap()): Effect.Event {
    val value = request.copy(sequence = request.sequence + 1)
    return Effect.Event(value, mapOf("id" to value.id, "instanceId" to value.instanceId, "sequence" to value.sequence, "state" to state) + extra)
  }
  private fun terminal(request: Request, reason: String, remove: Boolean, result: Map<String, Any>? = null, code: String? = null): List<Effect> {
    val extra = mutableMapOf<String, Any>("reason" to reason)
    if (code != null) extra["code"] = code
    else if (kind == Kind.dialog) extra["result"] = result ?: mapOf("status" to "dismissed", "reason" to reason)
    return (if (remove) listOf(Effect.Remove(request)) else emptyList()) + event(request, if (code == null) "hidden" else "failed", extra)
  }
  private fun pump(): List<Effect> {
    if (active != null || queue.isEmpty()) return emptyList()
    val next = queue.removeAt(0)
    active = next
    return listOf(Effect.Present(next))
  }
  fun admit(request: Request, policy: String = "enqueue"): Admission {
    if (active?.instanceId == request.instanceId || queue.any { it.instanceId == request.instanceId })
      return Admission("ERR_INVALID_OPTIONS", emptyList())
    if (kind == Kind.dialog && policy !in setOf("enqueue","replace","reject"))
      return Admission("ERR_INVALID_OPTIONS", emptyList())
    if (kind == Kind.dialog && (queue.any { it.id == request.id } || (active?.id == request.id && policy != "replace")))
      return Admission("ERR_DIALOG_ACTIVE", emptyList())
    if (kind == Kind.dialog && policy == "reject" && active != null)
      return Admission("ERR_DIALOG_ACTIVE", emptyList())
    if (kind == Kind.toast) {
      val index = queue.indexOfFirst { it.id == request.id }
      if (index >= 0) {
        val old = queue[index]; queue[index] = request
        return Admission(null, terminal(old, "replaced", false))
      }
    }
    val old = active
    if (old != null && ((kind == Kind.dialog && policy == "replace") || (kind == Kind.toast && old.id == request.id))) {
      active = request
      return Admission(null, terminal(old, "replaced", true) + Effect.Present(request))
    }
    if (active != null && queue.size >= limit) return Admission("ERR_QUEUE_FULL", emptyList())
    queue.add(request)
    return Admission(null, pump())
  }
  fun markShown(instanceId: String, now: Double): List<Effect> {
    val current = active ?: return emptyList()
    if (current.instanceId != instanceId || current.shown) return emptyList()
    val shown = current.copy(shown = true, deadline = if (kind == Kind.toast && current.duration > 0) now + current.duration else null)
    val effect = event(shown,"shown")
    active = effect.request
    return listOf(effect)
  }
  fun finish(instanceId: String, reason: String, result: Map<String, Any>? = null, code: String? = null): List<Effect> {
    val old = active ?: return emptyList()
    if (old.instanceId != instanceId) return emptyList()
    active = null
    return terminal(old,reason,true,result,code) + pump()
  }
  fun dismiss(id: String, instanceId: String?, reason: String = "programmatic"): List<Effect> {
    fun matches(r: Request) = r.id == id && (instanceId == null || r.instanceId == instanceId)
    val current = active
    if (current != null && matches(current)) return finish(current.instanceId,reason)
    val index = queue.indexOfFirst { matches(it) }
    return if (index >= 0) terminal(queue.removeAt(index),reason,false) else emptyList()
  }
  fun drain(reason: String): List<Effect> {
    val old = active
    val queued = queue.toList()
    active = null; queue.clear()
    return (old?.let { terminal(it,reason,true) } ?: emptyList()) + queued.flatMap { terminal(it,reason,false) }
  }
  fun updateDuration(id: String, instanceId: String?, duration: Double?, now: Double): Request? {
    if (kind != Kind.toast) return null
    fun matches(r: Request) = r.id == id && (instanceId == null || r.instanceId == instanceId)
    val current = active
    if (current != null && matches(current)) {
      if (duration == null) return current
      val updated = current.copy(duration=duration,deadline=if(current.shown && duration>0) now+duration else null)
      active = updated; return updated
    }
    val index = queue.indexOfFirst { matches(it) }
    if (index < 0) return null
    if (duration != null) queue[index] = queue[index].copy(duration=duration)
    return queue[index]
  }
  fun tick(now: Double): List<Effect> {
    if (kind != Kind.toast) return emptyList()
    val expired = queue.filter { it.duration > 0 && now-it.enqueuedAt >= 5 }
    queue.removeAll(expired.toSet())
    val effects = expired.flatMap { terminal(it,"expired",false) }.toMutableList()
    val current = active
    if (current != null && current.deadline?.let { now>=it } == true) effects.addAll(finish(current.instanceId,"timeout"))
    return effects
  }
  val nextDeadline: Double? get() = if (kind != Kind.toast) null else
    (listOfNotNull(active?.deadline) + queue.filter { it.duration>0 }.map { it.enqueuedAt+5 }).minOrNull()
}
