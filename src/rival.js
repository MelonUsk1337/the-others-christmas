import * as T from 'three'
import {elfSnowView,elfWarning,throwPose,elfScale} from './elf-snowballs.js'
const {sin,cos,hypot,max}=Math,ease=T.MathUtils.smoothstep
export const rivalStart=1650
export function initRival(r){
 const a=r.rings.find(h=>h.s>=1740),b=r.rings.find(h=>h.s>=1840)
 return r.rival={active:false,won:false,x:0,y:0,s:0,bx:a.x*.54,by:a.y,tx:b.x,ty:b.y,ratio:-.82,
   hp:2,hint:'',flash:0,sign:r.i%2?1:-1}
}
export function rivalAt(o,s,out){
 const d=s-rivalStart,k=ease(d,112,222)
 out.s=s+49-.18*d
 out.x=o.bx+(o.tx-o.bx)*k+o.sign*(4.7*sin(d*.042)+1.4*cos(d*.07))*(1-.82*k)
 out.y=o.by+(o.ty-o.by)*k+1.81*sin(d*.079)
}
export function hitRival(r){
 const a=r.rival
 if(!a?.active||a.won)return
 a.flash=.35
 if(--a.hp){
   r.inform('ring','En träff till!','#bcffdb',a.x,a.y,-a.s)
   return
 }
 a.active=false;a.won=a.destroyed=true;a.hint=''
 r.score+=600;r.time+=3
 r.inform('ring','Klappen tillbaka! +600 · +3 s','#ffde7b',a.x,a.y,-a.s)
}
export function stepRival(r,dt){
 const a=r.rival,p=r.p
 if(!a)return
 a.active=!a.won&&r.mode==='fly'&&!r.shot&&p.s>=rivalStart&&p.s<1899
 a.flash=max(0,a.flash-dt)
 a.hint=''
 if(!a.active)return
 if(!a.started){
   a.started=true;r.inform('taunt')
   r.inform('click','Nissen tog en bonusklapp!','#ffcf7e')
 }
 rivalAt(a,p.s,a)
 a.hint=elfWarning(r)||(a.hp===2?'Nissen! Två träffar eller turbo':'En träff till eller turbo!')
 if(r.boost>.44&&a.s-p.s<12&&hypot(a.x-p.x,a.y-p.y-1.6)<4){
   a.hp=1;hitRival(r)
 }
}
export function makeRival(scene,run){
 const root=new T.Group(),body=new T.Group()
 root.name='Klappsnappare';root.visible=false;root.add(body);scene.add(root)
 const counter=elfSnowView(scene,body)
 const box=new T.BoxGeometry(2,2,2),ball=new T.SphereGeometry(1,12,8),cap=new T.ConeGeometry(1,2,10)
 const paint=new T.MeshLambertMaterial(),glow=new T.MeshBasicMaterial({toneMapped:false})
 const red=0xe91834,green=0x00a948,white=0xfff8d1,ink=0x181439,gold=0xffc635,skin=0xffaa72
 const pools=[box,ball,cap,ball].map((g,i)=>{
   const m=new T.InstancedMesh(g,i===3?glow:paint,48)
   m.frustumCulled=false;m.count=0;body.add(m);return m
 })
 const tmp=new T.Object3D(),color=new T.Color()
 const pose=throwPose(),axis=new T.Vector3(0,1,0),dir=new T.Vector3()
 const shoulder=new T.Vector3(),wrist=new T.Vector3()
 function put(i,c,x,y,z,w,h=w,l=w,r=0){
   const b=pools[i]
   tmp.position.set(x,y,z);tmp.scale.set(w,h,l)
   if(r.isVector3)tmp.quaternion.setFromUnitVectors(axis,r)
   else tmp.rotation.set(0,0,r)
   tmp.updateMatrix();b.setMatrixAt(b.count,tmp.matrix);b.setColorAt(b.count++,color.set(c))
 }
 function limb(from,to,radius,tint){
   dir.subVectors(to,from)
   const length=dir.length()
   dir.normalize()
   put(1,tint,(from.x+to.x)*.5,(from.y+to.y)*.5,(from.z+to.z)*.5,radius,length*.5+.11,radius,dir)
 }
 function throwArm(t,ouch){
   const {elbow,hand}=pose
   if(costume){
     shoulder.set(-1.11,1.66,.08)
     // The original clasped hands tuck behind the gift as his free arm rises.
     put(0,red,-.39,.81,.66,.56,.365,.32)
     put(0,gold,-.39,.81,1,.088,.38,.025)
     put(0,gold,-.39,.81,1,.575,.071,.025)
     put(1,red,.17,.81,.82,.22,.21,.23)
   }else{
     shoulder.set(-.59,.18,.38)
     const wave=.73+.52*sin(t*14)+.73*ouch,w=1-pose.blend
     elbow.lerp(wrist.set(-1.43,.25,.66),w)
     pose.ball.sub(hand)
     hand.lerp(wrist.set(-1.43-.92*sin(wave),.25+.92*cos(wave),.68),w)
     pose.ball.add(hand)
   }
   const sleeve=costume?0x185927:green
   limb(shoulder,elbow,.24,sleeve)
   put(1,sleeve,elbow.x,elbow.y,elbow.z,.238)
   limb(elbow,hand,.209,sleeve)
   wrist.lerpVectors(elbow,hand,.72)
   put(1,white,wrist.x,wrist.y,wrist.z,.25,.105,.25,dir)
   put(1,red,hand.x,hand.y,hand.z,.266,.314,.265,dir)
   put(1,red,hand.x+.19,hand.y+.04,hand.z+.13,.119,.149,.124)
 }

 // Oversized face and crooked hat sit above the aiming point on the parcel.
 const pink=0xff4b68
 put(0,red,0,-.8,0,1.14,.24,1.32)
 put(0,gold,0,-.59,0,1.21,.062,1.31)
 put(1,green,0,-.06,0,.8,.82,.59)
 put(1,skin,0,1.17,.1,1.05,1,.85)
 put(2,green,.25,2.76,0,1.12,.88,.92,-.282)
 put(3,white,.54,3.57,0,.26)
 put(1,red,0,1.92,0,1.21,.23,1.05,-.28)
 put(0,red,0,-.17,.87,.49,.43,.44)
 put(0,gold,0,-.17,1.32,.11,.44,.03)
 put(0,gold,0,-.17,1.32,.49,.11,.03)
 for(const s of [-1,1])put(1,gold,s*.17,.32,1.14,.21,.076,.1,s*.49)
 put(1,white,.56,-.11,1.01,.22)
 for(const s of [-1,1]){
   put(2,skin,s*1.14,1.22+.13*s,.07,.39,.86,.26,-s*1.21+.28)
   put(2,pink,s*1.14,1.22+.13*s,.24,.21,.63,.12,-s*1.21+.28)
   put(1,pink,s*.72,.96,.68,.26,.18,.13)
   for(let j=0;j<3;j++)put(1,0x972d26,s*(.63+.09*j),1-.072*(j%2),.802,.033)
   put(0,gold,s*.96,-1.23,0,.082,.08,1.69)
   put(0,red,s*1.07,-.54,-.48,.15,.57,.79)
   put(3,gold,s*.96,-1.22,1.67,.17)
 }
 put(1,ink,0,.75,.9,.57,.25,.13,-.17)
 put(1,0xf06037,.02,1.13,1.05,.34,.26,.39,-.27)
 put(1,0xd73122,.22,1.27,1.22,.13)
 put(1,0xffaa43,-.14,1.2,1.39,.07)
 for(const s of [-1,1])put(0,white,s*.119,.82-s*.033,1.09,.096,.14,.052,s*.14)
 const moving=[pools[1],pools[3]],fixed=pools.map(m=>m.count)
 // The compact edition uses the hand-built character. When the costume
 // loads, keep the same runners, parcel target, board and streams of sparks.
 let costume
 function dress(mesh){
   if(!mesh||costume)return
   costume=mesh.clone();costume.position.set(0,-.54,-.22)
   costume.scale.setScalar(4.44);body.add(costume)
   const matrix=new T.Matrix4(),col=new T.Color()
   for(let j=0;j<4;j++){
     const pool=pools[j]
     let n=0
     for(let i=0;i<fixed[j];i++){
       pool.getMatrixAt(i,matrix);pool.getColorAt(i,col)
       const e=matrix.elements
       if(j===0&&e[13]<0||j===3&&e[13]<-1||j===1&&col.getHex()===gold){
         pool.setMatrixAt(n,matrix);pool.setColorAt(n++,col)
       }
     }
     fixed[j]=pool.count=n
     pool.instanceMatrix.needsUpdate=pool.instanceColor.needsUpdate=true
   }
 }
 let seen=-1
 function update(r,t,dt,preview){
   const a=r.rival
   throwPose(a?.counter,pose)
   if(a?.active)seen=t
   const exit=a?.won?(t-seen)*3:0
   root.visible=!!(!preview&&(a?.active||a?.won&&exit<1))
   if(!root.visible){counter.update(r,t,preview,pose);return}
   const d=a.s-r.p.s+15*exit,ouch=a.flash*2.85,duck=(r.combat?.timer||0)*3
   const idle=1-pose.blend
   root.position.set(a.x+exit*a.sign*6,a.y+.15*sin(8*t)*idle+6*exit,-r.p.s-d)
   root.scale.setScalar(elfScale(d)*(r.hunt?1:ease(r.p.s,rivalStart,rivalStart+11))*(1-exit))
   body.rotation.set(pose.turn.x+idle*(-.12+.32*duck-ouch*.39),pose.turn.y+idle*.2*sin(t*3)+8*exit,
     pose.turn.z+idle*(.16*sin(t*4)+a.flash*sin(t*46))+exit*7)
   pools.forEach((b,i)=>b.count=fixed[i])
   if(costume){
     costume.position.y=-.54+.12*Math.abs(sin(t*6))*idle+.41*ouch
     costume.rotation.set(.13*sin(t*7)*idle-.52*ouch,.26*sin(t*2.7)*idle,-.13*cos(t*5)*idle+.19*ouch)
     costume.scale.set(4.44+.36*ouch,4.44-.65*ouch,4.44)
   }else{
   // One eye rolls away from the target on impact.
   for(const s of [-1,1]){
     const y=1.47+.06*s,px=s*(.29+ouch*.22),py=y-.07*s+.13*ouch*sin(t*27)
     put(3,white,s*.44,y,.87,.37,.34+.06*s,.18)
     put(1,ink,px,py,1.04,.14,.177,.08)
     put(3,white,px+.044,py+.063,1.114,.042)
     put(1,ink,s*.49,y+.31+.1*s+.09*sin(t*9+s),1.03,.4,.091,.11,.19+s*(.43-.78*ouch))
   }
   put(3,pink,.29,.49+.11*ouch,1.1,.17,.29+.078*sin(t*50)-.15*ouch,.1,.4+.28*sin(t*30))
   }
   throwArm(t,ouch)
   counter.update(r,t,preview,pose)
   if(ouch)for(let k=0;k<8;k++){
     const q=k*.785+9*t
     put(3,k%2?white:gold,1.89*cos(q),2.52+.58*sin(q),1.24*sin(q),.2*ouch,.26*ouch,.14*ouch,q)
   }
   for(let j=0;j<20;j++){
     const u=(j*.05+t*1.8)%1
     put(3,j%3?gold:white,(j%2?1:-1)*.96,-1.23+.14*sin(j+t*8),1.81+4*u,.108*(1-u))
   }
   for(const m of moving)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   if(costume)pools[0].instanceMatrix.needsUpdate=pools[0].instanceColor.needsUpdate=true
 }
 return {root,update,dress,counter:counter.root,dispose(){
   counter.dispose()
   root.removeFromParent()
   for(const a of [...pools,box,ball,cap,paint,glow])a.dispose()
 }}
}
