package expo.modules.burnt.overlay

// Pure state machine; effects run on UI thread after state changes.
internal class OverlayLaneV2(val kind: Kind) {
  enum class Kind { dialog, toast }
  data class Request(
    val id: String, val instanceId: String, val enqueuedAt: Double,
    val duration: Double, val sequence: Int = 0, val shown: Boolean = false,
    val deadline: Double? = null,
    val resumeOnBackground: Boolean = false,
    val suspendedAt: Double? = null,
    val remaining: Double? = null,
    val resuming: Boolean = false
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
  var backgrounded = false
    private set
  // Longer than one default toast (5s + entrance), so a queued one still gets its turn.
  private val toastQueueTtl = 15.0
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
    if (backgrounded || active != null || queue.isEmpty()) return emptyList()
    val next = queue.removeAt(0)
    active = next
    return listOf(Effect.Present(next))
  }
  fun admit(request: Request, policy: String = "enqueue"): Admission {
    if (backgrounded) return Admission("ERR_HOST_UNAVAILABLE", emptyList())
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
    if (backgrounded || current.instanceId != instanceId || (current.shown && !current.resuming)) return emptyList()
    val shown = current.copy(shown = true, resuming = false, suspendedAt = null, remaining = null,
      deadline = if (kind == Kind.toast && current.duration > 0) now + (current.remaining ?: current.duration) else null)
    val effect = event(shown,if(current.resuming) "resumed" else "shown")
    active = effect.request
    return listOf(effect)
  }
  fun finish(instanceId: String, reason: String, result: Map<String, Any>? = null, code: String? = null): List<Effect> {
    val old = active ?: return emptyList()
    if (old.instanceId != instanceId) return emptyList()
    active = null
    return terminal(old,reason,old.suspendedAt==null,result,code) + pump()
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
    active = null; queue.clear(); backgrounded = false
    return (old?.let { terminal(it,reason,it.suspendedAt==null) } ?: emptyList()) + queued.flatMap { terminal(it,reason,false) }
  }
  fun updateDuration(id: String, instanceId: String?, duration: Double?, now: Double): Request? {
    if (kind != Kind.toast) return null
    fun matches(r: Request) = r.id == id && (instanceId == null || r.instanceId == instanceId)
    val current = active
    if (current != null && matches(current)) {
      if (duration == null) return current
      val paused = current.suspendedAt!=null || current.resuming
      val updated = current.copy(duration=duration,deadline=if(!paused && current.shown && duration>0) now+duration else null, remaining=if(paused && duration>0)duration else null)
      active = updated; return updated
    }
    val index = queue.indexOfFirst { matches(it) }
    if (index < 0) return null
    if (duration != null) queue[index] = queue[index].copy(duration=duration)
    return queue[index]
  }
  fun suspend(now: Double): List<Effect> {
    if(backgrounded)return emptyList()
    backgrounded=true
    val effects=mutableListOf<Effect>()
    val current=active
    if(current!=null){
      if(current.resumeOnBackground&&current.shown&&(current.deadline?.let{it>now}?:true)){
        val suspended=current.copy(remaining=current.deadline?.let{(it-now).coerceAtLeast(0.0)}?:current.remaining,deadline=null,suspendedAt=now,resuming=false)
        effects.add(Effect.Remove(current))
        if(current.resuming)active=suspended else {
          val event=event(suspended,"suspended",mapOf("reason" to "lifecycle"));active=event.request;effects.add(event)
        }
      }else{
        active=null
        effects.addAll(terminal(current,if(current.deadline?.let{it<=now}==true)"timeout" else "lifecycle",true))
      }
    }
    val dropped=queue.filter{!it.resumeOnBackground}
    val kept=queue.filter{it.resumeOnBackground}.map{it.copy(suspendedAt=now)}
    queue.clear();queue.addAll(kept)
    effects.addAll(dropped.flatMap{terminal(it,"lifecycle",false)})
    return effects
  }
  fun resume(now: Double): List<Effect>{
    if(!backgrounded)return emptyList()
    val effects=tick(now).toMutableList()
    backgrounded=false
    for(i in queue.indices)queue[i]=queue[i].copy(suspendedAt=null)
    val current=active
    if(current?.suspendedAt!=null){
      val next=current.copy(suspendedAt=null,resuming=true)
      active=next;effects.add(Effect.Present(next))
    }else effects.addAll(pump())
    return effects
  }
  fun tick(now: Double): List<Effect> {
    val expired=queue.filter{(kind==Kind.toast&&it.duration>0&&now-it.enqueuedAt>=toastQueueTtl)||(it.suspendedAt?.let{at->now-at>=300}==true)}
    queue.removeAll(expired.toSet())
    val effects=expired.flatMap{terminal(it,"expired",false)}.toMutableList()
    val current=active
    if(current!=null){
      if(current.suspendedAt?.let{now-it>=300}==true)effects.addAll(finish(current.instanceId,"expired"))
      else if(current.deadline?.let{now>=it}==true)effects.addAll(finish(current.instanceId,"timeout"))
    }
    return effects
  }
  val nextDeadline:Double? get(){
    val ages=(listOfNotNull(active?.suspendedAt)+queue.mapNotNull{it.suspendedAt}).map{it+300}
    val ttl=if(kind==Kind.toast)queue.filter{it.duration>0}.map{it.enqueuedAt+toastQueueTtl}else emptyList()
    return (listOfNotNull(active?.deadline)+ages+ttl).minOrNull()
  }
}
