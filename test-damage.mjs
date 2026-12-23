import assert from 'node:assert/strict'
import * as T from 'three'
import {initDamage,damageEvent,makeDamage} from './src/damage.js'
const events=[]
const r={mode:'fly',clock:0,tasks:[{}],cur:1,ringsHit:0,inform(name){events.push(name);damageEvent(this,name)}}
const fire=n=>r.inform(n)
const hoop=()=>{r.ringsHit++;fire('ring')}
fire('hit')
assert.equal(r.hp,undefined)
initDamage(r)
r.mode='crash'
for(const k of ['crack','hit','scrape','ram'])fire(k)
r.mode='fly'
for(const k of ['thump','troll','snap','splash','toss','boost'])fire(k)
assert.equal(r.hp,3)
for(const k of ['hit','splat','ram'])fire(k)
assert.equal(r.hp,2)
r.clock=.99;fire('bonk')
assert.equal(r.hp,2)
r.clock=1;fire('bonk')
assert.equal(r.hp,1)
hoop();hoop();fire('ringMiss');hoop()
fire('ring');fire('ring');hoop()
assert.equal(r.hp,1)
hoop()
assert.equal(r.hp,2)
fire('success')
assert.equal(r.hp,2)
r.tasks[0].perfect=true;fire('success')
assert.equal(r.hp,3)
hoop();hoop();hoop()
assert.equal(r.hp,3)
assert.equal(events.filter(x=>x==='repair').length,2)
const scene=new T.Scene(),v=makeDamage(scene),p={s:55,x:1,y:0,vx:4}
function frame(preview=false){
  v.update(r,p,3,.016,preview)
  return v.root.visible
}
assert(!frame())
for(const k of ['ram','splat','hit']){
  r.clock+=2;fire(k)
  assert(!frame(true))
  assert(frame())
  assert.equal(v.root.position.z,-55)
  for(const b of v.root.children){
    assert(b.count>0&&b.count<=b.instanceMatrix.count)
    assert(b.instanceMatrix.array.every(Number.isFinite))
  }
}
assert.equal(r.broken,true)
assert.equal(r.hp,0)
fire('success');hoop();hoop();hoop();r.clock+=2;fire('ram')
assert.equal(r.hp,0)
initDamage(r)
assert.equal(r.hp,3)
assert(!r.broken)
assert(!frame())
v.dispose()
assert.equal(scene.children.length,0)
console.log('PASS 3 hit points, simultaneous impacts, 3-ring repair, perfect repair, smoke and sparks')
