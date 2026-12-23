import {hitchPose} from './traces.js'
import {Euler,Vector3} from 'three'

// Extra cameras operate on the base chase pose before its lookAt/projection.
// They never change the flight state. f is the already eased blend amount.
const {abs,min,max,sin,cos,PI,atan}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const mix=(a,b,u)=>a+(b-a)*u
function smooth(x){x=clamp(x,0,1);return x*x*(3-2*x)}
const v=()=>new Vector3()
const up=new Vector3(0,1,0)
const origin=v(),base=v(),baseRay=v(),cam=v(),target=v(),forward=v(),right=v(),vertical=v()
const point=v(),toPilot=v(),toLead=v(),dir=v(),wool=v()
const body=new Euler(0,0,0,'YXZ'),heading=new Euler(0,0,0,'YXZ')
const orbit=new WeakMap(),pose={}

// Pick the open side of the road on entry. If the driver crosses all the
// way to the opposite kerb, drift over the centre before changing shoulders.
function sideFor(camera,p,t,f){
  let a=orbit.get(camera)
  if(!a||t-a.t>.2||t<a.t||f<.007||p.s<a.s-1){
    const side=p.x>5?-1:1
    a={side,want:side,t,s:p.s}
    orbit.set(camera,a)
  }
  if(p.x>14)a.want=-1
  if(p.x< -14)a.want=1
  a.side+=clamp(a.want-a.side,-2.14*(t-a.t),2.14*(t-a.t))
  a.t=t;a.s=p.s
  return sin(a.side*PI*.5)
}

// Keep all five reindeer, the stern and the tassel in frame during the
// orbit. Fit the camera's actual aspect ratio, including portrait screens.
function frame(aspect,p,ray,turn){
  right.crossVectors(ray,up).normalize()
  vertical.crossVectors(right,ray).normalize()
  let tangent=.0
  function include(q,radius){
    dir.subVectors(q,cam)
    const z=max(.8,dir.dot(ray))
    const x=(abs(dir.dot(right))+radius)/(aspect*.846)
    const y=(abs(dir.dot(vertical))+radius)/.835
    tangent=max(tangent,x/z,y/z)
  }
  function includeBody(x,y,z,r){
    include(point.set(x,y,z).applyEuler(body).add(origin),r)
  }
  includeBody(pose.nose,1.72,pose.tip,.53)
  includeBody(pose.nose,2.48,pose.tip,.85)
  includeBody(pose.fx,.35,pose.fz,.82)
  for(let side=-1;side<=1;side+=2){
    includeBody(pose.mx+side*1.05,2.12,pose.mz-.63,1.1)
    includeBody(pose.mx+side*1.10,.55,pose.mz,.95)
    includeBody(pose.rx+side*1.10,1.58,pose.rz-.58,1.35)
    includeBody(side*.94,.12,1.83,.21)
    includeBody(side*.89,1.52,1.44,.27)
  }
  includeBody(0,2.75,-.3,.46)
  // The cap catches world-space wind, so only its base follows body roll.
  const length=clamp(p.s/2400,0,1)
  wool.set(0,2.38,-.46).applyEuler(body).add(origin)
  wool.z+=.51+3.89*length
  wool.y+=length*(1.17+max(0,p.pitch)*3.95)
  wool.x-=length*turn*1.21
  include(wool,.36+(.5+.84*smooth((1.24-aspect)/.84))*length)
  return 360*atan(tangent)/PI
}

export function setChase(camera,aim,p,t,mode,f=1){
  if(!(f>0)||(mode!==1&&mode!==2))return
  const w=clamp(f,0,1)
  const aspect=clamp(camera.aspect,.3,3.2)
  const narrow=smooth((1.62-aspect)/1.14)
  const pitch=p.pitch||0,yaw=p.yaw||0,roll=p.bank||0
  const vx=p.vx||0,vy=p.vy||0,turn=clamp(vx/13,-1,1)
  const air=clamp(p.air??1,0,1)
  const boost=clamp(((p.speed||0)-30)/17,0,1)
  const limit=p.s<152?mix(9.18,23.1,air):23.1
  origin.set(p.x,p.y+.035,-p.s)
  base.copy(camera.position)
  baseRay.subVectors(aim,base).normalize()
  body.set(pitch,yaw,roll,'YXZ')
  heading.set(pitch,yaw,0,'YXZ')
  const front=p.frontAngle||0
  hitchPose(pose,yaw,front,p.midAngle||0,p.rearAngle||0)
  pose.nose=pose.fx+1.35*sin(yaw+front)
  pose.tip=pose.fz-1.35*cos(yaw+front)
  if(mode===1){
    // Offset to reveal the runners, waving velvet and the space between
    // the pairs. The sightline still crosses the course just ahead of them.
    const side=(6.16+.38*sin(.59*t))*(1-.68*narrow)
    cam.set(clamp(p.x+side-.091*vx,-limit,limit),
      p.y+4.21+.27*air+.107*sin(1.3*t)-max(0,pitch)*.67,
      -p.s+8.37+3.94*narrow+.43*boost+.89*clamp(p.s/2400,0,1)+.72*abs(roll))
    target.set(p.x+.12*vx-1.89*(1-.72*narrow),p.y+1.31+.054*vy,-p.s-14.2)
    camera.position.lerp(cam,w)
    aim.lerp(target,w)
    camera.fov=mix(camera.fov,58.2+4.8*boost+12.6*narrow,w)
    return
  }

  // The lens travels around the outside of the team rather than passing
  // through Santa or the antlers. The high point clears the harness.
  const side=sideFor(camera,p,t,w)
  const sweep=sin(PI*w)
  const middle=1-side*side
  const width=6.76+.41*cos(.78*t)-.87*narrow
  const distance=15.48+4.73*narrow+2.01*middle+.28*sin(.69*t)
  cam.set(width*side,3.31+.24*sin(.87*t)+2.53*middle,-distance).applyEuler(heading).add(origin)
  const z=mix(base.z,cam.z,smooth(w))
  cam.lerpVectors(base,cam,w)
  cam.z=z
  cam.x=clamp(cam.x+side*(8.83+2.7*narrow)*sweep,-limit,limit)
  cam.y=max(1.86,cam.y+(5.81+4.85*narrow+4.32*middle)*sweep*sweep)
  // Bisect the two faces as seen from this exact lens position; the nose is
  // closer than the pilot and a midpoint in world space would favour Santa.
  toPilot.set(0,1.82,.81).applyEuler(body).add(origin).sub(cam).normalize()
  toLead.set(pose.nose,1.53,pose.tip).applyEuler(body).add(origin).sub(cam).normalize()
  forward.lerpVectors(toPilot,toLead,.488).normalize()
  const focus=smooth(w/.31)
  forward.lerpVectors(baseRay,forward,focus).normalize()
  const minFov=45.4+3.36*narrow+6.6*sweep
  const fullLens=clamp(frame(aspect,p,forward,turn),minFov,93)
  camera.fov=mix(camera.fov,fullLens,smooth(w/.27))
  camera.position.copy(cam)
  aim.copy(cam).addScaledVector(forward,12)
}
