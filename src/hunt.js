import {initDamage} from './damage.js'
import {SphereGeometry,MeshBasicMaterial,Mesh,BackSide,AdditiveBlending} from 'three'

// A separate point attack. All pilots borrow the same undamaged sleigh.
// Ring positions and the elf's flight are deterministic across retries.
export const huntGoal=8
const openTime=n=>n<3?3.2:n<6?2.8:2.55
const hits=n=>n<2?1:n<6?2:3
const {sin,cos,min,max}=Math
function path(h,s,out){
  // The reticle and the projectile use this same prediction. The elf leads
  // the player into each turn, keeping the ring opening clear.
  const k=Math.min(h.path.length-2,Math.max(0,Math.floor((s+36)/112)))
  const a=h.path[k],b=h.path[k+1]
  const u=Math.min(1,(s+36-112*k)/112),f=u*u*(3-2*u)
  const stretch=h.saved>=6?1.44:h.saved>=3?1.2:1
  const side=h.saved%2?-1:1
  out.x=a.x+(b.x-a.x)*f+side*(4.4*cos(.034*s)+1.2*sin(.081*s))*stretch
  out.y=a.y+(b.y-a.y)*f+2.7*sin(s*.045)*stretch
  out.s=s+40
}
export function initHunt(r){
  initDamage(r)
  r.gear={}
  r.time=60
  r.list=[];r.extras=[];r.forks=[];r.tasks=[];r.extraHits=0
  r.combat.targets=[]
  // Keep the airspace readable. The fixed baubles are destructible, and
  // the three moving obstacles give the player reasons to leave the line.
  r.hazards=r.hazards.filter((o,i)=>i%3===0)
  r.rings=[[0,17],[-6,21],[-9,12],[2,14],[8,24],[3,28],[-7,19],[-3,9],[9,17],[2,24],[-9,28],[-5,15],[8,10],[13,22],[2,28],[-12,19],[-8,9],[4,21],[12,27],[0,16],[-10,24]].map(([x,y],i)=>({x,y,s:80+i*112}))
  const h=r.hunt={saved:0,combo:0,longest:0,open:0,delay:0,remaining:hits(0),
    path:[{x:0,y:17},...r.rings,{x:0,y:18},{x:0,y:18},{x:0,y:18}]}
  const a=r.rival={active:true,sign:1,flash:0,ratio:-1}
  path(h,0,a)
  h.predict=(s,out)=>path(h,s,out)
  h.step=dt=>{
    a.flash=max(0,a.flash-dt)
    h.open=max(0,h.open-dt)
    if(!a.active){
      h.delay=max(0,h.delay-dt)
      if(h.delay>0)return
      a.active=true;a.won=false;a.destroyed=false;a.sign=-a.sign
      a.flash=0
    }
    path(h,r.p.s,a)
  }
  h.ring=()=>{
    h.open=openTime(h.saved)
    h.longest=max(h.longest,++h.combo)
  }
  h.hit=()=>{
    if(!a.active||!h.open||r.mode!=='fly')return
    a.flash=.35
    if(--h.remaining>0){
      r.inform('ring','Träff!','#b5ffff',a.x,a.y,-a.s)
      return
    }
    const points=400+100*min(5,h.combo)
    h.saved++;h.remaining=hits(h.saved)
    a.active=false;a.won=a.destroyed=true
    h.delay=1.35;h.open=0
    r.energy=min(1,r.energy+.16)
    r.score+=points
    r.inform('parcel','Räddad klapp!  +'+points,'#ffde7b',a.x,a.y,-a.s)
    if(h.saved===huntGoal)r.end(true)
  }
  h.finish=()=>{
    r.won=h.saved===huntGoal&&!r.broken
    r.stars=Number(h.saved>=2)+Number(h.saved>=5)+Number(r.won)
    r.timeBonus=r.won?Math.round(r.time*10):0
    r.score+=r.timeBonus
    r.inform(r.won?'finish':'lose')
  }
}

// A glacial rim disappears as soon as the ring is crossed. Use a single
// back-face shell so the elf's face remains legible even on a small screen.
export function huntShell(view,r){
  const rival=view.rival
  const bubble=new Mesh(new SphereGeometry(3.13,24,16),new MeshBasicMaterial({
    side:BackSide,color:0x3dafff,transparent:true,opacity:.32,depthWrite:false,blending:AdditiveBlending
  }))
  bubble.position.y=1.1
  rival.root.add(bubble)
  const update=rival.update,dispose=rival.dispose
  rival.update=(run,t,dt,preview)=>{
    update(run,t,dt,preview)
    bubble.visible=!r.hunt.open&&r.rival.active
    bubble.scale.setScalar(1+.036*sin(t*5))
  }
  rival.dispose=()=>{bubble.geometry.dispose();bubble.material.dispose();dispose()}
}
