import assert from 'node:assert/strict'
import {Run,clamp,stages} from './src/run.js'
import {initWorkshop} from './src/garage.js'
import {initRival} from './src/rival.js'
import {initWishes} from './src/wishes.js'
import {initExpress} from './src/express.js'
import {initRevenge} from './src/revenge.js'
import {lobGuide,lob} from './src/lob.js'

const limit=x=>clamp(x,-1,1)
// One clean run followed by two deliberate misses per stage. Override
// cadence with TEST_FPS=20/30/60/120 in fresh processes, as the game
// intentionally retains per-city ghost data while the page is open.
function flyRoute(index,misses=[],fps=Number(process.env.TEST_FPS)||60){
 const dt=1/fps,events=[],throws=[]
 const r=new Run(index,e=>events.push({...e,s:r.p.s,score:r.score,time:r.time}))
 initWorkshop(r);initRival(r);initWishes(r);initExpress(r);initRevenge(r)
 const p=r.p
 assert.equal(r.extras.length,10)
 assert.equal(new Set([...r.tasks,...r.extras].map(h=>h.n)).size,15)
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
     if(aim&&!aim.land&&!r.road&&task&&task.s-p.s<142)x=task.x
     if(street){
       const car=r.avenue.cars.find(c=>c.pass>p.s-5)
       if(car&&car.pass<g.s+20)x=car.gap
     }
     u.steer=limit((x-p.x-p.vx*(street?.21:.36))*.34)
     u.lift=limit((y-p.y-p.vy*.17)*.41)
     u.boost=true
     u.shoot=!!r.combat.lock&&r.combat.heat<.7
     const a=r.chimney
     if(a&&a.s-p.s<75){
       const target=r.target
       assert(target&&a.s===target.s)
       const guide=lobGuide(r,a)
       const miss=misses.includes(target.n)
       const side=miss?(guide.side>0?-1:1):guide.side
       const shot=lob(r,a,side,guide.power)
       assert.equal(shot.ready,!miss,JSON.stringify([index,p.s,a,guide,shot]))
       assert.equal(shot.perfect,!miss)
       throws.push(target.n)
       assert(r.throwParcel(side,guide.power))
       assert.equal(r.airmail.to.n,target.n)
       assert.equal(r.airmail.ready,!miss)
       assert.equal(r.chimney,null)
       assert.equal(r.throwParcel(side,guide.power),false)
     }else if(aim?.land&&aim.ready)r.press()
   }
   r.update(dt,u)
   assert(Number.isFinite(p.x+p.y+p.speed+p.s+r.time+r.score),stages[index][0]+' state at '+p.s)
 }
 return {r,events,throws}
}
function confirm({r,events,throws},misses=[]){
 const all=[...r.tasks,...r.extras]
 assert.equal(r.delivered,5)
 assert.equal(r.extraHits,10-misses.length)
 assert(r.reached&&r.won)
 assert.equal(new Set(throws).size,r.road?15:13)
 assert.equal(throws.length,r.road?15:13)
 for(const h of all)assert.equal(h.ok,!misses.includes(h.n))
 const penalties=events.filter(e=>e.name==='miss')
 assert.equal(penalties.length,misses.length)
 assert(penalties.every(e=>e.message.includes('−100')))
 const rewards=events.filter(e=>e.name==='parcel')
 assert.equal(rewards.length,10-misses.length)
 assert(rewards.every(e=>e.message.includes('+350')&&e.message.includes('+1 s')))
 // Reconstruct the score from player-visible rewards. Auto-repair,
 // time and fuel changes have similar labels but do not grant points.
 let sum=r.timeBonus
 for(const e of events){
   if(['troll','bullseye','success','correct','wish','parcel','rejoin'].includes(e.name))sum+=Number(e.message.match(/\+(\d+)/)[1])
   if(e.name==='ring')sum+=Number(e.message.match(/\+(\d+)/)?.[1]??(e.message.includes('surf')?75:0))
   if(['hit','miss','wrong'].includes(e.name))sum-=Number(e.message.match(/−(\d+)/)[1])
 }
 assert.equal(r.score,sum)
}
for(const [i,[name]] of stages.entries()){
 const first=flyRoute(i)
 confirm(first)
 assert.equal(first.r.ringsHit,first.r.rings.length)
 assert.equal(first.r.revenge.parcels.length,0)
 const misses=[5,14]
 const second=flyRoute(i,misses)
 confirm(second,misses)
 assert.equal(second.r.revenge.parcels.length,1)
 assert(second.r.revenge.parcels[0].gold)
 const again=new Run(i)
 initExpress(again)
 const rev=initRevenge(again)
 assert.deepEqual(rev.parcels.map(a=>a.n),misses)
 assert(rev.parcels.every(a=>!a.gold))
 console.log(name,first.r.score+' points (15/15), '+second.r.score+' points (13/15), '+first.r.ringsHit+'/'+first.r.rings.length+' rings')
}
console.log('PASS five full express routes, bonus round, deliberate missed throws, score reconstruction and ghost retries')
