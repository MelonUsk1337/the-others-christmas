import assert from 'node:assert/strict'
import * as T from 'three'
import {makeBends} from './src/route-curve.js'
import {makeWildlife} from './src/wildlife.js'
import {powderDepth} from './src/powder.js'

for(const i of [0,4]){
  const scene=new T.Scene(),v=makeWildlife(scene,i),b=v.root
  const p={s:0,x:0,speed:30,y:0},r={i,p,score:777,mode:'fly'}
  makeBends().add(b)
  let groups=0,previous=false,maximum=0
  const color=new T.Color(),m=new T.Matrix4()
  function locations(rgb){
    const points=[]
    for(let n=0;n<b.count;n++){
      b.getColorAt(n,color)
      b.getMatrixAt(n,m)
      if(color.getHex()===rgb)points.push(new T.Vector3().setFromMatrixPosition(m))
    }
    return points
  }
  for(let s=0;s<2400;s++){
    p.s=s
    v.update(r,p,s/30,1/30,false)
    if(b.visible&&!previous)groups++
    previous=b.visible
    assert.equal(b.visible,!!b.count)
    assert(b.count<=b.instanceMatrix.count)
    maximum=Math.max(maximum,b.count)
    assert(b.instanceMatrix.array.subarray(0,b.count*16).every(Number.isFinite))
    assert(b.instanceColor.array.subarray(0,b.count*3).every(Number.isFinite))
    assert.equal(p.s,s)
    assert.equal(r.score,777)
  }
  p.s=0
  v.update(r,p,0,0,true)
  assert(b.visible)
  if(i===0){
    assert(groups>=13)
    const hare=locations(0xfffaff)[0],fox=locations(0x8097bb)[0]
    assert(hare.x<fox.x)
    assert(hare.y>powderDepth(-hare.z))
    v.update(r,p,Math.PI/11,1/60,false)
    assert(locations(0xfffaff)[0].y-hare.y>.65)
    p.s=14
    v.update(r,p,1,.016,false)
    assert(locations(0xfffaff)[0].x< -9)
    assert(locations(0x8097bb)[0].x< -7)
  }else{
    assert.equal(groups,16)
    const wing=locations(0x1384f3),cap=locations(0x43252a)[0],leaves=locations(0x7dbc1d)
    assert.equal(wing.length,6)
    assert(Math.abs(cap.x)>17)
    v.update(r,p,.17,.016,false)
    assert(wing[0].distanceTo(locations(0x1384f3)[0])>.24)
    assert(leaves[0].distanceTo(locations(0x7dbc1d)[0])>.01)
    p.s=34
    v.update(r,p,.45,.016,false)
    assert(Math.abs(locations(0x43252a)[0].x)<Math.abs(cap.x))
  }
  v.dispose()
  assert.equal(scene.children.length,0)
  console.log(i?'Rainforest':'Arctic','max',maximum,'instanced pieces, one draw + shadow')
}
