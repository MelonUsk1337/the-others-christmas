import assert from 'node:assert/strict'
import {Run} from './src/run.js'
import {hazard,house} from './src/props.js'
for(let n=0;n<5;n++){
 if(n===3)continue // dedicated street stage tested separately
 const events=[],r=new Run(n,e=>events.push(e.name))
 for(const o of r.hazards)assert(hazard(n,1,o.kind).children.length)
 assert(house(n,'land',12).children.length)
 assert(r.hazards.filter(o=>o.kind==='globe').length>=2 && r.combat.targets.length>=8)
 const u={steer:0,lift:0,brake:0,boost:0}
 r.ringBell()
 for(let i=0;i<65;i++)r.update(1/120,u)
 assert.equal(events.filter(x=>x==='bell').length,1)
 for(const ring of r.rings.slice(0,3)){
  Object.assign(r.p,{s:ring.s-4.03,x:ring.x,y:ring.y-1.55,speed:30})
  r.update(.01,u)
 }
 assert(r.ticket)
 r.complete(true,'',700,4);assert.equal(r.wave.s,400)
 r.shake=r.cooldown=0;Object.assign(r.p,{vx:0,vy:0,speed:30,s:402,air:1,y:15,x:0})
 r.surfNow();assert(r.surf&&!r.ticket)
 for(let i=0;i<120;i++)r.update(1/120,u)
 assert(r.p.speed>35&&Math.abs(r.p.sag)<.15)
 r.update(.01,{...u,brake:1});assert(!r.surf)
 console.log(n,'OK',r.hazards.length,'obstacles')
}
import {makeTroll} from './src/props.js'
for(let i=0;i<12;i++) assert(makeTroll(i).every(g=>g.children.length))
for(const fps of [30,60,120])for(const dodge of [false,true]){
 const events=[],r=new Run(0,e=>events.push(e.name))
 if(!dodge)r.p.x=-2.7
 for(let j=0;j<20*fps&&r.p.s<170;j++){
   const u={lift:0,steer:dodge&&r.trolls.some(o=>o.ball)?(r.p.s<50?1:-1):0,boost:0,brake:0}
   for(let i=0;i<120/fps;i++)r.update(1/120,u)
 }
 assert.equal(events.filter(x=>x==='splat').length,0)
 assert(!r.trolls.some(o=>o.thrown))
 assert.equal(r.pins,dodge?4:6)
 assert(events.includes('bounce'))
 console.log(fps,'Beginner bowling, no incoming snowballs',r.pins,'pins')
}
import {monkey} from './src/props.js'
import {coconuts} from './src/coconuts.js'
assert(monkey().nut.children.length)
for(const fps of [30,60,120])for(const dodge of [false,true]){
 const events=[],r=new Run(4,e=>events.push(e.name))
 assert.equal(r.monkeys.length,6)
 r.p.s=100;r.p.speed=32
 for(let j=0;j<fps*3;j++){
   r.p.s+=32/fps
   if(dodge&&j>fps*.25)r.p.y+=6/fps
   coconuts(r,1/fps)
 }
 assert.equal(events.includes('bonk'),!dodge)
 assert(events.includes('chatter')&&events.includes('toss'))
 console.log(fps,dodge?'Dodged coconut':'Coconut hit')
}
