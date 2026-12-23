import {lob,lobGuide} from './lob.js'

// Each sector still has a named address. Alternating chimneys on either side
// now let a driver lob presents while steering for a ring or evading traffic.
export function initExpress(r){
  const distances=r.road?[283,533,688,938,1083,1388,1500,1745,1880,2220]:[245,531,687,968,1110,1335,1484,1745,1880,2220]
  r.extras=distances.map((s,i)=>({
    x:((i+r.i)%2?1:-1)*(r.road?16:16+i%3),s,h:r.road&&s<1200?3:5+(i*3+r.i)%6,
    n:5+i,ok:null,type:'drop',sideHouse:true
  }))
  r.extraHits=0;r.quota=r.i===4?12:10;r.required=r.i===4?4:3
  r.list=[...r.tasks,...r.extras].sort((a,b)=>a.s-b.s)
  // The actual Manhattan letterboxes are at the kerb beside the five gates.
  if(r.road)for(const a of r.tasks)a.mail={s:a.s,h:a.h+2.4,x:Math.sign(a.x)*12.2}
}
export function readyHouse(r){
  const a=r.target
  if(!a||a.type==='land'||r.mode!=='fly'||r.airmail)return null
  const d=a.s-r.p.s
  return d>=9&&d<=110?a.mail||a:null
}
export function quick(r){
  const a=r.chimney
  if(!a)return null
  const {side}=lobGuide(r,a)
  return {...lob(r,a,side,.32),side}
}
export function launch(r,side,power){
  const a=r.chimney
  if(!a)return false
  if(!Number.isFinite(side+power))return false
  r.airmail={...lob(r,a,side,power),to:r.target}
  r.action=r.p.parcel=r.p.throwAge=0;r.p.aimSide=side;r.drag=null
  r.inform('drop')
  return true
}
function settle(r,a,ok,perfect){
  if(!a.sideHouse){
    const ny=!!r.road
    r.complete(ok,ok?perfect?'Mitt i prick!':'Levererat!':'Missat kast',perfect?700:450,ok?(perfect?3:2)-Number(ny):0)
  }else if(!ok){
    a.ok=false;r.penalty('Missad skorsten')
  }else{
    a.ok=true;a.perfect=perfect;r.extraHits++
    const points=perfect?350:200
    r.score+=points
    if(perfect)r.time++
    r.inform('parcel',perfect?'Fullträff! +350 · +1 s':'I skorstenen! +200','#fff2ab',a.x,a.h+3,-a.s)
  }
}
export function stepExpress(r,dt){
  const p=r.p,q=r.airmail
  if(p.throwAge!=null)p.throwAge+=dt
  if(q){
    q.bank?.tick(q.age+dt)
    if((q.age+=dt)>=q.t){
      r.airmail=null
      if(q.bank)q.bank.settle();else settle(r,q.to,q.ready,q.perfect)
    }
    return
  }
  const a=r.target,d=a?.s-p.s
  const holding=a&&a.type!=='land'&&d<=133&&d>=9
  p.parcel=Math.max(0,Math.min(1,(p.parcel||0)+(holding?1:-1)*dt*4.8))
  if(holding)p.aimSide=r.drag?.side??Math.sign(a.x-p.x)*.5
  else r.drag=null
  if(a&&a.type!=='land'&&d<9)settle(r,a,false,false)
}
