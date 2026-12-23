import {Run,initPlayer} from './src/run.js'
import {fly} from './src/flight.js'
import {hitchPose,clearTraces} from './src/traces.js'
import {Vector3} from 'three'
import {makeTeam} from './src/team.js'
import assert from 'node:assert/strict'
const rig=makeTeam()
const fields=['frontAngle','midAngle','rearAngle']
for(const type of ['ice','air','rally'])for(const fps of [30,60,120]){
 const r=new Run(3),road=type==='rally'
 const p=road?r.p:initPlayer(type==='air'?1:0)
 if(road){while(r.mode==='crash')r.update(1/fps,{});r.avenue.cars=[]}
 else p.speed=30
 const onset=[],reverse=[],dt=1/fps
 let curve=0,opposing=0
 for(let i=0;i<fps*2.7;i++){
   const t=i/fps,steer=t<.6?1:t<1.4?-1:0
   if(road)r.update(dt,{steer})
   else fly(p,{steer,ground:type==='ice'},dt)
   fields.forEach((f,j)=>{
     if(p[f]>.12 && onset[j]==null)onset[j]=Math.round(1000*(t+dt))
     if(t>=.6&&p[f]<0&&reverse[j]==null)reverse[j]=Math.round(1000*(t+dt-.6))
   })
   const pose=hitchPose({},p.yaw,p.frontAngle,p.midAngle,p.rearAngle)
   const {rx,rz,mx,mz,fx,fz}=pose
   assert(Math.abs(Math.hypot(rx,rz+1.34)-2.74)<1e-8)
   for(const d of [Math.hypot(fx-mx,fz-mz),Math.hypot(mx-rx,mz-rz)])assert(Math.abs(d-3.54)<1e-8)
   rig.root.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
   rig.root.position.set(p.x,p.y,-p.s);rig.update(t,dt,p)
   const pt=rig.team.map(a=>a.body.getWorldPosition(new Vector3()))
   const rear=pt[0].add(pt[1]).multiplyScalar(.5)
   const mid=pt[2].add(pt[3]).multiplyScalar(.5)
   const front=pt[4],tow=front.clone().sub(rear)
   curve=Math.max(curve,mid.sub(rear).cross(tow).length()/tow.length())
   if(p.frontAngle<-.18&&p.rearAngle>.14)opposing+=dt
 }
 for(const v of [onset,reverse])assert(v.length===3&&v[2]-v[1]>=65&&v[1]-v[0]>=65,JSON.stringify({onset,reverse,type,fps}))
 assert(curve>.8 && opposing>.045,JSON.stringify({type,fps,curve,opposing}))
 assert(fields.every(k=>Math.abs(p[k])<.006))
 clearTraces(p)
 assert.equal(p.rearTrack,0)
 console.log(type,fps,'initial (ms)',...onset,'reversal (ms)',...reverse,'maximum bend',curve.toFixed(2),'m')
}
import {PerspectiveCamera} from 'three'
import {setChase} from './src/chase.js'
for(const aspect of [393/852,852/393,1]){
 const p=initPlayer(1),cam=new PerspectiveCamera(65,aspect,.1,1100),aim=new Vector3()
 p.speed=30;p.s=1800
 let worst=0
 for(let i=0;i<210;i++){
   const t=i/60
   fly(p,{steer:Math.sign(Math.cos(t*4.6)),boost:t>2},1/60)
   rig.root.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
   rig.root.position.set(p.x,p.y+.035,-p.s);rig.update(t,1/60,p)
   cam.position.set(p.x,p.y+6.6,-p.s+10);aim.set(p.x,p.y+1.68,-p.s-16)
   setChase(cam,aim,p,t,2,1)
   cam.updateProjectionMatrix();cam.lookAt(aim);cam.rotateZ(p.bank*.123);cam.updateMatrixWorld()
   for(const node of [rig.nose,...rig.team.map(d=>d.body),rig.root.getObjectByName('Santa')]){
     const v=node.getWorldPosition(new Vector3()).project(cam)
     worst=Math.max(worst,Math.abs(v.x),Math.abs(v.y))
   }
 }
 assert(worst<.98,worst.toString())
 console.log('Reverse camera max screen extent',aspect.toFixed(2),worst.toFixed(2))
}
