import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initTraffic,stepTraffic,makeTraffic} from './src/traffic.js'
import {makeBends} from './src/route-curve.js'
import {steerFork} from './src/forks.js'
import {stepCombat} from './src/combat.js'

function terrain(i){
  const events=[],r=new Run(i,e=>events.push(e))
  if(!r.traffic)initTraffic(r)
  r.events=events
  return r
}

for(let i=0;i<5;i++){
  if(i===3)continue // Replaced by the Manhattan ground race, covered in test-avenue.
  const world=terrain(i),crossings=world.traffic.crossings
  assert.equal(crossings.filter(a=>a.snow).length,1)
  assert.equal(crossings.filter(a=>!a.snow).length,i<2?2:3)
  for(const [j,obj] of crossings.entries()){
    assert(world.forks.every(f=>Math.abs(obj.pass-f.s)>140))
    assert(world.tasks.every(t=>Math.abs(obj.pass-t.s)>110))
    for(const fps of [20,30,60,120])for(const speed of [23,52]){
      const dt=1/fps
      for(const [x,y,collision] of obj.snow?
        [[0,0,true],[0,4,true],[0,-7.7,true],[7,0,false],[0,9,false]]:
        [[0,0,true],[8,0,true],[-3.4,2.1,true],[0,4.1,false],[11,0,false]]){
        const r=terrain(i),a=r.traffic.crossings[j],p=r.p
        const score=r.score,time=r.time,energy=r.energy
        let warned=0
        for(let s=a.pass-156;s<a.pass+15;s+=speed*dt){
          Object.assign(p,{speed,s,x:a.bx+x,y:a.by-1.6+y})
          for(const f of r.forks)if(s>=f.s){f.good=true;f.chosen=f.dir}
          steerFork(r,{})
          stepTraffic(r,dt)
          if(r.traffic.warning){
            warned+=dt
            assert(r.traffic.warning.startsWith(a.snow?'Snögubbe!':'Flygplan!'))
          }
        }
        assert.equal(!!a.hit,collision)
        assert.equal(r.time,time)
        assert.equal(r.score,score)
        assert.equal(r.events.length,collision?1:0)
        if(collision){
          assert.equal(r.events[0].name,'ram')
          assert.equal(r.energy,energy-.2)
          assert(r.shake>0)
          assert(warned>2.42,'warning too short '+[i,j,dt,speed,warned])
        }
      }
    }
    const b=terrain(i),a=b.traffic.crossings[j],p=b.p
    b.combat.targets=[];b.hazards=[]
    for(let s=a.pass-160;s<a.pass+10;s++){
      Object.assign(p,{speed:40,s,x:a.bx,y:a.by-1.6})
      stepTraffic(b,1/40)
      stepCombat(b,1/40,{shoot:true})
      assert(!b.combat.lock)
    }
    assert.equal(b.combat.hits,0)
    assert(a.hit)
  }
  const scene=new T.Scene(),v=makeTraffic(scene,world)
  makeBends().add(v.root)
  v.update(world,0,0,true)
  assert(!v.root.visible)
  let planes=0,balloons=0
  for(let s=0;s<2400;s++){
    world.p.s=s;world.p.speed=40;world.clock=s/40
    stepTraffic(world,1/40)
    v.update(world,world.clock,1/40,false)
    scene.updateMatrixWorld()
    if(!v.root.visible)continue
    for(const m of v.root.children){
      assert(m.count<=m.instanceMatrix.count)
      assert(m.instanceMatrix.array.every(Number.isFinite))
      assert(m.instanceColor.array.every(Number.isFinite))
      assert(m.matrixWorld.elements.every(Number.isFinite))
    }
    const current=crossings.find(a=>a.active)
    if(current.pass===s){
      assert(Math.abs(v.root.position.x-current.bx)<1e-6)
      assert(Math.abs(v.root.position.y-current.by)<1e-6)
      if(current.snow)balloons++
      else planes++
    }
  }
  assert.equal(planes+balloons,crossings.length)
  v.dispose()
  assert(!scene.children.length)
}
console.log('PASS oncoming aircraft and balloons, warning time, collision volumes, invulnerability, cleanup')
