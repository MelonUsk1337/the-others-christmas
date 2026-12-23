import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {attack,makeFish} from './src/fish.js'
const e=new T.Scene(),v=makeFish(e)
for(const fps of [20,30,60,120])for(const speed of [23,32,52])for(const f of new Run(4).fish)for(const avoid of [0,1,2]){
 const events=[],r=new Run(4,e=>events.push(e.name))
 const p=r.p
 p.x=0;p.y=14;p.speed=speed
 const q=r.fish.find(m=>m.s===f.s)
 let shadow=0
 for(let s=f.s-106;s<f.s+71;s+=speed/fps){
   p.s=s
   if(q.lock&&avoid)p[avoid===1?'x':'y']+=10/fps
   attack(r)
   v.update(r,s/speed,false)
   if(r.predator===q&&v.root.visible&&!q.lock)shadow+=1/fps
   if(q.lock)assert.equal(q.x,0)
 }
 assert(shadow>.9)
 assert(q.bite)
 assert.equal(events.filter(x=>x==='splash').length,1)
 assert.equal(events.includes('ram'),!avoid)
 assert.equal(events.includes('snap'),!!avoid)
}
v.dispose();assert.equal(e.children.length,0)
console.log('PASS 6 tropical ambushes, shadows, targeting and evasive turns at 20–120fps')

// Exercise the real embedded rig without a GPU. GLTFLoader still parses the
// skin weights, pivots, geometry and material used by the game.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync as read} from 'node:fs'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>{
 assert(blob.size>1024)
 return {width:1024,height:1024,close(){}}
}
const bytes=read(new URL('./assets/piranha.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
const view=makeFish(e)
view.mount(scene)
const fish=scene.getObjectByProperty('isSkinnedMesh',true)
assert(fish.geometry.attributes.skinWeight.count>4000)
const bone=k=>fish.skeleton.getBoneByName(k)
const model=view.root.getObjectByName('Breach')
const surface=view.root.getObjectByName('Lagoon shadow and bow wave')
const spray=view.root.getObjectByName('Lagoon spray')
for(const sign of [-1,1]){
 const r=new Run(4)
 r.p.x=sign*16;r.p.y=13
 let gape=0,tail=0,fin=0,front=false,back=false
 for(let d=104;d>=-71;d-=.5){
   r.p.s=94-d;attack(r);view.update(r,r.p.s/30,false)
   e.updateMatrixWorld(true)
   assert(fish.matrixWorld.elements.every(Number.isFinite))
   if(d===75){
     assert(surface.material.uniforms.ink.value>.85)
     assert(Math.abs(surface.position.x+view.root.position.x)<19)
     assert(!model.visible)
   }
   if(spray.visible && d>20)front=true
   if(spray.visible && d< -38){back=true;assert(Math.abs(surface.position.x+view.root.position.x)<19)}
   if(!model.visible)continue
   if(d===3){
     assert(Math.abs(model.position.y-r.predator.h)<1)
     assert(bone('Jaw').rotation.x<gape-.55,'Bite missed the impact frame')
   }
   gape=Math.max(gape,bone('Jaw').rotation.x)
   tail=Math.max(tail,Math.abs(bone('Fluke').rotation.y))
   fin=Math.max(fin,Math.abs(bone('FinL').rotation.z))
 }
 assert(front&&back,'Missing breach or re-entry spray')
 assert(tail>.37 && fin>.22,'Inactive tail or fin')
}
view.dispose()
assert.equal(e.children.length,0)
console.log('PASS rig, jaw timing, swimming shadows, tail beats, launch and re-entry spray')
