import assert from 'node:assert/strict'
import {surface,beginDescent,ride,crests} from './src/downhill.js'

const close=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,`${a} vs ${b}`)
assert.equal(crests.length,4)
for(const x of [-24,-16,-7,0,9,16,24]){
  for(const s of [-40,0,45,...crests.flatMap(p=>[p-18,p,p+11]),525,535,610,640,720]){
    const y=surface(x,s)
    assert(Number.isFinite(y))
    if(s>=610)assert.equal(y,0)
    close(surface(x,s-.001),surface(x,s+.001),.003)
    // The lip is smooth, not a velocity discontinuity in the snow.
    close((surface(x,s+.001)-y)*1000,(y-surface(x,s-.001))*1000,.001)
  }
}
function guide(q){
  const next=q.gates.find(g=>!g.taken&&!g.missed)
  return next?Math.min(1,Math.max(-1,(next.x-q.x-.21*q.vx)/4)):0
}
function run(fps,controls,p={}){
  const q=beginDescent(p)
  assert.equal(q.phase,'fall')
  let first=0,meet=0,prevS=0,maxHeight=0,arcTime=0
  for(let i=0;i<65*fps && q.phase!=='done';i++){
    const was=q.phase,air=q.air,vy=q.vy
    ride(q,1/fps,controls(q))
    assert(q.s>=prevS&&q.s<=640&&Math.abs(q.x)<=16)
    assert(q.phaseTime>=0&&q.time>=0&&q.hit>=0&&q.hit<=1&&q.landing>=0&&q.landing<=1)
    assert(Number.isFinite(q.vx+q.vy+q.y+q.speed+q.pitch+q.yaw+q.bank))
    if(q.phase==='ride'){
      if(was==='fall'){first=q.time;close(first,2.1,1/fps+.001)}
      const height=q.y-surface(q.x,q.s)
      assert(height>=-1e-6)
      maxHeight=Math.max(maxHeight,height)
      if(!q.air)close(height,0)
      if(q.air&&air&&was==='ride'){
        close(q.vy,vy-9.81/fps,1e-5)
        arcTime+=1/fps
      }
    }
    if(q.phase==='meet'){
      if(was==='ride')meet=q.time-q.phaseTime
      assert.equal(q.s,640)
      assert.equal(Math.hypot(q.x,q.y,q.vx,q.vy,q.speed,q.pitch,q.yaw,q.bank),0)
    }
    prevS=q.s
  }
  assert(first>0&&meet>first)
  assert.equal(q.phase,'done')
  close(q.time-meet,6,.009)
  assert(q.gates.every(g=>g.taken!==g.missed))
  assert.equal(q.score,q.gates.filter(g=>g.taken).length*100+q.clean*50)
  assert.equal(q.hits,q.obstacles.filter(o=>o.hit).length)
  assert(q.jumps<=crests.length && q.clean<=q.jumps)
  assert.equal(ride(q,.1).time,q.time)
  return {q,first,meet,maxHeight,arcTime}
}

for(const fps of [15,30,60,90,120,144]){
  for(const speed of [23,26,27]){
    const {q,first,meet,maxHeight,arcTime}=run(fps,s=>({steer:guide(s)}),{speed,x:-15})
    assert.equal(q.score,1200)
    assert.equal(q.hits,0)
    assert.equal(q.clean,4)
    assert(maxHeight>4&&arcTime>4)
    assert(meet-first>=21&&meet-first<=27)
  }
}
const ordinary=run(60,q=>({steer:guide(q)}))
const turbo=run(60,q=>({steer:guide(q),boost:true}))
const cautious=run(60,q=>({steer:guide(q),brake:true}))
assert.equal(turbo.q.score,1200)
assert(turbo.meet<ordinary.meet&&ordinary.meet<cautious.meet)
console.log('PASS  18 slalom runs at 15–144 fps, all stars and four clean landings. Descent',ordinary.meet.toFixed(2),'s. Turbo',turbo.meet.toFixed(2),'s.')
// Aim the runners down the actual landing face. A neutral touchdown
// keeps its original velocity. The aligned run gains 6 m/s for exactly 2 s.
function touchdown(pitch){
  const q=beginDescent()
  while(!q.jumps||q.y+q.vy/120>surface(q.x+q.vx/120,q.s+q.speed/120)){
    ride(q,1/120,{steer:guide(q)})
    assert(q.s<170)
  }
  q.pitch=pitch
  const initial=q.speed
  ride(q,1/120)
  assert.equal(q.air,0)
  assert(Math.abs(q.speed-initial+.00075*initial*initial/120-(pitch===0?0:6))<1e-6)
  return q
}
const neutral=touchdown(0)
assert.equal(neutral.surge,0)
assert.equal(neutral.clean,0)
const rewarded=touchdown(-.25)
assert.equal(rewarded.surge,2)
for(let tick=1;tick<=240;tick++){
  ride(rewarded,1/120,{steer:guide(rewarded)})
  close(rewarded.surge,2-tick/120)
}
for(const fps of [15,30,60,120])for(const amount of [.25,.5,.75,1]){
  const {q}=run(fps,s=>({steer:guide(s),boost:amount}))
  assert.equal(q.hits,0)
  assert.equal(q.clean,4)
  assert.equal(q.surge,0)
  assert.equal(q.score,1200)
}
console.log('PASS  Two-second landing bonus and 16 full slaloms with varying turbo.')
for(const fps of [15,30,60,120]){
  const offRoute=run(fps,()=>({steer:1}))
  assert(offRoute.q.hits>0)
  assert(offRoute.q.gates.some(g=>g.missed))
  const left=run(fps,()=>({steer:-1,lift:-1,boost:1}))
  assert(left.q.hits>0)
  run(fps,q=>({steer:Math.sin(q.time*2),boost:1,lift:Math.cos(q.time*8)}))
  run(fps,()=>({steer:NaN,lift:NaN,brake:Infinity,boost:NaN}),{x:Infinity,speed:NaN})
}
console.log('PASS  Edge deflections, collisions, misses, invalid inputs, braking, six-second meetup.')

// Exercise the real transition path. During a rescue only the descent clock
// advances. Flight position, stage time and the next delivery remain frozen.
import {Run} from './src/run.js'
const coast={steer:0,lift:0,boost:0,brake:0}
function collide(run){
  const {p}=run
  run.hazards=[{s:p.s+4,bx:p.x,y:p.y+1.6,amp:0,phase:0}]
  run.update(1/120,coast)
  assert.equal(run.hazards[0].hit,true)
}
function finishSegment(run,fps){
  for(let i=0;i<60*fps && run.mode==='downhill';i++)
    run.update(1/fps,{...coast,steer:guide(run.descent)})
  assert.notEqual(run.mode,'downhill')
}
for(const fps of [30,60,120]){
  const events=[], run=new Run(0,e=>events.push(e.name))
  assert.equal(run.detach(true),true)
  finishSegment(run,fps)
  assert.equal(run.mode,'end')
  assert.equal(run.slopeResult.stars,10)
  assert.equal(run.slopeResult.clean,4)
  assert.equal(run.slopeResult.points,1200)
  assert.equal(run.score,1200)
  assert.equal(run.slopeResult.hits,0)
  assert.deepEqual(events.filter(e=>['detach','hitch','bell','finish','rejoin'].includes(e)),['detach','hitch','bell','finish'])
}
for(const fps of [30,60,120]){
  const events=[],run=new Run(0,e=>events.push(e.name))
  run.cur=2;run.score=1700
  Object.assign(run.p,{s:1024,x:3,y:15,speed:30,air:1})
  for(const g of run.rings)if(g.s<1030)g.checked=true
  collide(run)
  assert.equal(run.mode,'downhill')
  assert.equal(run.score,1700-120)
  const {clock,time,cur}=run,pos={s:run.p.s,y:run.p.y,x:run.p.x}
  finishSegment(run,fps)
  assert.equal(run.mode,'fly')
  assert.equal(run.descent,null)
  assert.equal(run.time,time)
  assert.equal(run.clock,clock)
  assert.equal(run.cur,cur)
  for(const key of Object.keys(pos))assert.equal(run.p[key],pos[key])
  assert.equal(run.score,1580+run.slopeResult.points)
  assert.equal(run.slopeResult.points,1200)
  assert(run.cooldown>0)
  run.cooldown=0
  collide(run)
  assert.equal(run.mode,'fly')
  assert.equal(run.score,1580+1200-120)
  assert.deepEqual(events.filter(e=>['hit','detach','hitch','bell','rejoin'].includes(e)),['hit','detach','hitch','bell','rejoin','hit'])
}
console.log('PASS  Standalone, a true mid-flight collision, frozen delivery clock, bonus, rejoin and second collision.')
