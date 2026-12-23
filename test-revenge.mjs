import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initRevenge,stepRevenge,finishRevenge,makeRevenge} from './src/revenge.js'
import {makeBends} from './src/route-curve.js'
const dt=1/120
for(let level=0;level<5;level++){
 const first=new Run(level)
 first.mode='fly'
 stepRevenge(first,dt)
 assert(!first.revenge)
 const a=initRevenge(first)
 assert(!a.prev&&!a.parcels.length)
 for(let s=0;s<2400;s++){
   Object.assign(first.p,{s,x:8*Math.sin(.024*s),y:first.road&&s<1200?0:14+Math.cos(.05*s),bank:.14,yaw:-.31,pitch:.055})
   stepRevenge(first,dt)
 }
 for(const h of first.tasks)h.ok=false
 first.end(true)
 finishRevenge(first)
 const events=[],r=new Run(level,e=>events.push(e)),q=initRevenge(r)
 assert.equal(q.parcels.length,5)
 assert(q.prev.path.byteLength<=6100)
 const scene=new T.Scene(),v=makeRevenge(scene,r)
 makeBends().add(v.root)
 r.mode='fly'
 const points=r.score,time=r.time
 for(const [i,g] of q.parcels.entries()){
   assert(g.s>r.tasks[i].s+100&&g.s<r.tasks[i].s+160)
   assert(!g.gold)
   if(r.road&&g.s<1200)assert.equal(g.y,1.6)
   if(r.road&&i===2)assert(g.y>13&&g.y<16)
   r.p.s=g.s-66
   stepRevenge(r,dt)
   assert(q.hint.includes('Revansch!')&&q.target===g)
   v.update(r,0,dt,true)
   assert(!v.root.visible)
   v.update(r,0,dt,false)
   scene.updateMatrixWorld()
   assert(v.root.visible)
   const ghost=v.root.children[0]
   assert(ghost.visible)
   assert(Math.abs(ghost.position.x-8*Math.sin(-.024*ghost.position.z))<.021)
   assert(Math.abs(ghost.rotation.y+.31)<.001)
   v.root.traverseVisible(o=>{
     assert(o.matrixWorld.elements.every(Number.isFinite))
     if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite))
   })
   Object.assign(r.p,{s:g.s-4,x:g.x+8,y:g.y-1.6})
   stepRevenge(r,dt)
   assert(!g.taken)
   r.p.x=g.x
   stepRevenge(r,dt);stepRevenge(r,dt)
   assert(g.taken&&!q.hint&&!q.target)
   assert.equal(q.caught,i+1)
   assert.equal(r.time,time+3*(i+1))
   assert.equal(r.score,points+300*(i+1))
   assert.equal(r.delivered,0)
 }
 assert.equal(events.length,5)
 assert(events.every(e=>e.name==='ring'))
 v.dispose()
 assert(!scene.children.length)
 r.delivered=5
 r.tasks.forEach(g=>g.ok=true)
 r.end(true);finishRevenge(r)
 const gold=new Run(level)
 gold.mode='fly'
 const b=initRevenge(gold)
 assert.equal(b.parcels.length,1)
 const g=b.parcels[0]
 assert(g.gold&&g.s>1600&&g.s<1800)
 Object.assign(gold.p,{s:g.s-4,x:g.x,y:g.y-1.6})
 stepRevenge(gold,dt)
 assert.equal(gold.score,500)
 assert.equal(gold.time,time+3)
 const short=new Run(level)
 short.mode='fly'
 initRevenge(short)
 short.p.s=425
 stepRevenge(short,dt)
 short.tasks[0].ok=false
 short.end(false);finishRevenge(short)
 const next=new Run(level)
 next.mode='fly'
 const x=initRevenge(next),view=makeRevenge(scene,next)
 assert.equal(x.parcels.length,1)
 next.p.s=485
 stepRevenge(next,dt);view.update(next,0,dt,false)
 assert(view.root.visible&&!view.root.children[0].visible)
 view.dispose()
}
console.log('PASS five separate ghost paths, missed deliveries, single collection, perfect gold, partial run and cleanup')

// Mixed campaigns keep the ten side streets separate from the five
// checkpoints. An incorrect throw, including the final one, gets a retry.
for(let i=0;i<5;i++){
 function street(){
   const r=new Run(i)
   const distances=i===3?[283,533,688,938,1083,1388,1500,1745,1880,2220]:[245,531,687,968,1110,1335,1484,1745,1880,2220]
   r.extras=distances.map((s,j)=>({n:5+j,s,x:23,h:8,ok:null}))
   r.extraHits=0
   r.mode='fly'
   initRevenge(r)
   return r
 }
 function finish(r){
   r.p.s=2400
   stepRevenge(r,dt)
   r.reached=true;r.delivered=r.tasks.filter(a=>a.ok).length
   r.extraHits=r.extras.filter(a=>a.ok).length
   finishRevenge(r)
 }
 const losses=street()
 for(const a of [...losses.tasks,...losses.extras])a.ok=false
 finish(losses)
 const near=street(),parcels=near.revenge.parcels
 assert.equal(parcels.length,15)
 assert.equal(new Set(parcels.map(a=>a.n)).size,15)
 for(const [k,a] of parcels.entries()){
   assert(Number.isFinite(a.s+a.x+a.y))
   assert(a.s<2400&&!a.gold)
   if(k)assert(a.s-parcels[k-1].s>=65)
   assert(near.tasks.every(t=>t.type!=='land'||a.s<=t.s-94||a.s>=t.s+81))
 }
 for(const a of [...near.tasks,...near.extras])a.ok=a.n!==14
 finish(near)
 const all=street()
 assert.equal(all.revenge.parcels.length,1)
 const last=all.revenge.parcels[0]
 assert(!last.gold&&last.n===14&&last.s>2220&&last.s<2390)
 for(const a of [...all.tasks,...all.extras])a.ok=true
 finish(all)
 const perfect=street().revenge.parcels
 assert.equal(perfect.length,1)
 assert(perfect[0].gold)
}
console.log('PASS 15-village ghost deliveries, separated recovery windows and all-or-nothing gold')
