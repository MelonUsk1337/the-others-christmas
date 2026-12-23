import {fly} from './src/flight.js'
import {Run,initPlayer} from './src/run.js'
import {makeTeam} from './src/team.js'
import {Vector3} from 'three'
import assert from 'node:assert/strict'
const rig=makeTeam()
function position(p){
 rig.root.position.set(p.x,p.y,-p.s)
 rig.root.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
 rig.update(0,1/120,p)
 rig.root.updateMatrixWorld(true)
 return rig.team.map(a=>a.body.getWorldPosition(new Vector3()).x)
}
for (const ground of [true,false]) for(const dir of [-1,1]){
 const p=initPlayer(+!ground);p.speed=30
 const q={ground,steer:dir,floor:ground?0:3.5}
 for(let i=0;i<12;i++)fly(p,q,1/120)
 let x=position(p),rear=(x[0]+x[1])/2,mid=(x[2]+x[3])/2,front=x[4]
 assert.ok(dir*front>dir*mid&&dir*mid>dir*rear&&dir*rear>dir*p.x)
 assert.ok(dir*front>.35&&Math.abs(p.x)<.09)
 console.log(ground?'Snow':'Flight','100 ms @',dir,'lateral m',...[front,mid,rear,p.x].map(i=>i.toFixed(3)))
 for(let i=0;i<60;i++)fly(p,q,1/120)
 assert.ok(p.x*dir>1)
 let last=p.x
 for(let i=0;i<22;i++)fly(p,{...q,steer:-dir},1/120)
 assert.ok(p.lead*dir<0&&dir*(p.x-last)>0)
 for(let i=0;i<100;i++)fly(p,{...q,steer:-dir},1/120)
 assert.ok(p.vx*dir<0)
}
for(const hz of [30,60,120]){
 const ev=[],r=new Run(1,e=>ev.push(e.name))
 r.hazards=[];r.combat.targets=[]
 for(let i=0;i<hz;i++)r.update(1/hz,{steer:1,brake:1})
 assert.ok(r.slide>=.68&&r.p.drift>.8)
 const {x,speed}=r.p
 for(let i=0;i<.4*hz;i++)r.update(1/hz,{steer:0})
 assert.ok(r.p.x>x+1.5&&r.p.speed>speed+3&&r.kick>.3)
 assert.equal(ev.filter(n=>n==='drift').length,1)
 console.log('Slide at',hz,'fps, release travel',(r.p.x-x).toFixed(2),'m, boost',r.kick.toFixed(2))
}
