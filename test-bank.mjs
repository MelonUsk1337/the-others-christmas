import assert from 'node:assert/strict'
import * as T from 'three'
import {Run,shotAt} from './src/run.js'
import {initDamage} from './src/damage.js'
import {initExpress,stepExpress} from './src/express.js'
import {lob,lobGuide} from './src/lob.js'
import {house,gift} from './src/props.js'
import {makeRoute} from './src/magic.js'
import {registerBank} from './src/bank.js'

const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' != '+b)
const parcel=gift(),route=makeRoute(new T.Scene())
const marker=route.root.children.find(o=>o.isInstancedMesh)
const frame=new T.Matrix4(),ray=new T.Raycaster(),cache=new Map()
const corners=[]
for(const mesh of parcel.children){
  const pos=mesh.geometry.attributes.position
  for(let i=0;i<pos.count;i++)corners.push(new T.Vector3().fromBufferAttribute(pos,i))
}
const v=new T.Vector3(),euler=new T.Euler()
function geometry(r,a,q){
  const key=r.i+'-'+a.h
  if(!cache.has(key))cache.set(key,house(r.i,'drop',a.h))
  const roof=cache.get(key)
  roof.updateMatrixWorld()
  const {tap,t}=q.bank
  const point=shotAt(q,t)
  close(point.y,tap.y)
  const before=shotAt(q,t-.001),after=shotAt(q,t+.001)
  assert(before.y>tap.y&&after.y>tap.y)
  for(const near of [before,after])assert(Math.hypot(near.x-tap.x,near.s-tap.s)<.14)
  // Use the actual gift mesh and renderer spin, not only its centre.
  let low=Infinity,x,z
  euler.set(5*t,3*t,2*t)
  for(const corner of corners){
    v.copy(corner).applyEuler(euler).multiplyScalar(1.7)
    if(v.y+tap.y<low){low=v.y+tap.y;x=tap.x-a.x+v.x;z=a.s-tap.s+v.z}
  }
  assert(Math.abs(x)<5.5&&z>1.82&&z<6,[x,z])
  ray.set(new T.Vector3(x,a.h+2,z),new T.Vector3(0,-1,0))
  const hit=ray.intersectObject(roof.getObjectByName('paint'))[0]
  close(hit.point.y,a.h)
  close(low,a.h,.092)
  for(let i=0;i<30;i++){
    const time=t+i*(q.t-t)/30,pt=shotAt(q,time)
    if(a.s-pt.s<2.8)assert(pt.y>a.h+2.6)
  }
  const end=shotAt(q,q.t+1)
  close(end.x,a.x);close(end.s,a.s);close(end.y,q.hit.y)
  assert(end.y>a.h+2.6)
}

function setup(i,n=0){
  const events=[],r=new Run(i,e=>events.push(e))
  initExpress(r);initDamage(r);registerBank(r)
  r.hp=1;r.repairRings=2;r.events=events
  const a=r.extras[n]
  for(const prev of r.list)if(prev.s<a.s)prev.ok=true
  r.cur=r.tasks.filter(t=>t.ok).length
  Object.assign(r.p,{x:0,vx:2,s:a.s-91,y:16,speed:30})
  return r
}
function swipe(r,short=10,offset=0){
  const a=r.chimney
  return {...lobGuide(r,{...a,s:a.s-short,x:a.x+offset}),manual:true}
}

let count=0
for(const i of [0,1])for(let n=0;n<10;n++)for(const fps of [20,30,60,120]){
  const r=setup(i,n),a=r.chimney,p=r.p
  r.wind=n%2?-6:6
  const m=r.drag=swipe(r,[8.1,10,11.9][n%3])
  const ordinary=lob(r,a,m.side,m.power)
  assert(!ordinary.ready)
  const q=r.trajectory
  assert(q.ready&&q.bank&&!q.perfect)
  assert.deepEqual(r.events,[])
  if(fps===60)geometry(r,a,q)
  route.update(r,0,true)
  assert(marker.visible)
  assert.equal(marker.material.color.getHex(),0xffdc42)
  for(let j=0;j<16;j++){
    marker.getMatrixAt(j,frame)
    const pt=shotAt(q,j/16*q.t)
    close(frame.elements[12],pt.x,.0002)
    close(frame.elements[13],pt.y,.0002)
    close(frame.elements[14],-pt.s,.0002)
  }
  const score=r.score,time=r.time
  r.drag=null
  assert(r.bank.throw(m))
  assert(!r.bank.throw(m))
  assert(!r.chimney)
  assert.equal(r.events.length,1)
  assert.equal(r.events[0].name,'drop')
  assert.equal(p.throwAge,0)
  assert.equal(p.aimSide,m.side)
  for(let j=0;j<4*fps&&r.airmail;j++){
    const pt=shotAt(r.airmail,r.airmail.age)
    assert.deepEqual(pt,shotAt(q,r.airmail.age))
    assert.equal(r.score,score)
    assert.equal(a.ok,null)
    stepExpress(r,1/fps)
  }
  assert.equal(r.airmail,null)
  assert(a.ok&&a.banked&&!a.perfect)
  assert.equal(r.extraHits,1)
  assert.equal(r.hp,1)
  assert.equal(r.repairRings,2)
  assert.equal(r.ringsHit,0)
  assert.equal(r.score,score+600)
  assert.equal(r.time,time)
  assert.deepEqual(r.events.map(e=>e.name),['drop','roofTap','parcel'])
  assert.equal(r.events[2].message,'Takstuds! +600')
  count++
}
for(const i of [0,1]){
  const r=setup(i),a=r.chimney
  const m=swipe(r)
  assert(!r.bank.preview({...m,manual:false}))
  assert(!r.bank.preview({...m,power:NaN}))
  for(const short of [-10,0,7.99,12.01,18])assert(!r.bank.preview(swipe(r,short)))
  for(const x of [-5,5])assert(!r.bank.preview(swipe(r,10,x)))
  // A tap and Space both call press(), which must never route through bank.
  const atQuick=lob(r,a,0,.32).hit.s-r.p.s
  r.p.s=a.s-atQuick-10
  assert(r.bank.preview({...r.quickShot,power:.32,manual:true}))
  r.press()
  assert(r.airmail&&!r.airmail.bank&&!r.airmail.ready)
  stepExpress(r,1)
  assert.equal(r.score,-100)
  assert.equal(a.ok,false)
  r.p.s=r.task.s-90
  assert(!r.bank.preview(swipe(r)))
}
for(const i of [2,3,4])assert.equal(setup(i).bank,undefined)
console.log('PASS',count,'bank swipes, 20 real roofs, preview dots, contacts, rewards, excluded shots and stages.')
