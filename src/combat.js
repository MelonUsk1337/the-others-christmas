import * as T from 'three'
import {rivalAt,hitRival} from './rival.js'

const {sin,cos,min,max,hypot,abs}=Math
const clamp=T.MathUtils.clamp,ease=T.MathUtils.smoothstep

// Distances specify where we pass each toy. The approach is coupled to
// distance travelled, so slowing down never drags a wave into a delivery.
export function initCombat(run){
  const targets=[],level=run.i
  for(let n=0;n<6;n++){
    const fork=n%2===1,base=n*400
    const waves=fork?[273]:n===0?(level>1?[213,274]:[239]):level<2?[152,237]:[137,202,265]
    for(const [j,lane] of waves.entries()){
      const pass=base+lane,sign=(level+n+j)%2?1:-1
      // Intercept the anticipated line through the rings. Mix in an
      // occasional head-on pass to discourage cruising down the middle.
      let prev={x:0,y:15,s:base}
      for(const r of run.rings)if(r.s<pass+4)prev=r
      const next=run.rings.find(r=>r.s>=pass+4&&r.s<base+400)||run.goal(n)
      const q=clamp((pass+4-prev.s)/(next.s-prev.s),0,1)
      const x=prev.x+(next.x-prev.x)*q,y=prev.y+(next.y-prev.y)*q
      const center=n===5||level>0&&(n===0&&j===0||n===2&&j===1||n===4&&j===0)
      const hard=level+n+j>1&&(fork||j===waves.length-1||level===4&&j===0)
      const m={pass,sign,hard,form:(n+j+level)%3,ratio:.30+.052*level+(hard?.17:0),
        x:0,y:0,s:0,bx:center?sign*1.6:clamp(x+sign*1.15,-15,15),
        by:center?15.7+sign:clamp(y+(fork?1.3:j===1?-1:1),10,23),
        level,active:false,destroyed:false,done:false}
      targets.push(m)
    }
  }
  run.combat={targets,balls:[],hits:0,shots:0,rush:0,timer:0,heat:0,jam:0,lock:null,threat:0}
}

// Full loops, diving attack and side-to-side corkscrew. The last 34 m
// straighten into a visible approach line. Flight can be predicted on launch.
function flight(o,s,out){
  const d=o.pass-s,k=d*(.049+o.level*.002),f=ease(d,0,47),a=o.hard?9:6
  out.s=o.pass+4+o.ratio*d
  out.x=o.bx+o.sign*f*a*(o.form===0?cos(k):o.form===1?sin(k*.6):sin(k*1.67))
  out.y=o.by+f*(o.form===0?sin(k)*5:o.form===1?4+cos(k*.85)*4:cos(k*2)*2.8)
}
const lead={}
function shoot(run,c,p){
  const spray=run.gear?.cannon
  const lock=c.lock,v=p.speed+(spray?105:84),t=lock?.s>p.s+4?(lock.s-p.s-3)/(v+p.speed*(lock.obj.ratio||0)):.75
  const side=c.shots%2?1:-1
  const b={spray,x:p.x+side*1.18,y:p.y+2.42,s:p.s+3,vs:v,age:0,wind:run.wind*.63}
  if(lock){
    const o=lock.obj
    if(o===run.rival&&run.hunt)run.hunt.predict(p.s+p.speed*t,lead)
    else if(o===run.rival)rivalAt(o,p.s+p.speed*t,lead)
    else if(o.ratio)flight(o,p.s+p.speed*t,lead)
    else{
      lead.x=o.bx+o.amp*sin((run.clock+t)*1.32+o.phase)
      lead.y=o.y+2.2*sin((run.clock+t)*1.1+o.phase)
    }
    b.vx=(lead.x-b.x)/t-.5*b.wind*t
    b.vy=(lead.y-b.y)/t+4.905*t
  }else{
    b.vx=p.vx*.84-side*1.6;b.vy=p.vy*.88+2
  }
  run.energy=max(0,run.energy-.06)
  c.balls.push(b);c.shots++;c.timer=spray?.115:.275
  c.heat=min(1,c.heat+(spray?.11:.26))
  if(c.heat===1)c.jam=1.45
  run.inform('shoot')
}
function strike(run,c,o){
  if(o===run.rival){if(run.hunt)run.hunt.hit();else hitRival(run);return}
  const points=o.hard?450:o.ratio?240:95
  const bonus=o.hard?2.45:o.ratio?1.54:.62
  o.destroyed=true
  c.hits++;run.score+=points
  run.energy=min(1,run.energy+(o.hard?.16:o.ratio?.08:.04))
  c.rush=min(3.2,c.rush+bonus)
  run.inform('bullseye',(o.hard?'Guldträff!':o.ratio?'Fullträff!':'Träff!')+'  +'+points,
    o.hard?'#ffe472':'#a2ffeb',o.x,o.cy??o.y,-o.s)
}

export function stepCombat(run,dt,u={}){
  const c=run.combat,p=run.p,s=p.s
  c.timer=max(0,c.timer-dt)
  c.jam=max(0,c.jam-dt)
  c.rush=max(0,c.rush-dt)
  c.lock=null;c.threat=0
  const m=s%400,clear=(!run.hunt&&(s<=145||m<49||m>=300))||run.mode!=='fly'||run.shot
  c.heat=max(0,c.heat-dt*(c.jam?.73:clear||!u.shoot?.44:0))
  if(clear){
    c.balls.length=0;c.rush=0
    for(const o of c.targets)o.active=false
    return false
  }
  let best=Infinity,danger=Infinity
  function aim(o,y,r){
    const d=o.s-s,dx=o.x-p.x,dy=y-p.y-1.6
    if(d<6||d>r||o.hit||o.destroyed||hypot(dx,dy)>3.56+(run.gear?.cannon?.178:.112)*d)return
    const weight=d+hypot(dx,dy)*1.45-(o.hard?9:0)
    if(weight>=best)return
    best=weight;c.lock={x:o.x,y,s:o.s,hard:!!o.hard,obj:o}
  }
  for(const o of c.targets){
    const d=o.pass-s
    o.active=!o.done&&!o.destroyed&&d<158&&d>-24
    if(!o.active)continue
    flight(o,s,o)
    if(d<-3)continue
    const dx=o.bx-p.x,dy=o.by-p.y-1.6
    if(d<danger&&d>0&&d<max(39,p.speed*1.68)&&hypot(dx,dy)<6.2){
      danger=d;c.threat=dx<0?-1:1
    }
    aim(o,o.y,108)
  }
  for(const o of run.hazards)aim(o,o.cy,54)
  if(run.rival?.active&&(!run.hunt||run.hunt.open)){
    if(run.hunt)best=Infinity
    aim(run.rival,run.rival.y,85)
  }
  if(u.shoot&&!c.timer&&!c.jam)shoot(run,c,p)
  for(let i=c.balls.length-1;i>=0;i--){
    const b=c.balls[i],ds=b.vs*dt
    let spent=false
    // Intersect at the closest point of this swept step, not just its end.
    function test(o,y,r){
      if(b.spray&&o!==run.rival)r+=min(3.2,b.age*6.2)
      if(spent||o.destroyed||o.hit||abs(o.s-b.s)>ds+r)return
      const t=clamp((o.s-b.s)/b.vs,0,dt)
      if(hypot(o.x-b.x-t*(b.vx+.5*t*b.wind),y-b.y-t*(b.vy-4.905*t),o.s-b.s-t*b.vs)>r)return
      spent=true;strike(run,c,o)
    }
    if(run.rival?.active&&(!run.hunt||run.hunt.open))test(run.rival,run.rival.y,2.7)
    if(run.mode==='end'){c.balls.length=0;return false}
    for(const o of c.targets)if(o.active&&!o.done)test(o,o.y,o.hard?1.81:2.28)
    for(const o of run.hazards)if(o.s-s<=54)test(o,o.cy,2.4)
    b.x+=dt*(b.vx+.5*dt*b.wind);b.vx+=dt*b.wind
    b.y+=dt*(b.vy-4.905*dt);b.vy-=9.81*dt
    b.s+=ds;b.age+=dt
    if(spent||b.age>1.38||b.y<0)c.balls.splice(i,1)
  }
  for(const o of c.targets){
    if(!o.active||o.destroyed||o.done)continue
    const d=o.pass-s
    if(d<-3||d>max(1.7,p.speed*dt)||hypot(o.x-p.x,o.y-p.y-1.6)>3.17)continue
    o.done=true
    if(run.cooldown>0)continue
    c.rush=0;run.energy=max(0,run.energy-.16)
    run.shake=max(run.shake,.57);run.cooldown=.82;p.speed*=.79
    run.inform('ram','Smäll!  −16 % turbo','#ffa582',p.x,p.y+1.6,-p.s-4)
  }
  if(c.lock?.obj.destroyed||c.lock?.obj.done)c.lock=null
  if(u.brake||m>278)c.rush=0
  return c.rush>0
}

// Two shared draws. Lacquered flying baubles have moving feathered wings,
// a brass cap and a scowl. White snowballs trail loose flecks of ice.
export function makeCombat(scene,run){
  const root=new T.Group(),dummy=new T.Object3D(),color=new T.Color()
  root.name='Julgranskulor och snöbollar'
  scene.add(root)
  function batch(g,m,n){
    const b=new T.InstancedMesh(g,m,n)
    b.count=0;b.frustumCulled=false
    b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Set instanceColor before the first compile, even on a quiet stretch.
    b.setColorAt(0,color)
    b.instanceColor.setUsage(T.DynamicDrawUsage)
    root.add(b);return b
  }
  const toy=batch(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({roughness:.27,metalness:.18}),112)
  const glow=batch(new T.OctahedronGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending}),260)
  const ivory=0xfff3d9,ink=0x200f25,gold=0xffb52b
  function put(b,c,x,y,z,w,h=w,d=w,r=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.z=r
    dummy.updateMatrix()
    b.setMatrixAt(b.count,dummy.matrix)
    b.setColorAt(b.count++,color.set(c))
  }
  function update(run,t,dt,preview){
    root.visible=!preview&&run.mode==='fly'&&!run.shot
    if(!root.visible)return
    root.userData.begin?.()
    toy.count=glow.count=0
    const c=run.combat
    for(const o of c.targets){
      if(!o.active||o.destroyed||o.done)continue
      const d=o.pass-run.p.s
      const scale=min(1-ease(d,117,158),ease(d,-24,-14),ease(run.p.s,145,157),ease(run.p.s%400,49,61))
      if(scale<.01)continue
      const phase=t*(o.hard?12:9)+o.pass,flap=.48+.53*sin(phase)
      const roll=.19*sin(phase*.5),hue=o.hard?gold:0xe60e34
      const snow=o.hard?0xffdc57:ivory
      function part(c,x,y,z,w,h=w,l=w,r=0,b=toy){
        put(b,c,o.x+scale*(x*cos(roll)-y*sin(roll)),o.y+scale*(x*sin(roll)+y*cos(roll)),-o.s+scale*z,w*scale,h*scale,l*scale,r+roll)
      }
      if(root.userData.attacker?.(o,t,scale,roll)){
        for(const sign of [-1,1])for(let i=0;i<4;i++){
          const q=(i*.25+t*2)%1
          part(o.hard?gold:ivory,sign*(1.16+.38*sin(phase-4*q)),-.6+q*cos(phase),-.38-6*q,.21*(1-q),.23*(1-q),.52,0,glow)
        }
        part(0xffdf8f,0,2.1,0,.27,.6,.27,0,glow)
        continue
      }
      part(hue,0,0,0,1.52)
      part(gold,0,1.46,0,.51,.34,.51)
      part(ink,0,-.45,0,1.54,.18,1.54)
      part(gold,0,-.5,1.44,.32,.26,.12)
      for(const sign of [-1,1]){
        for(let i=0;i<3;i++){
          const a=flap-.38*i,r=1.13-.19*i
          part(snow,sign*(1.15+r*cos(a)),r*sin(a)+.21-.12*i,0,r+.12,.35,.22,sign*a)
        }
        part(ivory,sign*.55,.39,1.32,.48,.54,.24)
        part(ink,sign*.39,.36,1.55,.18,.27,.11)
        part(ink,sign*.53,.77,1.55,.65,.115,.09,sign*.47)
        for(let i=0;i<4;i++){
          const q=(t*2+i*.25)%1
          part(snow,sign*(1.43+q),.27+sin(phase-3*q)*.66,-q*7,.16*(1-q),.18*(1-q),.31,0,glow)
        }
      }
      part(0xffdf8f,0,2.1,0,.27,.6,.27,0,glow)
    }
    for(const b of c.balls){
      if(b.spray)for(let k=0;k<8;k++){
        const a=t*7+k*.785,d=min(3.2,b.age*6.2)*(.72+.28*sin(k*9))
        put(glow,k%2?0xa9ffff:0x87ceff,b.x+d*sin(a),b.y+d*cos(a),-b.s+k*.78,.21,.21,.72)
      }
      put(toy,0xebfcff,b.x,b.y,-b.s,.45)
      for(let j=0;j<10;j++){
        const a=j*.007
        if(a>b.age)break
        put(glow,j%2?0xa2e9ff:0xffffff,b.x-b.vx*a+sin(j*3+t*18)*a*5,b.y-b.vy*a,-b.s+b.vs*a,.54-.049*j)
      }
    }
    for(const b of [toy,glow]){
      b.visible=b.count>0
      b.instanceColor.needsUpdate=b.instanceMatrix.needsUpdate=true
    }
  }
  return {root,update,dispose(){
    root.removeFromParent()
    for(const b of [toy,glow]){b.geometry.dispose();b.material.dispose();b.dispose()}
  }}
}
