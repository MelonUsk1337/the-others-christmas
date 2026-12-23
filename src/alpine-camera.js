import {Vector3,MathUtils} from 'three'
import {surface,crests} from './downhill.js'

const {lerp,smoothstep,clamp}=MathUtils
const goal=new Vector3(),over=new Vector3(),focus=new Vector3()
const {sin,cos,abs,max,min}=Math

// Follow the downhill grade, not the instantaneous upward pitch at a lip.
// Swing away from the chase view only once player steering has finished.
export function alpineCamera(camera,q,dt){
  const pos=camera.position
  const portrait=clamp((1.1-camera.aspect)*1.6,0,1)
  const {s,x,y,phaseTime:k,time:t}=q
  const rideHeight=surface(x,s)
  const clearance=max(0,y-rideHeight)
  const falling=q.stroke===undefined?1-smoothstep(t,.23,2.1):0
  const finish=q.stop?smoothstep(q.stop.t/q.stop.duration,.31,1):0
  const meeting=q.phase==='meet'||q.phase==='done'
  const u=meeting?(q.phase==='done'?6:k):0
  const lift=meeting?1:finish
  const push=smoothstep(u,0,2.25)*(1-smoothstep(u,3.55,5.95))
  // Lift gently ahead of each ramp so the chevrons above the blind lip
  // stay clear of Santa's hat, even on a narrow phone.
  const ramp=crests.find(c=>c>s)??1e5
  const view=smoothstep(ramp-s,0,17)*(1-smoothstep(ramp-s,55,99))
  const burst=smoothstep(q.surge,0,.37)*(1-smoothstep(q.surge,1.8,2))
  const runout=9.35+3.1*portrait+q.boost*.72+view*.58+burst*.49
  const xcam=x-q.vx*.085+falling*4.65
  const camY=max(rideHeight+5.9+portrait+clearance*.85+view*1.65,surface(xcam,s-runout)+2.21)
  const a=dt>0?1-Math.exp(-dt*11):1
  if(q.camY==null)q.camY=camY
  q.camY=lerp(q.camY,camY,a)
  const shake=q.hit*.165+q.landing*.162
  pos.set(xcam+shake*cos(53*t),max(surface(xcam,s-runout)+1.55,q.camY)+shake*sin(69*t),-s+runout)
  const slope=max(-.38,min(.02,(surface(x,s+24)-surface(x,s-17))/41))
  const aimY=rideHeight+1.6+slope*12+clearance*.59
  q.lookY=lerp(q.lookY??aimY,aimY,a)
  goal.set(x+q.vx*.2,q.lookY+falling*1.6,-s-12+falling*6.7)
  const angle=.13*(u-3)
  // On a phone, turn the team along the long axis of the screen.
  over.set(lerp(-11+5*push,-3.9+1.1*push,portrait),
    15-7*push+portrait*4.3,-s+lerp(1.75-5.8*push,7-2*push,portrait)-4.1*angle)
  focus.set(-.3-.58*push,1.02,-s-4.8+1.92*push)
  pos.lerp(over,lift);goal.lerp(focus,Math.sqrt(lift))
  goal.z+=15*lift*(1-lift)
  camera.fov=lerp(58+q.boost*6+falling*5+portrait*13+burst*4,46+portrait*19,lift**3)
  if(q.phase==='push'){
    const f=1-smoothstep(k,.76,1.8)
    const angle=(1.34+.85*(1-smoothstep(k,.04,1.2)))*f
    const radius=4.4+portrait*3.1
    const cx=x+radius*sin(angle),cz=-s+radius*cos(angle)
    const h=max(y+1.54+portrait*.36,surface(cx,-cz)+1.4)
    pos.lerp(over.set(cx,h,cz),f)
    goal.lerp(focus.set(x,y+.87,-s-.23),f)
    camera.fov=lerp(camera.fov,48+portrait*20,f)
  }
  camera.updateProjectionMatrix()
  camera.lookAt(goal)
  camera.rotateZ((q.bank*.16+shake*.053*sin(t*34))*(1-lift))
  camera.updateMatrixWorld()
}
