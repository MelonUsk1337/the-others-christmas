// Ask once per visit, inside the Play gesture. An exit via system controls
// must stick through restarts and level transitions.
export function gameScreen(doc,nav,media,notify,update){
  const root=doc.documentElement
  const handheld=media('(pointer: coarse)').matches||nav.userAgentData?.mobile===true||
    /iPhone|iPod|iPad|Android/.test(nav.userAgent||'')||
    (nav.platform==='MacIntel'&&nav.maxTouchPoints>1)
  const active=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement)
  const standalone=()=>nav.standalone===true||media('(display-mode: standalone)').matches||
    (!active()&&media('(display-mode: fullscreen)').matches)
  const standard=()=>!!root?.requestFullscreen&&doc.fullscreenEnabled!==false
  const prefixed=()=>!!root?.webkitRequestFullscreen&&doc.webkitFullscreenEnabled!==false
  const available=()=>standard()||prefixed()
  let attempted=false,pending=false
  const changed=()=>{
    if(active())attempted=true
    update()
  }
  doc.addEventListener('fullscreenchange',changed)
  doc.addEventListener('webkitfullscreenchange',changed)
  function failure(manual){
    if(manual)notify(handheld)
  }
  async function enter(manual){
    if(pending||active()||standalone())return
    if(!available())return failure(manual)
    pending=true
    try{
      if(standard())await root.requestFullscreen({navigationUI:'hide'})
      else await root.webkitRequestFullscreen()
    }catch{failure(manual)}
    finally{pending=false}
  }
  return {
    active,
    visible:()=>active()||(!standalone()&&(handheld||available())),
    start(){
      if(!handheld||attempted||nav.userActivation?.isActive===false)return
      attempted=true
      return enter(false)
    },
    async toggle(){
      if(pending)return
      attempted=true
      if(!active())return enter(true)
      try{
        if(doc.exitFullscreen)await doc.exitFullscreen()
        else await doc.webkitExitFullscreen()
      }catch{notify(false)}
    }
  }
}
