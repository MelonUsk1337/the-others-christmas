import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initRival,stepRival,rivalAt,hitRival,makeRival} from './src/rival.js'
import {makeBends} from './src/route-curve.js'
import {stepCombat} from './src/combat.js'
function world(i){
 const r=new Run(i)
 r.mode='fly';initRival(r)
 r.hazards=[];r.combat.targets=[]
 Object.assign(r.p,{s:1649,y:14,speed:38})
 return r
}
for(let i=0;i<5;i++){
 const r=world(i),a=r.rival,time=r.time
 const scene=new T.Scene(),v=makeRival(scene,r)
 makeBends().add(v.root)
 stepRival(r,.01)
 assert(!a.active)
 r.p.s=1680
 stepRival(r,.01);assert(a.active&&a.hint)
 v.update(r,2,.017,true);assert(!v.root.visible)
 v.update(r,2,.017,false)
 assert(v.root.visible)
 scene.updateMatrixWorld()
 v.root.traverseVisible(b=>{
   assert(b.matrixWorld.elements.every(Number.isFinite))
   if(b.isInstancedMesh){
     assert(b.count<=b.instanceMatrix.count)
     assert(b.instanceMatrix.array.every(Number.isFinite))
     assert(b.instanceColor.array.every(Number.isFinite))
   }
 })
 const t=(a.s-r.p.s-3)/(r.p.speed+84+r.p.speed*a.ratio),predicted={}
 rivalAt(a,r.p.s+t*r.p.speed,predicted)
 assert(Math.abs(predicted.s-r.p.s-3-t*(r.p.speed+84))<1e-6)
 hitRival(r);assert.equal(a.hp,1);assert(a.active)
 hitRival(r);hitRival(r);stepRival(r,.01)
 assert.equal(a.hp,0);assert(a.won&&!a.active&&!a.hint)
 assert.equal(r.time,time+3);assert.equal(r.score,600)
 v.update(r,3,.017,false)
 assert(!v.root.visible)
 v.dispose();assert(!scene.children.length)
 for(const boost of [0,1]){
   const q=world(i)
   q.boost=boost
   for(let s=1650;s<=1900;s++){
     const target={};rivalAt(q.rival,s,target)
     Object.assign(q.p,{s,x:target.x,y:target.y-1.6})
     stepRival(q,.02)
   }
   assert.equal(q.rival.won,!!boost)
   assert.equal(q.score,boost*600)
   assert(!q.rival.active)
 }
}
console.log('PASS elf encounter, 2 hits, turbo pursuit and escape across all five stages')

// Both the compact elf and the textured costume share the same throwing arm
// and launch point. The locked target must stay fixed when the pilot dodges.
import {stepElfSnow,elfWarning,throwPose} from './src/elf-snowballs.js'
for(const costume of [false,true]){
  const r=world(1),a=r.rival,scene=new T.Scene(),v=makeRival(scene,r)
  Object.assign(r.p,{s:1700,x:0,y:16,speed:30})
  Object.assign(a,{s:1740,x:0,y:17.6,active:true,counter:{windup:1e-8,throws:0,hits:0,tx:0,ty:17.6}})
  const model=new T.Mesh(new T.BoxGeometry())
  if(costume)v.dress(model)
  const hand=scene.getObjectByName('Snowball in mitten'),shot=scene.getObjectByName('Incoming snowball')
  const seen=new T.Vector3(),actual=new T.Vector3()
  v.update(r,1,1/120,false)
  assert(hand.visible&&!v.counter.visible)
  hand.getWorldPosition(seen)
  const radius=hand.getWorldScale(actual).x
  stepElfSnow(r,1/120);v.update(r,1.01,1/120,false)
  assert(!hand.visible&&v.counter.visible)
  assert(shot.getWorldPosition(actual).distanceTo(seen)<1e-5)
  assert(Math.abs(radius-shot.getWorldScale(actual).x)<1e-5)
  assert(throwPose({windup:.19}).elbow.z>throwPose({windup:.19}).hand.z)
  assert(throwPose({windup:.001}).elbow.z<throwPose({windup:.001}).hand.z)
  assert(throwPose({recoil:.32}).hand.y<throwPose({recoil:.48}).hand.y)
  const {s,speed,y,vy}=a.counter.shot
  const flight=(s-r.p.s-4)/(speed+r.p.speed)
  assert(Math.abs(flight-34/64)<1e-6)
  assert(Math.abs(y+vy*flight-4.905*flight*flight-17.6)<1e-6)
  for(let i=0;i<80;i++){
    r.p.x=6;r.p.s+=r.p.speed/60;a.s=r.p.s+40
    stepElfSnow(r,1/60);v.update(r,1.01+i/60,1/60,false)
    if(i===32){
      assert(!a.counter.shot&&a.counter.flyBy)
      assert(!elfWarning(r)&&v.counter.visible&&shot.visible)
      assert.equal(a.counter.hits,0)
    }
  }
  assert(!a.counter.flyBy&&!v.counter.visible)
  v.dispose();model.geometry.dispose();model.material.dispose()
}
// Relative motion used to skip the collision plane for certain step sizes.
for(const fps of [15,20,24,30,50,59,60,90,120,144])for(const mode of ['steady','dodge','shield']){
  const r=world(1),a=r.rival,p=r.p
  Object.assign(p,{x:0,y:15,s:1690,speed:33})
  Object.assign(a,{x:2,y:18,s:p.s+40,active:true})
  const time=r.time
  if(mode==='shield')r.shield=10
  for(let i=0;i<fps*3;i++){
    p.s+=p.speed/fps;a.s=p.s+40
    if(mode==='dodge'&&a.counter?.shot)p.x=6
    stepElfSnow(r,1/fps)
  }
  assert.equal(a.counter.throws,1)
  assert.equal(a.counter.hits,mode==='steady'?1:0)
  assert.equal(r.time,time-(mode==='steady'?2:0))
  assert(!a.counter.impact&&!a.counter.flyBy)
}
console.log('PASS elf mitten to projectile continuity, elbow-first throw, gravity, fly-by, ten frame rates and shield')
