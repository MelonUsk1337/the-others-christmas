// The freeze, throw, release and recovery use the same clock in the
// simulation and renderer. Local +Z points from the elf towards the player.
import * as T from 'three'
const {clamp,smoothstep}=T.MathUtils
const windup=.78,recovery=.48,gravity=9.81
const v=(x,y,z)=>new T.Vector3(x,y,z)
export function elfScale(distance){
  return (1+smoothstep(distance,8,47))*smoothstep(distance,4,10)
}

// Times are measured from release. The elbow moves forward first, then
// the wrist rolls through and the arm comes down across the stolen gift.
// Each sample stores elbow, mitten, ball offset, and the turn of the torso.
const frames=[
  [-.78,[-1.42,1.01,.31],[-.89,.83,.97],[-.12,.31,.29],[0,0,0]],
  [-.58,[-1.79,1.08,.13],[-1.77,1.42,.97],[-.18,.34,.19],[-.09,-.16,.045]],
  [-.34,[-1.97,1.63,-.04],[-2.38,2.38,-.22],[-.15,.36,-.09],[-.14,-.25,.075]],
  [-.19,[-1.86,1.78,.26],[-2.22,2.54,-.22],[-.12,.38,.04],[-.095,-.16,.045]],
  [-.085,[-1.56,1.58,.81],[-1.98,2.28,.41],[-.085,.36,.19],[.01,.02,-.05]],
  [0,[-1.31,1.45,.95],[-1.43,1.79,1.68],[.02,.12,.41],[.098,.23,-.074]],
  [.115,[-1.13,1.19,.92],[-.63,1.05,1.56],[.02,.12,.41],[.19,.38,-.098]],
  [.255,[-1.2,.96,.72],[-.58,.62,1.24],[.02,.12,.41],[.11,.19,-.06]],
  [.48,[-1.42,1.01,.31],[-.89,.83,.97],[-.12,.31,.29],[0,0,0]]
]
// Hermite interpolation with time-scaled tangents, so the wrist can
// accelerate right through the release instead of stopping on a keyframe.
function interpolate(out,k,i,t){
  const a=frames[Math.max(0,i-1)],b=frames[i],c=frames[i+1],d=frames[Math.min(frames.length-1,i+2)]
  const dt=c[0]-b[0],u=(t-b[0])/dt,u2=u*u,f=u2*(3-2*u)
  const l=u*(1-u)*(1-u)*dt/(c[0]-a[0]),r=u2*(u-1)*dt/(d[0]-b[0])
  for(let n=0;n<3;n++)out.setComponent(n,b[k][n]+(c[k][n]-b[k][n])*f+(c[k][n]-a[k][n])*l+(d[k][n]-b[k][n])*r)
}
export function throwPose(a,out={elbow:v(),hand:v(),ball:v(),turn:v()}){
  const t=a?.windup?-a.windup:recovery-(a?.recoil||0)
  let i=0
  while(i<frames.length-2&&frames[i+1][0]<t)i++
  interpolate(out.elbow,1,i,t)
  interpolate(out.hand,2,i,t)
  interpolate(out.ball,3,i,t)
  interpolate(out.turn,4,i,t)
  out.ball.add(out.hand)
  out.blend=smoothstep(t,-windup,-.56)*(1-smoothstep(t,.22,recovery))
  out.grip=a?.windup?smoothstep(t,-windup,-.64):0
  return out
}
const release=throwPose({recoil:recovery})
const socket=release.ball.clone().applyEuler(new T.Euler(...release.turn))
function launch(r,o,a){
  const p=r.p,range=o.s-p.s,scale=elfScale(range)
  const x=o.x+socket.x*scale,y=o.y+socket.y*scale,s=o.s-socket.z*scale
  // Match the old warning and travel window, despite the longer arm reach.
  // Never throw through the sleigh after a close turbo pass.
  const t=Math.max(10,range-6)/(34+p.speed)
  if(s<=p.s+4+p.speed*t)return
  const speed=(s-p.s-4)/t-p.speed
  a.shot={x,y,s,speed,vx:(a.tx-x)/t,vy:(a.ty-y)/t+.5*gravity*t,age:0,
    radius:.41*scale,px:p.x,py:p.y,ps:p.s}
  a.throws++;a.recoil=recovery;a.wait=r.hunt?Math.max(1.7,3.8-r.hunt.saved*.22):2.6
  r.inform('toss')
}
function advance(b,dt){
  b.age+=dt;b.s-=b.speed*dt;b.x+=b.vx*dt
  b.y+=(b.vy-.5*gravity*dt)*dt;b.vy-=gravity*dt
}
function fly(r,a,dt){
  const b=a.shot,p=r.p
  // Sweep both bodies. The old test lost impacts if the sleigh crossed
  // the collision plane between two projectile updates.
  const gap=b.s-b.ps-4,closing=b.speed*dt+p.s-b.ps
  if(gap>closing){
    advance(b,dt)
    b.px=p.x;b.py=p.y;b.ps=p.s
    if(b.age>2)a.shot=null
    return
  }
  const f=clamp(gap/Math.max(.00001,closing),0,1)
  advance(b,dt*f)
  a.shot=null
  const dx=b.x-(b.px+(p.x-b.px)*f),dy=b.y-(b.py+(p.y-b.py)*f)-1.6
  if(Math.hypot(dx,dy)>=2.05){
    // Misses continue past the camera without extending the danger window.
    advance(b,dt*(1-f));a.flyBy=b
    return
  }
  a.impact=b;b.age=0
  if(r.shield){r.inform('snap');return}
  a.hits++;p.speed*=.86;r.time=Math.max(0,r.time-2);r.combo=0;r.shake=.65
  r.inform('bonk','Nissens snöboll! −2 s','#ffb9ab',b.x,b.y,-b.s)
}
export function stepElfSnow(r,dt){
  const o=r.rival,p=r.p
  if(!o)return
  const a=o.counter??={wait:r.hunt?2.45:.65,windup:0,shot:null,throws:0,hits:0}
  a.recoil=Math.max(0,(a.recoil||0)-dt)
  if(a.impact&&(a.impact.age+=dt)>.32)a.impact=null
  if(a.flyBy){
    advance(a.flyBy,dt)
    if(a.flyBy.s-p.s< -19||a.flyBy.age>2.5)a.flyBy=null
  }
  if(a.shot)fly(r,a,dt)
  if(!o.active||o.won||r.mode!=='fly'){a.windup=0;return}
  if(a.windup>0){
    a.windup=Math.max(0,a.windup-dt)
    if(!a.windup)launch(r,o,a)
  }else if(!a.shot&&(a.wait-=dt)<=0&&o.s-p.s>14){
    a.windup=windup
    a.tx=clamp(p.x+p.vx*.6,-22,22);a.ty=clamp(p.y+1.6+p.vy*.45,2,34)
    r.inform('taunt','Nissen laddar en snöboll!','#ffe6a2')
  }
}
export function elfWarning(r){
  const a=r.rival?.counter
  return a?.windup>0?'Nissen laddar en snöboll!':a?.shot?'Snöboll på väg! Väj!':''
}

export function elfSnowView(scene,parent){
  const root=new T.Group();root.name='Elf snowball volley';scene.add(root)
  const g=new T.SphereGeometry(1,16,12)
  // Shallow lumps catch the light as the ball spins.
  const xyz=g.getAttribute('position')
  for(let i=0;i<xyz.count;i++){
    const x=xyz.getX(i),y=xyz.getY(i),z=xyz.getZ(i)
    const k=1+.048*Math.sin(7*x+5*y)*Math.cos(8*z)
    xyz.setXYZ(i,k*x,k*y,k*z)
  }
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.93,emissive:0x91ceff,emissiveIntensity:.42})
  const snow=new T.Mesh(g,m);snow.name='Incoming snowball';root.add(snow);root.visible=false
  const held=new T.Mesh(g,m);held.name='Snowball in mitten';held.visible=false;parent.add(held)
  const glow=new T.MeshBasicMaterial({color:0xd9f4ff,transparent:true,opacity:.81,depthWrite:false})
  const trail=new T.InstancedMesh(new T.IcosahedronGeometry(1),glow,36)
  const point=new T.Object3D()
  trail.frustumCulled=false;trail.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(trail)
  function flake(x,y,z,r){
    point.position.set(x,y,z);point.scale.setScalar(r);point.updateMatrix()
    trail.setMatrixAt(trail.count++,point.matrix)
  }
  return {root,update(r,t,preview,pose){
    const a=r.rival?.counter,b=a?.shot||a?.flyBy,impact=a?.impact
    held.visible=!preview&&!!pose.grip
    if(held.visible){held.position.copy(pose.ball);held.scale.setScalar(.41*pose.grip)}
    root.visible=!!(b||impact)&&!preview
    if(!root.visible)return
    trail.count=0;snow.visible=!!b
    if(b){
      snow.position.set(b.x,b.y,-b.s);snow.rotation.set(b.age*14,0,b.age*9)
      snow.scale.setScalar(b.radius)
      // Sample the parabola backwards. No trail behind the hand before launch.
      for(let j=0;j<36;j++){
        const f=(j+1)/36,age=f*.19
        if(age>b.age)break
        const phase=2.4*j+b.age*6,spread=(.36+.84*f)*b.radius
        flake(b.x-b.vx*age+Math.sin(phase)*spread,b.y-b.vy*age-.5*gravity*age*age+Math.cos(phase)*spread,
          -b.s-b.speed*age,(.09+.18*(j%3===0?1:.4))*b.radius*(1-.75*f))
      }
    }else{
      const k=impact.age/.32
      for(let j=0;j<36;j++){
        const phase=j*2.4,spread=(.26+3.1*k)*(1-.14*(j%4))
        flake(impact.x+Math.cos(phase)*spread,impact.y+Math.sin(phase)*spread-.52*k*k,
          -impact.s+k*(j%6-1),(.1+.08*(j%3))*(1-k))
      }
    }
    trail.instanceMatrix.needsUpdate=true
  },dispose(){
    root.removeFromParent();held.removeFromParent()
    trail.dispose();trail.geometry.dispose();g.dispose();m.dispose();glow.dispose()
  }}
}
