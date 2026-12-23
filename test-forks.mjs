import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {fly} from './src/flight.js'
import {createForks,steerFork,resolveFork,forkHint,makeForkView} from './src/forks.js'
import {makeBends} from './src/route-curve.js'

function terrain(i){
  const events=[],r=new Run(i,e=>events.push(e))
  if(!r.forks)createForks(r)
  r.events=events
  return r
}

for(let i=0;i<5;i++){
  if(i===3)continue // Replaced by the Manhattan ground race, covered in test-avenue.
  const r=terrain(i)
  assert.equal(r.forks.length,3)
  assert.equal(r.forks[1].dir,-r.forks[0].dir)
  assert.equal(r.forks[2].dir,r.forks[0].dir)
  for(const [j,g] of r.forks.entries()){
    assert.equal(g.s,540+j*800)
    assert.equal(g.penalty,3+.5*i)
    assert(g.x*g.dir>=2)
    assert.equal(g.x,r.rings.find(a=>a.s===g.s+26).x)
    const scene=new T.Scene(),v=makeForkView(scene)
    const bends=makeBends()
    bends.add(v.root)
    const input={steer:0,lift:0}
    assert.deepEqual(steerFork(r,input),input)
    assert.equal(v.update(r,0,true),false)
    for(const good of [true,false]){
      for(const fps of [10,30,60,120]){
        const r=terrain(i),p=r.p,f=r.forks[j],dt=1/fps
        const start=r.time
        r.energy=.26
        Object.assign(p,{x:0,y:f.y-1.6,s:f.s-130,air:1,speed:41})
        steerFork(r,input)
        assert(!r.fork&&!forkHint(r))
        let maxX=0,maxY=0
        while(p.s<f.s+135){
          const d=p.s-f.s
          const a=f.chosen?input:{steer:good?f.dir:-f.dir,lift:0}
          const u=steerFork(r,a),hint=forkHint(r)
          if(d>=-126&&d<0){
            assert.equal(r.fork,f)
            assert.equal(hint.guide,f.dir>0?'← +3 s  ·  Turbo →':'← Turbo  ·  +3 s →')
            assert(hint.help.includes(String(f.penalty).replace('.',',')))
            assert.equal(u,a)
          }else if(d>=0&&d<=94){
            assert(hint.guide.includes(good?'Genväg':'Omväg'))
            if(!good)maxY=Math.max(maxY,p.y-f.y+1.6)
            maxX=Math.max(maxX,Math.abs(p.x))
          }else assert(!hint)
          const block=v.update(r,1,true)
          assert.equal(block,d>=-126&&d<85)
          if(v.root.visible){
            const [main,right,side,wrong]=v.root.children
            assert.equal(right.visible,d<0)
            assert.equal(wrong.visible,d<0)
            assert(right.position.x*f.dir>=2)
            assert(wrong.position.x*f.dir<=-2)
            assert.equal(right.position.z,-f.s)
            if(d>=22){
              assert.equal((good?side:main).material.uniforms.fade.value,0)
            }
          }
          const s=p.s,x=p.x
          fly(p,{...u,ground:false,floor:3.5,rising:0,cruise:41,wind:0,brake:0,boost:0},dt)
          resolveFork(r,s,x)
          assert(Number.isFinite(p.x+p.y+p.s))
        }
        assert.equal(f.good,good)
        assert.equal(f.chosen,good?f.dir:-f.dir)
        assert.equal(r.events.length,1)
        assert.equal(r.events[0].name,good?'shortcut':'detour')
        assert.equal(r.time,good?start:start-f.penalty)
        assert.equal(r.energy,good?.5:.26)
        assert(maxX>8)
        if(!good)assert(maxY>4,'outer lift '+maxY)
        assert(!r.fork)
        assert(!v.root.visible)
      }
    }
    const a=terrain(i),f=a.forks[j]
    a.time=f.penalty-.1
    Object.assign(a.p,{x:0,y:14,s:f.s-1})
    steerFork(a,input)
    a.p.s=f.s+2
    resolveFork(a,f.s-1,0)
    assert.equal(a.time,0)
    assert.equal(a.mode,'end')
    assert(!a.won)
    assert.equal(a.events[0].name,'detour')
    const b=terrain(i)
    b.p.s=g.s-1
    steerFork(b,input)
    b.p.s=g.s+8;b.p.x=g.dir*6
    resolveFork(b,g.s-1,0)
    assert.equal(b.fork.good,false,'the crossing, not the end of the frame, counts')
    assert.equal(v.update(b,0,false),false)
    assert(!v.root.visible)
    v.root.traverse(o=>{
      if(!o.geometry)return
      assert(o.geometry.attributes.position.array.every(Number.isFinite))
      if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite))
    })
  }
}
// One actual scoring ring shared by the two visible branches. No double
// time reward, no forced ring miss, and no free time for a central line.
for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  for(const [side,dx,dy,gold] of [[-1,0,0,true],[-1,1.4,1.3,true],[-1,0,2.51,false],[-1,2.6,0,false],[0,0,0,false],[1,0,0,false]]){
    const r=terrain(i),p=r.p,f=r.forks[j],scene=new T.Scene(),v=makeForkView(scene)
    r.mode='fly';r.energy=.1
    const start=r.time,altitude=r.road&&j===2?19:f.y
    Object.assign(p,{s:f.s-.2,x:(side*6.5+dx)*f.dir,y:altitude-1.55+dy})
    f.mid.node=new T.Group()
    f.mid.node.position.set(f.mid.x,f.mid.y,-f.mid.s)
    steerFork(r,{})
    const before=f.mid.node.position.clone()
    assert(forkHint(r).guide.includes('+3 s'))
    assert(v.update(r,1,true))
    const gate=v.root.children[3],hoop=v.root.children[4]
    assert.equal(gate.position.y,altitude)
    assert(Math.abs(gate.position.x+6.5*f.dir)<1e-8)
    assert(Math.abs(hoop.position.x-gate.position.x)<1e-8)
    const crossing=p.s
    p.s=f.s+.2
    resolveFork(r,crossing,p.x)
    resolveFork(r,crossing,p.x)
    assert.equal(f.gold,gold)
    assert.equal(f.good,gold||side>0)
    assert.equal(r.time,start+(gold?3:side>0?0:-f.penalty))
    assert.equal(r.events.length,1)
    assert(Math.abs(r.energy-(side>0?.34:.1))<.00001)
    v.update(r,1.1,true)
    if(gold){
      assert.equal(f.mid.x,-6.5*f.dir)
      assert.equal(f.mid.y,altitude)
      assert(hoop.position.equals(before))
      assert(f.mid.node.position.equals(new T.Vector3(f.mid.x,f.mid.y,-f.mid.s)))
      assert(forkHint(r).guide.includes('+3 s'))
      p.s=f.mid.s-3.98
      r.crossRings(p.s-.08,p.x,p.y)
      assert.equal(r.ringsHit,1)
      assert.equal(r.ringsMissed,0)
      assert.equal(r.score,75)
    }else assert(before.equals(f.mid.node.position))
    p.s=f.s+24
    v.update(r,1.2,true)
    assert.equal(hoop.visible,false)
    const [main,,alt]=v.root.children
    assert.equal((side>0?alt:main).material.uniforms.fade.value,0)
  }
}
// During automatic lift the player controls lateral steering only.
for(const fps of [10,30,60,120])for(const j of [0,1,2]){
  const r=terrain(3),f=r.forks[j],p=r.p
  r.mode='fly'
  Object.assign(p,{s:f.s-1,x:-6.5*f.dir,y:[0,14.18,17.45][j],air:+(j!==0),speed:31})
  for(let n=0;n<fps*2&&p.s<f.mid.s;n++)r.update(1/fps,{steer:0,lift:0})
  assert(f.gold&&f.mid.caught,'NY precision line at '+f.s+' / '+fps)
}
console.log('PASS 15 crossroads, turbo/bonus/penalty, no double rewards, NY lift, mirrored hoop, 10–120 fps')
