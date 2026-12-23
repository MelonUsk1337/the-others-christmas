import {lob} from './lob.js'
import {shotAt} from './run.js'

// Half-extents of the box and its lid in gift(), at full throw scale.
// Project their corners through the same XYZ spin used by the renderer.
function support(t){
  const {sin,cos,abs}=Math
  const a=sin(5*t)*sin(3*t),b=cos(5*t),c=a*sin(2*t)-b*cos(2*t)
  const span=abs(a*cos(2*t)+b*sin(2*t))+abs(sin(5*t)*cos(3*t))
  return 1.7*Math.max(.47*span+.381*abs(c)-.119*c,.5*span+.082*abs(c)+.277*c)
}

// Given the swipe, continue the horizontal drag past the nominal chimney
// plane. A gilded roof catches a short throw on the near half of the 11×12 m
// slab. Solve the vertical release for that surface, then a second ballistic
// arc which clears the raised chimney rim. Only the magic trick gets an extra arch to clear the chimney rim.
export function bankShot(r,m){
  const a=r.chimney
  if(!(r.i===0||r.i===1)||!m?.manual||!a?.sideHouse||!Number.isFinite(m.side+m.power))return
  const q=lob(r,a,m.side,m.power)
  const short=a.s-q.hit.s
  if(q.ready||short<8||short>12||q.y<a.h+2.6||Math.abs(q.hit.x-a.x)>4)return
  const reach=a.s-q.s-4.38-.05*(short-8)
  const fraction=.35*reach/q.speed
  if(!(fraction>0&&fraction<1))return
  const t=-Math.log1p(-fraction)/.35
  // Don't offer a trick after passing the roof or at point-blank range.
  const bounce=1.04
  if(t>q.t+.28||a.s-r.p.s<(t+bounce)*r.p.speed-8)return
  const y=a.h+support(t)
  const first={...q,t,arcBoost:6,vy:(y-q.y)/t+4.905*t}
  const tap=shotAt(first,t)
  if(Math.abs(tap.x-a.x)>4)return
  // Stop as the lowest corner reaches the mouth. The game removes the
  // parcel here, before the oversize visual can clip through the brick rim.
  const hit={x:a.x,s:a.s,y:a.h+2.6+support(t+bounce)}
  const f=-Math.expm1(-.35*bounce)/.35
  const last={...tap,t:bounce,arcBoost:6,hit,wind:q.wind,dx:0,ds:0,
    vx:(hit.x-tap.x-q.wind*bounce)/f+q.wind,
    vy:(hit.y-tap.y)/bounce+4.905*bounce,speed:(hit.s-tap.s)/f}
  const bank={
    tap,t,
    sample(age){return age<t?shotAt(first,Math.max(0,age)):shotAt(last,age-t)},
    tick(age){
      if(!bank.touched&&age>=t){
        bank.touched=true
        r.inform('roofTap','',undefined,tap.x,a.h+.15,-tap.s)
      }
    },
    settle(){
      if(a.ok!==null)return
      a.ok=true;a.perfect=false;a.banked=true
      r.extraHits++;r.score+=600
      r.inform('parcel','Takstuds! +600','#ffdb62',a.x,a.h+3,-a.s)
    }
  }
  return {...first,t:t+bounce,ready:true,hit,bank,to:a}
}

// Only the full edition registers this feature. A tap, keyboard shortcut
// or regular scripted lob keeps the original unassisted launch.
export function registerBank(r){
  if(r.i!==0&&r.i!==1)return
  r.bank={
    preview:m=>bankShot(r,m),
    throw(m){
      const q=bankShot(r,m)
      if(!q||!r.throwParcel(m.side,m.power))return false
      r.airmail=q
      return true
    }
  }
}
