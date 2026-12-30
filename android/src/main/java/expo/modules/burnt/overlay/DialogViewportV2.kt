package expo.modules.burnt.overlay

internal data class DialogViewportV2(val height:Int,val bodyHeight:Int,val wholeCardScroll:Boolean) {
  companion object {
    fun resolve(cap:Int,fixed:Int,body:Int,minimumBody:Int):DialogViewportV2 {
      val available=cap.coerceAtLeast(1)
      val chrome=fixed.coerceAtLeast(0)
      val content=body.coerceAtLeast(0)
      val remaining=(available-chrome).coerceAtLeast(0)
      val fallback=chrome>available || (content>0 && remaining<minOf(content,minimumBody))
      val height=minOf(available.toLong(),(chrome.toLong()+content).coerceAtLeast(1)).toInt()
      return DialogViewportV2(height,if(fallback)content else minOf(content,remaining),fallback)
    }
  }
}
