import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {Sound} from './src/audio.js'

// Check the player with the actual audio bytes (audio hardware is mocked).
const labels=['ny','detach','slope','hunt','reunited','piranha','finale']
const bank=Object.fromEntries(labels.map(k=>[k,'video-'+k]))
const base64=Object.fromEntries(labels.map(key=>{
  const file='assets/film-audio/'+key+'.mp3'
  return [key,existsSync(file)?readFileSync(file).toString('base64'):btoa(key)]
}))
globalThis.__FILM_AUDIO__=base64
const {filmPlayer}=await import('./src/film-player.js')
delete globalThis.__FILM_AUDIO__
const plays=[],pending=[]
const param=()=>({cancelScheduledValues(){},setTargetAtTime(v){this.value=v}})
const ctx={
  state:'running',currentTime:0,
  createGain(){return {gain:param(),connect(node){this.to=node},disconnect(){}}},
  createBufferSource(){return {connect(node){this.to=node},disconnect(){},
    start(t,offset){this.offset=offset;plays.push(this)},stop(){this.stopped=true}}},
  decodeAudioData(bytes){
    const key=labels.find(k=>base64[k]===Buffer.from(bytes).toString('base64'))
    assert(key)
    const ticket=Promise.withResolvers()
    pending.push({...ticket,key})
    return ticket.promise
  }
}
const sound=Object.assign(new Sound(),{ctx,sampleBus:{},music:ctx.createGain(),recordBus:ctx.createGain(),paused:false})
const video={currentTime:0,readyState:4,classList:{add(){},remove(){}},
  play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},load(){},removeAttribute(k){delete this[k]}}
const sync=filmPlayer(video,{...bank,0:'opening'},sound)
const flush=()=>new Promise(resolve=>setImmediate(resolve))
async function decode(key){
  await flush()
  const req=pending.shift()
  assert.equal(req.key,key)
  req.resolve({key,duration:4})
  await flush()
}
sound.duck(true)
sync('0');await flush();assert.equal(pending.length,0)
sync('ny');await flush();video.currentTime=.5;await decode('ny')
assert(video.muted && video.playsInline)
assert.equal(plays.length,1);assert.equal(plays[0].offset,.5)
assert.equal(plays[0].to.to,sound.sampleBus)
assert(sound.recordBus.gain.value<.02)
const speechGain=plays[0].to.gain.value
for(let i=0;i<80;i++){ctx.currentTime+=.02;video.currentTime+=.02;sync('ny')}
assert.equal(plays.length,1)
sound.muted=true;sync('ny');assert(plays.at(-1).stopped)
assert(sound.recordBus.gain.value>.1)
sound.muted=false;sync('ny');assert.equal(plays.at(-1).offset,video.currentTime)
sync('ny',true);assert(plays.at(-1).stopped);assert(video.paused)
sync('ny');await decode('ny')
assert.equal(plays.at(-1).offset,video.currentTime)
sync('');assert(plays.at(-1).stopped)
assert(sound.recordBus.gain.value>.1)
video.currentTime=0
sync('detach');await decode('detach')
assert(plays.at(-1).to.gain.value>speechGain)
assert(sound.recordBus.gain.value>.1)
ctx.currentTime+=1.65;video.currentTime=1.65
assert(sync('detach'),'An active soundtrack suppresses the fallback snap')
sync('slope');assert(plays.at(-1).stopped)
video.currentTime=0;await decode('slope')
assert.equal(plays.at(-1).to.gain.value,speechGain)
assert(sound.recordBus.gain.value<.02)
sync('');assert(plays.at(-1).stopped)
sync('slope');await flush();sync('');const count=plays.length
await decode('slope');assert.equal(plays.length,count)
sync('hunt');await flush();pending.shift().reject(Error('Bad MP3'));await flush()
for(let i=0;i<40;i++)sync('hunt')
assert.equal(pending.length,0);assert.equal(plays.length,count)
sync('piranha');await decode('piranha');assert(sound.recordBus.gain.value>.1)
video.onended();assert(plays.at(-1).stopped)
sync('reunited');await decode('reunited');assert(plays.at(-1).to.gain.value>speechGain)
video.onerror();assert(plays.at(-1).stopped)
sync('finale');await decode('finale');assert(plays.at(-1).to.gain.value>speechGain)
assert(sound.recordBus.gain.value<.02)
video.currentTime=3.4;sync('finale')
assert.equal(plays.at(-1).offset,3.4)
assert(plays.at(-2).stopped)
sync('');sound.duck(false)
assert(plays.at(-1).stopped);assert.equal(sound.recordBus.gain.value,.46)
console.log('PASS  Film audio starts at media time, follows mute and skip, restores music, survives slow and rejected decodes')
