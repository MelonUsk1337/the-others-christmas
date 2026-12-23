import * as T from 'three'
const {abs,min,max,sin,cos,PI}=Math,ease=T.MathUtils.smoothstep

// Each pair gives the moment of passing and the centre of a viable line.
// Spare lanes alternate. A gap never requires more than a one-lane flick
// between adjacent packs at full boost. Keep delivery and junction areas free.
const gaps=[[240,1],[321,-5],[456,-2],[607,6],[699,0],
 [845,0],[934,6],[1019,1],[1112,7],[1249,2],[1409,-5],[1508,1],
 [1645,-1],[1732,-7],[1823,-1],[1914,-6],[2045,-3],[2203,6],[2285,0],[2371,5]]
const types=['Taxi','MC','Model Y','Model Y','Model Y']
export function initAvenue(run){
 const cars=[]
 for(const [j,[s,gap]] of gaps.entries()){
   for(let lane=0;lane<6;lane++){
     const x=4*lane-10
     if(abs(x-gap)<4||j%3===0&&abs(x-gap)===4)continue
     const type=!j&&(lane===1||lane===4)?0:[0,1,2,0,3,1,4,0][(3*j+lane*5)%8]
     const pass=j?s+(j*7+lane*11)%17-8:s+(lane===1||lane===4?-2:8)
     cars.push({type,x,gap,pass,s:pass+90,ratio:.33+type*.024,hit:false})
   }
 }
 run.avenue={cars,warning:'',crashes:0}
}
export function stepAvenue(run,dt){
 const c=run.avenue,p=run.p
 c.warning=''
 let nearest=Infinity
 for(const a of c.cars){
   const d=a.pass-p.s
   a.s=a.pass+3.4+a.ratio*d
   if(run.road&&p.s>=1200||a.hit||d>148||d< -5||p.s<160||run.mode!=='fly'||run.shot)continue
   const bike=a.type===1,dx=p.x-a.x
   if(d>0&&d<min(nearest,max(73,p.speed*1.72))&&abs(dx+p.vx*.12)<(bike?1.84:2.39)){
     nearest=d
     c.warning=types[a.type]+'! '+(a.gap<p.x?'← Vänster':'Höger →')
   }
   if(abs(d)>max(3.2,p.speed*dt)||abs(dx)>(bike?1.24:1.75))continue
   a.hit=true;a.push=dx<0?1:-1
   if(run.cooldown>0)continue
   c.crashes++;c.warning=''
   run.energy=max(0,run.energy-.18);run.cooldown=.74;run.shake=.61
   p.speed=max(27,p.speed*.72);p.vx-=a.push*3.1
   run.inform('ram','Plåtskada!  −18 % turbo','#ffb79a',p.x,1.3,-p.s-4)
 }
}

const yellow=0xffb400,white=0xf5f9ff,red=0xe71d37,black=0x141727,
 grey=0x8c9bbb,glass=0x29466b,blue=0x124bc8,ice=0x83edff

// Shape a longitudinal body shell from cross-sections. Broad roof flats,
// narrower shoulders and raked glass give each vehicle its own profile.
function shell(rows){
 const pos=[],idx=[]
 for(const [i,[z,w,b,t]] of rows.entries()){
   for(let j=0;j<12;j++){
     const a=j*PI/6,x=cos(a),y=sin(a)
     pos.push(w*Math.sign(x)*abs(x)**.51*(1-max(0,y)*.12),
       (b+t)*.5+(t-b)*.5*Math.sign(y)*abs(y)**.56,z)
     if(!i)continue
     const k=i*12+j,l=i*12+(j+1)%12
     idx.push(k-12,l-12,k,l-12,l,k)
   }
 }
 for(let i=1,n=pos.length/3-12;i<11;i++)idx.push(0,i+1,i,n,n+i,n+i+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}

// Bake detail into one local mesh per paint variant. GPU instances are
// rewritten only for the nearby cars and share an identical road-space basis.
function coach(type){
 const cab=type===0,bike=type===1,c=[yellow,red,white,red,blue][type]
 const p=[],n=[],rgb=[],idx=[],v=new T.Vector3(),m=new T.Object3D(),normal=new T.Matrix3(),color=new T.Color()
 const cube=new T.BoxGeometry(2,2,2),sphere=new T.SphereGeometry(1,10,7),cyl=new T.CylinderGeometry(1,1,2,12)
 function add(g,k,x=0,y=0,z=0,w=1,h=w,d=w,ax=0,az=0){
   const base=p.length/3
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(ax,0,az);m.updateMatrix()
   normal.getNormalMatrix(m.matrix);color.set(k)
   for(let i=0;i<g.attributes.position.count;i++){
     v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrix);p.push(v.x,v.y,v.z)
     v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(normal).normalize();n.push(v.x,v.y,v.z)
     rgb.push(color.r,color.g,color.b)
   }
   for(const i of g.index.array)idx.push(i+base)
 }
 const box=(...a)=>add(cube,...a),orb=(...a)=>add(sphere,...a)
 function wheel(x,z,r,h){
   add(cyl,black,x,r,z,r,h,r,0,PI/2)
   add(cyl,grey,x,r,z,r*.68,h+.018,r*.68,0,PI/2)
   add(cyl,black,x,r,z,r*.41,h+.024,r*.41,0,PI/2)
 }
 if(bike){
   for(const s of [-1,1]){
     wheel(0,.84*s,.34,.125)
     box(grey,s*.16,.71,.76,.045,.45,.042,-.25)
     box(black,s*.27,.67,-.12,.115,.34,.19,.3,s*.15)
     box(blue,s*.31,1.23,.27,.12,.33,.13,-.82,-s*.25)
     orb(black,s*.39,1.05,.51,.11)
     box(grey,s*.42,1.16,.5,.032,.17,.036,0,-s*.51)
     orb(black,s*.54,1.28,.51,.11,.075,.05)
   }
   box(black,0,.65,0,.21,.23,.7)
   orb(c,0,.98,.44,.42,.33,.47)
   orb(glass,0,1.21,.57,.3,.28,.14,-.38)
   orb(c,0,.61,.85,.19,.13,.31)
   orb(blue,0,1.26,-.04,.34,.46,.27,.3)
   box(white,0,1.41,.2,.26,.064,.03)
   orb(white,0,1.76,.13,.323,.34,.31)
   orb(black,0,1.79,.215,.334,.189,.29)
   orb(ice,0,1.84,.32,.28,.074,.196)
   box(red,0,1.85,.004,.046,.258,.224)
 }else{
   add(shell([[-2.38,.83,.4,.85],[-2.17,1,.28,1.07],[-1.3,1.02,.25,1.11],[.6,1.02,.25,1.04],[1.68,1.02,.27,.96],[2.25,.98,.32,cab?.88:.78],[2.39,.79,.43,.69]]),c)
   add(shell(cab?[[-1.83,.87,.95,1.07],[-1.15,.88,.97,1.54],[.39,.88,.96,1.56],[1.22,.92,.95,1.01]]:
     [[-2.11,.85,.95,1.09],[-1.5,.9,.98,1.42],[-.64,.885,1,1.64],[-.21,.89,1,1.68],[.34,.88,.99,1.58],[1.34,.915,.9,1.01]]),glass)
   for(const s of [-1,1]){
     wheel(s*.91,1.49,.37,.14);wheel(s*.91,-1.49,.37,.14)
     box(black,s*.868,1.21,-.37,.043,.273,.06)
     box(c,s*.83,1.29,.784,.042,.464,.051,-.96)
     box(black,s*1.01,.36,-.03,.026,.057,.96)
     orb(c,s*1.026,1.099,.61,.171,.12,.148)
     box(red,s*.66,.836,-2.36,.2,.073,.04)
     box(cab?white:black,s*.83,.773,2.185,.14,.08,.113,0,s*.22)
     for(const z of [-.97,.019]) box(grey,s*1.01,.86,z,.02,.023,.12)
   }
   box(black,0,.415,2.344,.67,.085,.052)
   box(yellow,0,.48,2.4,.225,.083,.012)
   if(cab){
     box(black,0,.69,2.392,.46,.118,.035)
     for(let q=-4;q<=4;q++)box(grey,q*.088,.69,2.432,.019,.106,.019)
     box(yellow,0,1.52,-.38,.749,.062,.76)
     box(black,0,1.77,-.32,.56,.196,.181)
     box(0xfff091,0,1.767,-.124,.519,.16,.023)
     // Checker strip and four-letter roof sign.
     for(const s of [-1,1])for(let q=0;q<12;q++)
       box(black,s*1.019,.765+(q%2)*.093,(q-5.5)*.136,.017,.05,.07)
     for(const [j,ch] of [0b111010010010010,0b010101111101101,0b101101010101101,0b111010010010111].entries())
       for(let bit=0;bit<15;bit++)if((ch>>bit)&1)
         box(black,-.29+j*.237-(bit%3)*.06,1.659+Math.floor(bit/3)*.054,-.097,.031,.028,.009)
   }else{
     box(black,0,1.645,-.36,.676,.024,.372,.03)
     box(white,0,.739,2.337,.076,.013,.012)
     box(white,0,.69,2.381,.013,.047,.012)
   }
 }
 const g=new T.BufferGeometry()
 for(const [key,data] of [['position',p],['normal',n],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 g.setIndex(idx)
 return g
}

export function makeAvenue(scene,run){
 const root=new T.Group(),dummy=new T.Object3D(),color=new T.Color(),groups=[]
 root.name='Sixth Avenue';scene.add(root)
 const paint=new T.MeshStandardMaterial({roughness:.29,metalness:.2,vertexColors:true})
 function pool(geometry,material,cap=18){
   const b=new T.InstancedMesh(geometry,material,cap)
   b.frustumCulled=false;b.count=0
   b.setColorAt(0,color)
   b.instanceColor.setUsage(T.DynamicDrawUsage)
   b.instanceMatrix.setUsage(T.DynamicDrawUsage)
   groups.push(b);root.add(b)
   return b
 }
 const models=types.map((_,i)=>pool(coach(i),paint))
 function installCab(mesh,kind=0,length=5){
   const b=models[kind]
   b.geometry.dispose()
   b.geometry=mesh.geometry.clone().scale(length,length,length)
   b.material=mesh.material.clone()
   b.material.roughness=.32
   b.castShadow=true
   b.userData.gift=kind===0
   b.userData.custom=true
 }
 const lamps=pool(new T.SphereGeometry(1,8,4),new T.MeshBasicMaterial({toneMapped:false}),160)
 const effects={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}
 function soft(plane,fragment,shade=false){
   return pool(plane,new T.ShaderMaterial({...effects,blending:shade?T.NormalBlending:T.AdditiveBlending,
     vertexShader:`
       varying vec2 v; varying vec3 hue;
       void main(){
         v=uv; hue=instanceColor;
         gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
       }`,
     fragmentShader:`varying vec2 v; varying vec3 hue;
       void main(){${fragment}}`}),64)
 }
 const shade=soft(new T.PlaneGeometry(2,2).rotateX(-PI/2),`
   float d=length((v-.5)*2.);
   gl_FragColor=vec4(0.,0.,.04,.8*(1.-smoothstep(.48,1.,d)));`,true)
 const pools=soft(new T.PlaneGeometry(2,2).rotateX(-PI/2),`
   float t=1.-v.y,x=abs(v.x-.5)*2.;
   float ray=1.-smoothstep(.0,.13+t*.91,x);
   float halo=exp(-x*16.)*.38;
   float fade=smoothstep(.0,.121,t)*(1.-smoothstep(.11,1.,t));
   gl_FragColor=vec4(hue*(ray+halo),fade*.56);`)
 const beams=soft(new T.ConeGeometry(1,2,12,1,true).rotateX(-PI/2),`
   float k=.5+.5*cos(6.283185*v.x);
   gl_FragColor=vec4(hue,(.057+.12*k)*pow(v.y,3.));`)
 const glow=soft(new T.PlaneGeometry(2,2),`
   vec2 d=abs(v-.5)*2.;
   float g=exp(-dot(d,d)*6.)+.55*exp(-d.y*46.)*(1.-d.x);
   gl_FragColor=vec4(hue,g*.58);`)
 const base=new T.Matrix4()
 function draw(b,k,x,y,z,w=1,h=w,l=w,r=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,l);dummy.rotation.z=r
   dummy.updateMatrix()
   b.setMatrixAt(b.count,dummy.matrix.premultiply(base))
   b.setColorAt(b.count++,color.set(k))
 }
 function update(run,t,dt,preview){
   const {p}=run
   root.visible=!!(run.avenue&&!preview&&p.s>=90)
   if(!root.visible)return
   for(const b of groups)b.count=0
   for(const a of run.avenue.cars){
     const d=a.s-p.s
     if(d>312||d< -32)continue
     const f=min(ease(d,-32,-21),1-ease(d,230,312),ease(p.s,90,116))
     if(f<=0)continue
     const bike=a.type===1,cab=!a.type
     const roll=bike?.08*sin(t*3+a.pass):0
     const recoil=(a.push||0)*ease(-d,0,26)
     dummy.position.set(a.x+2.1*recoil,bike?.031:.014,-a.s)
     dummy.rotation.set(0,.39*recoil,roll-.15*recoil)
     dummy.scale.setScalar(f)
     dummy.updateMatrix();base.copy(dummy.matrix)
     draw(models[a.type],white,0,0,0)
     draw(shade,white,0,.03,0,bike?.88:1.55,1,bike?1.83:3.18)
     const gift=cab&&models[0].userData.gift,ev=a.type===2&&models[2].userData.custom
     const x=bike?0:gift?.61:cab?.72:.78,y=bike?.99:gift?.57:ev?.688:.771,z=bike?.96:gift?2.45:ev?2.21:2.31
     const hue=cab?0xffe6aa:0xcef5ff
     for(let h=bike?0:-1;h<=1;h+=2){
       const u=h*x
       draw(lamps,hue,u,y,z,bike?.17:cab?.226:.21,bike?.165:cab?.105:.064,.091,h*.27)
       draw(glow,hue,u,y,z+.08,1.42,.83,1)
       draw(beams,hue,u,y*.62,z+3.5,1.16,.63,3.5)
       draw(pools,hue,u,.055,z+5.25,1.83,1,6.1)
       if(!bike){
         draw(lamps,0xff8844,h*.926,.771,2.18,.076,.044,.14)
         draw(lamps,0xff1934,h*.63,.79,-2.36,.27,.078,.062)
       }
     }
     if(cab)draw(glow,0xffc857,0,1.77,-.08,.87,.45,1)
   }
   for(const b of groups){
     b.visible=b.count>0
     if(b.visible)b.instanceColor.needsUpdate=b.instanceMatrix.needsUpdate=true
   }
 }
 return {root,update,installCab,dispose(){
   root.removeFromParent()
   for(const b of groups){
     b.geometry.dispose();b.dispose()
     if(b.material!==paint)b.material.dispose()
   }
   paint.dispose()
 }}
}
