export function troop(){
 return Array.from({length:6},(_,i)=>({s:400*i+188,x:i%2?23:-23,y:12+i%3,windup:0,done:false}))
}
export function coconuts(run,h){
 const p=run.p
 for(const a of run.monkeys){
   const d=a.s-p.s
   if(!a.done&&d<90&&d>14){
     if(!a.windup){
       a.target={x:p.x,y:p.y+1.6}
       run.inform('chatter',a.x<0?'Apa till vänster!':'Apa till höger!','#ffe195')
     }
     a.windup+=h
     if(a.windup>=.68){
       const time=Math.max(.56,(d-4)/(p.speed+17))
       const x=a.x-Math.sign(a.x)*1.3,y=a.y+1.6
       a.nut={x,y,s:a.s,vx:(a.target.x-x)/time,vy:(a.target.y-y)/time+9*time,age:0}
       run.inform('toss');a.done=true
     }
   }
   const b=a.nut
   if(!b)continue
   b.age+=h;b.x+=h*b.vx;b.s-=17*h;b.y+=(b.vy-9*h)*h;b.vy-=18*h
   if(Math.hypot(b.x-p.x,b.y-p.y-1.6,b.s-p.s-4)<2.65){
     p.speed*=.8;run.energy=Math.max(0,run.energy-.12);run.shake=.38
     run.inform('bonk','Kokosnöt!  −12 % turbo','#ffc98a',b.x,b.y,-b.s)
     a.nut=null
   }else if(b.s<p.s-6||b.y<0||b.age>4)a.nut=null
 }
}
