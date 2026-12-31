package expo.modules.burnt.overlay

import android.app.Activity
import android.app.Dialog
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.BaseInputConnection
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject

internal class CustomDialogV2(private val activity:Activity,private val d:OverlayDescriptorV2,private val finish:(String,Map<String,Any>?)->Unit) {
  private val s=OverlayStyleV2
  private val surface=s.group(d.theme,"surface")
  private val layout=s.group(d.theme,"layout")
  private val typography=s.group(d.theme,"typography")
  private val fieldsStyle=s.group(d.theme,"fields")
  private val actionsStyle=s.group(d.theme,"actions")
  private val fields=mutableListOf<Pair<JSONObject,EditText>>()
  private var finished=false
  val dialog=Dialog(activity)
  private val card=LinearLayout(activity)
  private val fieldErrors=mutableMapOf<EditText,TextView>()
  private val body=LinearLayout(activity).apply{orientation=LinearLayout.VERTICAL}
  private val headerRegion=LinearLayout(activity).apply{orientation=LinearLayout.VERTICAL}
  private val buttons=LinearLayout(activity)
  private val bodyScroll=ScrollView(activity).apply{
    isFillViewport=false;isVerticalScrollBarEnabled=true
    addView(body,FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT))
  }
  private var wholeCardScroll=false
  private val scroll=object:ScrollView(activity){
    override fun onMeasure(widthMeasureSpec:Int,heightMeasureSpec:Int){
      val mode=View.MeasureSpec.getMode(heightMeasureSpec)
      val available=View.MeasureSpec.getSize(heightMeasureSpec).coerceAtLeast(1)
      val cap=if(mode==View.MeasureSpec.UNSPECIFIED)Int.MAX_VALUE/4 else
        s.width(activity,surface.opt("maxHeight"),available,available/activity.resources.displayMetrics.density.toDouble())
      val inner=(View.MeasureSpec.getSize(widthMeasureSpec)-card.paddingLeft-card.paddingRight).coerceAtLeast(1)
      configureActions(inner)
      val widthSpec=View.MeasureSpec.makeMeasureSpec(inner,View.MeasureSpec.EXACTLY)
      val unbounded=View.MeasureSpec.makeMeasureSpec(0,View.MeasureSpec.UNSPECIFIED)
      fun natural(view:View):Int{
        view.measure(widthSpec,unbounded)
        val p=view.layoutParams as? LinearLayout.LayoutParams
        return view.measuredHeight+(p?.topMargin?:0)+(p?.bottomMargin?:0)
      }
      var fixed=card.paddingTop+card.paddingBottom
      for(i in 0 until card.childCount){
        val child=card.getChildAt(i)
        if(child.visibility==View.GONE)continue
        if(child===bodyScroll){
          val p=child.layoutParams as LinearLayout.LayoutParams
          fixed+=p.topMargin+p.bottomMargin
        }else fixed+=natural(child)
      }
      val hasBody=bodyScroll.parent===card
      if(hasBody)body.measure(widthSpec,unbounded)
      val result=DialogViewportV2.resolve(cap,fixed,if(hasBody)body.measuredHeight else 0,dp(44.0))
      val changed=wholeCardScroll!=result.wholeCardScroll
      val oldOffset=if(wholeCardScroll)scrollY else bodyScroll.scrollY
      wholeCardScroll=result.wholeCardScroll
      if(hasBody){
        val p=bodyScroll.layoutParams as LinearLayout.LayoutParams
        if(p.height!=result.bodyHeight){p.height=result.bodyHeight;bodyScroll.forceLayout()}
      }
      isVerticalScrollBarEnabled=wholeCardScroll
      bodyScroll.isVerticalScrollBarEnabled=!wholeCardScroll
      super.onMeasure(widthMeasureSpec,View.MeasureSpec.makeMeasureSpec(result.height,View.MeasureSpec.EXACTLY))
      if(changed)post{
        if(finished||wholeCardScroll!=result.wholeCardScroll)return@post
        if(wholeCardScroll){
          bodyScroll.scrollTo(0,0);scrollTo(0,(bodyScroll.top+oldOffset).coerceAtLeast(0))
        }else{
          scrollTo(0,0);bodyScroll.scrollTo(0,(oldOffset-bodyScroll.top).coerceAtLeast(0))
        }
        fields.firstOrNull{it.second.hasFocus()}?.second?.let{reveal(it)}
      }
    }
  }.apply{isFillViewport=false;isVerticalScrollBarEnabled=false}
  private fun configureActions(inner:Int){
    val count=buttons.childCount
    if(count==0)return
    val gap=dp(s.number(actionsStyle.opt("gap"),8.0,max=512.0))
    val mode=s.text(actionsStyle,"layout")?:"auto"
    val fits=(inner-gap*(count-1))/count>=dp(112.0)&&activity.resources.configuration.fontScale<1.5f
    val row=mode!="column"&&fits&&(mode=="row"||count<=2)
    val orientation=if(row)LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
    if(buttons.orientation==orientation)return
    buttons.orientation=orientation
    for(i in 0 until count){
      val child=buttons.getChildAt(i)
      val p=child.layoutParams as LinearLayout.LayoutParams
      p.width=if(row)0 else ViewGroup.LayoutParams.MATCH_PARENT
      p.weight=if(row)1f else 0f
      p.marginStart=if(row&&i>0)gap else 0
      p.topMargin=if(!row&&i>0)gap else 0
      child.forceLayout()
    }
    buttons.forceLayout()
  }
  private fun dp(n:Double)=s.dp(activity,n)
  private fun group(value:JSONObject,key:String)=s.group(value,key)
  private fun values(key:String):List<JSONObject>{val a=d.options.optJSONArray(key)?:return emptyList();return (0 until a.length()).mapNotNull{a.optJSONObject(it)}}
  private fun append(parent:LinearLayout,view:View,gap:Int=dp(s.number(layout.opt("spacing"),12.0,max=512.0)),width:Int=ViewGroup.LayoutParams.MATCH_PARENT){
    val existing=view.layoutParams
    val p=if(existing is LinearLayout.LayoutParams) existing else LinearLayout.LayoutParams(width,ViewGroup.LayoutParams.WRAP_CONTENT)
    p.bottomMargin=gap;parent.addView(view,p)
  }
  private fun identify(view:View,options:JSONObject){
    OverlayAccessibilityV2.assign(view,s.text(options,"testID"))
    s.text(options,"accessibilityLabel")?.let{view.contentDescription=it}
  }
  fun show():Dialog {
    scroll.background=s.shape(activity,surface)
    scroll.clipToOutline=true
    card.orientation=LinearLayout.VERTICAL;s.padding(card,surface.opt("padding"),20.0)
    val access=group(d.theme,"accessibility")
    OverlayAccessibilityV2.assign(card,s.text(d.options,"testID")?:s.text(access,"identifier"))
    OverlayAccessibilityV2.assign(scroll,OverlayAccessibilityV2.element(d.options,"scrollContainer"))
    OverlayAccessibilityV2.assign(body,OverlayAccessibilityV2.element(d.options,"content"))
    card.contentDescription=s.text(d.options,"accessibilityLabel")?:s.text(access,"label")
    val header=LinearLayout(activity).apply{orientation=LinearLayout.VERTICAL}
    val texts=LinearLayout(activity).apply{orientation=LinearLayout.VERTICAL}
    val headerStyle=group(d.theme,"header")
    for(key in listOf("title")){
      val value=s.text(d.options,key)?.takeIf{it.isNotBlank()}?:continue
      val style=group(typography,key)
      val label=s.label(activity,value,style,if(key=="title")20.0 else 16.0)
      if(key=="title"&&Build.VERSION.SDK_INT>=28)label.isAccessibilityHeading=true
      OverlayAccessibilityV2.assign(label,OverlayAccessibilityV2.element(d.options,key))
      append(texts,label,0)
    }
    val iconStyle=group(d.theme,"icon")
    val icon=s.icon(activity,d.options,iconStyle)
    if(icon!=null)OverlayAccessibilityV2.assign(icon,OverlayAccessibilityV2.element(d.options,"icon"))
    val variant=s.text(layout,"variant");val placement=s.text(iconStyle,"placement")
    if(icon!=null&&(variant=="watermark"||placement=="watermark")){
      val frame=FrameLayout(activity)
      OverlayAccessibilityV2.assign(frame,OverlayAccessibilityV2.element(d.options,"watermark"))
      val n=dp(s.number(iconStyle.opt("size"),32.0,1.0,512.0))
      frame.addView(icon,FrameLayout.LayoutParams(n,n,Gravity.CENTER))
      frame.addView(texts,FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT))
      append(header,frame,0)
    }else if(icon!=null&&(variant=="leading"||placement=="leading")){
      header.orientation=LinearLayout.HORIZONTAL;header.gravity=Gravity.CENTER_VERTICAL
      val n=dp(s.number(iconStyle.opt("size"),32.0,1.0,512.0))
      header.addView(icon,LinearLayout.LayoutParams(n,n).apply{marginEnd=dp(8.0)})
      header.addView(texts,LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f))
    }else{
      if(icon!=null){
        val n=dp(s.number(iconStyle.opt("size"),32.0,1.0,512.0))
        header.addView(icon,LinearLayout.LayoutParams(n,n).apply{gravity=Gravity.CENTER_HORIZONTAL;bottomMargin=dp(8.0)})
      }
      if(texts.childCount>0)append(header,texts,0)
    }
    if(header.childCount>0){
      val separator=group(headerStyle,"separator")
      append(headerRegion,header,if(separator.optBoolean("visible"))dp(s.number(layout.opt("spacing"),12.0,max=512.0)) else 0)
      if(separator.optBoolean("visible"))append(headerRegion,View(activity).apply{
        OverlayAccessibilityV2.assign(this,OverlayAccessibilityV2.element(d.options,"separator"))
        setBackgroundColor(s.color(separator.opt("color"),Color.LTGRAY))
        layoutParams=LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,dp(s.number(separator.opt("width"),1.0,max=32.0)))
      },0)
      append(card,headerRegion)
    }
    s.text(d.options,"message")?.takeIf{it.isNotBlank()}?.let{append(body,s.label(activity,it,group(typography,"message"),16.0).apply{OverlayAccessibilityV2.assign(this,OverlayAccessibilityV2.element(d.options,"message"))})}
    for(f in values("fields")){
      s.text(f,"label")?.let{append(body,s.label(activity,it,group(typography,"field")).apply{OverlayAccessibilityV2.assign(this,OverlayAccessibilityV2.element(f,"label"))})}
      val multiline=s.text(f,"type")=="textarea"
      val input=EditText(activity)
      val keyboard=when(s.text(f,"keyboardType")){
        "email-address"->InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        "numeric"->InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_SIGNED
        "decimal-pad"->InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
        "phone-pad"->InputType.TYPE_CLASS_PHONE
        "url"->InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        else->InputType.TYPE_CLASS_TEXT
      }
      val caps=when(s.text(f,"autoCapitalize")){"none"->0;"words"->InputType.TYPE_TEXT_FLAG_CAP_WORDS;"characters"->InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS;else->InputType.TYPE_TEXT_FLAG_CAP_SENTENCES}
      input.inputType=if((keyboard and InputType.TYPE_MASK_CLASS)==InputType.TYPE_CLASS_TEXT)keyboard or caps or (if(multiline)InputType.TYPE_TEXT_FLAG_MULTI_LINE else 0) else keyboard
      input.setSingleLine(!multiline)
      val minimum=s.number(fieldsStyle.opt(if(multiline)"textareaHeight" else "minHeight"),if(multiline)112.0 else 48.0,48.0,4096.0)
      input.minHeight=dp(minimum)
      if(multiline){
        input.layoutParams=LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,dp(minimum))
        input.isVerticalScrollBarEnabled=true
        // Let a textarea consume vertical gestures only while it can scroll.
        var previousY=0f
        input.setOnTouchListener { v,event ->
          when(event.actionMasked){
            android.view.MotionEvent.ACTION_DOWN -> {
              previousY=event.y
              v.parent?.requestDisallowInterceptTouchEvent(v.canScrollVertically(-1)||v.canScrollVertically(1))
            }
            android.view.MotionEvent.ACTION_MOVE -> {
              val dy=event.y-previousY
              if(dy!=0f)v.parent?.requestDisallowInterceptTouchEvent(v.canScrollVertically(if(dy>0f)-1 else 1))
              previousY=event.y
            }
            android.view.MotionEvent.ACTION_UP,android.view.MotionEvent.ACTION_CANCEL -> v.parent?.requestDisallowInterceptTouchEvent(false)
          };false
        }
      }
      input.background=s.shape(activity,fieldsStyle);s.padding(input,fieldsStyle.opt("padding"))
      s.applyText(input,group(typography,"field"))
      if(multiline)input.gravity=Gravity.TOP or Gravity.START
      input.hint=s.text(f,"placeholder");input.setHintTextColor(s.color(group(typography,"placeholder").opt("color"),Color.GRAY))
      identify(input,f)
      if(input.contentDescription==null)input.contentDescription=s.text(f,"label")?:s.text(f,"placeholder")
      val max=(f.opt("maxLength") as? Number)?.toInt()?.coerceIn(1,16384)?:16384
      input.setText(s.truncate(s.text(f,"value")?:"",max))
      input.addTextChangedListener(object:TextWatcher{
        private var changing=false
        override fun beforeTextChanged(v:CharSequence?,start:Int,count:Int,after:Int){}
        override fun onTextChanged(v:CharSequence?,start:Int,before:Int,count:Int){}
        override fun afterTextChanged(v:Editable?){
          if(v==null||changing||BaseInputConnection.getComposingSpanStart(v)>=0||v.length<=max)return
          changing=true;val clipped=s.truncate(v.toString(),max);v.replace(0,v.length,clipped);changing=false
        }
      })
      val error=s.label(activity,"",group(typography,"error"),14.0,Color.RED).apply{visibility=View.GONE;accessibilityLiveRegion=View.ACCESSIBILITY_LIVE_REGION_POLITE}
      OverlayAccessibilityV2.assign(error,OverlayAccessibilityV2.element(f,"error"))
      fieldErrors[input]=error;append(body,error)
      fields.add(f to input);append(body,input)
      input.setOnFocusChangeListener { _,focused -> if(focused)input.post{reveal(input)} }
    }
    if(body.childCount>0){
      (body.getChildAt(body.childCount-1).layoutParams as LinearLayout.LayoutParams).bottomMargin=0
      append(card,bodyScroll)
    }
    val actions=values("actions")
    val available=activity.resources.displayMetrics.widthPixels-dp(32.0)
    val width=minOf(s.width(activity,surface.opt("width"),available.coerceAtLeast(1),360.0),s.width(activity,surface.opt("maxWidth"),available.coerceAtLeast(1),440.0))
    val mode=s.text(actionsStyle,"layout")?:"auto"
    val fits=(width-card.paddingLeft-card.paddingRight-dp(s.number(actionsStyle.opt("gap"),8.0))*((actions.size-1).coerceAtLeast(0)))/actions.size.coerceAtLeast(1)>=dp(112.0)&&activity.resources.configuration.fontScale<1.5f
    val row=mode!="column"&&fits&&(mode=="row"||actions.size<=2)
    buttons.orientation=if(row)LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
    val appearances=group(actionsStyle,"appearances")
    actions.forEachIndexed{index,a->
      val appearance=group(appearances,s.text(a,"appearance")?:s.text(a,"role")?:"default")
      val style=s.merge(group(typography,"action"),group(appearance,"text"))
      val button=Button(activity).apply{
        text=s.text(a,"title")?:"";isAllCaps=false;setSingleLine(!actionsStyle.optBoolean("wrap",true))
        s.applyText(this,style,16.0,Color.WHITE);gravity=Gravity.CENTER
        background=s.shape(activity,appearance,Color.DKGRAY,s.number(actionsStyle.opt("radius"),10.0,max=512.0))
        minHeight=dp(s.number(actionsStyle.opt("minHeight"),48.0,48.0,512.0));identify(this,a)
        isEnabled=!a.optBoolean("disabled")&&!a.optBoolean("loading");if(!isEnabled)alpha=.55f
        setOnClickListener{
          if(finished)return@setOnClickListener
          val result=mutableMapOf<String,String>()
          fieldErrors.values.forEach{it.visibility=View.GONE}
          for((f,input) in fields){
            if(BaseInputConnection.getComposingSpanStart(input.text)>=0)return@setOnClickListener
            val value=s.truncate(input.text.toString(),(f.opt("maxLength") as? Number)?.toInt()?.coerceIn(1,16384)?:16384)
            if(a.optBoolean("validatesFields",s.text(a,"role")!="cancel")&&f.optBoolean("required")&&value.isBlank()){
              fieldErrors[input]?.let{error->
                error.text=s.text(f,"validationMessage")?:s.text(fieldsStyle,"validationMessage")?:"Please complete all required fields."
                error.visibility=View.VISIBLE
              }
              input.requestFocus();input.post{reveal(input)};return@setOnClickListener
            }
            s.text(f,"id")?.let{result[it]=value}
          }
          val id=s.text(a,"id")?:return@setOnClickListener
          end("programmatic",mapOf("status" to "action","actionId" to id,"values" to result))
        }
      }
      val item:View=if(a.optBoolean("loading"))FrameLayout(activity).apply{
        addView(button,FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT))
        addView(ProgressBar(activity).apply{isIndeterminate=true;importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO;OverlayAccessibilityV2.assign(this,OverlayAccessibilityV2.element(a,"loadingIndicator"))},FrameLayout.LayoutParams(dp(20.0),dp(20.0),Gravity.END or Gravity.CENTER_VERTICAL))
      }else button
      val gap=dp(s.number(actionsStyle.opt("gap"),8.0,max=512.0))
      buttons.addView(item,LinearLayout.LayoutParams(if(row)0 else ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT,if(row)1f else 0f).apply{if(index>0){if(row)marginStart=gap else topMargin=gap}})
    }
    append(card,buttons,0)
    scroll.addView(card)
    // Normal: header/footer stay pinned; outer scroll only takes over in constrained heights.
    val back=d.options.optBoolean("dismissOnBack",true);val backdrop=d.options.optBoolean("dismissOnBackdrop",false)
    val b=group(d.theme,"backdrop")
    val color=s.color(b.opt("color"),Color.BLACK)
    val alpha=(Color.alpha(color)*s.number(b.opt("opacity"),.4,max=1.0)).toInt()
    val root=FrameLayout(activity)
    root.setBackgroundColor(Color.argb(alpha,Color.red(color),Color.green(color),Color.blue(color)))
    root.setOnClickListener{if(backdrop)end("backdrop",null)}
    root.importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO
    OverlayAccessibilityV2.assign(root,OverlayAccessibilityV2.element(d.options,"backdrop"))
    scroll.isClickable=true
    root.addView(scroll,FrameLayout.LayoutParams(width,ViewGroup.LayoutParams.WRAP_CONTENT,Gravity.CENTER).apply{setMargins(dp(8.0),dp(8.0),dp(8.0),dp(8.0))})
    // Recompute on IME, rotation and available window height. Keep entire footer reachable.
    root.addOnLayoutChangeListener{_,left,top,right,bottom,_,_,_,_->
      val availableWidth=(right-left-dp(16.0)).coerceAtLeast(1)
      val w=minOf(s.width(activity,surface.opt("width"),availableWidth,360.0),s.width(activity,surface.opt("maxWidth"),availableWidth,440.0))
      val params=scroll.layoutParams as FrameLayout.LayoutParams
      if(params.width!=w){params.width=w;scroll.layoutParams=params}
      fields.firstOrNull{it.second.hasFocus()}?.second?.let{input->input.post{reveal(input)}}
    }
    dialog.setContentView(root)
    dialog.setCancelable(back);dialog.setCanceledOnTouchOutside(false)
    dialog.setOnKeyListener{_,key,event->if(key!=KeyEvent.KEYCODE_BACK)false else{if(back&&event.action==KeyEvent.ACTION_UP)end("back",null);true}}
    dialog.setOnCancelListener{end("back",null)}
    dialog.setOnDismissListener{end("hostLost",null)}
    dialog.show()
    dialog.window?.apply{
      setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
      clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
      setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN)
      setLayout(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT)
    }
    return dialog
  }
  private fun reveal(input:EditText){
    if(finished)return
    val viewport=if(wholeCardScroll)scroll else bodyScroll
    if(viewport.height<=0)return
    val extra=(fieldErrors[input]?.takeIf{it.visibility==View.VISIBLE}?.height?:0)+dp(12.0)
    val top=input.scrollY-extra
    val rect=android.graphics.Rect(input.scrollX,top,input.scrollX+input.width,top+minOf(input.height+extra+dp(12.0),(viewport.height-dp(8.0)).coerceAtLeast(1)))
    viewport.offsetDescendantRectToMyCoords(input,rect)
    if(rect.top<viewport.scrollY)viewport.smoothScrollTo(0,rect.top.coerceAtLeast(0))
    else if(rect.bottom>viewport.scrollY+viewport.height)viewport.smoothScrollTo(0,(rect.bottom-viewport.height).coerceAtLeast(0))
  }
  fun snapshotValues():Map<String,String> = fields.mapNotNull{(field,input)->
    s.text(field,"id")?.let{it to s.truncate(input.text.toString(),(field.opt("maxLength") as? Number)?.toInt()?.coerceIn(1,16384)?:16384)}
  }.toMap()
  fun invalidate(){finished=true;scroll.animate().cancel();dialog.setOnCancelListener(null);dialog.setOnDismissListener(null)}
  fun animateIn(completion:()->Unit)=s.animate(scroll,group(d.theme,"animation"),completion=completion)
  private fun end(reason:String,result:Map<String,Any>?){if(finished)return;finished=true;finish(reason,result)}
}
