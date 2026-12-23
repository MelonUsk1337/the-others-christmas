import * as T from 'three'
const {sin,cos,min,max,PI}=Math,ease=T.MathUtils.smoothstep
export function makeCrash(scene,run){
 const root=new T.Group();scene.add(root)
 const materials=new Set(),meshes=new Set()
 const warm=0xffbe38
 function add(parent,g,c,x=0,y=0,z=0,lit=false){
   const mat=lit?new T.MeshBasicMaterial({color:c,toneMapped:false}):new T.MeshStandardMaterial({color:c,roughness:.24,metalness:c===warm?.79:.14})
   materials.add(mat);meshes.add(g)
   const m=new T.Mesh(g,mat);parent.add(m);m.position.set(x,y,z);return m
 }
 const block=(p,c,x,y,z,w,h,d,lit=false)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z,lit)
 const cornice=new T.Group();root.add(cornice);cornice.position.set(13.45,25,-35)
 block(cornice,0x697fa8,2,0,0,6,.83,8)
 block(cornice,0xf5f9ff,1.9,.63,0,6.65,.55,8.35)
 for(let i=0;i<14;i++)add(cornice,new T.ConeGeometry(.19,.62+sin(i)*.45,5),0x92eaff,-.93,-.62,i*.51-3.6).rotation.x=PI
 const ice=add(root,new T.IcosahedronGeometry(1.09,0),0xc4f3ff)
 ice.scale.set(1.25,2,.66);ice.material.emissive.set(0x397bb0);ice.material.flatShading=true
 const bell=new T.Group();root.add(bell)
 const lathe=[[.04,.63],[.18,.59],[.28,.39],[.33,.16],[.51,.05],[.5,0],[.35,.04],[.06,.49]].map(a=>new T.Vector2(...a))
 add(bell,new T.LatheGeometry(lathe,20),warm)
 add(bell,new T.TorusGeometry(.14,.042,6,16),warm,0,.7,0)
 add(bell,new T.SphereGeometry(.14,9,7),warm,0,-.045,0)
 const lamp=new T.PointLight(0xffcb38,3,3);bell.add(lamp)
 const shards=Array.from({length:18},(_,i)=>add(root,new T.OctahedronGeometry(.045+(i%6)*.05),i%4?0xbbebff:warm))
 const smokeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,
 vertexShader:'attribute float radius;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(160.,radius*670./max(1.,-p.z));}',
 fragmentShader:'varying vec3 c;void main(){vec2 v=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(v,v));gl_FragColor=vec4(c,a*a*(c.r>1.?1.:.235));}'})
 const dust=new T.BufferGeometry(),maxP=195
 const xyz=new T.BufferAttribute(new Float32Array(maxP*3),3),radius=new T.BufferAttribute(new Float32Array(maxP),1),color=new T.BufferAttribute(new Float32Array(maxP*3),3)
 dust.setAttribute('position',xyz);dust.setAttribute('radius',radius);dust.setAttribute('color',color)
 const pts=new T.Points(dust,smokeMat);pts.frustumCulled=false;root.add(pts);materials.add(smokeMat);meshes.add(dust)
 const pool=Array.from({length:maxP},()=>({age:2}))
 let cursor=0,budget=0
 function gate(o){
   const g=new T.Group();g.position.set(o.x,o.h,-o.s);root.add(g)
   const a=add(g,new T.TorusGeometry(3.92,.127,8,36,o.h?PI*2:PI),0xffcf46,0,o.h?1.6:.22,0,true)
   const x=Math.sign(o.x)*12.2-o.x
   if(o.h)block(g,0x4c3655,x,-o.h*.5,0,2.4,o.h+1,1.2)
   block(g,0x8c1a32,x,3.8,0,2.4,6.7,1.2)
   block(g,0xffcb51,x,5,1,2.02,2.21,.38,true)
   block(g,0x8a3745,x,5,1.22,.14,2.27,.1)
   block(g,0x8a3745,x,5,1.23,2.08,.14,.12)
   block(g,0x188556,x,1.92,.72,1.1,1.15,1.2)
   block(g,warm,x,1.92,1.34,.16,1.15,.12,true)
   block(g,warm,x,1.92,1.36,1.1,.16,.12,true)
   const stripes=[]
   for(let j=0;j<4;j++)stripes.push(block(g,0x93fdda,0,.051,3+j*4,5.1,.035,.43,true))
   o.lights=[a,...stripes]
   return g
 }
 function update(r,p,t,dt,preview,camera,aim){
   const s=p.s
   for(const o of r.tasks)if(o.lights){
     const d=o.s-s,ready=r.aim?.ready&&o===r.task
     for(const [j,l] of o.lights.entries())l.material.color.set(ready||o.ok?0x4effbc:0xffbb39).multiplyScalar(j?1.06+.71*sin(j*1.6+t*12):2)
   }
   cornice.visible=s<80
   const f=ease(s,0,34)
   ice.visible=!preview&&s<34
   ice.position.set(12.12-10.95*f,24.3-8.32*f*f,-34.9)
   ice.rotation.set(.44+s*.09,s*.105,-.2-s*.063)
   const u=max(0,(s-34)/30)
   bell.visible=s<96||s>1150
   if(s>1150){
     const glow=ease(s,1150,1200)
     bell.scale.setScalar(glow*(1+.25*sin(PI*ease(s,1190,1300))))
     bell.position.set(1.23,1.03,.12).applyEuler(bell.rotation.set(p.pitch,p.yaw,p.bank,'YXZ'))
     bell.position.x+=p.x;bell.position.y+=p.y;bell.position.z-=s
     bell.rotation.z+=.3+.15*sin(t*9)
     lamp.intensity=glow*(5+19*(1-ease(s,1200,1320)))
   }
   else if(!u)bell.position.set(p.x+1.23,p.y+1.03,-s+.12)
   else bell.position.set(1.23+u*5,16+u*1.9-10*u*u,-34-13*u)
   if(s<96){bell.rotation.set(u*13,0,.3+u*9);lamp.intensity=u?0:4+.5*sin(t*16)}
   for(let i=0;i<shards.length;i++){
    const m=shards[i];m.visible=u>0&&u<1.6
    m.position.set(1.2+sin(31*i)*u*9,16+cos(i*4.2)*u*9-8*u*u,-35-u*(13+10*sin(i)))
    m.rotation.set(i+u*7,i,u*(i-7))
   }
   const skid=p.drift||0
   if(!preview&&s>=109&&s<1200){
    budget+=dt*(22+165*p.damage+148*skid+80*r.shake)
    while(budget>=1){
      budget--
      const i=cursor++%maxP,a=pool[i],smoke=i%4===0
      a.age=0;a.smoke=smoke;a.t=smoke?.66+Math.random()*.43:.15+Math.random()*.32
      a.x=p.x+(i%3?.84:-.84)+sin(p.yaw)*1.12;a.y=p.y+.093;a.z=-s+1.35
      a.dx=(Math.random()-.45)*(smoke?2:11);a.dz=-p.speed*(smoke?.47:.63)
      a.dy=smoke?3:2+Math.random()*5
    }
   }
   let n=0
   for(const a of pool){
     if((a.age+=dt)>=a.t)continue
     const f=a.age/a.t;a.x+=dt*a.dx;a.z+=dt*a.dz;a.y+=a.dy*dt
     if(!a.smoke)a.dy-=dt*16
     xyz.setXYZ(n,a.x,max(.08,a.y),a.z)
     if(a.smoke)color.setXYZ(n,.42,.49,.59)
     else color.setXYZ(n,3,1.1-.95*f,.075)
     radius.setX(n++,(a.smoke?.64+5*f:.31)*(1-f))
   }
   dust.setDrawRange(0,n);xyz.needsUpdate=radius.needsUpdate=color.needsUpdate=true
   if(!preview&&r.mode==='crash'){
     const follow=ease(s,60,154),impact=ease(s,77,105)*(1-ease(s,109,155))
     camera.position.x+=(1-follow)*(6+1.4*sin(s*.063))
     camera.position.y-=impact*3.65
     camera.position.z-=3.9*(1-follow)
     aim.x+=4*(1-follow);aim.z+=15*(1-follow)
     aim.y+=3.8*(1-ease(s,16,39))-1.3*impact
     const spin=ease(s,24,49)*(1-ease(s,91,114))
     camera.position.z+=6.8*spin
     camera.position.x-=spin*1.72*sin(p.spin||0)
     aim.x-=3*spin;aim.y-=1.5*spin
     camera.fov+=impact*13+spin*9
   }
   if(!preview&&r.mode==='fly')camera.fov+=ease(p.speed,42,82)*6
 }
 return {root,gate,update,dispose(){for(const v of [...materials,...meshes])v.dispose();root.removeFromParent()}}
}
