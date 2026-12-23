import assert from 'node:assert/strict'
import {shotAt} from './src/run.js'
import {lob,lobGuide} from './src/lob.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y)
const point=(p,q)=>{for(const k of ['x','y','s'])near(p[k],q[k])}
const p=Object.freeze({x:0,y:0,s:400,vx:0,speed:0})
const r=Object.freeze({p,wind:0})
const a={x:.66,h:0,s:460}
for(const [dx,ds,ok,perfect] of [
  [0,0,true,true],[5,0,true,false],[0,-8,true,false],[2,2,true,false],
  [2.2,0,true,true],[0,3.4,true,true],[2.2001,0,true,false],[4,6,false,false],
  [-5.01,0,false,false],[0,8.01,false,false]
]){
  const target={...a,x:a.x+dx,s:a.s+ds}
  const q=lob(r,target,0,.5)
  assert.equal(q.ready,ok)
  assert.equal(q.perfect,perfect)
  point(q.hit,{x:.66,y:2.6,s:460})
  point(shotAt(q,10),ok?{...target,y:2.6}:q.hit)
  assert.equal(q.age,0)
  if(!ok)assert(q.dx===0&&q.ds===0)
}
near(lob(r,a,-2,-1).hit.s,404)
near(lob(r,a,2,2).hit.s,516)
near(lob(r,a,2,2).hit.x,46.66)
assert(lob({...r,wind:12},a,0,.5).hit.x>a.x)
assert(lob({...r,wind:-12},a,0,.5).hit.x<a.x)
let shots=0
for(const x of [-22,0,22])for(const y of [0,15,33])for(const vx of [-23,0,23])
for(const speed of [0,13,39,52,82])for(const wind of [-15,0,15])
for(const distance of [15,16,30,55,80,104,105])for(const h of [0,7,14.4,20.4]){
  const run=Object.freeze({p:Object.freeze({...p,x,y,vx,speed}),wind,road:h===0||h>14})
  const target=Object.freeze({x:x<0?12:-12,h,s:400+distance})
  const {power,side}=lobGuide(run,target)
  assert(power>=0&&power<=1&&Math.abs(side)<=1)
  const q=lob(run,target,side,power)
  assert(q.ready&&q.perfect&&q.t>=.6&&q.t<=1.1)
  point(shotAt(q,0),{x:x+.66,y:y+2.35,s:p.s})
  point(q.hit,{...target,y:h+2.6})
  point(shotAt(q,q.t),q.hit)
  near(shotAt(q,q.t*.5).y,(q.hit.y+y+2.35)/2+4.905*q.t*q.t/4)
  shots++
}
console.log('PASS',shots,'throws, wind, carried velocity, guide, ellipses and shotAt endpoint')
