import {Run} from './src/run.js'
import assert from 'node:assert/strict'
for(const fps of [10,30,60,120])for(const i of [0,1,2,3,4]){
  for(const time of [1.01,2,12]){
    const log=[],r=new Run(i,e=>log.push(e)),p=r.p
    const [g]=r.rings
    r.mode='fly';r.time=time;r.chain=2
    Object.assign(p,{s:g.s-4.04,x:g.x<0?6:-6,y:i===0||i===3?0:15,speed:30})
    r.update(1/fps,{steer:0,lift:0})
    assert.equal(r.ringsMissed,1)
    assert.equal(r.ringsHit,0)
    assert.equal(r.chain,0)
    assert.equal(log.filter(e=>e.name==='ringMiss').length,1)
    if(time<=2){
      assert(!r.won&&!r.reached&&r.mode==='end')
      assert.equal(r.time,0)
      r.update(.22,{})
      assert.equal(log.filter(e=>e.name==='lose').length,1)
    }else{
      assert(Math.abs(r.time-(time-2-1/fps))<1e-5)
      r.update(1/fps,{})
      assert.equal(r.ringsMissed,1)
    }
  }
  const r=new Run(i),p=r.p
  for(const ring of r.rings){
    const time=r.time
    Object.assign(p,{s:ring.s-3.98,x:ring.x,y:ring.y-1.55})
    r.crossRings(p.s-.09,p.x,p.y)
    assert(ring.caught&&ring.checked)
    assert.equal(r.time,time)
  }
  assert.equal(r.ringsHit,r.rings.length)
  assert.equal(r.ringsMissed,0)
  const idle=new Run(i)
  for(let f=0;f<125*fps&&idle.mode!=='end';f++)idle.update(1/fps,{steer:0,lift:0})
  assert(!idle.won&&!idle.reached&&idle.time===0&&idle.ringsMissed>0)
}
console.log('PASS ring hits, exactly one 2 s deduction per miss, timeout and idle defeats on all five routes 10–120 fps')
