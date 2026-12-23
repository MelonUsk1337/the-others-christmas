import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makePowder,powderDepth} from './src/powder.js'
import {makePlume} from './src/plume.js'
import {makeTeam} from './src/team.js'
import {Run} from './src/run.js'
const scene=new Scene(),team=makeTeam()
scene.add(team.root)
const bed=makePowder(scene),spray=makePlume(scene)
const mesh=bed.root.getObjectByName('Churned powder').geometry
const pos=mesh.attributes.position, ink=mesh.attributes.imprint
const pick=(x,s)=>Math.round((18+s)/.15)*225+112+Math.round(x*8/.86)
assert(powderDepth(0)>1 && powderDepth(135)===0)
const start=pos.getY(pick(1.3,0))
assert(start>1 && start<1.6)
for(const fps of [30,60]){
 const r=new Run(0),p=r.p
 let aerosol=0,steps=0
 bed.update(p,0,0,false)
 while(p.s<210){
  const dt=1/fps
  r.update(dt,{steer:p.s<30?0:p.s<43?.54:0})
  team.update(r.clock,dt,p)
  team.root.position.set(p.x,p.y+.035,-p.s)
  team.root.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
  bed.update(p,r.clock,dt,false)
  spray.update(p,r.clock,dt,false)
  if(spray.root.visible)aerosol++
  assert(++steps<fps*14)
 }
 assert(aerosol>fps*3)
 assert(!spray.root.visible)
 assert(bed.root.visible && bed.root.getObjectByName('Compressed snow behind sleigh').geometry.drawRange.count>0)
 for(const x of [-.86,.86]){
  const j=pick(x,18)
  assert(ink.getY(j)>.5)
  assert(pos.getY(j)<pos.getY(pick(0,18)))
 }
 assert(pos.getY(pick(p.x,70))<pos.getY(pick(p.x-3,70)))
 bed.update({x:0,s:0},0,0,false)
 assert(ink.getY(pick(-.86,18))===0 && pos.getY(pick(-.86,18))>.85)
 console.log('PASS',fps,'fps, powder, two grooves, lateral turn, spray, takeoff, rear view and reset')
}
bed.dispose();spray.dispose()
