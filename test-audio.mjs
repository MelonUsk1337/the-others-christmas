// Run with node test-audio.mjs. Mock the Web Audio clock and decoder so
// switching tracks is deterministic and does not require music assets.
import assert from 'node:assert/strict'

globalThis.__BUNDLED_MUSIC__=[
  {name:'Northern lights',base64:'AQ=='},null,
  {name:'Damaged file',base64:'AA=='},null,
  {name:'Delayed track',base64:'CQ=='}
]
const {Sound}=await import('./src/audio.js')
delete globalThis.__BUNDLED_MUSIC__

class Param {
  cancelScheduledValues(){}
  setValueAtTime(value){this.value=value}
  linearRampToValueAtTime(value){this.value=value}
  exponentialRampToValueAtTime(value){assert.ok(value>0);this.value=value}
  setTargetAtTime(value){this.value=value}
}
class AudioNode {
  constructor() {
    for(const key of 'frequency Q playbackRate threshold knee ratio attack release detune gain pan'.split(' '))
      this[key]=new Param()
  }
  connect(){} disconnect(){} setPeriodicWave(){}
  start(when,offset){this.offset=offset}
  stop(when){this.stopped=when}
}
let unblock
class Clock {
  state='running';currentTime=0;sampleRate=480;oscillators=0
  createOscillator(){this.oscillators++;return new AudioNode()}
  createBuffer(channels,length){
    return {getChannelData:()=>new Float32Array(length)}
  }
  async decodeAudioData(bytes){
    const id=new Uint8Array(bytes)[0]
    if(!id)throw new Error('Unsupported codec')
    if(id===9)await new Promise(resolve=>{unblock=resolve})
    return {id,duration:10}
  }
  async close(){}
}
for(const type of ['Gain','DynamicsCompressor','Convolver','PeriodicWave','BufferSource','StereoPanner','BiquadFilter'])
  Clock.prototype['create'+type]=()=>new AudioNode()
globalThis.AudioContext=globalThis.OfflineAudioContext=Clock

const file=(name,id)=>({name,arrayBuffer:async()=>new Uint8Array([id]).buffer})
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve))
const s=new Sound()
try {
  assert.equal(s.songLabel(0),'Northern lights')
  assert.equal(s.songLabel(1),null)
  await s.setCustom(1,file('Paris.mp3',2))
  assert.equal(s.ctx,null)
  await assert.rejects(s.setCustom(1,file('Bad.mp3',0)),/Ljudfilen/)
  assert.equal(s.songLabel(1),'Paris.mp3')
  s.start(0);await nextTurn()
  const c=s.ctx,old=s.player.source
  assert.ok(old.loop)
  assert.equal(old.buffer.id,1)
  assert.equal(c.oscillators,0)
  s.fx('boost')
  for(const name of ['jump','detach','touchdown','thump','star','carve','hitch','rejoin','chatter','bonk','troll','toss','bounce','splat','bell'])s.fx(name)
  assert.ok(c.oscillators>0)
  c.currentTime=s.origin+12
  s.pause(true)
  assert.ok(old.stopped>=c.currentTime)
  c.currentTime+=30
  s.pause(false)
  assert.ok(Math.abs(s.player.source.offset-2)<1e-6)
  s.mute(true)
  await s.setCustom(0,file('Ice.mp3',3))
  assert.equal(s.player.source.buffer.id,3)
  assert.equal(s.master.gain.value,0)
  s.pause(true);await s.setCustom(0,null)
  assert.equal(s.player,null)
  s.pause(false);s.mute(false)
  assert.equal(s.player.source.buffer.id,1)
  s.start(1);await nextTurn()
  assert.equal(s.player.source.buffer.id,2)
  const before=c.oscillators
  await s.setCustom(1,null)
  c.currentTime+=.25;s._tick()
  assert.equal(s.player,null)
  assert.ok(c.oscillators>before)
  s.start(2);await nextTurn()
  assert.equal(s.songLabel(2),null)
  assert.ok(s.timer)
  s.start(4);s.start(1);unblock();await nextTurn()
  assert.equal(s.index,1)
  assert.equal(s.player,null)
  s.start(4);s.pause(true);unblock();await nextTurn()
  assert.equal(s.player,null)
  s.pause(false)
  assert.equal(s.player.source.buffer.id,9)
  const first=s.setCustom(4,file('Slow.mp3',9))
  await nextTurn()
  await s.setCustom(4,file('Latest.mp3',5))
  unblock();await first
  assert.equal(s.songLabel(4),'Latest.mp3')
  assert.equal(s.player.source.buffer.id,5)
  console.log('PASS  Audio selection, looping, pause, mute, effects, fallback and delayed decodes')
} finally {
  s.dispose()
}
