// WebKit can treat Web Audio as ambient. Only opt into media playback
// after the player asks for sound. Release it on mute, pause or exit.
export function mediaSession(nav){
  let claimed=null
  return enabled=>{
    try{
      if(!enabled){
        if(claimed?.type==='playback')claimed.type='auto'
        claimed=null
        return
      }
      const session=nav?.audioSession
      if(nav.maxTouchPoints>0&&session?.type==='auto'){
        session.type='playback'
        claimed=session
      }
    }catch{} // Optional API, sometimes inaccessible in embedded browsers.
  }
}
