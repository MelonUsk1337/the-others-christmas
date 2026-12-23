import {powderDepth} from './powder.js'
const snow=s=>powderDepth(s)*.8+.77
export function pack(){
  const trolls=[]
  for(const [x,s,sign] of [[-2.7,43,1],[3.3,96,-1]]){
    for(let row=0;row<3;row++)for(let j=0;j<=row;j++){
      const X=x+(2*j-row)*.99,S=s+row*2.35
      // The starting stretch is a bowling tutorial. No projectile damage
      // before the team has even left the snow.
      trolls.push({x:X,s:S,y:snow(S),spin:0,tilt:0,sign,thrower:false,windup:0,ball:null,age:0})
    }
  }
  return trolls
}
export function bowl(run,h){
 const {p,trolls}=run
 if(!trolls.length||p.s>200)return
 function pop(o,side,chain,speed){
   o.flying=true;o.bounces=0;o.spinRate=side*(8+speed*.28);o.rollRate=-(6+speed*.24)
   o.dx=side*(chain?5:3)+p.vx*.22;o.ds=Math.min(38,Math.max(17,speed*1.14+4))
   o.dy=chain?12:9.5;o.squash=.25
   const pts=chain?150:75;run.score+=pts;run.pins++
   run.inform('troll',(chain?'Kedjeträff!':run.pins%6===0?'Strike!':'Trollträff')+'  +'+pts,'#ffde87',o.x,o.y,-o.s)
 }
 for(const o of trolls){
   const d=o.s-p.s
   if(!o.flying&&o.thrower&&!o.thrown&&d<(o.s>65?41:34)&&d>15){
     o.windup+=h
     if(o.windup>=.52){
       const time=Math.max(.4,(d-2)/(p.speed+15))
       o.ball={x:o.x,y:o.y+1.55,s:o.s,dx:(p.x-o.x)/time,dy:8*time-.92/time,ds:-15,age:0}
       o.thrown=true;run.inform('toss')
     }
   }
   const b=o.ball
   if(b){
     b.x+=h*b.dx;b.s+=h*b.ds;b.y+=h*(b.dy-8*h);b.dy-=16*h;b.age+=h
     if(Math.abs(b.s-p.s-2)<1.1&&Math.abs(b.x-p.x)<1.45&&b.y<3.3){
       run.shake=.42;p.speed*=.79;run.energy=Math.max(0,run.energy-.13)
       run.inform('splat','Snöboll!  −13 % turbo','#cef7ff',p.x,p.y+2,-p.s-1);o.ball=null
     }else if(b.s<p.s-3||b.y<0)o.ball=null
   }
   if(!o.flying&&d<3.3&&d>0&&Math.abs(p.x-o.x)<2.06)pop(o,Math.sign(o.x-p.x)||o.sign,false,p.speed)
   if(!o.flying||o.rest)continue
   o.age+=h;o.squash*=Math.exp(-h*12)
   o.s+=o.ds*h;o.x+=o.dx*h;o.dy-=19*h;o.y+=o.dy*h
   o.spin+=o.spinRate*h;o.tilt+=o.rollRate*h
   if(o.y<snow(o.s)&&o.dy<0){
     o.y=snow(o.s);o.dy*=-.53;o.dx*=.75;o.ds*=.63;o.spinRate*=-.7;o.rollRate*=.76;o.squash=.48
     if(++o.bounces>=3){o.rest=true;o.squash=0;o.y-=.4;o.tilt=Math.PI;o.spin=0}
     if(o.s>p.s-8)run.inform('bounce','',null,o.x,o.y,-o.s)
   }
   for(const other of trolls){
     if(other.flying||Math.hypot(other.s-o.s,other.x-o.x,other.y-o.y)>1.94)continue
     const side=Math.sign(other.x-o.x)||o.sign
     pop(other,side,true,o.ds*.81)
     o.dx-=side*7;o.ds*=.82;o.dy+=3;o.spinRate*=-1.24
   }
 }
}
