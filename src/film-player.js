// The opening and the action insert share the briefing clock. A recording
// can be longer in some languages. Keep those last seconds for the 3D view.
const inserts={3:'ny',4:'piranha'}
const filmAudio=typeof __FILM_AUDIO__==='undefined'?{}:__FILM_AUDIO__
const scored=new Set(['slope','ny','finale'])
export function filmLeadIn(bank,kind){
  return kind==='slope' && bank.detach ? 4 : 0
}
export function filmDuration(bank,kind,stage,seconds){
  if(kind==='route' && bank[inserts[stage]])return Math.max(9.25,seconds)
  return seconds+filmLeadIn(bank,kind)
}
export function filmKey(bank,kind,stage,elapsed){
  if(elapsed<filmLeadIn(bank,kind))return 'detach'
  if(kind!=='route')return bank[kind] ? kind : ''
  const action=inserts[stage]
  if(bank[action] && elapsed>=5)return action
  return bank[stage] ? String(stage) : ''
}
// Reveal the live overhead shot before Santa actually closes the two clasps
// at 2.75 and 3.13 seconds. The animation clock stays with the simulation.
export function reunionKey(q){
  return q?.phase==='meet' && q.phaseTime<2.35 ? 'reunited' : ''
}

// Silent inline video keeps mobile autoplay available. The optional MP3
// shares the game's compressor and master volume. Start only after play()
// succeeds, using media time rather than time since the mission opened.
function soundtrack(video,sound){
  let cue=null
  function stop(){
    if(!cue?.source)return
    const {source,gain,ctx}=cue
    cue.source=null
    if(scored.has(cue.key))sound.filmScore(false)
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(0,ctx.currentTime,.006)
    source.stop(ctx.currentTime+.035)
  }
  function align(){
    if(!cue?.buffer)return
    const {ctx,buffer,key}=cue
    if(video.paused||video.ended||video.seeking||video.readyState<2||
       sound.muted||sound.paused||ctx!==sound.ctx||ctx.state!=='running'){
      stop();return
    }
    const t=video.currentTime||0
    if(t>=buffer.duration)return stop()
    if(cue.source && Math.abs(ctx.currentTime-cue.origin-t)<.19)return
    stop()
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer
    gain.gain.value=0
    // Keep instructions clear over the action. Non-narrated shots carry a fuller mix.
    const level=key==='finale' ? .66 : key==='reunited'||key==='detach' ? .45 : .24
    gain.gain.setTargetAtTime(level,ctx.currentTime,.024)
    source.connect(gain);gain.connect(sound.sampleBus||sound.master)
    source.onended=()=>{
      if(cue?.source===source && scored.has(key))sound.filmScore(false)
      source.disconnect();gain.disconnect()
    }
    source.start(0,t)
    if(scored.has(key))sound.filmScore(true)
    Object.assign(cue,{source,gain,origin:ctx.currentTime-t})
  }
  return function syncAudio(key){
    if(cue?.key!==key){
      stop();cue=null
      const ctx=sound?.ctx,encoded=filmAudio[key]
      if(!ctx?.decodeAudioData||!encoded)return
      const active=cue={ctx,key}
      try{
        const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
        ctx.decodeAudioData(bytes.buffer).then(buffer=>{
          if(cue===active&&buffer?.duration>0){cue.buffer=buffer;align()}
        }).catch(()=>{}) // A bad audio bed must never hide the video.
      }catch{}
    }else align()
    return !!cue?.source
  }
}

// The web host can return the full MP4 even for a byte-range request.
// Load it once during the approach so the recap can seek locally on Safari.
export function prepareCut(url){
  if(!url?.startsWith('/')||!globalThis.URL?.createObjectURL)return null
  const controller=new AbortController()
  const clip={src:null,dispose(){
    controller.abort()
    if(clip.src)URL.revokeObjectURL(clip.src)
    clip.src=null
  }}
  fetch(url,{signal:controller.signal,credentials:'same-origin'}).then(async response=>{
    if(!response.ok)return
    const blob=await response.blob()
    if(!controller.signal.aborted&&blob.type.startsWith('video/'))clip.src=URL.createObjectURL(blob)
  }).catch(()=>{}) // A slow or unavailable preload falls back to the original URL.
  return clip
}

// Use a single decoding surface per scene. A delayed play() promise can
// resolve after pause, skip, a new route, or a switch to an action shot.
export function filmPlayer(video,bank,sound){
  if(!video?.play)return ()=>{}
  const syncAudio=soundtrack(video,sound)
  let key='',state='idle',version=0
  const hide=()=>{
    syncAudio('')
    video.classList.remove('visible')
    video.hidden=true
  }
  return function sync(request,hold=false,cut=null){
    const next=request&&bank[request]?request:''
    if(key!==next){
      ++version
      video.onended=video.onerror=video.onloadedmetadata=null
      if(key)video.pause()
      hide()
      key=next
      state='idle'
      if(!key){video.removeAttribute('src');video.load();return}
      video.muted=true
      video.playsInline=true
      video.src=cut?.src||bank[key]
      if(cut){
        // Safari may ignore an early seek. Apply the in-point once on metadata,
        // before showing the video. A pause must preserve the current frame.
        const seek=()=>{
          try{video.currentTime=cut.from}catch{cut.done=true}
        }
        if(video.readyState>=1)seek()
        else video.onloadedmetadata=()=>{video.onloadedmetadata=null;seek()}
      }
    }
    if(!key||state==='done')return
    if(hold){
      if(state!=='held'){
        ++version;state='held';video.pause();hide()
      }
      return
    }
    if(state==='playing')return syncAudio(key)
    if(state==='loading')return
    const token=++version
    state='loading'
    const finish=()=>{
      if(token!==version || state==='done')return
      state='done'
      if(cut)cut.done=true
      syncAudio('')
      video.classList.remove('visible')
    }
    video.onended=video.onerror=finish
    video.hidden=false
    try {
      Promise.resolve(video.play()).then(()=>{
        if(version===token && state==='loading'){
          state='playing';video.classList.add('visible');syncAudio(key)
        }
      },finish)
    }catch{finish()}
  }
}
