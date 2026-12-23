// Embedded voice lines are decoded on the same AudioContext as the game.
// Mobile browsers can reject a fresh HTMLAudioElement after the start gesture.
let current=null
const buffers=new Map()
export function clipFor(text,locale){
 return typeof __DIALOGUE_BANK__==='undefined'?null:__DIALOGUE_BANK__[locale]?.[text]??null
}
function decode(clip,ctx){
 let pending=buffers.get(clip)
 if(!pending){
  const payload=clip.src.split(',')[1]
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(payload):Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
  pending=ctx.decodeAudioData(bytes.buffer)
  buffers.set(clip,pending)
  // One briefing at a time, even on a long play-through in several languages.
  if(buffers.size>4)buffers.delete(buffers.keys().next().value)
  pending.catch(()=>{if(buffers.get(clip)===pending)buffers.delete(clip)})
 }
 return pending
}
export function stopDialogue(){
 const old=current
 current=null
 old?.release?.()
}
// Track cue time while decoding or waiting for the OS to resume audio.
// A skipped, paused or superseded clip can never start later.
export function syncDialogue(offset){
 if(!current)return
 current.offset=offset
 current.start?.()
}
function mediaFallback(cue,clip,onFailure){
 if(current!==cue)return
 const fail=()=>{
  if(current!==cue)return
  stopDialogue()
  onFailure?.()
 }
 try{
  const audio=new Audio(clip.src)
  audio.volume=.94
  cue.release=()=>{
   audio.onerror=null;audio.onloadedmetadata=null
   audio.pause();audio.removeAttribute('src');audio.load()
  }
  audio.onerror=fail
  audio.onloadedmetadata=()=>{
   if(current===cue&&cue.offset>0&&cue.offset<audio.duration)audio.currentTime=cue.offset
  }
  audio.play()?.catch(fail)
 }catch{fail()}
}
export function playDialogue(clip,sound,offset=0,onFailure){
 stopDialogue()
 if(!clip||offset>=clip.duration)return false
 const cue=current={offset}
 const ctx=sound?.ctx
 if(!ctx?.decodeAudioData){mediaFallback(cue,clip,onFailure);return true}
 const fallback=()=>{cue.start=null;mediaFallback(cue,clip,onFailure)}
 try{
  decode(clip,ctx).then(buffer=>{
   if(current!==cue)return
   cue.start=()=>{
    if(ctx.state==='suspended'||ctx.state==='interrupted')return
    cue.start=null
    if(cue.offset>=buffer.duration)return
    const source=ctx.createBufferSource()
    source.buffer=buffer
    source.connect(sound.master||ctx.destination)
    cue.release=()=>{source.stop();source.disconnect()}
    source.start(0,cue.offset)
   }
   cue.start()
  }).catch(fallback)
 }catch{fallback()}
 return true
}
