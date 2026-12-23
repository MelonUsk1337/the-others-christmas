import assert from 'node:assert/strict'
import {Run,initPlayer,clamp,stages} from './src/run.js'
import {initDamage} from './src/damage.js'
import {fly} from './src/flight.js'
const limit=x=>clamp(x,-1,1)

// Compare identical one-second inputs, then release all controls for a second.
// The flight model is arcade-like. These checks cover direction and inertia,
// not a claim of conservation of energy for a powered team.
function sweep(fps,boost,lift){
 const p={...initPlayer(1),y:17,speed:boost?52:30}
 const tick=u=>fly(p,{floor:3.5,cruise:30,...u},1/fps)
 for(let i=0;i<fps;i++)tick({boost,lift})
 const pass={...p}
 for(let i=0;i<fps;i++)tick({})
 const coast={...p}
 for(let i=0;i<fps*3;i++)tick({})
 const settle={...p}
 for(let i=0;i<fps*5;i++)tick({lift:-1,boost:1})
 assert(p.y>=3.5&&p.y<3.6)
 for(let i=0;i<fps*5;i++)tick({lift:1,boost:1})
 assert(p.y<=33&&p.y>32.9)
 return {pass,coast,settle}
}
for(const boost of [0,1]){
 let baseline
 for(const fps of [20,30,60,120]){
   const [down,level,up]=[-1,0,1].map(lift=>sweep(fps,boost,lift))
   assert(down.pass.y<level.pass.y&&level.pass.y<up.pass.y)
   assert(down.pass.pitch<0&&up.pass.pitch>0)
   assert(down.pass.speed>level.pass.speed+1&&level.pass.speed>up.pass.speed+1)
   assert(down.pass.speed>down.coast.speed&&down.coast.speed>level.coast.speed)
   assert(level.coast.speed>up.coast.speed&&down.coast.speed>down.settle.speed)
   const speeds=[down,level,up].flatMap(a=>[a.pass.speed,a.coast.speed])
   if(baseline)assert(speeds.every((v,i)=>Math.abs(v-baseline[i])<1e-6))
   else baseline=speeds
 }
 console.log(boost?'Turbo':'Cruise','m/s after one second → after release',
   ['dive','level','climb'].map((l,i)=>l+' '+baseline[i*2].toFixed(2)+' → '+baseline[i*2+1].toFixed(2)).join(', '))
}

// Continuous runs on all courses. Only legal control inputs are applied.
// The pilot holds boost throughout, but the normal battery, collision
// penalties, weather, auto takeoff, roofs, time limit and repairs all apply.
function testProfile(index,fps){
 const dt=1/fps,r=new Run(index)
 initDamage(r)
 const p=r.p
 let peak=0,power=0,flight=0,visited=0
 while(r.mode!=='end'&&r.clock<130){
   const u={steer:0,lift:0,boost:false,brake:false}
   const ring=r.rings.find(g=>!g.checked)
   const task=r.task
   const aim=r.aim
   if(r.mode==='sort')r.choose(r.puzzle.answer)
   if(r.mode==='fly'){
     const street=r.road&&p.s<1200
     const g=task&&(!ring||task.s<ring.s)?r.goal():ring||r.goal()
     let x=g.x,y=g.y-(ring===g?1.55:0)
     if(aim&&!aim.land&&!r.road&&task.s-p.s<142)x=task.x
     if(street){
       const car=r.avenue.cars.find(c=>c.pass>p.s-5)
       if(car&&car.pass<g.s+20)x=car.gap
     }
     u.steer=limit((x-p.x-p.vx*(street?.21:.36))*.34)
     u.lift=limit((y-p.y-p.vy*.17)*.41)
     u.boost=true
     u.shoot=!!r.combat.lock&&r.combat.heat<.7
     if(aim?.ready&&(!r.road||aim.d<41))r.press()
     flight+=dt;if(r.boost>.7)power+=dt
   }
   const s=p.s
   r.update(dt,u)
   peak=Math.max(peak,p.speed)
   for(const [key,value] of Object.entries(p))if(typeof value==='number')assert(Number.isFinite(value),key)
   assert(p.s>=s-1e-6&&p.s-s<=82*dt+.01)
   assert(p.y>=-1e-6&&p.y<=33.001&&p.speed<=82.001&&p.speed>=0)
   assert(Math.abs(p.x)<=(r.road?10.801:22.001))
   if(ring&&ring.checked){
     assert(ring.caught,stages[index][0]+' @ '+fps+' fps, missed ring at '+ring.s)
     visited++
   }
 }
 assert(r.won&&r.reached&&r.delivered===5&&r.hp>0)
 assert(r.forks.every(f=>f.good))
 assert.equal(r.ringsHit,r.rings.length)
 assert.equal(visited,r.rings.length)
 assert.equal(r.ringsMissed,0)
 assert(power>flight*.75&&peak>52)
 return {visited,peak,power:power/flight,hp:r.hp}
}
const fps=[20,30,60,120]
for(const [i,[name]] of stages.entries()){
 const samples=fps.map(hz=>testProfile(i,hz))
 console.log(name,samples[0].visited,'rings, all forks and stops, peak',
   Math.max(...samples.map(v=>v.peak)).toFixed(1),'m/s, minimum turbo',
   Math.round(100*Math.min(...samples.map(v=>v.power)))+'%, remaining HP',samples.map(v=>v.hp).join('/'))
}
console.log('PASS continuous flight and rally, 20/30/60/120 fps, all ring sequences')
