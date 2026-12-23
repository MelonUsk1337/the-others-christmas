import * as T from 'three'
const {min,max,sin,cos,abs,PI}=Math
const smooth=T.MathUtils.smoothstep
export function shoal(){
 return [94,665,906,1460,1708,2269].map((s,i)=>({s,dir:i%2?1:-1}))
}
export function attack(r){
 const p=r.p
 r.predator=null
 for(const f of r.fish){
   const d=f.s-p.s
   if(d>104||d< -72)continue
   r.predator=f;f.d=d
   if(!f.lock&&d<52){
      f.lock=true;f.x=max(-17,min(17,p.x));f.h=min(27,p.y+1.6)
      r.inform('splash')
   }
   if(!f.bite&&d<=3){
     f.bite=true
     const hit=Math.hypot(p.x-f.x,p.y+1.6-f.h)<4.2
     if(!hit||r.cooldown>0){r.inform('snap');continue}
     r.shake=.86;r.cooldown=.95;p.speed*=.61;r.energy=max(0,r.energy-.22)
     r.inform('ram','Hugg!  −22 % turbo','#ffbc9b',p.x,p.y+1,-p.s-4)
   }
 }
}

// A soft, moving silhouette is useful even at the shallow chase-camera angle.
// Keep its wake, the tail and the launch point in a single water-plane pass.
function surface(root){
 const uniforms={phase:{value:0},ink:{value:0},wake:{value:0},ring:{value:0}}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`
    varying vec2 localXZ;
    void main(){
      localXZ=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec2 localXZ;
    uniform float phase,ink,wake,ring;
    float oval(vec2 p,vec2 size){return 1.-smoothstep(.72,1.14,length(p/size));}
    void main(){
      vec2 p=localXZ;
      float wave=sin(p.x*3.1+p.y*.78+phase)*sin(p.y*1.9-phase*.4);
      float rip=wave*.08;
      float trail=smoothstep(.0,7.3,-p.y);
      p.x+=sin(phase+p.y*.52)*trail*1.55+rip;
      float torso=oval(p,vec2(3.43,5.75));
      float blade=oval(p+vec2(0.,6.1),vec2(max(.53,1.48-.24*(p.y+6.1)),2.1));
      float fin=oval(vec2(abs(p.x)-2.5,p.y+abs(p.x)*.5-.82),vec2(2.84,.85));
      float shadow=ink*max(torso,max(blade,fin))*(.96+.04*wave);
      float bow=abs(abs(localXZ.x)+.39*p.y-4.1+rip*2.);
      float spray=(1.-smoothstep(.07,.45,bow))*(1.-smoothstep(4.,8.,abs(p.y+2.6)))*wake;
      float d=length(localXZ)+rip*(1.+ring*4.);
      float ridge=abs(d-1.6-ring*10.8);
      float foam=(1.-smoothstep(.06,.57,ridge))+.48*(1.-smoothstep(.08,.38,abs(d-1.4-ring*7.)));
      float white=clamp(spray+foam*smoothstep(.0,.08,ring)*(1.-smoothstep(.42,1.,ring)),.0,1.)*(.76+wave*.21);
      gl_FragColor=vec4(mix(vec3(.002,.009,.019),vec3(.62,.97,1.),white),max(white,shadow));
      #include <colorspace_fragment>
    }`})
 const plane=new T.Mesh(new T.PlaneGeometry(30,30,4,8).rotateX(-PI/2),mat)
 plane.name='Lagoon shadow and bow wave';root.add(plane)
 return {plane,uniforms}
}

export function makeFish(scene){
 const root=new T.Group(),body=new T.Group()
 root.name='Bett i lagunen';body.name='Breach';scene.add(root);root.add(body)
 const {plane,uniforms}=surface(root)
 const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
   new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.8}),112)
 const drop=new T.Object3D(),color=new T.Color()
 drops.name='Lagoon spray';drops.frustumCulled=false;root.add(drops)
 drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<drops.count;i++)drops.setColorAt(i,color.set([0xc3fcff,0xe7fff9,0x7fdef3,0xffeee0][i%4]))
 let rig
 function mount(model){
   const parts=['Body','Jaw','Tail','Fluke','FinL','FinR']
   rig=Object.fromEntries(parts.map(k=>[k,model.getObjectByName(k)]))
   if(parts.some(k=>!rig[k]?.isBone))throw Error('Missing piranha bone')
   model.traverse(o=>{
     if(!o.isMesh)return
     o.frustumCulled=false
     o.castShadow=true
     o.receiveShadow=true
   })
   model.scale.setScalar(1.15)
   body.add(model)
 }
 function update(r,t,hide){
   const f=r.predator
   root.visible=!!(f&&!hide&&r.mode==='fly')
   if(!root.visible)return
   const d=f.d,x=f.x??max(-17,min(17,r.p.x)),height=f.h??r.p.y+1.6
   // Attack from the deeper side, so the fish never springs from a sandbank.
   const dir=f.dir*(1-2*smooth(x*f.dir,4,11))
   root.position.set(x,0,-f.s-4)
   const phase=12*t+f.s*.033,wait=smooth(d,46,99)
   const q=(d-3)/43, rise=1-q
   const reach=min(8.15,20.3-abs(x))
   const entry=q<0,side=dir*(1.72+q*reach)
   const arc=height+.62-(height+7.82)*q*q
   const beat=sin(phase)*(.18+.28*smooth(abs(q),.42,1))
   body.visible=!!f.lock&&abs(q)<1
   body.position.set(side,arc,-q*10.3)
   const pitch=-Math.atan2((height+7.82)*2*q,Math.hypot(reach*dir,10.3))*.82-.14
   body.rotation.set(pitch,-dir*(.47+.23*min(1,abs(q))),-.16*dir*q+.088*beat,'YXZ')
   if(rig&&body.visible){
     // The body initiates each stroke and the caudal fin follows a beat later.
     const open=smooth(rise,.18,.66)*(1-smooth(rise,.922,1.018))
     const recoil=smooth(rise,1,1.13)*(1-smooth(rise,1.13,1.48))
     rig.Jaw.rotation.x=-.52+.71*open+.14*recoil
     rig.Body.rotation.set(-.07*open+.15*recoil,-.23*beat,.075*sin(phase-.9))
     rig.Tail.rotation.y=beat
     rig.Fluke.rotation.y=.46*sin(phase-1.14)
     const sweep=.25*open-.13+.17*sin(phase*.56)
     rig.FinL.rotation.z=sweep+.07*beat;rig.FinR.rotation.z=-sweep+.07*beat
   }
   const splash=(entry?rise-1.89:rise-.082)*1.57
   const swim=1-smooth(rise,.06,.21),exit=smooth(rise,1.89,2.1)
   const fade=(1-smooth(d,88,104))*(1-smooth(-d,53,71))
   plane.position.set(dir*(entry?1.72-reach:1.72+reach+wait*4.6),.084,entry?9.8:-10.3-15*wait)
   plane.rotation.y=-dir*.53+.084*sin(phase)
   uniforms.phase.value=phase
   uniforms.ink.value=.95*fade*(swim+exit)
   uniforms.wake.value=.83*fade*swim
   uniforms.ring.value=max(0,min(splash,1))
   plane.visible=uniforms.ink.value>0||(splash>0&&splash<1)
   // Ballistic launch spray, followed by a lighter stream shed by the gills.
   drops.count=0
   function put(x,y,z,w,h,angle){
     if(y<.09||w<.003)return
     drop.position.set(x,y,z);drop.scale.set(w,h,w);drop.rotation.set(0,0,angle)
     drop.updateMatrix();drops.setMatrixAt(drops.count++,drop.matrix)
   }
   if(splash>0&&splash<1.28){
     for(let i=0;i<80;i++){
       const t0=splash*(1+(i%6)*.059)-(i%11)*.021
       if(t0<0||t0>=1)continue
       const a=i*2.4,v=1.42+t0*(4+i%7),w=.079*(1+i%3)*(1-t0*t0)
       put(plane.position.x+sin(a)*v,t0*(1-t0)*(13+i%19),plane.position.z+cos(a)*v,
         w,w*(1+2.8*abs(1-2*t0)),-sin(a)*(1-2*t0)*.64)
     }
   }
   if(body.visible&&rise>.12&&rise<1.42){
     for(let i=0;i<32;i++){
       const a=(i*.618+t*1.91)%1,q0=q+a*.24,s=i%2?1:-1
       const ht=height+.62-(height+7.82)*q0*q0-.56-a*a*8.1
       put(dir*(1.72+q0*reach)+s*(2.37+a*(i%4)),ht,-q0*10.3+cos(i*2.4),
         (.047+.021*(i%3))*(1-a*a),.16*(1-a*a),s*.25)
     }
   }
   drops.visible=drops.count>0
   if(drops.visible)drops.instanceMatrix.needsUpdate=true
 }
 function dispose(){
   root.removeFromParent()
   root.traverse(o=>{
     if(!o.isMesh)return
     o.geometry.dispose();o.material.map?.dispose();o.material.dispose()
     if(o.isInstancedMesh)o.dispose()
     if(o.isSkinnedMesh)o.skeleton.dispose()
   })
 }
 return {root,update,mount,dispose}
}
