import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initCombat,stepCombat,makeCombat} from './src/combat.js'
import {createForks} from './src/forks.js'
import {makeBends} from './src/route-curve.js'

function terrain(i){
  const events=[],r=new Run(i,e=>events.push(e))
  if(!r.forks)createForks(r)
  initCombat(r)
  r.events=events
  r.hazards=[]
  r.wind=4
  return r
}

for(let i=0;i<5;i++){
  if(i===3)continue // Replaced by the Manhattan ground race, covered in test-avenue.
  const r=terrain(i),c=r.combat
  assert(c.targets.length>=8)
  for(const a of c.targets){
    assert(a.pass>145&&a.pass%400<280)
    assert(r.forks.every(f=>Math.abs(a.pass-f.s)>100))
  }
  for(const fps of [30,60,120]){
    for(const speed of [23,45,52]){
      for(const o of c.targets){
        const dt=1/fps
        const world=terrain(i),s=world.combat
        s.targets=[{...o}]
        world.energy=.1
        const p=world.p
        Object.assign(p,{speed,x:o.bx,y:o.by-1.6,s:o.pass-56})
        let rush=false
        while(p.s<o.pass+3){
          const hitBoost=stepCombat(world,dt,{shoot:s.shots===0})
          if(hitBoost)rush=true
          p.s+=speed*dt;world.clock+=dt
        }
        assert.equal(s.shots,1)
        assert.equal(s.hits,1,'lead shot '+JSON.stringify([i,o.pass,speed,fps]))
        assert.equal(world.score,o.hard?450:240)
        assert(rush)
        assert(Math.abs(world.energy-(o.hard?.2:.12))<1e-8)
        assert.deepEqual(world.events.map(e=>e.name),['shoot','bullseye'])
        assert.equal(stepCombat(world,dt,{brake:1}),false)
      }
    }
  }
}

{
  const world=terrain(2),c=world.combat
  c.targets=[]
  const o={s:260,x:0,bx:0,amp:4,y:14,cy:14,phase:0}
  world.hazards=[o]
  Object.assign(world.p,{s:200,y:13,x:-1,speed:30})
  stepCombat(world,1/60,{})
  assert(!c.lock)
  world.p.s=209
  for(let f=0;f<50;f++){
    o.x=o.bx+o.amp*Math.sin(world.clock*1.32+o.phase)
    o.cy=o.y+2.2*Math.sin(world.clock*1.1+o.phase)
    stepCombat(world,1/60,{shoot:f===0})
    world.p.s+=.5;world.clock+=1/60
  }
  assert(o.destroyed)
  assert.equal(world.score,95)
  assert(Math.abs(world.energy-.76)<1e-8)
  assert.equal(c.hits,1)
  assert.equal(c.shots,1)
  assert(!c.lock)
}
{
  const r=terrain(2),c=r.combat
  c.targets=[]
  r.p.s=220
  for(let f=0;f<60;f++)stepCombat(r,1/60,{shoot:true})
  assert.equal(c.shots,4)
  assert(Math.abs(r.energy-.54)<1e-8)
  assert(c.jam>1.2)
  for(let f=0;f<70;f++)stepCombat(r,1/60,{shoot:true})
  assert.equal(c.shots,4)
  for(let f=0;f<30;f++)stepCombat(r,1/60,{})
  assert(!c.jam&&!c.heat)
  assert.equal(c.balls.length,0)
  r.energy=.03
  stepCombat(r,1/60,{shoot:true})
  assert.equal(r.energy,0)
  assert.equal(c.shots,5)
  for(let f=0;f<18;f++)stepCombat(r,1/60,{shoot:true})
  assert.equal(c.shots,6)
  assert.equal(r.energy,0)
  for(const s of [310,349,400,442,801]){
    r.p.s=s
    stepCombat(r,1/60,{shoot:true})
    assert.equal(c.shots,6)
    assert.equal(c.balls.length,0)
    assert.equal(c.lock,null)
  }
}
{
  const r=terrain(2),c=r.combat,o=c.targets[0]
  Object.assign(r.p,{s:o.pass-28,x:o.bx-1,y:o.by-1.6,speed:30})
  stepCombat(r,1/60,{})
  assert.equal(c.threat,1)
  r.p.s=o.pass-1
  const energy=r.energy
  stepCombat(r,1/60,{})
  assert(r.p.speed<30&&r.energy<energy&&r.cooldown>0)
  stepCombat(r,1/60,{})
  assert.deepEqual(r.events.map(e=>e.name),['ram'])
}
for(let i=0;i<5;i++){
  if(i===3)continue // Replaced by the Manhattan ground race, covered in test-avenue.
  // Neither straight-line cruising nor unthinking ring collection is safe.
  for(const followRings of [false,true]){
    const r=terrain(i),p=r.p
    for(let s=145;s<2400;s++){
      const n=Math.floor(s/400)
      const a=r.rings.findLast(v=>v.s<s+4)||{s:0,x:0,y:15}
      const b=r.rings.find(v=>v.s>=s+4&&v.s<(n+1)*400)||r.goal(n)
      const q=(s+4-a.s)/(b.s-a.s)
      Object.assign(p,{speed:40,s,x:followRings?a.x+(b.x-a.x)*q:0,y:followRings?a.y+(b.y-a.y)*q-1.6:14})
      r.cooldown=Math.max(0,r.cooldown-1/40)
      stepCombat(r,1/40,{shoot:false})
    }
    const hits=r.events.filter(e=>e.name==='ram').length
    assert(hits>=3,'stage '+i+' '+(followRings?'rings':'center')+' '+hits+' hits')
  }
}
for(let i=0;i<5;i++){
  if(i===3)continue // Replaced by the Manhattan ground race, covered in test-avenue.
  const scene=new T.Scene(),r=terrain(i),p=r.p,c=r.combat
  const view=makeCombat(scene,r)
  const bends=makeBends()
  bends.add(view.root)
  assert.equal(view.root.parent,scene)
  view.update(r,0,1/60,true)
  assert(!view.root.visible)
  let count=0,maxMesh=0,maxSpark=0,shots=0
  for(let frame=0;frame<2400;frame+=1){
    const t=frame/40
    r.clock=t
    Object.assign(p,{x:0,y:14,speed:40,s:frame})
    stepCombat(r,1/40,{shoot:t%2<1})
    view.update(r,t,1/40,false)
    scene.updateMatrixWorld()
    const [mesh,spark]=view.root.children
    maxMesh=Math.max(mesh.count,maxMesh)
    maxSpark=Math.max(spark.count,maxSpark)
    if(mesh.count)count++
    if(c.balls.length)shots++
    for(const b of [mesh,spark]){
      assert(b.count<=b.instanceMatrix.count)
      assert(b.instanceMatrix.array.every(Number.isFinite))
      assert(b.instanceColor.array.every(Number.isFinite))
    }
  }
  assert(maxMesh>=20&&maxSpark>=9&&count>400&&shots>100)
  view.dispose()
  assert(!scene.children.length)
  console.log('Stage',i+1,c.targets.length,'waves,',maxMesh,'solid parts,',maxSpark,'sparks at peak')
}
console.log('PASS snowballs, swept hits, opposing traffic, turbo, heat, protected deliveries, instanced effects')

import {initRival,stepRival} from './src/rival.js'
import {initRevenge,stepRevenge} from './src/revenge.js'
for(let i=0;i<5;i++){
 for(const fps of [20,30,60,120])for(const cannon of [false,true]){
   const w=terrain(i),s=w.combat,p=w.p
   w.mode='fly'
   w.gear={cannon}
   s.targets=[]
   initRival(w)
   Object.assign(p,{s:1650,speed:45})
   const initial=w.time
   for(let f=0;f<fps*2;f++){
     stepRival(w,1/fps)
     p.x=w.rival.x
     p.y=w.rival.y-1.6
     stepCombat(w,1/fps,{shoot:s.shots<2})
     if(w.rival.won)break
     w.clock+=1/fps;p.s+=p.speed/fps
   }
   assert.equal(s.shots,2)
   assert(w.rival.won,'two-shot elf lead '+[i,fps,cannon])
   assert.equal(w.score,600)
   assert.equal(w.time,initial+3)
 }
}
for(const cannon of [false,true]){
 const w=terrain(2),c=w.combat,p=w.p
 w.gear={cannon};c.targets=[]
 Object.assign(p,{s:160,speed:30,y:12,x:0})
 const side={s:210,x:11,bx:11,y:14,cy:14,phase:0,amp:0}
 w.hazards=[side]
 const scene=new T.Scene(),v=makeCombat(scene,w)
 for(let f=0;f<120;f++){
   stepCombat(w,1/120,{shoot:true})
   if(!f)assert.equal(!!c.lock,cannon)
   p.s+=p.speed/120;w.clock+=1/120
   v.update(w,w.clock,1/120,false)
   for(const g of v.root.children)assert(g.count<=g.instanceMatrix.count)
 }
 assert.equal(!!side.destroyed,cannon)
 assert.equal(c.shots,cannon?9:4)
 assert(c.heat>.84)
 v.dispose()
}
for(const magnet of [false,true]){
 const w=terrain(1)
 w.gear={magnet}
 initRevenge(w)
 w.revenge.parcels=[{s:512,x:6,y:15,gold:false,taken:false}]
 Object.assign(w.p,{s:508,x:0,y:13.4})
 stepRevenge(w,.01)
 assert.equal(w.revenge.caught,+magnet)
}
console.log('PASS snow cannon spray and heat, real snowball shots against elf, magnet reach')
