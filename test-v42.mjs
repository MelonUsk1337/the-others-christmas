import assert from 'node:assert/strict'
import * as T from 'three'
import {makeValley} from './src/valley.js'
import {filmText,cinematicPose,films} from './src/cinematics.js'
import {stepElfSnow} from './src/elf-snowballs.js'
import {animalDelta,gaitGeometry,gait} from './src/animal-motion.js'
import {beginDescent,ride,requestTrick,trickPose} from './src/downhill.js'
import {controlsGuide,languageMenu,trickKey} from './src/controls.js'
const valley=makeValley(new T.Scene())
assert(valley.groundAt(0,1200)<-30)
assert.equal(valley.groundAt(19,32),0)
for(const s of [930,1150,1440,1680,1970,2080,2350]) for(const x of [-24.6,24.6]) assert(Number.isFinite(valley.groundAt(x,s)))
valley.dispose()
for(let n=0;n<films.length;n++) for(let i=0;i<101;i++){
 const p={x:0,y:15,s:0},camera=new T.PerspectiveCamera(),aim=new T.Vector3()
 cinematicPose(n,1-i/100,p,camera,aim)
 assert([...camera.position,...aim,camera.fov].every(Number.isFinite))
 for(let l=0;l<4;l++)assert(filmText(n,1-i/100,l).every(Boolean))
}
for(let id=0;id<3;id++){
 assert(animalDelta(id,.15,.07,.17,1).some(v=>Math.abs(v)>.01))
 const g=gaitGeometry(new T.BoxGeometry(.4,.8,.6).translate(0,.4,0),id)
 assert.equal(g.morphAttributes.position.length,8)
 const a=new T.Mesh(g),b=new T.Mesh(g)
 gait(a,.2);gait(b,2.4)
 assert.notDeepEqual(a.morphTargetInfluences,b.morphTargetInfluences)
 assert(Math.abs(a.morphTargetInfluences.reduce((s,x)=>s+x,0)-1)<1e-6)
 g.dispose()
}
for(const fps of [30,60,120])for(const mode of ['hit','evade','shield']){
 const r={p:{x:0,y:15,s:0,speed:30,vx:0,vy:0},rival:{x:0,y:16.6,s:40,active:true},hunt:{saved:0},mode:'fly',time:60,shield:mode==='shield',inform(){}}
 for(let i=0;i<fps*5;i++){
  r.p.s+=r.p.speed/fps;r.rival.s=r.p.s+40
  if(mode==='evade'&&r.rival.counter?.windup>0)r.p.x=12
  stepElfSnow(r,1/fps)
 }
 assert(r.rival.counter.throws>=1)
 assert.equal(r.time,mode==='hit'?58:60)
}
for(const [kind,turns,score] of [['spin',1,225],['spin',2,550],['flip',1,350]]){
 const q=beginDescent()
 for(let i=0;i<600&&q.phase!=='ride';i++)ride(q,1/120,{})
 assert(requestTrick(q,'jump'));assert(requestTrick(q,kind))
 if(turns===2)assert(requestTrick(q,kind))
 let moving=false
 for(let i=0;i<500&&q.trick;i++){ride(q,1/120,{});moving||=Math.abs(trickPose(q).yaw)+Math.abs(trickPose(q).pitch)>.2}
 assert(moving);assert.equal(q.trickPoints,score)
}
assert(controlsGuide({descent:{}},false).includes('<kbd>Z / B / CTRL</kbd>'))
assert(controlsGuide({descent:{}},false).includes('<kbd>S / V</kbd>'))
assert.equal(trickKey({air:0},'KeyA'),null)
assert.equal(trickKey({air:1},'KeyA'),'spin')
assert.equal(trickKey({hop:true},'KeyS'),'flip')
assert.equal(trickKey({air:0},'Space'),'jump')
assert.equal(trickKey({air:0},'KeyZ'),null)
assert(languageMenu('en',()=> '').includes('🇬🇧'))
console.log('PASS V4.2: terrain, five cinematics/four languages, animated paws, snowball dodge/shield, all three tricks and controls')
