// The trajectory sampler in run.js uses linear drag horizontally and
// gravity vertically. Solve its endpoints in metres at the moment of release.
const clamp=(v,lo=0)=>Math.max(lo,Math.min(1,v))
// Include points on the ellipse despite cancellation at large world positions.
function inside(dx,ds,x,s){
  return Math.hypot(dx/x,ds/s)<=1+1e-12
}
function flight(r,power){
  const t=.6+.5*power,f=(1-Math.exp(-.35*t))/.35,p=r.p
  return {t,f,drift:.18*(p.vx||0)*f+(r.wind||0)*(t-f),carry:.18*(p.speed||0)*f}
}

export function lob(r,a,side,power){
  const p=r.p,x=p.x+.66,y=p.y+2.35,s=p.s,wind=r.wind||0
  power=clamp(power)
  const {t,f,drift,carry}=flight(r,power)
  const hit={x:x+46*clamp(side,-1)+drift,y:a.h+2.6,s:s+4+112*power+carry}
  const dx=a.x-hit.x,ds=a.s-hit.s
  const ready=inside(dx,ds,5,8)
  const perfect=inside(dx,ds,2.2,3.4)
  return {x,y,s,t,wind,age:0,vx:(hit.x-x-wind*t)/f+wind,
    vy:(hit.y-y)/t+4.905*t,speed:(hit.s-s)/f,
    dx:ready?dx:0,ds:ready?ds:0,ready,perfect,hit}
}

export function lobGuide(r,a){
  const p=r.p,d=a.s-p.s-4
  let power=clamp(d/112)
  // Carry varies slightly with flight time. The correction contracts by
  // less than 7% of the previous error even at full Manhattan turbo.
  for(let i=0;i<9;i++)power=clamp((d-flight(r,power).carry)/112)
  return {power,side:clamp((a.x-p.x-.66-flight(r,power).drift)/46,-1)}
}
