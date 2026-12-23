import * as T from 'three'
const {min,max,sin,cos,PI}=Math,fade=T.MathUtils.smoothstep
// One completed or timed-out flight per city, in this tab only. Each
// sample uses 10 bytes at a uniform 4 m spacing. No account data or clock.
const history=[]
const stops=r=>[...r.tasks,...(r.extras||[])].sort((a,b)=>a.s-b.s)
export function initRevenge(r){
 if(r.solo)return
 const prev=history[r.i],parcels=[]
 let earliest=0
 if(prev)for(const h of stops(r)){
   if(!prev.missed.includes(h.n)&&!(prev.perfect&&h.n===3))continue
   // Reserve enough distance to see each canopy. Never put a pickup in
   // the automatic landing or departure, when steering is unavailable.
   let s=max(earliest,h.s+(r.road&&h.n===1?116:122))
   for(const roof of r.tasks)if(roof.type==='land'&&s>roof.s-94&&s<roof.s+81){
     s=max(earliest,h.s+60)<=roof.s-94?roof.s-94:roof.s+81
   }
   earliest=s+65
   // Use this visit's safe route. The previous pilot may have been
   // travelling off course when they missed the house.
   let a=r.rings[0]
   for(const g of r.rings)if(g.s<s)a=g
   const b=r.rings.find(g=>g.s>s)||a
   const f=min(1,(s-a.s)/(b.s-a.s||1))
   let x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f
   if(r.road&&s<1350){
     const u=fade(s-4,1200,1350)
     y=1.6+14.4*u
     if(h.n<3)x=[5,4,-5][h.n]
   }
   parcels.push({n:h.n,x,y,s,taken:false,gold:prev.perfect})
 }
 return r.revenge={prev,parcels,caught:0,target:null,hint:'',path:new Int16Array(601*5),next:0}
}
export function finishRevenge(r){
 const q=r.revenge
 if(!q||r.solo||q.saved||q.next<2)return
 q.saved=true
 history[r.i]={path:q.path,next:q.next,missed:stops(r).filter(h=>h.ok===false).map(h=>h.n),
    perfect:r.reached&&r.delivered===5&&(!r.extras||r.extraHits===r.extras.length)}
}
export function stepRevenge(r,dt){
 const q=r.revenge
 if(!q||q.saved||r.solo||r.mode!=='fly')return
 const p=r.p
 // Fill short gaps when an automatic landing/takeoff advanced the team.
 while(q.next<=600&&q.next*4<=p.s){
   let i=q.next++*5
   q.path[i++]=p.x*256;q.path[i++]=p.y*256
   q.path[i++]=p.yaw*4096;q.path[i++]=p.pitch*4096;q.path[i]=p.bank*4096
 }
 q.hint='';q.target=null
 for(const a of q.parcels){
   const d=a.s-p.s
   if(a.taken||d>118||d< -7)continue
   q.target=a
   if(d<97)q.hint=(a.gold?'Guldklapp! ':'Revansch! ')+max(1,Math.ceil(d))+' m · +3 s'
   if(Math.hypot(a.x-p.x,a.y-p.y-1.6,d-4)>(r.gear?.magnet?7:3.65))continue
   a.taken=true;q.caught++;q.target=null;q.hint=''
   const score=a.gold?500:300
   r.score+=score;r.time+=3
   r.inform('ring',(a.gold?'Guldklapp!':'Räddad!')+' +'+score+' · +3 s','#ffdf77',a.x,a.y,-a.s)
 }
}
export function makeRevenge(scene,run){
 const root=new T.Group(),sled=new T.Group(),gift=new T.Group()
 root.name='Revansch';root.visible=false;root.add(sled,gift);scene.add(root)
 const box=new T.BoxGeometry(2,2,2),ball=new T.SphereGeometry(1,12,8),star=new T.OctahedronGeometry()
 const ghost=new T.MeshBasicMaterial({transparent:true,opacity:.43,color:0x52efff,depthWrite:false,blending:T.AdditiveBlending})
 const bright=c=>new T.MeshBasicMaterial({color:c,toneMapped:false})
 const red=bright(0xe51035),gold=bright(0xffcc37),snow=bright(0xfffbe0)
 function part(parent,g,m,x,y,z,w,h=w,l=w){
   const b=new T.Mesh(g,m)
   b.position.set(x,y,z);b.scale.set(w,h,l)
   parent.add(b);return b
 }
 part(sled,box,ghost,0,.61,0,1.02,.29,1.76)
 part(sled,ball,ghost,0,1.26,.27,.87,.78,1.22)
 part(sled,ball,ghost,0,1.95,-.35,.49)
 part(sled,new T.ConeGeometry(.51,.91,9),ghost,0,2.52,-.35,1).rotation.x=.36
 for(const h of [-1,1]){
   part(sled,box,ghost,h*.92,.29,0,.094,.093,2.24)
   part(sled,box,ghost,h*.92,.61,-2.14,.094,.46,.093).rotation.x=-.35
   part(sled,box,ghost,h*.97,.96,.04,.12,.32,1.79)
 }
 const dust=new T.InstancedMesh(star,ghost,20)
 dust.frustumCulled=false;root.add(dust)
 const dummy=new T.Object3D()
 const parcel=part(gift,box,red,0,0,0,1.25,1.1,1.25)
 for(const h of [-1,1]){
   part(gift,box,snow,0,0,0,h>0?.23:1.28,1.14,h>0?1.28:.23)
   part(gift,ball,gold,.42*h,1.31,0,.57,.21,.23).rotation.z=h*.49
   part(gift,box,snow,h*1.52,2.39,0,.04,1.52,.04).rotation.z=-h*.45
 }
 for(let i=0;i<8;i++){
   const cap=new T.SphereGeometry(1,5,7,i*PI/4,PI/4,0,PI/2)
   part(gift,cap,i%2?snow:red,0,3.71,0,2.47,1.68,2.47)
 }
 function update(r,t,dt,preview){
   const q=r.revenge,a=q?.target
   root.visible=!!(a&&!preview&&!a.taken&&r.mode==='fly')
   if(!root.visible)return
   const d=a.s-r.p.s,alpha=fade(d,-7,4)*(1-fade(d,97,118))
   parcel.material=a.gold?gold:red
   gift.position.set(a.x,a.y+.13*sin(t*3),-a.s);gift.scale.setScalar(alpha)
   gift.rotation.set(0,.27*sin(t*1.8),.071*sin(t*2.49))
   const path=q.prev.path,limit=q.prev.next-1,s=r.p.s+26
   sled.visible=dust.visible=s/4<limit&&d>7
   if(!sled.visible)return
   ghost.opacity=.44*alpha*fade(d,7,23)*fade(limit-s/4,0,4)
   function read(z,j){
     const f=z/4,k=Math.floor(f),p=k*5+j
     return (path[p]+(path[p+5]-path[p])*(f-k))/(j<2?256:4096)
   }
   sled.position.set(read(s,0),read(s,1)+.21,-s)
   sled.rotation.set(read(s,3),read(s,2),read(s,4),'YXZ')
   for(let j=0;j<20;j++){
     const w=(j*.05+t*.65)%1,z=s-2-w*16
     dummy.position.set(read(z,0)+(j%2?1:-1)*.86,read(z,1)+.56+.26*sin(t*4+j),-z)
     dummy.scale.setScalar(.29*(1-w))
     dummy.updateMatrix();dust.setMatrixAt(j,dummy.matrix)
   }
   dust.instanceMatrix.needsUpdate=true
 }
 return {root,update,dispose(){
   root.removeFromParent()
   const assets=new Set([red,gold,snow,ghost,dust])
   root.traverse(o=>{if(o.geometry)assets.add(o.geometry)})
   assets.forEach(a=>a.dispose())
 }}
}
