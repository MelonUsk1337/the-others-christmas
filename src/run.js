import {lob} from './lob.js'
import {readyHouse,stepExpress,quick,launch} from './express.js'
import {stepRevenge,finishRevenge} from './revenge.js'
import {stepRival} from './rival.js'
import {stepElfSnow} from './elf-snowballs.js'
import {damageEvent} from './damage.js'
import {finishWorkshop} from './garage.js'
import {finishWish,stepWishes} from './wishes.js'
import {clearTraces} from './traces.js'
import {shoal,attack} from './fish.js'
import {initRally,stepRally} from './rally.js'
import {initTraffic,stepTraffic} from './traffic.js'
import {beginDescent,ride} from './downhill.js'
import {troop,coconuts} from './coconuts.js'
import {pack,bowl} from './trolls.js'
import {makeStockings} from './stockings.js'
import {createForks,steerFork,resolveFork} from './forks.js'
import {initCombat,stepCombat} from './combat.js'
import {fly} from './flight.js'
export const stages=[
  ['Rovaniemi','Finland · Från tomtebyn över de svenska och norska fjällen',0x467bac,76,28],
  ['Paris','Frankrike · Skymning över Seine och gyllene tak',0xb283a1,60,29],
  ['Tokyo','Japan · Skyfall, neonskyltar och åska',0x44326e,55,30],
  ['New York','USA · Sladdrally och höghusjakt på Manhattan',0x72679b,41,31],
  ['Costa Rica','Karibiska kusten · Vulkaner, palmer och tropiskt regn',0xf3a377,47,32]
]
export const end=2400
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{let r=clamp((x-a)/(b-a));return r*r*(3-2*r)}
const names=[['Aino','Noel','Elsa'],['Lou','Zoé','Marc'],['Yuki','Hana','Ren'],['Mia','Sam','Ben'],['Luz','Leo','Sol']]
const lanes=[[0,-10,0,10,-8],[-8,10,-10,-6,9],[7,-9,10,-12,7],[-8,-11,11,7,-10],[9,-12,6,12,-9]]
const roofs=[[5,8,7,10,7],[8,11,8,9,10],[9,14,10,12,8],[10,12,12,15,10],[6,9,8,7,7]]
export function impact(p,w,h){
  const y=p.y+.85,vy=p.vy*.45
  const t=(vy+Math.sqrt(vy*vy+19.62*Math.max(.08,y-h)))/9.81
  const f=(1-Math.exp(-.35*t))/.35
  return {x:p.x+w*t+(p.vx*.57-w)*f,s:p.s+p.speed*f,t,y,vy}
}
export function shotAt(q,time){
  if(q.bank)return q.bank.sample(time)
  const t=Math.min(time,q.t), f=(1-Math.exp(-.35*t))/.35, a=smooth(0,q.t,t)
  return {x:q.x+q.wind*t+(q.vx-q.wind)*f+q.dx*a,y:q.y+q.vy*t-4.905*t*t+(q.arcBoost||0)*t*(q.t-t),s:q.s+q.speed*f+q.ds*a}
}
export function initPlayer(index){
  return {x:0,y:index?15:0,s:0,speed:index?27:0,vx:0,vy:0,bank:0,pitch:0,yaw:0,air:index?1:0}
}
export class Run {
  constructor(index,emit=()=>{}){
    this.descent=null;this.solo=false;this.detached=false;this.slopeResult=null
    this.required=index===4?5:4;this.i=index;this.emit=emit;this.p=initPlayer(index);this.mode='fly'
    this.time=stages[index][3];this.score=this.delivered=this.ringsMissed=this.ringsHit=this.hits=this.combo=this.clock=this.cur=this.wind=this.storm=this.boost=this.cooldown=this.shake=this.flash=this.action=0
    this.slide=0;this.kick=0;this.energy=.78;this.names=names[index];this.lastDrop=0;this.nextFlash=2
    this.tasks=lanes[index].map((x,n)=>({x,s:(1+n)*400,h:roofs[index][n],type:n%2?'land':'drop',ok:null,n}))
    this.fish=index===4?shoal():[];this.predator=null
    this.monkeys=index===4?troop():[]
    this.trolls=index?[]:pack();this.pins=0
    this.chain=0;this.ticket=false;this.surf=null;this.wave=null
    this.bellAge=5;this.nextBell=2.2;this.rings=[];this.hazards=[]
    if(!index)this.rings.push({s:51,x:-2.7,y:2.1,ground:true},{s:111,x:3.3,y:2.1,ground:true})
    for(let n=0;n<6;n++){
      const left=n?this.tasks[n-1].x:0,right=this.tasks[n]?.x||0
      const dir=(n+index)%2===0?1:-1
      const base=400*n
      const early=n===0&&!index
      const y1=early?15:15+Math.sin(n*3+index)*5
      const y2=n<5?this.goal(n).y:17
      const x1=early?0:clamp(left*.4+dir*(7+index),-16,16)
      const x2=mix(x1,right,.74)
      if(!early)this.rings.push({s:base+91,x:mix(left,x1,.6),y:mix(15,y1,.65)})
      this.rings.push({s:base+(early?246:166),x:x1,y:y1},{s:base+(early?306:246),x:x2,y:mix(y1,y2,.8)})
      this.hazards.push({kind:'bauble',s:base+(early?222:243),bx:x2-dir*7,y:mix(y1,y2,.8),amp:4.15,phase:n+.71})
      if(!early)this.hazards.push({kind:'globe',s:base+158,bx:x1-dir*10,y:y1+2,amp:4.7,phase:2.5*n+.47})
      if(!early)this.hazards.push({s:base+198,bx:x1-dir*(9-index*.6),y:y1,amp:3.6+index*.8,phase:2.4*n})
      if(index>0||n>0)this.hazards.push({s:base+(early?265:123),bx:x1+dir*9,y:y1+3.1,amp:4+index*.64,phase:n+.28})
      if((index>=2||n===5)&&n!==0)this.hazards.push({s:base+281,bx:right+dir*10,y:y2-1,amp:5.7,phase:4*n})
    }
    this.hazards=this.hazards.filter(o=>!(Math.floor(o.s/400)%2&&o.s%400>=110&&o.s%400<=235))
    // Heights are at the team's chest. Leave room to regain altitude after a roof.
    const profile=[
      [16,16,24, 21,10,23, 16,30,15, 23,10,23, 18,31,16, 29,16,30],
      [24,10,23, 21,10,25, 16,31,16, 25,11,26, 17,30,14, 9,21,32],
      [9,24,11, 25,12,26, 20,32,16, 24,10,26, 18,31,15, 30,16,31],
      [],
      [24,9,23, 10,22,8, 17,31,15, 27,13,26, 18,30,14, 30,15,7]
    ][index]
    if(profile.length){
      let j=0
      for(const g of this.rings)if(!g.ground)g.y=profile[j++]
    }
    createForks(this)
    for(const f of this.forks)f.src.x=clamp(f.src.x,-4,4)
    initCombat(this);initTraffic(this)
    for(const o of this.hazards){
      // A slalom leaves the racing line open most of the time.
      const k=this.rings.findIndex(r=>r.s>o.s-4)
      if(k>0){
        const a=this.rings[k-1],b=this.rings[k],x=mix(a.x,b.x,(o.s-4-a.s)/(b.s-a.s))
        const dist=o.bx-x
        if(Math.abs(dist)<o.amp+2.35)o.bx=x+Math.sign(dist||1)*(o.amp+2.35)
        if(Math.abs(o.bx)+o.amp>22)o.bx=x-Math.sign(x)*(o.amp+2.35)
      }
      o.x=o.bx;o.cy=o.y
    }
    if(index===3)initRally(this)
  }
  goal(n=this.cur){
    const q=this.tasks[n]
    if(this.road)return {x:q?.x||0,s:q?.s||end,y:q?.h??20}
    return q?{x:q.x,s:q.s,y:q.h+(q.type==='drop'?9.5:5)}:{s:end,x:0,y:17}
  }
  get target(){return this.list?this.list.find(a=>a.ok===null):this.task}
  get chimney(){return this.extras?readyHouse(this):null}
  get trajectory(){
    const a=this.chimney
    return this.drag&&a?this.bank?.preview(this.drag)||lob(this,a,this.drag.side,this.drag.power):this.quickShot
  }
  get quickShot(){return quick(this)}
  throwParcel(side,power){return launch(this,side,power)}
  get task(){return this.tasks[this.cur]}
  get dawn(){return this.i===0?smooth(1040,2230,this.p.s):smooth(1960,2390,this.p.s)}
  get aim(){
    const a=this.task,p=this.p
    if(!a||this.mode!=='fly'||this.shot)return null
    const d=a.s-p.s
    if(this.road){const dx=a.x-p.x,dy=a.h-p.y;return {d,dx,dy,lag:d/p.speed,ready:d<=60&&d>=9&&Math.abs(dx)<4&&Math.abs(dy)<5,perfect:d<40&&d>21&&Math.abs(dx)<2.3&&Math.abs(dy)<2.6}}
    if(a.type==='land'){
      const dx=a.x-p.x, high=p.y-a.h
      return {land:true,d,dx,high,ready:d<=78&&d>=15&&Math.abs(dx)<6&&high>=.25&&high<=11.7,perfect:Math.abs(dx)<2.7&&high<=7.8}
    }
    const hit=impact(p,this.wind,a.h+2.6)
    const dx=a.x-hit.x,ds=a.s-hit.s,lag=ds/Math.max(14,p.speed)
    return {d,dx,ds,lag,hit,ready:Math.abs(lag)<(this.i===0?.39:this.i===1?.35:.31)&&Math.abs(dx)<4.5,perfect:Math.abs(lag)<.125&&Math.abs(dx)<2.4}
  }
  inform(name,message='',color,x,y,z){this.emit({name,message,color,x,y,z});damageEvent(this,name)}
  penalty(text,amount=100){this.combo=0;this.score-=amount;this.inform('miss',text+'  −'+amount,'#ffb6a1')}
  complete(ok,message,points=0,bonus=0){
    const a=this.task;a.ok=ok;a.perfect=ok&&bonus>=(this.road?2:3);this.cur++
    if(ok&&bonus>=3)this.wave={s:a.s,time:this.clock}
    if(ok){
      this.combo++;this.delivered++;this.energy=clamp(this.energy+.24)
      points+=Math.max(0,this.combo-1)*50;this.score+=points;this.time+=bonus
      this.inform('success',message+'  +'+points+(bonus?'   +'+bonus+' s':''),'#ffdf78',a.x,a.h+4,-a.s)
    }else this.penalty(message)
    if(this.letters!=null)finishWish(this,a)
  }
  get canSurf(){
    const left=(this.task?.s??end)-this.p.s
    return !this.hunt&&!this.road&&this.ticket&&this.mode==='fly'&&!this.surf&&left>292&&this.p.air>.8
  }
  surfNow(){
    if(this.extras&&this.ticket&&this.mode==='fly'&&!this.canSurf){
      this.ticket=false;this.cooldown=this.shield=4
      this.inform('launch','Sköld!  4 s','#74fff1',this.p.x,this.p.y+1,-this.p.s)
      return
    }
    if(!this.canSurf)return
    this.ticket=false
    const p=this.p
    this.surf={start:p.s,end:(this.task?.s??end)-124,x:p.x,y:p.y,dir:p.x>0?-1:1}
    this.inform('launch','Norrskenssurf!','#7cffe1')
  }
  path(s){
    const r=this.surf,k=clamp((s-r.start)/(r.end-r.start))
    return {x:mix(r.x,0,smooth(0,.67,k))+r.dir*7*Math.sin(k*6.28),y:mix(r.y,23,smooth(0,.45,k))-5*smooth(.62,1,k)+Math.sin(k*9.425)*2.1}
  }
  // Only test the actual crossing, interpolated at the chest of the team.
  // This also avoids charging for a ring behind a resumed run.
  crossRings(s,x,y){
    const p=this.p
    for(const r of this.rings){
      const plane=r.s-4
      if(r.checked||plane<s||plane>p.s)continue
      r.checked=true
      const k=clamp((plane-s)/Math.max(.0001,p.s-s))
      const dx=mix(x,p.x,k)-r.x,dy=mix(y,p.y,k)+1.55-r.y
      if(Math.hypot(dx,dy)<4.4){
        r.caught=true;this.energy=clamp(this.energy+(this.road?.11:.16))
        this.score+=75;this.ringsHit++
        this.hunt?.ring()
        if((!this.road||this.extras)&&++this.chain===3){
          this.ticket=true;this.chain=0;this.inform('ring',this.extras?'Magi! +75':'Norrskenssurf upplåst!','#89ffe0',r.x,r.y,-r.s)
        }else this.inform('ring','+75','#ffe78f',r.x,r.y,-r.s)
      }else{
        if(this.hunt)this.hunt.combo=0
        this.chain=0;this.ringsMissed++;this.time=Math.max(0,this.time-2)
        this.inform('ringMiss','Missad ring  −2 s','#ff9585')
        if(!this.time){this.end(false);return true}
      }
    }
    return false
  }
  ringBell(){if(this.mode==="fly"&&this.bellAge>=2){this.bellAge=0;this.nextBell=this.clock+14+this.i}}
  press(){
    if(this.extras&&this.target?.type!=='land'){
      const q=this.quickShot
      if(q)this.throwParcel(q.side,.32)
    }else if(this.mode==='fly')this.action=.22
  }
  fire(aim){
    const a=this.task,p=this.p
    if(!a||!aim)return
    if(aim.land){
      if(!aim.ready)return
      this.mode='land';this.motion={...p,t:0,duration:Math.min(clamp(2*(aim.d-5)/p.speed,1.12,4.1),2.85*(aim.d-5)/p.speed),perfect:aim.perfect}
      this.slide=this.kick=this.boost=0;this.action=0;this.inform('click','Inflygning')
    }else if(aim.d>0&&aim.lag<.8){
      if(!aim.ready&&aim.lag>0&&this.action>.03)return
      const {hit,ready,perfect}=aim
      this.action=0
      this.shot={x:p.x,s:p.s,vx:p.vx*.57,speed:p.speed,y:hit.y,vy:hit.vy,t:hit.t,wind:this.wind,dx:ready?aim.dx:0,ds:ready?aim.ds:0,age:0,ready,perfect,msg:Math.abs(aim.dx)>4.5?'Bredvid':aim.lag>0?'För tidigt':'För sent'}
      this.inform('drop')
    }
  }
  get sortBudget(){return 10-this.i+(this.gear?.post?3:0)}
  get puzzle(){return this.problems?.[this.sorted]}
  buildPost(){
    this.mode='sort';this.sortTime=this.sortBudget;this.correct=this.sorted=0
    this.receipts=[];this.hintUsed=false
    const seed=Math.floor(this.clock*1003)+117*this.i+31*this.cur
    this.post=makeStockings(this.i,seed)
    this.problems=this.post.rounds
  }
  hint(){
    if(this.mode!=='sort'||this.hintUsed||this.sortTime<=2||!this.puzzle)return false
    this.hintUsed=true;this.sortTime-=2
    this.inform('click');return true
  }
  choose(n){
    if(this.mode!=='sort')return
    if(!Number.isInteger(n)||n<0||!this.puzzle||n>=this.puzzle.choices.length)return
    const right=n===this.puzzle.answer
    this.receipts?.push(right)
    this.sorted++
    if(right){this.correct++;this.score+=150;this.inform('correct','Rätt!  +150','#9dffdc')}
    else{this.score-=75;this.inform('wrong','Fel strumpa  −75','#ffac9c')}
    if(this.sorted===3)this.leave()
  }
  leave(){
    const skipped=3-this.sorted
    if(this.correct>=2)this.complete(true,this.correct===3?'Full pott!':'Levererat!',this.correct===3?300:150,this.correct===3?3:2)
    else this.complete(false,skipped?'Tiden ute':'Felsorterat')
    this.motion={...this.p,t:0};this.mode='lift'
  }
  detach(solo=false){
    if(this.i!==0||this.mode!=='fly'||this.detached||this.shot)return false
    this.solo=solo;this.detached=true
    this.slide=this.kick=0;this.surf=null;this.boost=this.action=this.shake=0;this.bellAge=5
    this.descent=beginDescent(solo?{speed:26}:this.p)
    this.mode='downhill'
    this.inform('detach')
    return true
  }
  onSlope(dt,u){
    const q=this.descent
    const {phase,phaseTime,score,hits,air,jumps,clean}=q
    ride(q,dt,u)
    if(q.hits>hits)this.inform('thump','Se upp!','#ffc9a1')
    if(q.jumps>jumps)this.inform('jump')
    if(air&&!q.air)this.inform('touchdown')
    if(q.trickFeedback){
      const t=q.trickFeedback;q.trickFeedback=null
      this.inform(t.ok?'carve':'thump',t.ok?(t.kind==='flip'?'Backflip':t.turns===2?'720°':'360°')+'!  +'+t.pts:'Missat trick! −100','#ffe898',q.x,q.y+1.6,-q.s)
    }else if(q.score>score){
      const pts=q.score-score,star=pts>=100
      this.inform(star?'star':'carve',(star?'Stjärna':q.clean>clean?'Fin landning':'Bonus')+'  +'+pts,'#ffe898',q.x,q.y+1.6,-q.s)
    }
    if(phase==='meet'){
      if(phaseTime<2.75&&phaseTime+dt>=2.75)this.inform('hitch')
      if(phaseTime<5.35&&phaseTime+dt>=5.35)this.inform('bell')
    }
    if(q.phase!=='done')return
    this.slopeResult={points:q.score,stars:q.gates.filter(g=>g.taken).length,clean:q.clean,jumps:q.jumps,hits:q.hits,tricks:q.tricks,trickPoints:q.trickPoints,time:q.time-6}
    this.score+=q.score
    if(this.solo){
      this.mode='end';this.inform('finish')
    }else{
      // The delivery clock and flight coordinates were frozen while detached.
      this.descent=null;this.mode='fly';this.cooldown=1.6
      clearTraces(this.p);this.nextBell=this.clock+12;this.p.vx=this.p.vy=0;this.p.lead=this.p.middle=this.p.wheel=this.p.frontAngle=this.p.midAngle=this.p.rearAngle=0
      this.inform('rejoin','Tillbaka i luften!  +'+q.score,'#b2ffdb')
    }
  }
  update(dt,u){
    // Match the fixed-step simulation used by the browser for slow frames.
    if((this.mode==='fly'||this.mode==='crash')&&dt>1/120+1e-8&&Number.isFinite(dt)){
      let left=Math.min(dt,.25)
      while(left>1e-8&&(this.mode==='fly'||this.mode==='crash')){const step=Math.min(left,1/120);this.update(step,u);left-=step}
      if(left>1e-8 && this.mode!=='end')this.update(left,u)
      return
    }
    if(this.mode==='end')return
    if(!this.broken)this.step(dt,u)
    if(this.broken&&this.mode!=='end')this.end(false)
  }
  step(dt,u){
    const p=this.p, idx=this.i, a=this.task
    if(this.mode==='end'||!Number.isFinite(dt)||dt<=0)return
    if(this.mode==='downhill'){this.onSlope(dt,u);return}
    if(this.mode!=='sort')dt=Math.min(.25,dt)
    if((!this.road||p.s>1390)&&this.clock>=this.nextBell&&(!a||a.s-p.s>140))this.ringBell()
    if(this.bellAge<.37&&this.bellAge+dt>=.37)this.inform('bell')
    this.bellAge+=dt
    this.clock+=dt;this.shake=Math.max(0,this.shake-dt*1.35);this.flash*=Math.exp(-dt*5.8)
    this.cooldown=Math.max(0,this.cooldown-dt)
    if(this.shield)this.shield=Math.max(0,this.shield-dt)
    const t=this.clock,s=p.s
    this.storm=(smooth(440,575,s)*(1-smooth(618,737,s))+smooth(1245,1370,s)*(1-smooth(1410,1540,s)))*(idx===1?.59:1)
    this.wind=(Math.sin(t*1.03)+.45*Math.sin(t*3.17))*(.9+idx*.32+this.storm*6.2)*smooth(220,380,s)
    if((idx===2||idx===4)&&this.storm>.28&&t>this.nextFlash){this.flash=1;this.nextFlash=t+2.9;this.inform('thunder')}
    if(this.mode==='sort'){
      this.sortTime-=dt
      if(this.sortTime<=0)this.leave()
      return
    }
    if(this.mode==='fly'){
      if(this.extras)stepExpress(this,dt)
      stepRevenge(this,dt)
      if(this.hunt)this.hunt.step(dt)
      else if(this.rival)stepRival(this,dt)
      stepElfSnow(this,dt)
      if(this.letters!=null)stepWishes(this,dt)
    }
    if(this.road){stepRally(this,dt,u);return}
    if(this.mode==='land'){
      const m=this.motion; m.t+=dt
      const f=clamp(m.t/m.duration), h=smooth(0,1,f),D=a.s-5-m.s
      p.s=m.s+D*h+m.speed*m.duration*f*(1-f)**2
      p.speed=(1-f)*(6*D*f/m.duration+m.speed*(1-3*f))
      p.y=mix(m.y,a.h+.088,h)+Math.sin(f*Math.PI)*.67;p.x=mix(m.x,a.x,h);p.pitch=m.pitch*(1-h)+Math.sin(f*Math.PI)*.095
      for(const key of ['sag','sway','nod']){p[key]=(m[key]||0)*(1-h);p[key+'Rate']=0}
      for(const k of ['drift','lead','middle','wheel','frontAngle','midAngle','rearAngle'])p[k]=(m[k]||0)*(1-h)
      p.bank=m.bank*(1-h);p.yaw=m.yaw*(1-h);p.air=1-smooth(.5,.99,f);p.vx=p.vy=p.bankRate=p.yawRate=p.pitchRate=0
      if(f===1){
        clearTraces(p);this.buildPost()
        this.inform('land','',null,p.x,p.y+.5,-p.s)
      }return
    }
    if(this.mode==='lift'){
      const m=this.motion;m.t+=dt
      let f=clamp(m.t/2.5),b=smooth(0,1,f)
      p.pitch=.25*Math.sin(f*Math.PI);p.y=mix(m.y,Math.max(m.y+6,15),b);p.air=b
      p.speed=stages[idx][4]*Math.min(1,f*1.52);p.s=m.s+stages[idx][4]*2.5*(f<1/1.52?.76*f*f:f-.5/1.52)
      if(f===1){this.mode='fly';this.inform('launch')}return
    }
    this.time=Math.max(0,this.time-dt)
    if(this.time<=0){this.end(false);return}
    const ground=!idx&&s<135
    if(this.surf&&(s>=this.surf.end||u.brake||this.shake>.35))this.surf=null
    if(this.surf){
      const road=this.path(s+24)
      u={...u,steer:clamp((road.x-p.x)*.089+u.steer,-1,1),lift:clamp((road.y-p.y)*.21+u.lift,-1,1)}
    }
    u=steerFork(this,u)
    stepTraffic(this,dt)
    const rush=stepCombat(this,dt,u)
    if(this.mode==='end')return
    this.kick=Math.max(0,this.kick-dt)
    if(u.brake&&Math.abs(u.steer)>.36&&Math.abs(p.vx)>4&&p.air>.8&&!this.shake){
      this.slide=Math.min(1,this.slide+dt*1.6)
    }else if(!u.brake||this.shake){
      if(this.slide>=.68&&!this.shake){
        this.kick=.48+this.slide*.76
        this.inform('drift','Sladdturbo!','#a7fff5',p.x,p.y+1,-p.s)
      }
      this.slide=0
    }else this.slide=Math.max(0,this.slide-dt*.72)
    const boost=!!this.surf||((this.kick||rush||u.boost&&this.energy>.002)&&!u.brake&&this.shake<.3)
    if(boost&&this.boost<.01)this.inform('boost')
    this.boost=mix(this.boost,boost?1:0,1-Math.exp(-dt*7))
    this.energy=clamp(this.energy+dt*(this.surf||rush||this.kick?0:boost?this.gear?.turbo?-.1:-.125:u.boost?0:.01))
    const u0=clamp((p.air-.3)/.53)
    let floor=ground?0:3.5*u0*u0*(3-2*u0)
    let rising=ground?0:3.5*6*u0*(1-u0)*clamp(p.speed/158,.098,.312)/.53
    for(const b of this.tasks){
      const d=b.s-p.s
      if(d<145&&d>-47){
        const top=b.h+(b.type==='drop'?4.1:1)
        const f=clamp((145-d)/118)
        const ramp=3.5+(top-3.5)*f*f*f*(10+f*(-15+6*f))
        const safe=ramp*smooth(-47,-8,d)
        if(safe>floor){
          floor=safe
          rising=(top-3.5)*30*f*f*(1-f)*(1-f)*p.speed/118
        }
      }
    }
    const x0=p.x,y0=p.y,s0=p.s
    fly(p,{...u,boost:this.boost,wind:this.wind,ground,floor,rising,cruise:stages[idx][4]},dt)
    resolveFork(this,s0,x0)
    if(this.mode==='end')return
    bowl(this,dt);coconuts(this,dt);if(idx===4)attack(this)
    if(ground&&p.s>=135)this.inform('launch','Lyft!','#81ffdc',p.x,p.y+.5,-p.s)
    if(ground&&Math.abs(p.vx)>4&&Math.abs(u.steer)>.6)this.energy=clamp(this.energy+.09*dt)
    if(this.crossRings(s0,x0,y0))return
    for(const o of this.hazards){
      o.x=o.bx+o.amp*Math.sin(t*1.32+o.phase);o.cy=o.y+2.2*Math.sin(t*1.1+o.phase)
      if(this.surf&&o.s>this.surf.start+54&&o.s<this.surf.end){
        const road=this.path(o.s)
        const slide=smooth(0,39,s-this.surf.start)
        o.x=mix(o.x,road.x+4.8*Math.sin(t*1.65+o.phase),slide);o.cy=mix(o.cy,road.y+1.5,slide)
      }
      const f=clamp((o.s-4-s0)/Math.max(.0001,p.s-s0))
      if(!o.destroyed&&!o.hit&&this.cooldown<=0&&Math.abs(o.s-mix(s0,p.s,f)-4)<5.3&&Math.hypot(o.x-mix(x0,p.x,f),o.cy-mix(y0,p.y,f)-1.6)<4.3){
        o.hit=true;this.shake=1;this.cooldown=1.1;this.score-=120;this.combo=0;p.speed*=.65;p.vx+=p.x>o.x?6:-6
        this.time=Math.max(0,this.time-1)
        this.inform('hit','Krock  −120   −1 s','#ff9677',p.x,p.y+2,-p.s-4)
        if(!this.time){this.end(false);return}
        if(!this.broken&&!this.airmail&&!idx&&p.s>=890&&p.s<1900&&this.detach())return
      }
    }
    if(this.action>0&&(!this.extras||a?.type==='land')){this.fire(this.aim);this.action=Math.max(0,this.action-dt)}
    if(this.shot){
      const q=this.shot;q.age+=dt
      if(q.age>=q.t){
        this.shot=null
        if(q.ready)this.complete(true,q.perfect?'Mitt i prick!':'Levererat!',q.perfect?700:450,q.perfect?3:2)
        else this.complete(false,q.msg)
      }
    }else if(a&&(!this.extras||a.type==='land')&&this.mode==='fly'&&p.s>a.s+(a.type==='land'?-14:0))this.complete(false,a.type==='land'?'Missat tak':'Missad skorsten')
    if(p.s>=end)this.end(true)
  }
  end(reached){
    if(this.mode==='end')return
    if(this.broken)reached=false
    this.mode='end';this.reached=reached
    if(this.hunt)return this.hunt.finish()
    this.won=reached&&this.delivered>=this.required&&(!this.extras||this.delivered+this.extraHits>=this.quota)
    this.timeBonus=this.won?Math.round(this.time)*10:0
    this.score+=this.timeBonus
    this.stars=this.won?this.extras?1+Number(this.delivered+this.extraHits>=13)+Number(this.delivered+this.extraHits===15):this.delivered-2:0
    finishRevenge(this)
    if(this.gear)finishWorkshop(this)
    this.inform(this.won?'finish':'lose')
  }
}
