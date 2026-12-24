import assert from 'node:assert/strict'
import {filmPlayer,filmDuration,filmKey,filmLeadIn,reunionKey,prepareCut} from './src/film-player.js'

const bank={0:'lapland',1:'paris',2:'tokyo',3:'manhattan',4:'coast',
  ny:'ice',piranha:'river',detach:'snap',slope:'snow',hunt:'elf',reunited:'valley',finale:'dawn'}
for(const [i,action] of [[3,'ny'],[4,'piranha']]){
  assert.equal(filmKey(bank,'route',i,0),String(i))
  assert.equal(filmKey(bank,'route',i,4.99),String(i))
  assert.equal(filmKey(bank,'route',i,5),action)
  assert.equal(filmDuration(bank,'route',i,8),9.25)
  assert.equal(filmDuration(bank,'route',i,11),11)
  const missing={[i]:'opening'}
  assert.equal(filmKey(missing,'route',i,6),String(i))
  assert.equal(filmDuration(missing,'route',i,8),8)
}
for(const i of [0,1,2])assert.equal(filmKey(bank,'route',i,6),String(i))
assert.equal(filmKey(bank,'hunt',0,0),'hunt')
assert.equal(filmLeadIn(bank,'hunt'),0)
assert.equal(filmLeadIn(bank,'slope'),4)
for(const t of [0,1.65,3.999])assert.equal(filmKey(bank,'slope',0,t),'detach')
for(const t of [4,7.99,10])assert.equal(filmKey(bank,'slope',0,t),'slope')
assert.equal(filmDuration(bank,'slope',0,9),13)
assert.equal(filmDuration(bank,'slope',0,11.6),15.6)
assert.equal(filmDuration({slope:'snow'},'slope',0,9),9)
assert.equal(filmKey({slope:'snow'},'slope',0,0),'slope')
assert.equal(filmKey({detach:'snap'},'slope',0,4),'')
for(const kind of ['slope','hunt'])assert.equal(filmKey({},kind,0,0),'')
for(const phase of ['ride','fall','done'])assert.equal(reunionKey({phase,phaseTime:1}),'')
for(const phaseTime of [0,1,2.1])assert.equal(reunionKey({phase:'meet',phaseTime}),'reunited')
for(const phaseTime of [2.4,2.75,3.13,5.35])assert.equal(reunionKey({phase:'meet',phaseTime}),'')
assert.equal(reunionKey(null),'')

const requests=[],classes=new Set()
const el={
  classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)},
  play(){
    this.paused=false
    const handle=Promise.withResolvers()
    requests.push(handle)
    return handle.promise
  },
  pause(){this.paused=true},
  load(){this.currentTime=0},
  removeAttribute(k){delete this[k]}
}
const sync=filmPlayer(el,bank)
sync('3')
assert.equal(el.src,'manhattan')
assert(el.muted && el.playsInline)
for(let i=0;i<60;i++)sync('3')
assert.equal(requests.length,1)
el.currentTime=2.1
sync('3',true)
requests[0].resolve();await Promise.resolve()
assert(el.paused && el.hidden && !classes.size)
sync('3')
assert.equal(el.currentTime,2.1)
requests[1].resolve();await Promise.resolve()
assert(classes.has('visible'))
const oldEnd=el.onended
sync('ny')
assert.equal(el.src,'ice')
oldEnd()
requests[2].resolve();await Promise.resolve()
assert(classes.has('visible'))
el.onended()
sync('ny')
assert(!classes.size && requests.length===3)
sync('hunt')
sync('')
requests[3].resolve();await Promise.resolve()
assert(!classes.size && el.hidden && !el.src && !el.onended && el.paused)
sync('piranha')
requests[4].reject(Error('Playback blocked'));await Promise.resolve()
sync('piranha')
assert(!classes.size && requests.length===5)
sync('slope')
el.onerror()
requests[5].resolve();await Promise.resolve()
assert(!classes.size)
sync('absent')
assert(!el.src && el.hidden)
sync('reunited')
requests[6].resolve();await Promise.resolve()
assert(el.src==='valley' && classes.has('visible'))
sync('')
assert(el.hidden && el.paused && !el.src)
const first=requests.length
for(let i=0;i<240;i++){
  sync(filmKey(bank,'slope',0,i/30))
  assert.equal(el.src,i<120?'snap':'snow')
  if(i===0||i===120){requests.at(-1).resolve();await Promise.resolve()}
  assert(classes.has('visible'))
}
assert.equal(requests.length,first+2)
sync('')
assert(el.hidden && el.paused && !el.src)
console.log('PASS  Action films, openings, pauses, skip, failures, late playback, cleanup and hitch timing')

// A host without HTTP ranges must still provide a seekable source for the recap.
const originalFetch=globalThis.fetch
try{
  globalThis.fetch=async()=>new Response(new Uint8Array([0,1,2]),{headers:{'Content-Type':'video/mp4'}})
  assert.equal(prepareCut('data:video/mp4;base64,AA=='),null)
  const clip=prepareCut('/film-hunt.mp4')
  await new Promise(resolve=>setImmediate(resolve))
  assert(clip.src.startsWith('blob:'))
  const cut={src:clip.src,from:2}
  el.readyState=0;el.currentTime=0
  sync('hunt',false,cut)
  assert.equal(el.src,clip.src)
  assert.equal(el.currentTime,0)
  el.onloadedmetadata()
  assert.equal(el.currentTime,2)
  requests.at(-1).resolve();await Promise.resolve()
  el.onended()
  assert(cut.done)
  sync('');clip.dispose()
  assert.equal(clip.src,null)
  await assert.rejects(originalFetch(cut.src))
  const late=prepareCut('/film-hunt.mp4')
  late.dispose()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(late.src,null)
}finally{globalThis.fetch=originalFetch}
console.log('PASS  Local video seek after metadata, release and cancelled prefetch')
