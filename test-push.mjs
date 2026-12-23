import assert from 'node:assert/strict'
import {makeTeam} from './src/team.js'
import {beginDescent,afterBreakaway,ride,surface} from './src/downhill.js'
import {MathUtils,PerspectiveCamera,Vector3} from 'three'
import {alpineCamera} from './src/alpine-camera.js'
const rig=makeTeam(),root=rig.root
const hands=[['Bell shoulder',.67,.103,-.098],['Rein shoulder',-.158,-.115,-.732]]
for(const fps of [30,60,120])for(const aspect of [16/9,430/932]){
  const q=beginDescent({x:-6,speed:32})
  afterBreakaway(q)
  const camera=new PerspectiveCamera(60,aspect,.24,1400)
  assert.equal(q.phase,'push')
  const strokes=[false,false]
  let last=0
  for(let i=0;i<fps*50;i++){
    const a=q.gates.find(g=>!g.taken&&!g.missed)
    const steer=a?MathUtils.clamp((a.x-q.x-.21*q.vx)/4,-1,1):0
    ride(q,1/fps,{steer})
    if(i<2*fps){
      root.position.set(q.x,q.y+.035,-q.s)
      root.rotation.set(q.pitch,q.yaw,q.bank,'YXZ')
      rig.update(q.time,1/fps,{...q,descent:q,bellAge:5})
      root.updateMatrixWorld(true)
      alpineCamera(camera,q,1/fps)
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite))
      assert.ok(q.speed>=last&&q.speed-last<27/fps,'smooth acceleration into ride')
      last=q.speed
      if(q.drive>.95){
        for(const [name,...offset] of hands){
          const hand=root.getObjectByName(name).localToWorld(new Vector3(...offset))
          const screen=hand.clone().project(camera)
          assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<1)
          assert.ok(Math.abs(hand.x)>.88&&Math.abs(hand.y-surface(hand.x,-hand.z))<.145,'mitten touches powder beside runner')
        }
        strokes[Math.floor(q.stroke)]=true
      }
      if(q.time>=1.8){
        assert.equal(q.phase,'ride')
        assert.equal(q.depth,0)
        for(const [name] of hands)assert.equal(root.getObjectByName(name).scale.x,1)
      }
    }
    if(q.phase==='done')break
  }
  assert.deepEqual(strokes,[true,true])
  assert.deepEqual([q.phase,q.hits,q.clean,q.jumps,q.gates.filter(g=>g.taken).length],['done',0,4,4,10])
}
console.log('Two visible push-offs, smooth handover, 4 jumps and 10 stars at 30/60/120 fps in both orientations')
