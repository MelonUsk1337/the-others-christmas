// Deterministic Web Audio graph checks. Each fake decoded buffer has a
// distinct tag so that using a synthesized fallback cannot pass for a clip.
import assert from 'node:assert/strict'

const names=['bell','hoof','wind','crash','snow','boost','magic','throw','reward','thunder']
const encoded=Object.fromEntries(names.map((name,i)=>[name,btoa(String.fromCharCode(i+1))]))
globalThis.__SFX_BANK__=encoded
globalThis.__BUNDLED_MUSIC__=[{name:'Soundtrack',base64:btoa('M')}]
const {Sound}=await import('./src/audio.js')
delete globalThis.__SFX_BANK__
delete globalThis.__BUNDLED_MUSIC__

class Param {
  cancelScheduledValues(){}
  setTargetAtTime(v){this.value=v}
  setValueAtTime(v){this.value=v}
  linearRampToValueAtTime(v){this.value=v}
  exponentialRampToValueAtTime(v){assert(v>0);this.value=v}
}
class Node {
  constructor(ctx){
    this.ctx=ctx
    for (const x of 'gain frequency playbackRate knee ratio threshold release attack pan Q detune'.split(' '))
      this[x]=new Param()
  }
  connect(node){this.to=node}
  disconnect(){this.to=null}
  start(t,offset){this.t=t;this.offset=offset;this.ctx.plays.push(this)}
  stop(t=0){this.end=t}
  setPeriodicWave(){}
}
let delayed
class Clock {
  sampleRate=500;currentTime=1;state='running';plays=[];requests=[]
  createBuffer(numberOfChannels,length){
    const data=Array.from({length:numberOfChannels},()=>new Float32Array(length))
    return {duration:length/this.sampleRate,sampleRate:this.sampleRate,numberOfChannels,length,getChannelData:i=>data[i]}
  }
  async decodeAudioData(bytes){
    const n=new Uint8Array(bytes)[0],name=names[n-1]??'soundtrack'
    this.requests.push(name)
    if(n===254)throw Error('Damaged MP3')
    if(n===253)await new Promise(resolve=>delayed=resolve)
    const buffer=this.createBuffer(2,1000)
    for(let i=0;i<2;i++){
      const channel=buffer.getChannelData(i)
      for(let j=0;j<channel.length;j++)channel[j]=j/channel.length
    }
    buffer.name=name
    return buffer
  }
  async close(){this.state='closed'}
}
for(const name of ['Gain','BiquadFilter','BufferSource','PeriodicWave','Convolver','StereoPanner','DynamicsCompressor','Oscillator'])
  Clock.prototype['create'+name]=function(){return new Node(this)}
globalThis.AudioContext=Clock
const s=new Sound()
try{
  s.start(0)
  await s.clipsReady
  const c=s.ctx,played=name=>c.plays.filter(p=>p.buffer?.name===name)
  assert.deepEqual(Object.keys(s.clips).sort(),[...names].sort())
  for(const name of ['wind','snow']){
    const [src]=played(name)
    assert(src.loop && src.loopStart>.1 && src.offset===src.loopStart)
    for(let i=0;i<2;i++){
      const channel=src.buffer.getChannelData(i)
      assert(Math.abs(channel.at(-1)-channel[src.loopStart*c.sampleRate])<.002)
    }
  }
  s.update(18,0,0,0,{s:0,vx:4})
  const {wind,snow}=s.loops,calm=wind.gain.value
  assert(snow.gain.value>0)
  s._tick()
  assert.equal(played('hoof').length,8)
  c.currentTime+=.2
  s.update(55,1,1,1,{s:200})
  assert(wind.gain.value>calm)
  assert.equal(snow.gain.value,0)
  assert.equal(s.steps.gain.value,0)
  assert.equal(played('wind').length,1)
  for(const [event,name] of Object.entries({
    bell:'bell',hit:'crash',crack:'crash',drop:'throw',shoot:'throw',toss:'throw',
    launch:'magic',wish:'magic',drift:'boost',boost:'boost',thunder:'thunder',
    success:'reward',ring:'reward',correct:'reward',parcel:'reward',roofTap:'hoof',
    touchdown:'snow',splat:'snow',land:'hoof',bonk:'hoof'
  })){
    const before=played(name).length
    s.fx(event)
    assert.equal(played(name).length,before+1,event)
    const cue=c.plays.at(-1)
    assert(cue.playbackRate.value>0 && cue.t>=c.currentTime)
    if(event==='shoot')assert(cue.end-cue.t<.24)
  }
  s.fx('ring')
  assert(c.plays.at(-1).playbackRate.value>1)
  s.fx('hit')
  assert.equal(s.streak,0)
  s.fx('ring')
  assert.equal(c.plays.at(-1).playbackRate.value,1)
  s.fx('hit')
  const impact=c.plays.at(-1)
  s.pause(true)
  assert(impact.end<=c.currentTime+.05)
  assert.equal(s.weather.gain.value,0)
  const before=c.plays.length
  s.fx('hit')
  assert.equal(c.plays.length,before)
  s.pause(false)
  assert(s.weather.gain.value>0)
  s.mute(true)
  const beforeMute=c.plays.length
  s.fx('bell')
  assert.equal(s.master.gain.value,0)
  assert.equal(c.plays.length,beforeMute)
  s.mute(false)
  s.start(3)
  for(const name of names)assert.equal(c.requests.filter(x=>x===name).length,1)
  s.dispose()
  assert.equal(c.state,'closed')
  assert.equal(wind.source.end,0)
  // A corrupt clip or a context closed mid-decode must not mute the bank.
  encoded.boost=btoa(String.fromCharCode(254))
  encoded.wind=btoa(String.fromCharCode(253))
  delete encoded.snow
  s.start(0)
  const ready=s.clipsReady
  await new Promise(resolve=>setImmediate(resolve))
  assert(!s.clips.boost && !s.loops.wind && !s.loops.snow)
  assert(s.clips.bell)
  const next=s.ctx,prior=next.plays.length
  s.fx('boost')
  assert(next.plays.length>prior && next.plays.slice(prior).some(x=>!x.buffer))
  s.fx('bell')
  assert.equal(next.plays.at(-1).buffer.name,'bell')
  s.dispose();delayed();await ready
  assert.equal(s.clips,null)
  console.log('PASS  SFX playback, loop seams, gallop, powder, speed, mute, pause, caching and decode fallback')
} finally {
  s.dispose()
}
