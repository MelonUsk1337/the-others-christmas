import assert from 'node:assert/strict'
import * as T from 'three'
import {initAvenue,stepAvenue,makeAvenue} from './src/avenue.js'
import {makeBends} from './src/route-curve.js'
function rally(){
 const r={i:3,p:{x:0,y:0,s:0,speed:82,vx:0},score:1400,time:41,cooldown:0,energy:.85,shake:0,mode:'fly',events:[],inform(...e){this.events.push(e)}}
 initAvenue(r)
 return r
}
const r=rally(),{cars}=r.avenue
assert(cars.length>=70)
assert.deepEqual([...new Set(cars.map(a=>a.type))].sort(),[0,1,2,3,4])
for(const a of cars){
 assert(a.pass>224&&a.pass<2400)
 assert([-10,-6,-2,2,6,10].includes(a.x))
 for(const s of [400,800,1200,1600,2000])assert(a.pass<s-63||a.pass>s+18)
 for(const s of [540,1340,2140])assert(Math.abs(a.pass-s)>54)
 assert(Math.abs(a.x-a.gap)>=4)
}
const scene=new T.Scene(),v=makeAvenue(scene,r)
const bends=makeBends();bends.add(v.root)
v.update(r,0,1/60,true)
assert(!v.root.visible)
let checked=0
for(const b of v.root.children){
 const g=b.geometry
 assert(g.attributes.position.array.every(Number.isFinite))
 assert(g.attributes.normal.array.every(Number.isFinite))
 assert(g.index.array.every(k=>k>=0&&k<g.attributes.position.count))
 if(b.material.isShaderMaterial){
   const shader={vertexShader:b.material.vertexShader,uniforms:{}}
   b.material.onBeforeCompile(shader)
   assert(shader.vertexShader.includes('uBend'))
   assert(shader.vertexShader.includes('instanceMatrix'))
 }
}
for(let s=0;s<2400;s+=3){
 r.p.s=s;r.cooldown=Math.max(0,r.cooldown-3/82)
 stepAvenue(r,3/82)
 v.update(r,s/82,3/82,false)
 scene.updateMatrixWorld()
 if(!v.root.visible)continue
 checked++
 for(const b of v.root.children){
   assert(b.count<=b.instanceMatrix.count)
   assert(b.instanceMatrix.array.every(Number.isFinite))
   assert(b.instanceColor.array.every(Number.isFinite))
 }
}
assert(checked>680)
v.dispose()
assert(!scene.children.length)
for(const fps of [20,30,60,120])for(const speed of [27,52,69,82]){
 const dt=1/fps
 for(const [j,obj] of cars.entries()){
   const q=rally(),a=q.avenue.cars[j]
   q.avenue.cars=[a]
   let warned=0
   for(let s=Math.max(160,a.pass-150);s<a.pass+20;s+=speed*dt){
     Object.assign(q.p,{s,speed,x:a.x})
     stepAvenue(q,dt)
     if(q.avenue.warning)warned+=dt
   }
   assert(a.hit)
   assert.equal(q.avenue.crashes,1)
   assert.equal(q.events[0][0],'ram')
   assert.equal(q.score,1400)
   assert.equal(q.time,41)
   assert(Math.abs(q.energy-.67)<1e-8)
   assert(warned>.8,'warning too short '+[obj.pass,speed,fps,warned])
 }
}
console.log('PASS 78 oncoming vehicles, 20 packs, 20–120fps at 27–82m/s, warning and hit test, geometry pools and disposal')

// Follow the packs, visit each house and take all forks with the steering
// limits of the rally. Coordinates are sampled, never reset between packs.
const nodes=[[160,0],[400,-7],[540,7],[800,-3],[1200,7],[1340,-7],[1600,3],[2000,-7],[2140,7]]
for(const a of cars)if(!nodes.some(([s])=>Math.abs(s-a.pass)<22)){
 const pack=cars.filter(c=>Math.abs(c.pass-a.pass)<22)
 nodes.push([pack.reduce((n,c)=>n+c.pass,0)/pack.length,a.gap])
}
nodes.sort((a,b)=>a[0]-b[0])
assert.equal(nodes.length,29)
nodes.push([2450,5])
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
for(const speed of [27,42,69,82]){
 const q=rally(),p=q.p
 p.speed=speed
 const dt=1/120
 let k=1,steer=0
 for(p.s=160;p.s<2400;p.s+=speed*dt){
   while(nodes[k][0]<p.s)k++
   const [s,x]=nodes[k],[s0,x0]=nodes[k-1]
   const u=clamp((p.s-s0)/(s-s0),0,1)
   const target=x0+(x-x0)*u*u*(3-2*u)
   const feed=(x-x0)*6*u*(1-u)*speed/(s-s0)
   const ctrl=clamp((target-p.x)*8+feed,-17,17)
   steer+=(ctrl-steer)*(1-Math.exp(-dt/.06))
   p.vx+=clamp((steer-p.vx)*8,-50,50)*dt
   p.x+=p.vx*dt
   stepAvenue(q,dt)
   assert(!q.avenue.crashes,'failed '+JSON.stringify([speed,p,q.avenue.cars.find(c=>c.hit)]))
   if(Math.abs(p.s-s)<dt*speed&&s%400===0)assert(Math.abs(p.x-x)<2.1)
   if(Math.abs(p.s-s)<dt*speed&&s%800===540)assert(p.x*x>35)
 }
}
console.log('PASS steering route through 20 packs, 3 forks and 5 deliveries at 27 / 42 / 69 / 82 m/s')

import {initRally,stepRally} from './src/rally.js'
import {Run} from './src/run.js'
for(const turbo of [false,true]){
 const r=new Run(3)
 if(!r.road)initRally(r)
 let k=1
 const dt=1/120,p=r.p
 r.time=90
 while(p.s<1199&&r.mode!=='end'){
   while(nodes[k][0]<p.s)k++
   const [s,x]=nodes[k],[s0,x0]=nodes[k-1]
   const u=clamp((p.s-s0)/(s-s0),0,1)
   const target=x0+(x-x0)*u*u*(3-2*u)
   const feed=(x-x0)*6*u*(1-u)*p.speed/(s-s0)
   const steer=clamp((target-p.x)*.26+feed*.071-p.vx*.028,-1,1)
   r.cooldown=Math.max(0,r.cooldown-dt);r.shake=Math.max(0,r.shake-dt)
   stepRally(r,dt,{steer,boost:turbo,brake:false})
   assert(!r.avenue.crashes,'rally '+JSON.stringify([turbo,p,r.avenue.cars.find(c=>c.hit)]))
   if(Math.abs(p.s-s)<dt*p.speed&&s%400===0)assert(Math.abs(p.x-x)<2.7)
   if(Math.abs(p.s-s)<dt*p.speed&&s%800===540)assert(p.x*x>35)
 }
 assert(p.s>=1199)
 assert(r.forks[0].good)
}
console.log('PASS actual rally from crash to liftoff with and without boost')
