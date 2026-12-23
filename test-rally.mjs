import {Run} from './src/run.js'
import {makeCrash} from './src/crash.js'
import * as T from 'three'
import assert from 'node:assert/strict'
for(const fps of [30,60,120]){
 const log=[],r=new Run(3,e=>log.push(e)),p=r.p
 const scene=new T.Scene(),v=makeCrash(scene,r),cam=new T.PerspectiveCamera(60,1,.1,1200)
 const aim=new T.Vector3(),start=r.time
 for(const a of r.tasks)v.gate(a)
 let turns=0,low=Infinity,bounced=false,frame=0,maxSpeed=0
 while(r.mode==='crash'){
   r.update(1/fps,{steer:1,brake:1,shoot:1})
   turns=Math.max(turns,Math.abs(p.spin||0));low=Math.min(low,p.y);if(p.s>110&&p.s<120&&p.y>.3)bounced=true
   v.update(r,p,frame++/fps,1/fps,false,cam,aim)
   assert(p.s<=161&&r.time>=start-1/fps-.001)
 }
 assert(turns>12.55)
 assert(low<.03&&bounced)
 assert.equal(log.filter(e=>e.name==='crack').length,1)
 assert.equal(log.filter(e=>e.name==='scrape').length,1)
 assert(p.x===0&&p.y===0&&!r.avenue.crashes&&!r.combat.shots)
 let step=0
 while(r.mode==='fly'&&step++<90*fps){
   const lane=r.avenue.cars.filter(c=>c.pass>p.s-4).sort((a,b)=>a.pass-b.pass)[0]
   const f=r.forks.find(j=>!j.chosen&&j.s>p.s)
   const air=p.s>=1200
   const next=air&&r.rings.find(g=>!g.checked&&g.s>p.s+4&&g.s<r.goal().s)
   const tx=air?(f&&f.s-p.s<130?f.x:next?next.x:r.task?.x||0):r.task&&r.task.s-p.s<80?r.task.x:f&&f.s-p.s<77?f.x:lane?.gap||0
   const err=tx-p.x-p.vx*(air?.43:.22)
   if(r.aim?.ready&&r.aim.d<37)r.press()
   r.update(1/fps,{steer:T.MathUtils.clamp(err*.33,-1,1),boost:Math.abs(err)<4,shoot:air?!!r.combat.lock&&r.combat.heat<.72:1,lift:T.MathUtils.clamp(((next?next.y-1.55:r.goal().y)-p.y-p.vy*.23)*.29,-1,1)})
   if(step%6===0)v.update(r,p,frame++/fps,1/fps,false,cam,aim)
   maxSpeed=Math.max(p.speed,maxSpeed)
   if(p.s<1200)assert(!r.combat.shots&&p.y===0)
   else if(p.s>1350)assert(p.air===1&&p.y>=3.5)
   assert(Math.abs(p.x)<=10.81&&p.speed<=82&&Number.isFinite(p.yaw))
 }
 assert(r.won&&r.delivered===5&&r.combat.shots>0&&maxSpeed>72)
 assert(r.forks.every(x=>x.good))
 v.dispose();assert(!scene.children.length)
 console.log('Manhattan',fps,'fps, hits',r.avenue.crashes,'5/5 deliveries',r.time.toFixed(2),'s left, peak',Math.round(maxSpeed*3.6),'km/h')
}
