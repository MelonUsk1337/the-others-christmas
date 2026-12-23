// Node scene integration. This exercises the geometry, transforms, weather and
// timing, but deliberately does not pretend to create a WebGL context.
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeSky} from './src/sky.js'
import {makeSlope} from './src/slope.js'
import {makeParticles} from './src/particles.js'
import {alpineCamera} from './src/alpine-camera.js'
import {beginDescent,ride,surface,crests} from './src/downhill.js'

const {smoothstep,clamp}=T.MathUtils
const clips=[]
function run(width,height,fps) {
  const size=width+'×'+height,scene=new T.Scene()
  scene.fog=new T.Fog(0x9ab8e2,65,390)
  const camera=new T.PerspectiveCamera(60,width/height,.24,1400)
  const sky=makeSky(scene,0),particles=makeParticles(scene,0),slope=makeSlope(scene)
  const q=beginDescent({speed:26}),dt=1/fps
  const p=new T.Vector3(),pose=new T.Euler(0,0,0,'YXZ')
  const bounds=new Map(),dawnColor=new T.Color(0xffbb95)
  // Probe representative positions in the rig's local coordinate frame (m).
  function probe(key,x,y,z) {
    p.set(x,y,z).applyEuler(pose)
    p.x+=q.x;p.y+=q.y+.035;p.z-=q.s
    p.project(camera)
    assert(Number.isFinite(p.x+p.y+p.z)&&Math.abs(p.z)<1,size+' '+key+' depth')
    const extent=Math.max(Math.abs(p.x),Math.abs(p.y))
    if(extent>(bounds.get(key)?.extent||0))bounds.set(key,{extent,s:q.s,t:q.phaseTime,x:p.x,y:p.y})
  }
  let minClearance=Infinity,seenPowder=false,starCount=0,frames=0
  for(;frames<fps*65;frames++){
    if(frames){
      const target=q.gates.find(g=>!g.taken&&!g.missed)
      const steer=target?clamp((target.x-q.x-.21*q.vx)/4,-1,1):0
      ride(q,dt,{steer})
    }
    const dawn=.23+.43*smoothstep(q.s,80,635)
    const wind=2.1+1.95*Math.sin(1.47*q.time)
    const gust=.12+.34*smoothstep(q.s,222,296)*(1-smoothstep(q.s,324,408))
    scene.fog.color.set(0x8dafe0).lerp(dawnColor,dawn*.72)
    alpineCamera(camera,q,dt)
    sky.update(camera,q.time,gust,0,dawn)
    slope.update(q,q.time,dt)
    const stars=q.gates.filter(g=>g.taken).length
    if(stars>starCount)particles.burst(q.x,q.y+1.6,-q.s,0xffc64a,120)
    starCount=stars
    particles.update(q,camera,q.time,dt,gust,q.boost,wind,0)
    minClearance=Math.min(minClearance,camera.position.y-surface(camera.position.x,-camera.position.z))
    pose.set(q.pitch,q.yaw,q.bank,'YXZ')
    const meet=q.phase==='meet'||q.phase==='done'
    const stage=meet?'reunion':q.stop?'braking':q.phase
    probe(stage+' seat',0,1.37,-.375)
    for(const side of [-1,1]){
      probe(stage+' runner',side*.86,.10,1.50)
      probe(stage+' bow',side*.86,.79,-1.84)
    }
    if(meet){
      const t=q.phase==='done'?6:q.phaseTime
      probe('first pair',-1,1,-4.08)
      probe('first pair',1,1,-4.08)
      if(t<.12||t>=5.88)probe('wide shot nose',0,2,-12.5)
      if(t>=1&&t<=4.36){
        const walk=smoothstep(t,1.05,2.52)-smoothstep(t,3.43,4.38)
        probe('Santa on foot',-1.854,1.1,-.375-2.37*walk)
      }
      if(t>=2.6&&t<3.2)probe('clasp',-1,1,-2.36)
    }
    if(frames%fps===0){
      scene.updateMatrixWorld(true)
      assert(scene.getObjectByName('Aurora').visible)
      seenPowder||=scene.getObjectByName('Champagne snow').visible
      scene.traverseVisible(o=>{
        assert(o.matrixWorld.elements.every(Number.isFinite),o.name)
        if(o.isInstancedMesh){
          assert(o.count<=o.instanceMatrix.count,o.name)
          assert(o.instanceMatrix.array.every(Number.isFinite),o.name)
        }
      })
    }
    if(q.phase==='done')break
  }
  assert.equal(q.phase,'done')
  assert.equal(starCount,10)
  assert.equal(q.clean,4)
  assert.equal(q.hits,0)
  assert(minClearance>1&&seenPowder)
  assert(bounds.has('clasp')&&bounds.has('wide shot nose'))
  for(const [key,m] of bounds){
    if(m.extent>=1)clips.push(size+' '+key+' at '+m.s.toFixed(1)+'m, phase '+m.t.toFixed(2)+'s, NDC '+m.x.toFixed(2)+','+m.y.toFixed(2))
  }
  console.log(size,fps+' fps, '+frames+' frames, clearance '+minClearance.toFixed(2)+'m, worst extent '+Math.max(...Array.from(bounds.values(),m=>m.extent)).toFixed(3))
  slope.dispose();particles.dispose();sky.dispose()
  assert.equal(scene.children.length,0)
}
for(const [w,h,fps] of [[393,852,60],[852,393,60],[16,9,60],[375,812,30]])run(w,h,fps)
assert.deepEqual(clips,[],'Off-screen focal points: '+clips.join(' / '))
console.log('PASS  Snow, particles, sky, camera framing, reunion and cleanup')

// At full speed check against both the actual perspective frustum and
// the intervening snow. At least one flag must be readable for >2 s.
for(const [w,h] of [[393,852],[852,393],[333,416],[690,438]]){
  const q=beginDescent(),c=new T.PerspectiveCamera(60,w/h,.24,1400)
  const v=new T.Vector3(),seconds=crests.map(()=>0)
  while(q.jumps<4&&q.s<500){
    alpineCamera(c,q,1/60)
    const s=crests[q.jumps],g=c.position
    if(s-q.s<=99)for(const x of [-14,14]){
      const y=surface(Math.sign(x)*16.3,s)+5
      v.set(x,y,-s).project(c)
      if(Math.abs(v.x)>.93||Math.abs(v.y)>.93)continue
      let blocked=false
      for(let u=.03;u<1;u+=.05){
        if(surface(x*u+g.x*(1-u),s*u-g.z*(1-u))+.26>=y*u+g.y*(1-u)){blocked=true;break}
      }
      if(!blocked){seconds[q.jumps]+=1/60;break}
    }
    const target=q.gates.find(g=>!g.taken&&!g.missed)
    ride(q,1/60,{steer:clamp((target.x-q.x-.21*q.vx)/4,-1,1),boost:true})
  }
  assert(seconds.every(n=>n>2))
  console.log(w+'×'+h,'full turbo, visible flags in seconds',seconds.map(x=>+x.toFixed(2)))
}
