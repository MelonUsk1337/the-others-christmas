import * as T from 'three'
import {powderDepth} from './powder.js'
const {sin,cos,abs}=Math,smooth=T.MathUtils.smoothstep
const black=0x211425,white=0xfffaff,cream=0xffdfac,rose=0xff969b

// Each animal faces local +Z. One shared draw call, including wing feathers,
// moving branches, paws and the pupils of the animals' eyes.
export function makeWildlife(scene,index){
 const root=new T.InstancedMesh(new T.SphereGeometry(1,9,6),new T.MeshLambertMaterial(),416)
 const m=new T.Object3D(),color=new T.Color()
 root.count=0;root.frustumCulled=false;root.castShadow=true;scene.add(root)
 root.instanceMatrix.setUsage(T.DynamicDrawUsage)
 let x,y,z,yaw,k
 function put(c,a,b,d,w,h=w,l=w,pitch=0,roll=0){
   m.position.set(x+k*(a*cos(yaw)+d*sin(yaw)),y+k*b,z+k*(d*cos(yaw)-a*sin(yaw)))
   m.rotation.set(pitch,yaw,roll,'YXZ')
   m.scale.set(w*k,h*k,l*k)
   m.updateMatrix()
   root.setMatrixAt(root.count,m.matrix)
   root.setColorAt(root.count++,color.set(c))
 }
 return {root,update(run,p,t,dt,preview){
   root.count=0
   root.userData.begin?.()
   for(let i=0;i<16;i++){
     const s=index?56+i*151:i<3?[28,76,133][i]:206+(i-3)*177
     const d=s-p.s,side=i%2?1:-1
     if(d>112||d< -34)continue
     const f=(1-smooth(d,74,112))*smooth(d,-34,-16)
     if(f<=0)continue
     // Keep a lead of several bounds between prey and pursuer. Each
     // crossing is timed to clear the team before the front deer arrive.
     for(let j=0;j<(index?5:2);j++){
       const bird=index&&j>1,fox=!index&&j,hare=!index&&!j,ape=index&&!bird
       const u=smooth(-d,-(index?98:i?69:32),-14)
       const a=t*(bird?14:hare?11:16)+i+2.1*j
       const leap=(1-cos(a))*.5
       const c=bird?0xff3820:ape?0x43252a:fox?0x8097bb:white
       const face=ape?cream:white
       const gap=j*3.2
       yaw=side*1.25
       k=f*(bird?1.18:ape?1.45:fox?1.43:1.04)
       if(index){
         z=-s+j*2.7
         if(bird){
           x=side*(21-44*u+2.6*(j-3))
           yaw*=-1
           y=9+i%4+3*j+sin(t*3+j)+5*u
         }else{
           // Capuchins run out along a springy branch over the lagoon.
           const flex=.09*sin(a)+.21*leap+.52*u
           x=side*22.5;y=7+i%5+j*3; k=f
           const pitch=.15+flex*.09,h=y*.5
           put(0x86503a,0,0,0,.24,.21,6.6,pitch)
           put(0x78472b,0,-h,5.7+h*.12,.46,h+1,.49,-.12)
           for(let q=-3;q<=3;q++){
             const tint=q%2?0x7dbc1d:0x418f30
             put(tint,q*.74,1+flex,-5,.43,.13,1.9,.45+flex*.34,q*.3)
             put(tint,q*.8,.5+cos(q*3+t*2)*.24,5+flex,.98,.48,2.4,.51+flex*.17,q*.3)
           }
           const travel=3.8-7*u
           x+=travel*sin(yaw);z+=travel*cos(yaw)
           y+=.94+leap*.45-travel*sin(pitch)
           yaw*=-1;k=f*1.45
         }
       }else{
         x=side*((i?18:13)*u-(i?7:2)-gap)
         z=-s+u*3-j
         y=.51*k+powderDepth(-z)*(1-smooth(abs(x),8.35,11.86))+(hare?.71:.36)*leap
         yaw+=.13*sin(t*4+i)
       }
       if(!bird&&root.userData.visitor?.(hare?0:fox?1:2,x,y,z,yaw,k,a,leap))continue
       put(c,0,0,0,.31,.34,.61)
       if(fox)put(white,0,-.045,.23,.33,.31,.35)
       put(c,0,.31,.47,.37,.36,.33)
       put(face,0,.26,.61,.33,.28,.24)
       put(bird?0xffaf12:face,0,.17,.81,.19,bird?.21:.12,.17)
       put(hare?rose:black,0,bird?.09:.21,.97,bird?.095:.068)
       for(const q of [-1,1]){
         put(black,.205*q,.36,.786,.077,.098,.075)
         put(white,.207*q,.4,.846,.028)
         if(bird){
           const r=sin(a)*.95
           for(let w=0;w<3;w++){
             const e=.41+w*.31
             put([c,0xffd12d,0x1384f3][w],q*(.2+e*cos(r)),e*sin(r),-.21*w,.44,.116,.43,0,r*q)
           }
           put(0x1664ce,q*.11,-.19,-.93,.14,.08,.72,-.28)
         }else{
           const h=ape?.16:fox?.21:.39
           const r=hare?.37+.34*leap:.06
           put(c,q*(ape?.37:.2),ape?.36:.48+h*.65,.35,.15,h,.11,r,-q*.23)
           if(fox)put(black,q*.242,.79,.34,.076,.099,.063,r,-q*.26)
           put(rose,q*(ape?.39:.22),ape?.36:.48+h*.64,.446,.09,h*.74,.056,r,-q*.23)
           for(const b of [-1,1]){
             const stride=.73*sin(a+q*.4)*b
             put(c,q*.19,-.23,b*.32-stride*.17,.118,.275,.14,stride)
             put(face,q*.19,-.43,b*.32-stride*.36,.128,.09,.19)
           }
         }
       }
       if(ape)for(let b=0;b<10;b++){
         const v=.39*b
         put(c,0,.31-.43*cos(v),-.52-.57*sin(v)-v*.15,.105,.151,.22,-v)
       }
       if(hare)put(white,0,.07,-.57,.18)
       if(fox){
         put(c,0,leap*.28,-.85,.25,.25,.64,leap*.55)
         put(white,0,.55*leap,-1.34,.185,.19,.3,leap*.55)
       }
     }
   }
   root.visible=!!root.count
   root.instanceMatrix.needsUpdate=true
   if(root.instanceColor)root.instanceColor.needsUpdate=true
 },dispose(){root.removeFromParent();root.dispose();root.material.dispose();root.geometry.dispose()}}
}
