// Downhill metres, +s into the valley, +x to the rider's right, +y up.
// The renderer, obstacles, runners and launch normals share this profile.
const { sin, cos, abs, atan2, max, min, PI, exp, hypot } = Math
const G = 9.81, TICK = 1 / 120, FALL = 2.1, BRAKE = 586, END = 640
const clamp = (x, a, b) => min(b,max(a,x))
const mix = (a,b,f) => a+(b-a)*f
const smooth = (a,b,x) => {
  const u = clamp((x-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
const number = (v, fallback=0) => Number.isFinite(v) ? v : fallback

export const crests = Object.freeze([107,223,357,489])
const sizes = [3.05,3.55,3.22,3.8]
export function surface(x,s){
  if (s>=610) return 0
  // Integrate a linear gradient that fades into the flat reindeer paddock.
  const base = s<525 ? (567.5-s)*.287 : .287*(610-s)**2/170
  const shoulder = clamp(abs(x)-10,0,9)
  let detail = .78*sin(.054*s+.036*x) + .42*cos(.085*s-.098*x)
    + .56*sin(.33*x+.018*s) + shoulder*shoulder*(.049+.008*sin(.134*s+x*.17))
  // Half cosine kickers with a shorter drop on the far side.
  for(let i=0;i<crests.length;i++){
    const d=s-crests[i]
    if(d>-18 && d<11) detail+=.5*sizes[i]*(1+cos(PI*d/(d<0?18:11)))
  }
  return base+detail*(1-smooth(535,610,s))
}

// Set the exit stars beyond the longest full-turbo jump's landing arc.
const stars = [[0,72],[-6,119,1],[4,185],[8,235,1],[-7,324],[-9,343],
  [-6,369,1],[9,444],[4,501,1],[-5,575]]
const hazards = [
  [-11,68],[10,81],[4,101],[-13,110],[9,134],[-8,167],[-4,193],[14,206],
  [-6,214],[-2,224],[12,276],[3,296],[-14,311],[2,340],[10,353],[12,390],
  [-9,410],[-4,428],[16.5,453],[-4,479],[-12,494],[13,536],[4,560],[-13,577]
]
export function beginDescent(p={}){
  const x = clamp(number(p.x)*.22,-4,4)
  const speed = clamp(number(p.speed,26),23,27)
  const y = surface(x,0)+11
  // A short cinematic free fall. Choose initial vertical speed so touchdown
  // is on the snow on the same frame at all incoming sleigh speeds.
  const vy=(surface(0,speed*FALL)-y)/FALL+.5*G*FALL
  return {
    phase:'fall',phaseTime:0,time:0,s:0,x,y,speed,vx:0,vy,air:1,
    pitch:clamp(number(p.pitch),-.4,.4),yaw:clamp(number(p.yaw),-.4,.4),
    bank:clamp(number(p.bank),-.65,.65),hit:0,landing:0,hits:0,
    jumps:0,clean:0,score:0,boost:0,surge:0,tricks:0,trickFails:0,trickPoints:0,trick:null,hopCooldown:0,
    drop:{x,y,vy},stop:null,
    gates:stars.map(([gx,s,air])=>({
      x:gx,s,y:surface(gx,s)+1.65+(air?5.25:0),air:!!air,taken:false,missed:false
    })),
    obstacles:hazards.map(([ox,s],i)=>({x:ox,s,kind:i%3===0?'rock':'pine',hit:false}))
  }
}
// The filmed separation ends with Santa still seated in deep powder. The
// non-film fallback retains the playable fall and its normal touchdown.
export function afterBreakaway(q){
  if(q.phase!=='fall'||q.time>0)return
  q.phase='push';q.phaseTime=0;q.s=21;q.x=0;q.y=surface(0,q.s)
  q.yaw=q.bank=q.vy=q.vx=q.air=q.speed=0
  q.pitch=atan2(surface(0,q.s+1)-surface(0,q.s-1),2)
  q.depth=.78;q.stroke=0;q.drive=0
}
export function requestTrick(q,kind){
 if(!q||q.phase!=='ride'||q.stop)return false
 if(kind==='jump'){
   if(q.air||q.hopCooldown>0||q.s>545)return false
   q.hop=true;return true
 }
 if(kind!=='spin'&&kind!=='flip'||!q.air&&!q.hop)return false
 if(q.trick){
   if(kind==='spin'&&q.trick.kind==='spin'&&q.trick.turns===1){
     q.trick.turns=2;return true
   }
   return false
 }
 q.trick={kind,turns:1,angle:0,sign:kind==='spin'?(q.vx<-.7?-1:1):1,hit:q.hits}
 return true
}
export function trickPose(q){
 const t=q.trick
 return t?{pitch:t.kind==='flip'?t.angle:0,yaw:t.kind==='spin'?t.sign*t.angle:0}:{pitch:0,yaw:0}
}

function pose(q,dt,steer,lift,rollOff=1){
  const along=q.vx/max(1,q.speed)
  // Fit both runners to the fall line and the local cross slope.
  const grade=atan2(surface(q.x+along,q.s+1)-surface(q.x-along,q.s-1),2*hypot(1,along))
  const cross=atan2(surface(q.x+.86,q.s)-surface(q.x-.86,q.s),1.72)
  const takeOffPitch=atan2(q.vy,max(1,q.speed))
  const float=q.air*smooth(.28,3.6,q.y-surface(q.x,q.s))
  const trim=mix(grade,takeOffPitch+.16,float)+(q.air ? .29*lift : 0)
  const roll=(cross*(1-float)-steer*(.09+.18*float))*rollOff
  q.pitch=mix(q.pitch,clamp(trim,-.64,.52),1-exp(-dt*(q.air?6:14)))
  q.bank=mix(q.bank,clamp(roll,-.53,.53),1-exp(-dt*9))
  q.yaw=mix(q.yaw,clamp(-atan2(q.vx,q.speed)-steer*.09,-.77,.77)*rollOff,1-exp(-dt*9))
}

function contacts(q){
  for(const a of q.gates){
    if(a.taken||a.missed)continue
    if(q.s>=a.s){
      a.taken=abs(a.x-q.x)<=3.5 && abs(a.y-q.y-1.65)<=4
      a.missed=!a.taken
      if(a.taken)q.score+=100
    }
  }
  for(const o of q.obstacles){
    if(o.hit || abs(q.s-o.s)>2.47 || hypot(q.x-o.x,q.s-o.s)>2.47)continue
    if(q.y>surface(o.x,o.s)+(o.kind==='pine'?8:2.4))continue
    // Deflect the sled out of the obstacle. Avoid hitting the same tree
    // every frame while the flexible branches are still bending back.
    o.hit=true
    q.hit=1
    q.hits++
    q.speed=max(13,q.speed*.7)
    q.vx=(Math.sign(q.x-o.x)||-Math.sign(o.x)||1)*10
  }
}

function step(q,h,steer,lift,boost,brake){
  q.time+=h
  q.phaseTime+=h
  q.hit=max(0,q.hit-h*1.65)
  q.landing=max(0,q.landing-h*2.35)
  q.hopCooldown=max(0,q.hopCooldown-h)
  const extra=q.surge>0?6:0
  q.surge=q.surge<h+1e-8?0:q.surge-h
  if(q.phase==='meet'){
    if(q.phaseTime>=6-1e-8){q.phase='done';q.phaseTime=0}
    return
  }
  if(q.phase==='push'){
    // Two short plants in loose snow. The mittens sweep backwards during
    // contact, then lift clear as the runners climb onto packed snow.
    const t=q.phaseTime
    const cycle=min(2,t/.74),f=cycle%1
    const contact=sin(PI*smooth(.17,.79,f))
    const prev=q.speed
    q.stroke=cycle
    q.drive=contact
    q.depth=.78*(1-smooth(1.22,1.8,t))+.095*contact
    q.speed+=h*(2.5*smooth(.28,.65,t)+contact*7.7+23*smooth(1.05,1.8,t))
    q.s+=h*(q.speed+prev)*.5
    q.y=surface(q.x,q.s)
    q.vy=q.speed*(surface(q.x,q.s+.5)-surface(q.x,q.s-.5))
    pose(q,h,0,0)
    if(t>=1.8-1e-8){
      q.phase='ride';q.phaseTime=0;q.drive=q.depth=0
    }
    return
  }
  if(q.phase==='fall'){
    const t=min(q.phaseTime,FALL), f=t/FALL
    q.x=q.drop.x*(1-f*f*(3-2*f))
    q.vx=-q.drop.x*6*f*(1-f)/FALL
    q.y=q.drop.y+t*(q.drop.vy-.5*G*t)
    q.vy=q.drop.vy-G*t
    q.s=q.speed*t
    q.bank=mix(q.bank,.32*sin(2*PI*f),1-exp(-h*7))
    q.yaw*=exp(-h*3)
    q.pitch=mix(q.pitch,-.26-.2*sin(PI*f),1-exp(-h*5))
    if(t>=FALL-1e-8){
      q.phase='ride';q.phaseTime=0;q.air=0;q.landing=1
      q.y=surface(q.x,q.s)
      q.vy=q.speed*(surface(q.x,q.s+.5)-surface(q.x,q.s-.5))
    }
    return
  }
  if(q.stop){
    // Run out on the flat with constant deceleration to an exact stop.
    const stop=q.stop
    stop.t=min(stop.t+h,stop.duration)
    const f=stop.t/stop.duration
    q.speed=stop.speed*(1-f)
    q.s=mix(stop.s,END,f*(2-f))
    q.x=stop.x*(1-f*f*(3-2*f))
    q.vx=-stop.x*6*f*(1-f)/stop.duration
    const floor=surface(q.x,q.s)
    q.vy=(floor-q.y)/h;q.y=floor
    q.boost*=exp(-h*5)
    pose(q,h,0,0,1-f)
    if(f>=1-1e-8){
      q.phase='meet';q.phaseTime=0;q.s=END
      q.x=q.y=q.vx=q.vy=q.pitch=q.yaw=q.bank=q.speed=q.boost=q.air=0
    }
    return
  }
  // Keep the clean-landing bonus separate from normal drag and player
  // throttle. Its +6 m/s expires after two seconds, even at full turbo.
  const v=max(0,q.speed-extra),oldX=q.x
  q.boost=mix(q.boost,boost*(1-brake),1-exp(-h*6))
  const slope=(surface(q.x,q.s+.5)-surface(q.x,q.s-.5))
  const resistance=.36+.0021*v*v+.002*q.vx*q.vx+.14*max(0,abs(q.x)-11)
  const traction=q.air ? .26 : 1
  const acceleration= q.air ? -.00075*v*v : -G*slope/(1+slope*slope)-resistance
  q.speed=clamp(v+h*(acceleration+traction*(.57*max(0,24-v)+8*q.boost-12*brake)),15,34)
  const speed=(v+q.speed)*.5+extra
  if(q.surge>0)q.speed+=6
  const reach=min(16,speed*.54)
  // Air steering can trim a jump but cannot erase the momentum at takeoff.
  const pull=q.air?1.13:3.85
  const accel=clamp((steer*reach-q.vx)*pull,-30*traction,30*traction)
  const edge=max(0,abs(q.x)-12)
  const vx=q.vx+h*(accel-Math.sign(q.x)*edge*10)
  const x=q.x+(vx+q.vx)*h*.5
  q.x=clamp(x,-16,16)
  q.vx=abs(x)>16?-vx*.35:vx

  // Release the runners where the snow curves away faster than gravity.
  // Compute the second derivative in the direction of travel.
  if(q.hop&&!q.air){
    q.hop=false;q.air=1;q.jumps++;q.hopCooldown=2.2
    // Impulse relative to the fall line; speed and lateral momentum remain
    // governed by the same downhill solver, no midair jump or infinite boost.
    q.vy=max(5.9,speed*slope+8.8)
  }
  if(!q.air){
    for(const peak of crests){
      if(q.lastPeak===peak)continue
      if(q.s<peak-10 || q.s>peak)continue
      const k=(q.x-oldX)/(speed*h)
      const behind=surface(oldX-k*.1,q.s-.1), ahead=surface(oldX+k*.1,q.s+.1)
      const curve=100*(ahead+behind-2*surface(oldX,q.s))
      if(curve*speed*speed < -G){
        q.air=1;q.jumps++;q.lastPeak=peak
        // A small rebound from the flexing runners prevents edge chatter.
        q.vy=5*(ahead-behind)*speed+.65
      }
      break
    }
  }
  q.s+=speed*h
  const snow=surface(q.x,q.s)
  if(q.air){
    if(q.trick){
      const t=q.trick
      t.angle=min(t.turns*2*PI,t.angle+h*2*PI/(t.kind==='flip'?.83:.68))
    }
    q.y+=h*(q.vy-.5*G*h)
    q.vy-=G*h
    if(q.y<=snow){
      const slopeAngle=atan2(surface(q.x,q.s+1)-surface(q.x,q.s-1),2)
      const trick=q.trick
      let failed=false
      if(trick){
        const remaining=trick.turns*2*PI-trick.angle
        if(remaining<.38&&abs(q.bank)<.43&&trick.hit===q.hits&&!q.hit){
          const pts=trick.kind==='flip'?350:trick.turns===2?550:225
          q.tricks++;q.trickPoints+=pts;q.score+=pts;q.trickFeedback={ok:true,kind:trick.kind,turns:trick.turns,pts}
        }else{
          q.trickFails++;q.score=max(0,q.score-100);q.speed=max(13,q.speed*.7)
          q.hit=.85;failed=true;q.trickFeedback={ok:false,pts:100}
        }
        q.trick=null
      }
      if(!failed&&slopeAngle<-.05 && q.pitch<-.05 && abs(q.pitch-slopeAngle)<.255 && abs(q.bank)<.37 && !q.hit){
        q.score+=50;q.clean++
        if(!q.surge)q.speed+=6
        q.surge=2
      }
      q.landing=1;q.air=0;q.y=snow
      q.vy=speed*slope
    }
  }else{
    q.vy=(snow-q.y)/h
    q.y=snow
  }
  pose(q,h,steer,lift)
  contacts(q)
  if(q.s>=BRAKE && !q.air){
    q.stop={s:q.s,x:q.x,speed:q.speed,duration:2*(END-q.s)/q.speed,t:0}
  }
}

export function ride(q,dt,u={}){
  if(q.phase==='done' || !(dt>0) || !Number.isFinite(dt))return q
  const steer=clamp(number(u.steer),-1,1)
  const lift=clamp(number(u.lift),-1,1)
  const boost=clamp(number(+u.boost),0,1)
  const brake=clamp(number(+u.brake),0,1)
  const n=Math.ceil(min(dt,.25)/TICK-1e-7), h=min(dt,.25)/max(n,1)
  for(let i=0;i<n&&q.phase!=='done';i++)step(q,h,steer,lift,boost,brake)
  return q
}
