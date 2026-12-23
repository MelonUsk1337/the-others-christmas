// Textured Tripo meshes are unrigged. Bake a reusable eight-pose deformation
// cycle from soft anatomical masks, so paws, ears and tails actually move.
// The original GLB, UVs and materials stay untouched. Each animal instance
// blends adjacent poses independently; shadows use the same morph geometry.
const TAU=Math.PI*2,poses=8
const ease=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
function swing(y,z,hy,hz,angle,weight){
 const dy=y-hy,dz=z-hz,c=Math.cos(angle),s=Math.sin(angle)
 return [(dy*c-dz*s-dy)*weight,(dy*s+dz*c-dz)*weight]
}
export function animalDelta(id,x,y,z,a){
 const side=x<0?-1:1,fore=ease(-.07,.15,z),hind=1-fore
 let dx=0,dy=0,dz=0
 if(id===0){
   // Hare: paired hind-leg propulsion, foreleg reach, ears lag on landing.
   const front=ease(-.02,.16,z)*(1-ease(.19,.35,y))
   const rear=(1-ease(-.17,.04,z))*(1-ease(.23,.41,y))
   const f=swing(y,z,.29,.16,.71*Math.sin(a+.75),front)
   const h=swing(y,z,.32,-.22,-.91*Math.sin(a+.35),rear)
   dy+=f[0]+h[0]+.045*rear*Math.max(0,Math.cos(a));dz+=f[1]+h[1]
   const ear=ease(.67,.92,y),e=swing(y,z,.67,.02,.28*Math.sin(a-.65),ear)
   dy+=e[0];dz+=e[1];dx+=side*.034*ear*Math.sin(a-.4)
   dy+=.025*ease(.24,.52,y)*(1-ear)*Math.sin(a)
 }else if(id===1){
   // Fox: offset four-beat gallop, toe lift, spinal flex and brush-tip sway.
   const foot=(1-ease(.19,.35,y))*ease(.035,.12,Math.abs(x))
   const frontPhase=a+side*.73,backPhase=a+Math.PI*.83+side*.55
   const f=swing(y,z,.32,.23,.91*Math.sin(frontPhase),foot*fore)
   const h=swing(y,z,.30,-.20,.84*Math.sin(backPhase),foot*hind)
   dy+=f[0]+h[0]+.075*foot*(fore*Math.max(0,Math.cos(frontPhase))+hind*Math.max(0,Math.cos(backPhase)))
   dz+=f[1]+h[1]
   const tail=(1-ease(-.38,-.20,z))*ease(.24,.47,y)
   dx+=.12*tail*Math.sin(a-.9);dy+=.07*tail*Math.cos(a-.9);dz-=.028*tail*Math.sin(a)
   dy+=.034*(1-tail)*ease(.26,.45,y)*Math.sin(a)*Math.cos(3*z)
   const ear=ease(.66,.79,y)*ease(.12,.28,z)
   dz+=ear*.04*Math.sin(a-.55)
 }else{
   // Capuchin: separated pedalling legs, curled tail follows, coconut and
   // raised arms remain stable instead of stretching with the foot mesh.
   const foot=(1-ease(.21,.42,y))*ease(.04,.18,Math.abs(x))
   const f=swing(y,z,.35,.08,.92*Math.sin(a+side*Math.PI*.5),foot)
   dy+=f[0]+foot*.077*Math.max(0,Math.cos(a+side*Math.PI*.5))
   dz+=f[1];dx+=foot*side*.045*Math.sin(a)
   const tail=(1-ease(-.18,-.075,z))*ease(.22,.40,y)*(1-ease(.75,.92,y))
   dx+=tail*.075*Math.sin(a-.8);dz+=tail*.045*Math.cos(a-.8)
 }
 return [dx,dy,dz]
}
export function gaitGeometry(geometry,id){
 const g=geometry.clone(),pos=g.getAttribute('position')
 // BufferAttribute (GLTFLoader can supply interleaved positions).
 const targets=[]
 for(let j=0;j<poses;j++){
   const a=j*TAU/poses,buf=new Float32Array(pos.count*3)
   for(let i=0;i<pos.count;i++)buf.set(animalDelta(id,pos.getX(i),pos.getY(i),pos.getZ(i),a),i*3)
   targets.push(buf)
 }
 // use the ordinary Float32BufferAttribute from the source geometry even
 // for an interleaved base position.
 g.morphAttributes.position=targets.map(arr=>new Float32BufferAttribute(arr,3))
 g.morphTargetsRelative=true
 g.computeBoundingSphere()
 return g
}
import {Float32BufferAttribute} from 'three'
export function gait(mesh,phase){
 const weights=mesh.morphTargetInfluences
 if(!weights)return
 const q=((phase/TAU%1)+1)%1*poses,i=Math.floor(q),u=q-i
 weights.fill(0);weights[i%poses]=1-u;weights[(i+1)%poses]=u
}
