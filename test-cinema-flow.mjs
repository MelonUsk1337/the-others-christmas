// Run the real UI, mission simulation, briefing, video player and WebAudio
// graph on a deterministic clock. Only the GPU view and device APIs are fake.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'

const shell=read('shell.html','utf8')
const lines=JSON.parse(read('src/dialogue-bank.json','utf8'))
const audio=new Map(),videos={},duration={},beds={}
for(const lang of ['en','sv','de','fr']){
  assert.equal(Object.keys(lines[lang]).length,16,lang+' dialogue count')
  for(const [text,clip] of Object.entries(lines[lang])){
    assert(clip.duration>0 && clip.src.startsWith('data:audio/mpeg;base64,'))
    audio.set(clip.src.split(',')[1],{lang,text,duration:clip.duration})
  }
}
// Get the actual durations from each MP4 movie header, not a fixture. The
// DOM receives URL stand-ins and never needs to allocate a video decoder.
for(const key of ['0','1','2','3','4','ny','piranha','detach','slope','hunt','reunited','finale']){
  const path='assets/film-'+key+'.mp4', bytes=read(path)
  const mvhd=bytes.indexOf('mvhd')+4
  assert(mvhd>4,path+' missing mvhd')
  const long=bytes[mvhd]===1,scale=mvhd+(long?20:12)
  const ticks=long?Number(bytes.readBigUInt64BE(scale+4)):bytes.readUInt32BE(scale+4)
  duration[path]=ticks/bytes.readUInt32BE(scale)
  videos[key]=path
  if(!/^\d$/.test(key)){
    beds[key]=read('assets/film-audio/'+key+'.mp3').toString('base64')
    audio.set(beds[key],{key,duration:duration[path]})
  }
}
assert.equal(duration[videos.detach],4)
const huntSeconds=duration[videos.hunt]
assert(huntSeconds>=4&&huntSeconds<=8.5,'Elf film must leave time for controls before the 9 s briefing ends')
const {outputFiles}=await build({
  entryPoints:['src/game.js'],target:'es2020',format:'iife',bundle:true,write:false,
  define:{__BUNDLED_MUSIC__:'[null,null,null,null,null]'},
  plugins:[{name:'headless-flow',setup(b){
    b.onLoad({filter:/[/\\]src[/\\]view\.js$/},()=>({contents:'export const View=MockView'}))
    b.onLoad({filter:/[/\\]src[/\\]audio\.js$/},args=>({
      contents:read(args.path,'utf8')+'\nobserveSound(Sound.prototype)'
    }))
  }}]
})

const fps=30,step=1/fps
const near=(x,y,note)=>assert(Math.abs(x-y)<=step+.0001,note+' expected '+y+'s, got '+x+'s')
for(const touch of [false,true]){
  const handlers={},elements={},stored=new Map(),timers=new Set()
  const plays=[],starts=[],effects=[]
  let queue=[],time=0,run
  const listen=(k,f)=>{(handlers[k]??=[]).push(f)}
  function emit(type,o={}){for(const f of handlers[type]||[])f({type,target:{},preventDefault(){},...o})}
  function element(){
    const classes=new Set()
    return {style:{setProperty(k,v){this[k]=v}},dataset:{},hidden:false,innerHTML:'',textContent:'',
      classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},remove:k=>classes.delete(k),
        add:k=>classes.add(k),contains:k=>classes.has(k)},getContext:()=>({}),
      firstElementChild:{style:{}},addEventListener:listen,append(){},setPointerCapture(){},setAttribute(){},
      querySelector:s=>shell.includes('id="'+s.slice(1)+'"')?get(s.slice(1)):null,
      animate:()=>({cancel(){}}),getBoundingClientRect:()=>({width:96,height:96,left:0,top:0,x:0,y:0})}
  }
  function get(id){
    if(elements[id])return elements[id]
    assert(shell.includes('id="'+id+'"'),'Missing '+id)
    return elements[id]=element()
  }
  const video=Object.assign(get('cinema-video'),{
    readyState:4,currentTime:0,paused:true,ended:false,
    async play(){
      this.paused=false
      plays.push({url:this.url,time,inline:this.muted&&this.playsInline})
    },
    pause(){this.paused=true},load(){this.currentTime=0},removeAttribute(k){this[k]=''}
  })
  Object.defineProperty(video,'duration',{get(){return duration[this.url]}})
  // Reset the clock only when a new source is assigned.
  Object.defineProperty(video,'src',{get(){return this.url},set(url){
    this.url=url;this.currentTime=0;this.ended=false
  }})
  const body=element(),document={body,hidden:false,addEventListener:listen,getElementById:get,createElement:element,querySelector:()=>null}
  const key=(code,up=false)=>emit(up?'keyup':'keydown',{code})
  const press=code=>{key(code);key(code,true)}
  const action=act=>emit('click',{target:{closest:()=>({dataset:{action:act},blur(){},hasAttribute:()=>false})}})
  const skip=()=>touch?get('cinema-skip').onclick():press('Space')
  const down=(id,code)=>touch?get(id).onpointerdown({pointerId:1,clientX:21,clientY:45,button:0}):key(code)
  const up=code=>touch?emit('pointerup',{pointerId:1}):key(code,true)
  class MockView{
    async load(r){run=r;this.rival={root:{add(){}}}}
    draw(){}resize(){}burst(){}project(){return {visible:false}}
  }
  const param=()=>({cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},
    exponentialRampToValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}})
  function synth(){return {...Object.fromEntries('frequency Q playbackRate threshold knee ratio attack release detune gain pan'.split(' ').map(k=>[k,param()])),
    connect(){},disconnect(){},setPeriodicWave(){},
    start(_,offset){
      if(this.buffer?.text||this.buffer?.key){
        this.cue={...this.buffer,time,offset,caption:get('cinema-caption').textContent}
        starts.push(this.cue)
      }
    },
    stop(){if(this.cue)this.cue.stop=time}}}
  class AudioContext{
    sampleRate=44100;state='running';destination={}
    get currentTime(){return time}
    createGain=synth;createBufferSource=synth;createBiquadFilter=synth;createPeriodicWave=synth
    createDynamicsCompressor=synth;createConvolver=synth;createStereoPanner=synth;createOscillator=synth
    createBuffer(ch,length){return {getChannelData:()=>new Float32Array(length)}}
    async decodeAudioData(bytes){
      const clip=audio.get(Buffer.from(bytes).toString('base64'))
      assert(clip,'Unexpected audio bytes')
      return clip
    }
    async resume(){this.state='running'}
  }
  const ctx={MockView,AudioContext,document,addEventListener:listen,
    __VIDEO_BANK__:videos,__DIALOGUE_BANK__:lines,__FILM_AUDIO__:beds,
    observeSound(proto){const fx=proto.fx;proto.fx=function(name,...args){effects.push(name);return fx.call(this,name,...args)}},
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)},
    requestAnimationFrame:f=>queue.push(f),performance:{now:()=>time*1000},
    matchMedia:()=>({matches:touch}),innerWidth:touch?430:1536,innerHeight:touch?932:960,devicePixelRatio:touch?3:1.5,
    navigator:{userAgent:'Test',maxTouchPoints:touch?5:0},setInterval(f){timers.add(f);return f},clearInterval(f){timers.delete(f)},
    setTimeout,clearTimeout,console,AbortController,atob,Uint8Array,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,
    location:{protocol:'file:'},fetch(){throw Error('Unexpected online connection')}}
  ctx.window=ctx.self=ctx
  runInNewContext(outputFiles[0].text,ctx,{filename:'cinema-flow.js'})
  async function frame(n=1){
    for(let i=0;i<n;i++){
      time+=step
      if(!video.paused){
        video.currentTime+=step
        if(video.currentTime>=duration[video.src]-1e-8){
          video.ended=video.paused=true
          video.onended?.()
        }
      }
      for(const f of timers)f()
      const current=queue;queue=[]
      for(const fn of current)fn(time*1000)
      // Let promise-based play() and decodeAudioData finish before the next tick.
      await new Promise(resolve=>setImmediate(resolve))
    }
  }
  const cinema=get('cinematic')
  const voice=()=>starts.filter(s=>s.text)
  const soundtracks=()=>starts.filter(s=>s.key).map(s=>s.key)
  const sequence=()=>plays.map(p=>p.url)
  function clean(){
    assert(cinema.hidden&&!body.classList.contains('cinematic'))
    assert(!cinema.classList.contains('hunt-shot')&&!cinema.classList.contains('hunt-film'))
    assert(video.hidden&&video.paused&&!video.src&&!video.classList.contains('visible'))
    assert(plays.every(p=>p.inline),'Autoplay must be muted and inline')
    assert(starts.every(s=>s.stop!==undefined),'A previous track is still active')
  }
  function reset(){plays.length=starts.length=effects.length=0}
  async function begin(kind,lang){
    reset()
    get('lang').onchange({target:{value:lang}})
    assert.equal(body.lang,lang)
    if(kind==='hunt'){action('hunt');action('pursue')}
    else get(kind==='slope'?'downhill':'start').onclick()
    for(let i=0;body.dataset.mode==='busy'&&i<30;i++)await frame()
    assert.equal(body.dataset.mode,'play',get('dialog').innerHTML)
    assert(!cinema.hidden&&video.classList.contains('visible'))
    assert.deepEqual(sequence(),[videos[kind==='slope'?'detach':kind==='hunt'?'hunt':'0']])
    return time
  }
  function leave(){
    get('halt').onclick()
    assert(!get('modal').hidden)
    action('home')
    assert.equal(body.dataset.mode,'menu')
  }
  async function push(){
    const q=run.descent
    assert.equal(q.phase,'push')
    assert.equal(q.time,0)
    await frame(53)
    assert.equal(q.phase,'push')
    assert(q.stroke>1&&q.speed>0)
    await frame(2)
    assert.equal(q.phase,'ride')
    down('pad','KeyA');await frame(10);up('KeyA')
    assert(q.x<0&&q.s>21,'No steering after push')
    assert(!effects.includes('detach'),'Duplicate detachment sound')
  }
  async function shoot(){
    assert.equal(run.time,60)
    await frame(60)
    down('fire','KeyX');await frame(64);up('KeyX')
    assert.equal(run.hunt.saved,1,'Elf hunt controls did not win the first gift')
  }
  const timing=[]
  for(const lang of ['en','sv','de','fr']){
    for(const kind of ['slope','hunt']){
      const slope=kind==='slope',t0=await begin(kind,lang)
      if(slope){
        assert(cinema.classList.contains('detaching'))
        assert.equal(get('cinema-caption').textContent,'')
        await frame(64)
        assert(get('cinema-caption').textContent)
        await frame(55)
        assert.deepEqual(sequence(),[videos.detach])
        assert.equal(voice().length,0)
        await frame(2)
        assert(!cinema.classList.contains('detaching'))
        near(plays[1].time-t0,4,'Breakaway duration')
        assert(get('cinema-controls').innerHTML.includes('720°'))
      }else{
        const shootKey=touch?'❄':'X'
        assert(cinema.classList.contains('hunt-shot'))
        assert(get('cinema-caption').textContent)
        await frame(Math.ceil(huntSeconds*fps)-1)
        assert(video.classList.contains('visible'))
        assert(cinema.classList.contains('hunt-shot'))
        assert(get('cinema-caption').textContent)
        await frame(2)
        assert(!video.classList.contains('visible'))
        assert(!cinema.classList.contains('hunt-shot'))
        assert(get('cinema-controls').innerHTML.includes('<kbd>'+shootKey+'</kbd>'))
        assert(get('cinema-caption').textContent)
        assert(!cinema.hidden,'Elf briefing ended with the insert')
      }
      for(let i=0;i<fps*20&&!cinema.hidden;i++)await frame()
      clean()
      const speech=voice()
      assert.equal(speech.length,2,kind+' '+lang+' line count')
      let next=slope?4:0
      for(const cue of speech){
        assert.equal(cue.lang,lang)
        assert.equal(cue.caption,cue.text)
        assert(cue.stop-cue.time+cue.offset>=cue.duration,kind+' '+lang+' clipped dialogue')
        near(cue.time-t0-cue.offset,next,kind+' '+lang+' cue')
        next+=cue.duration+.55
      }
      near(time-t0,Math.max(next,slope?13:9),kind+' '+lang+' briefing')
      timing.push(kind+' '+lang+' '+(time-t0).toFixed(2)+'s')
      if(slope)await push();else await shoot()
      const expected=slope?['detach','slope']:['hunt']
      assert.deepEqual(sequence(),expected.map(k=>videos[k]))
      assert.deepEqual(soundtracks(),expected)
      leave()
    }
  }
  // Skip both sides of the film transition. Keyboard and touch should hand
  // off to the same physics phase, without stale dialogue or a second fall.
  for(const n of [10,133]){
    await begin('slope','en');await frame(n);skip();clean()
    await push()
    assert.deepEqual(sequence(),n<120?[videos.detach]:[videos.detach,videos.slope])
    leave()
  }
  await begin('hunt','fr');await frame(12);skip();clean();await shoot()
  assert.deepEqual(sequence(),[videos.hunt])
  leave()
  // Put a real obstacle a metre ahead in the Nordic collision zone. The
  // collision must freeze physics in the same substep as the detachment.
  await begin('campaign','en');skip();clean();reset()
  Object.assign(run.p,{s:905,y:19,x:0,speed:32,air:1})
  run.hazards=[{kind:'bauble',bx:0,s:910,y:20,amp:0,phase:0}]
  await frame()
  assert(run.hazards[0].hit && run.detached)
  assert.equal(run.descent.phase,'push')
  assert(!cinema.hidden&&video.classList.contains('visible'))
  assert(!run.detach())
  await frame(123);skip();clean();await push()
  assert.deepEqual(sequence(),[videos.detach,videos.slope])
  assert.deepEqual(soundtracks(),['detach','slope'])
  leave()
  // Reach the Paris ambush both after sorting at the fourth stop and
  // when flying straight past it. No time, position or shots may advance.
  async function paris(lang,landed=false){
    reset()
    get('lang').onchange({target:{value:lang}})
    if(run.i!==1){
      get('next').onclick()
      await frame(5)
      assert.equal(body.dataset.mode,'picker')
    }
    get('travel').onclick()
    await frame(5)
    assert.equal(run.i,1)
    assert(!run.hunt)
    assert.deepEqual(sequence(),[videos[1]])
    skip();clean();reset()
    for(const a of run.list)if(a.s<=1600)a.ok=true
    run.cur=4
    Object.assign(run.p,{s:landed?1595:1629.9,y:landed?9:15,x:-6,speed:29,air:1})
    if(landed){
      run.mode='lift'
      run.motion={...run.p,t:0}
      await frame(74)
      assert.equal(run.mode,'lift')
      assert(cinema.hidden)
    }
    for(let i=0;i<3&&cinema.hidden;i++)await frame()
    assert.equal(run.mode,'fly')
    assert(run.p.s>=1630&&run.p.s<1650)
    assert(!run.rival.started&&!run.rival.active)
    assert(cinema.classList.contains('hunt-shot'))
    assert.deepEqual(sequence(),[videos.hunt])
    near(video.currentTime,2,'Profile cut')
    assert.equal(get('cinema-goal').textContent,'')
    assert(get('cinema-controls').innerHTML.includes('<kbd>'+(touch?'❄':'X')+'</kbd>'))
    return [run.time,run.p.s,run.clock]
  }
  const frozen=()=>[run.time,run.p.s,run.clock]
  for(const [lang,place] of Object.entries({sv:'Lappland',en:'Lapland',de:'Lappland',fr:'Laponie'})){
    const snapshot=await paris(lang,lang==='sv'||lang==='de')
    assert(get('cinema-caption').textContent.includes(place))
    const start=time
    await frame(42)
    assert.equal(voice().length,0)
    assert.deepEqual(soundtracks(),['hunt'])
    near(starts[0].offset,2,'Sound effect in-point')
    for(let i=0;i<fps*8&&!cinema.hidden;i++)await frame()
    near(time-start,huntSeconds-2,'Paris cut')
    clean()
    assert.deepEqual(frozen(),snapshot)
    assert.equal(voice().length,1)
    const warning=voice()[0]
    assert.equal(warning.lang,lang)
    assert.equal(warning.text,warning.caption)
    assert(warning.stop-warning.time>=warning.duration)
    assert.equal(run.rival.counter?.throws??0,0) // Initialized on the first flight step after lift.
    await frame(30)
    assert(run.rival.active&&run.time<snapshot[0])
    await frame(45)
    assert.equal(run.rival.counter.throws,1)
    assert.deepEqual(sequence(),[videos.hunt])
    leave()
  }
  const snapshot=await paris('sv')
  await frame(65)
  const stopped=video.currentTime
  press('Escape');await frame(12)
  assert(video.paused&&cinema.hidden)
  action('resume');await frame(2)
  near(video.currentTime,stopped+2*step,'Resume without rewinding')
  skip();clean()
  assert.deepEqual(frozen(),snapshot)
  await frame(30);assert(run.rival.active&&cinema.hidden);leave()
  for(const fail of ['error','stall']){
    const snapshot=await paris('en')
    if(fail==='error')video.onerror()
    else video.pause()
    for(let i=0;i<fps*3&&!cinema.hidden;i++)await frame()
    clean();assert.deepEqual(frozen(),snapshot)
    await frame(30);assert(run.rival.active&&cinema.hidden);leave()
  }
  console.log('PASS Paris flashback, both approaches, 4 languages, synchronized impact, pause, skip, recovery and first throw')
  console.log('PASS',touch?'mobile':'desktop','cinematic controls, skip, campaign and cue timings:',timing.join(', '))
}
