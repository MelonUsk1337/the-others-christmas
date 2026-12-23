// Adapted contact-patch equations from spacejack/carphysics2d public/js/Car.js
// blob ec06a59f952a776440329257db6e67345a6b70b1. MIT, assets/carphysics2d-LICENSE.txt.
// The two patches here are front and rear runner edges. Pull comes from
// the reindeer, while drag and load transfer create the tail swing.
import {followTraces} from './traces.js'
import {fly} from './flight.js'
import {stepTraffic} from './traffic.js'
import {stepCombat} from './combat.js'
import {stepAvenue,initAvenue} from './avenue.js'
import {resolveFork,steerFork} from './forks.js'
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(x,y,k)=>x+(y-x)*k
function ease(a,b,x){const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
export function initRally(run){
  const p=run.p
  run.road=true;run.mode='crash'
  Object.assign(p,{y:15,speed:30,turnRate:0,turnAngle:0,drift:0,lead:0,wheel:0,middle:0,slideGrip:1,damage:0,sideLimit:10.8})
  run.tasks.forEach((g,i)=>Object.assign(g,{type:'gate',h:[0,0,0,14.4,20.4][i],x:[-7,-3,7,3,-7][i]}))
  run.hazards=[];run.rings=run.rings.filter(r=>r.s>160)
  for(const g of run.rings){g.y=g.s<1200?1.84:g.s<1550?16:g.s<1880?17.2:22;g.x=clamp(g.x,-8,8)}
  for(const f of run.forks){f.road=true;f.x=f.dir*7;f.y=f.s<1200?2.3:f.s<1600?15.6:22;f.src.x=f.x*.5;f.src.y=f.s===1340?11:f.y;f.dst.x=f.x*.5;f.dst.y=f.y;f.penalty=3}
  // The rally line through the hoops must also clear the vehicle packs.
  // First hoop is 80 m after the player gets control, not on impact.
  const path=[[240,1],[321,-5],[495,2],[570,7],[665,2],[880,2],[947,5],[1058,3]]
  path.forEach(([s,x],i)=>Object.assign(run.rings[i],{s,x}))
  run.rings[8].x=0
  const heights=[11,15.6,29, 24,9,24, 31,19,7]
  heights.forEach((v,i)=>run.rings[i+8].y=v)
  run.forks[2].y=19
  initAvenue(run)
}
function crash(r,dt){
  const p=r.p,old=p.s
  const s=p.s=Math.min(160,p.s+dt*30),hit=ease(30,46,s)
  const fall=clamp((s-36)/74)
  p.x=3.3*hit*Math.sin(fall*3.46)+2.4*Math.sin((s-110)*.099)*ease(110,121,s)*(1-ease(121,160,s))
  p.y=s<=110?15*(1-fall*fall):1.44*Math.abs(Math.sin((s-110)*.185))*Math.exp(-(s-110)*.078)*(1-ease(135,160,s))
  // Roll the entire harness about its longitudinal axis. Keep the chase
  // camera upright and keep the bank fed into the cloth simulation small.
  p.spin=-4*Math.PI*ease(34,103,s)
  const spiral=hit*(1-ease(84,105,s))
  p.x+=1.38*Math.sin(p.spin)*spiral
  p.y+=.77*(1-Math.cos(p.spin))*spiral
  p.air=1-ease(84,112,s)
  p.bank=hit*(-.62*Math.sin(fall*5.18+.8))*(1-ease(87,110,s))-.23*ease(94,109,s)*(1-ease(110,117,s))
  p.pitch=-.37*fall*(1-ease(97,111,s))+.13*Math.sin((s-110)*.27)*ease(110,115,s)*(1-ease(115,155,s))
  p.yaw=-.48*hit*Math.sin(fall*5.7)*(1-ease(98,109,s))+.58*Math.sin((s-105)*.125)*ease(105,115,s)*(1-ease(115,157,s))
  p.damage=hit
  if(old<34&&s>=34){r.flash=.69;r.shake=.44;r.inform('crack','Lyftbjällran!','#c6faff',p.x+1,p.y+1,-s)}
  if(old<110&&s>=110){r.shake=1;r.inform('scrape','Medarna tar i!','#ffb47b',p.x+1,.3,-s)}
  if(s>=160){
    r.mode='fly';p.speed=40;p.x=0;p.spin=p.y=p.bank=p.pitch=p.yaw=p.air=0
    r.inform('launch','Ta över!','#ffedaa')
  }
}
function drive(p,dt,u){
  const steer=clamp(Number(u.steer)||0,-1,1),brake=+!!u.brake
  const base=42+27*ease(160,2180,p.s)
  const slide=mix(p.drift,brake*clamp((Math.abs(steer)-.14)*2.8),1-Math.exp(-dt*6.4))
  const target=base+(82-base)*u.boost-brake*(base-27)*(1-.68*slide)
  const acc=clamp((target-p.speed)*2.9,-28,14+21*u.boost)
  p.speed=clamp(p.speed+acc*dt,16,82)
  const v=p.speed,vx=p.vx,travel=Math.atan2(vx,v)
  const command=steer*clamp((10.8-Math.sign(steer)*p.x)*.66)
  p.lead=mix(p.lead,command,1-Math.exp(-dt*41))
  p.middle=mix(p.middle,p.lead,1-Math.exp(-dt*37))
  p.wheel=mix(p.wheel,p.middle,1-Math.exp(-dt*32))
  // Lateral slip at each contact. cos/sin project the velocity onto the
  // runner instead of snapping the heading to the velocity vector.
  const a=p.turnAngle,w=p.turnRate
  const along=Math.max(9,v*Math.cos(a)+vx*Math.sin(a)),across=vx*Math.cos(a)-v*Math.sin(a)
  const frontSlip=Math.atan2(across+1.26*w,along)-.34*p.wheel
  const rearSlip=Math.atan2(across-1.42*w,along)
  const transfer=clamp(-acc*.0065,-.13,.14)
  const front=(.53+transfer)*clamp(-88*frontSlip,-18,18)
  const rear=(.47-transfer)*clamp(-84*rearSlip,-17,17)*(1-slide*.78)
  p.slideGrip=1-slide*.78
  const targetAngle=.46*travel+(.27+.37*slide)*p.wheel
  const torque=(1.26*front-1.42*rear)*.7+48*(targetAngle-a)-10*w
  p.turnRate=clamp(w+torque*dt,-2.52,2.52)
  p.turnAngle=clamp(a+dt*p.turnRate,-.84,.84)
  const pull=p.wheel*(17+.048*v+slide*3.7)
  const grip=(p.quickGrip&&steer*p.vx<0?4.3:2.8)+1.6*Math.abs(steer)-1.12*slide
  const force=clamp((pull-vx)*grip+.61*(front+rear),-53,53)
  let nx=vx+force*dt
  p.x+=dt*(vx+nx)/2
  if(Math.abs(p.x)>10.8){p.x=clamp(p.x,-10.8,10.8);nx*=-.23}
  p.vx=nx;p.s+=v*dt;p.drift=slide
  p.yaw=-p.turnAngle;p.bank=-clamp(.0016*force,-.072,.072);p.pitch=0
  p.sag=.012*Math.sin(1.7*p.s);p.nod=.0012*acc;p.sway=.00062*force
  followTraces(p,dt,true)
  p.damage=Math.max(.08,p.damage-.146*dt)
}
export function stepRally(r,dt,u){
  const p=r.p
  if(r.mode==='crash'){crash(r,dt);stepAvenue(r,dt);return}
  r.time=Math.max(0,r.time-dt)
  if(!r.time){r.end(false);return}
  const x=p.x,s=p.s,y=p.y
  const airborne=s>=1200
  if(airborne)stepTraffic(r,dt)
  const rush=airborne&&stepCombat(r,dt,u)
  steerFork(r,u)
  const drift=u.brake&&Math.abs(u.steer)>.36&&Math.abs(p.vx)>4
  if(drift&&!r.shake)r.slide=clamp(r.slide+dt*1.98)
  else if(!u.brake||r.shake){
    if(r.slide>=.68&&!r.shake){r.kick=.8+r.slide*.68;r.inform('drift','Sladdturbo!','#aaffeb',p.x,p.y+.5,-p.s)}
    r.slide=0
  }else r.slide=Math.max(0,r.slide-dt)
  r.kick=Math.max(0,r.kick-dt)
  const go=!!(rush||r.kick>0||u.boost&&r.energy>.003)&&!u.brake&&r.shake<.2
  if(go&&r.boost<.01)r.inform('boost')
  r.boost=mix(r.boost,+go,1-Math.exp(-dt*8))
  r.energy=clamp(r.energy+dt*(r.kick||rush?0:go?r.gear?.turbo?-.1312:-.164:u.boost?0:.012))
  if(airborne){
    fly(p,{...u,boost:r.boost,wind:r.wind,floor:3.5*ease(1200,1320,s),cruise:31},dt)
    if(s<1350){
      const k=p.air=clamp((p.s-1200)/150)
      p.y=14.4*k*k*(3-2*k)
      p.vy=14.4*6*k*(1-k)*p.speed/150
      p.pitch=.83*Math.atan2(p.vy,p.speed)
    }
    // Leave room for the runners and antlers inside the street canyon.
    if(Math.abs(p.x)>10.8){p.x=clamp(p.x,-10.8,10.8);p.vx*=-.18}
  }else{
    drive(p,dt,{...u,boost:r.boost})
    if(p.s>=1200){
      p.damage=0;r.bellAge=0;r.nextBell=r.clock+10
      r.energy=clamp(r.energy+.3);r.flash=.37
      r.inform('launch','Lyftbjällran lyser!','#fff0ad',p.x,p.y+2,-p.s)
    }
  }
  stepAvenue(r,dt);resolveFork(r,s,x)
  if(r.mode==='end')return
  if(r.crossRings(s,x,y))return
  const task=r.task
  if(r.shot){
    r.shot.age+=dt
    if(r.shot.age>=r.shot.t)r.shot=null
  }
  if(task&&!r.extras){
    const aim=r.aim
    if(r.action>0&&aim?.ready){
      const time=.51
      r.shot={x:p.x,y:p.y+1.75,s:p.s,age:0,t:time,vx:0,wind:0,vy:9+aim.dy/time,speed:0,dx:Math.sign(task.x)*12.2-p.x,ds:aim.d,street:true}
      r.action=0;r.inform('drop')
      r.complete(true,aim.perfect?'Mitt i prick!':'Levererat!',aim.perfect?700:450,aim.perfect?2:1)
    }else if(p.s>task.s-9)r.complete(false,'Missad port')
  }
  r.action=Math.max(0,r.action-dt)
  if(p.s>=2400)r.end(true)
}
