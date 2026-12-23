import * as T from 'three'
const {abs,sin,cos,PI}=Math

// Batches share the route's fog and bend shader. Their instance positions
// remain in metres in the same frame as the lake, beaches and frost.
function setPieces(root){
 const tmp=new T.Object3D(),color=new T.Color(),groups=[]
 function batch(name,g,m,capacity){
   const b=new T.InstancedMesh(g,m,capacity)
   b.name=name;b.count=0;b.frustumCulled=false
   root.add(b);groups.push(b)
   function put(c,x,y,z,w,h=w,l=w,az=0,ay=0,ax=0){
     tmp.position.set(x,y,z);tmp.rotation.set(ax,ay,az,'YXZ')
     tmp.scale.set(w,h,l);tmp.updateMatrix()
     b.setMatrixAt(b.count,tmp.matrix);b.setColorAt(b.count++,color.set(c))
   }
   put.b=b;return put
 }
 function animate(draw,...parts){
   for(const p of parts)p.b.count=0
   draw()
   for(const p of parts){
     const b=p.b
     b.instanceMatrix.needsUpdate=true
     if(b.instanceColor)b.instanceColor.needsUpdate=true
   }
 }
 function dispose(){
   for(const b of groups){b.removeFromParent();b.dispose();b.geometry.dispose();b.material.dispose()}
 }
 return {batch,animate,dispose}
}

export function iceFish(root){
 const {batch,animate}=setPieces(root),box=new T.BoxGeometry()
 const hut=batch('Pilkkimökit',box,new T.MeshLambertMaterial(),336)
 const lamp=batch('Lyktor',box,new T.MeshBasicMaterial({toneMapped:false}),400)
 const drift=batch('Ice holes',new T.SphereGeometry(1,8,5),new T.MeshLambertMaterial(),430)
 const mist=batch('Wood smoke',new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,opacity:.18}),180)
 const glow=batch('Candlelight',new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
    varying vec2 v;
    void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`
    varying vec2 v;
    void main(){float k=exp(-dot(v,v)*4.3);
      gl_FragColor=vec4(1.,.51,.13,.68*k*(.76+.24*cos(v.y*75.))*(1.-smoothstep(74.,151.,1./gl_FragCoord.w)));}
   `}),46)
 const paper=0xf1fbff,wood=0x5d292b,gold=0xffdb72,chimneys=[]
 for(let i=0;i<16;i++){
   const h=i%2?1:-1,x=h*(32+21*(.5+.5*cos(i*2.39))),z=-1826-i*31
   const c=[0xbd2d25,0x16877f,0xee8a21,0x96253d][i%4]
   hut(wood,x,.19,z,6.6,.38,5.9)
   hut(c,x,2,z,5.4,3.54,4.52)
   hut(c,x,4.07,z,3.21,1.21,4.46)
   hut(wood,x,2,z+2.35,1.58,3.12,.18)
   lamp(gold,x,2.52,z+2.46,.92,.84,.09)
   for(let j=0;j<3;j++)hut(paper,x,.18-j*.051,z+2.71+j*.38,1.9+j*.18,.41-j*.12,.43)
   for(const q of [-1,1]){
     const u=x+q*1.73
     hut(paper,x+q*2.59,2,z+2.27,.19,3.6,.15)
     hut(paper,x+1.57*q,4.26,z,3.91,.56,5.83,-q*.49)
     hut(wood,u,2.3,z+2.31,1.42,1.69,.13)
     lamp(gold,u,2.3,z+2.44,1.2,1.41,.12)
     for(const a of [-1,1])lamp(gold,x+q*2.72,2.21,z+1.05*a,.12,1.48,1.21)
     hut(wood,u,2.3,z+2.53,.1,1.38,.1)
     hut(wood,u,2.3,z+2.53,1.21,.13,.1)
     for(let j=0;j<7;j++){
       lamp(j%3?gold:0xff655c,x+q*(j+.37)*.48,4.75-.25*j,z+2.94,.18,.22,.18)
       drift(paper,x+q*(3.25+.28*sin(j*4)),.26,z+j*.93-2.83,1.33,.67+.23*cos(i+j),1.18)
     }
   }
   hut(wood,x+.99,5.31,z-.57,.63,2.29,.71)
   hut(paper,x+.99,6.46,z-.57,.8,.24,.89)
   chimneys.push([x+.99,z-.57])
   glow(gold,x,.068,z+4.84,5.4,1,6.8)
   const a=x-h*4.77
   drift(paper,a,.045,z+4.19,1.49,.12,1.49)
   drift(0x073355,a,.16,z+4.19,1.09,.046,1.09)
   hut(wood,a+1.34,.9,z+4.26,.08,2.04,.1,-.38)
   lamp(0xff3d39,a+2.03,1.77,z+4.26,.73,.47,.09)
   for(let j=0;j<8;j++)drift(0xbcdbea,x-.22*h*j+.39*(j%2),.02,z+4+j*.79,.165,.03,.37)
 }
 return (s,t)=>animate(()=>{
   for(const [x,z] of chimneys)if(abs(z+s)<420){
     for(let j=0;j<11;j++){
       const q=(j/11+t*.214+23+x*.32)%1
       const r=(.35+q*1.66)*(1-T.MathUtils.smoothstep(q,.64,1))
       mist(0xdbedef,x+5*q*q+.61*q*sin(12*q+t),6.49+7.61*q,z+sin(q*6.28),r,r*.83,r,q*3.1)
     }
   }
 },mist)
}

// Small moored sloops. Cross-sections along the sail billow out towards
// the lee side. Moorings sit in the channel, away from chimneys and piers.
export function flotilla(root){
 const {batch,animate,dispose}=setPieces(root)
 const deck=batch('Waterline',new T.SphereGeometry(1,10,6),new T.MeshLambertMaterial(),72)
 const mast=batch('Spars',new T.BoxGeometry(),new T.MeshLambertMaterial(),96)
 const verts=[]
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
   const p=(a,b)=>{const u=(i+a)/6,v=(j+b)/4
     return [u*(1-v),v,sin(u*PI)*.18*(1-v)]}
   verts.push(...p(0,0),...p(1,0),...p(1,1),...p(0,0),...p(1,1),...p(0,1))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals()
 const sail=batch('Spinnakers',g,new T.MeshLambertMaterial({side:T.DoubleSide}),96)
 const offsets={0:21,4:17,9:-21,10:22,17:-16,20:-16,25:-23}
 const update=(s,t)=>animate(()=>{
   for(let j=0;j<29;j++){
     const z=-71-83*j-13*cos(j*2.37)+(offsets[j]||0)
     if(abs(s+z)>415)continue
     const f=j%2?1:-1,x=f*(18.1+.48*sin(4*j)),y=.21+.13*cos(t*2+j)
     const a=1.01*f+.12*sin(j*9+t*.52),b=.09*sin(t*1.78+j)
     const c=[0xff3845,0xff9634,0x0dcde1,0x2fb57e][j%4],w=0xfff6df
     deck(c,x,y,z,4.14,.81,1.08,b,a)
     deck(w,x,y+.33,z,4.26,.53,1.11,b,a)
     deck(0x263344,x,y+.74,z,2.77,.16,.81,b,a)
     mast(w,x,y+1.01,z,2.01,.92,1.43,b,a)
     mast(0x124b61,x,y+1.37,z,1.68,.37,1.49,b,a)
     function part(draw,color,h,r,k,d,flip=false){
       draw(color,x-h*sin(b)*cos(a),y+h*cos(b),z+h*sin(b)*sin(a),r,k,d,flip?-b:b,flip?a+PI:a)
     }
     part(mast,0xffdf9a,4.83,.098,8.42,.12)
     part(sail,w,1.73,3.54,6.45,3.21)
     part(sail,c,1.73,3.45,6.85,3.43,true)
     part(sail,0xff4b2d,8.45,1.73,.65,.95)
     for(const side of [-1,1]){
       const q=t*2+j+side,r=1.06+.21*sin(q)
       deck(0xc9f9ee,x+side*r*sin(a),.04,z+side*r*cos(a),3.12,.071,.18+.08*sin(q),0,a)
     }
   }
 },deck,mast,sail)
 return {update,dispose}
}
