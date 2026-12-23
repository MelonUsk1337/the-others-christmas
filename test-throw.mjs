import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {makeTeam} from './src/team.js'
import {beginDescent} from './src/downhill.js'

const {root,bell,update}=makeTeam()
const box=root.getObjectByName('Wrapped gift'),arm=bell.parent
const world=obj=>obj.getWorldPosition(new Vector3())
const start=new Vector3(.66,2.35,0)
assert(!box.visible)
for(const fps of [15,30,60,120]){
  let t=0
  for(const aimSide of [-1,0,1]){
    function tick(parcel,throwAge,bellAge){
      update(t+=1/fps,1/fps,{speed:30,air:1,parcel,aimSide,throwAge,bellAge})
    }
    tick(.3)
    const cargo=world(box)
    for(let i=1;i<=fps;i++)tick(.3+.7*i/fps)
    assert(box.visible)
    assert(world(box).y>cargo.y+.45)
    assert(world(box).distanceTo(start)<.23)
    assert.equal(Math.sign(box.rotation.y),aimSide)
    assert(arm.rotation.y<- .8)
    const rest=world(bell)
    tick(0,0)
    assert(!box.visible)
    assert(arm.rotation.y<- .8)
    tick(0,.21)
    assert(arm.rotation.y>.8)
    assert(world(bell).distanceTo(rest)<.19)
    tick(0,.56)
    assert(!box.visible)
    assert.equal(arm.rotation.y,-.12)
    tick(0,1,.63)
    assert(world(bell).y>rest.y+.45)
  }
}
update(0,0,{parcel:1,descent:beginDescent()})
assert(!box.visible)
console.log('Gift lift, aim, release, bell and downhill transition passed.')
