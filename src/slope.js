import * as T from 'three'
import {surface,crests} from './downhill.js'

const {sin,cos,abs,min,max,floor,exp,PI}=Math
const TAU=2*PI,smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const mobile=typeof navigator!=='undefined'&&navigator.maxTouchPoints>0
const ice=0xeafaff, amber=0xffc448, red=0xb62130, brass=0xedac41

// The course is measured from the compact layer supporting the runners.
// Only the loose upper few centimetres are displaced by the sled.
function ridge(x,s){
  const k=abs(x),base=surface(x,s)
  if(k<19&&s<=690)return base
  const side=Math.sign(x),rise=max(k-23,(s-704)*.78)
  const d=sin(x*.054+s*.086)+.46*cos(x*.11-s*.13)+.29*sin(x*.203+s*.47)
  const gap=max(0,rise)
  const alpine=sin(s*.039+side*2.7+.022*x)+.66*cos(.021*s+.054*x)
  const spine=1-abs(sin(.037*x-.024*s+.29*alpine+.083*d))
  const spurs=18*spine+16*alpine+4*d+5*sin(s*.27-x*.36)
  const distant=rise*(.50+.32*spine)+max(0,55-abs(gap-145)*.53)
  return base+(2+d)*smooth(gap,0,16)+smooth(gap,12,95)*max(0,spurs+distant)
}

function powder(parent,noise,clock){
  const half=[]
  for(let i=0;i<=(mobile?32:48);i++)half.push(i*(mobile?.6:.4))
  for(let i=21;i<=43;i+=2)half.push(i)
  for(let i=46;i<=86;i+=4)half.push(i)
  for(let i=92;i<=298;i+=7)half.push(i)
  const xx=half.slice(1).reverse().map(x=>-x).concat(half),ss=[]
  for(let s=-46;s<=688;s+=mobile?1:.8)ss.push(s)
  for(let s=690;s<1030;s+=6)ss.push(s)
  const w=xx.length,h=ss.length,xyz=new Float32Array(w*h*3)
  const index=new Uint32Array(6*(h-1)*(w-1))
  let p=0,j=0
  for(let r=0;r<h;r++)for(let i=0;i<w;i++){
    const x=xx[i],s=ss[r]
    xyz[p++]=x;xyz[p++]=ridge(x,s);xyz[p++]=-s
    if(i===w-1||r===h-1)continue
    const a=r*w+i,b=a+w
    index[j++]=a;index[j++]=a+1;index[j++]=b
    index[j++]=b;index[j++]=a+1;index[j++]=b+1
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(xyz,3))
  geo.setIndex(new T.BufferAttribute(index,1));geo.computeVertexNormals();geo.computeBoundingSphere()
  // A line stores the lateral centre, contact weight and yaw every 0.34 m.
  // Samples remain behind for the overhead shot. Gaps in the line are jumps.
  const N=2048,span=700
  const ink=new Uint8Array(N*4)
  const marks=new T.DataTexture(ink,1,N)
  marks.minFilter=marks.magFilter=T.LinearFilter;marks.needsUpdate=true
  const rider=new T.Vector4()
  const mat=new T.MeshLambertMaterial({color:0xffffff})
  mat.onBeforeCompile=sh=>{
    sh.uniforms.track={value:marks};sh.uniforms.noiseMap={value:noise}
    sh.uniforms.rider={value:rider};sh.uniforms.frostTime=clock
    const common=`
      uniform sampler2D track,noiseMap;
      uniform vec4 rider;
      varying vec3 snowPos,snowNormal;
      // Split centre into coarse and fine components for sub-centimetre detail.
      vec2 furrow(vec2 p){
        vec4 row=texture2D(track,vec2(.5,p.y/700.));
        float dx=(p.x-(row.r*255.+row.g-128.)*.16)*(.69+.31*row.a);
        return vec2(abs(dx),row.b);
      }`
    sh.vertexShader=common+'\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      snowNormal=normal;
      vec2 p=vec2(position.x,-position.z);
      vec2 f=furrow(p);
      float drift=(.145+.11*texture2D(noiseMap,p*.0016).r)*(1.-smoothstep(588.,610.,p.y));
      float lip=.22*exp(-pow(abs(f.x-1.42)*2.55,2.))*f.y;
      transformed.y+=drift*(1.-f.y*(1.-smoothstep(.88,1.51,f.x)))+lip;
      snowPos=transformed;`)
    sh.fragmentShader=common+'uniform float frostTime;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vec2(snowPos.x,-snowPos.z);
      vec2 f=furrow(p);
      float wide=texture2D(noiseMap,p*.00081).r;
      float fine=texture2D(noiseMap,p*.0132).r;
      vec3 n=normalize(snowNormal);
      vec3 plane=normalize(cross(dFdx(snowPos),dFdy(snowPos)));
      float broken=texture2D(noiseMap,(p+snowPos.y*vec2(.16,.3))*.0023).r;
      float iceCap=smoothstep(.57,.87,.59*n.y+.41*plane.y+.35*(broken-.45));
      float plate=smoothstep(29.,90.,max(abs(p.x),p.y-688.));
      vec3 snow=mix(vec3(.22,.44,.71),vec3(.69,.82,.97),smoothstep(.53,1.1,n.y+.29*n.x+.34*n.z+.072*wide));
      snow*=.89+.08*wide+.072*fine;
      vec3 granite=vec3(.052,.109,.195)*(.55+broken+fine*.31);
      snow=mix(snow,granite,plate*(1.-iceCap));
      // Navy shade on the uphill faces. Keep the accent tied to the
      // analytic profile so the arrows follow every curve in the snow.
      vec4 ds=vec4(${crests.map(s=>s+'.').join(',')})-p.y;
      float ahead=dot(ds,step(vec4(-8.),ds)*(1.-step(vec4(21.),ds)));
      float halfWidth=abs(p.x);
      float trail=1.-smoothstep(15.,18.,halfWidth);
      float kicker=smoothstep(.03,3.,ahead)*(1.-smoothstep(16.,20.,ahead))*trail;
      float shade=smoothstep(-.30,-.04,n.z+.11*(wide-.5));
      snow=mix(snow,vec3(.032,.118,.324)*(.75+.4*fine),kicker*(.6+.38*shade));
      snow*=1.-.33*smoothstep(.39,.55,abs(n.z))*trail;
      // The white lip and the warm lanterns make the crest readable
      // long before the painted chevrons resolve into individual pixels.
      vec4 lips=abs(ds-vec4(2.4));
      float lipDist=min(min(lips.x,lips.y),min(lips.z,lips.w));
      float crest=trail*(1.-smoothstep(.21,.56,lipDist));
      float xArrow=abs(mod(p.x+3.45,6.9)-3.45);
      float line=ahead-.8*xArrow;
      float feather=clamp(fwidth(line)*.7,.1,.76);
      float stroke=abs(mod(line+.65,4.35)-2.175);
      float arrows=(1.-smoothstep(.51-feather*.5,.71+feather*.5,stroke))*
        (1.-smoothstep(2.41,2.77,xArrow))*smoothstep(3.,4.6,line)*(1.-smoothstep(15.,16.8,line))*kicker;
      float groove=(1.-smoothstep(.065,.19,abs(f.x-.86)))*f.y;
      float rut=(1.-smoothstep(.7,1.27,f.x))*f.y;
      snow*=1.-rut*.17-groove*.38;
      snow+=vec3(.18,.19,.16)*f.y*(1.-smoothstep(.06,.32,abs(f.x-1.44)));
      // Amber lamp pools and an auroral sheen on the wind-blown crust.
      vec2 lightUV=vec2(abs(p.x)-18.,mod(p.y+12.,24.)-12.);
      float lamp=exp(-dot(lightUV,lightUV)*.071)*(1.-smoothstep(530.,586.,p.y));
      vec2 plaza=(p-vec2(0.,646.))*vec2(.08,.066);
      float warmth=exp(-dot(plaza,plaza));
      vec2 delta=p-rider.xy;
      float shadow=exp(-dot(delta,delta*vec2(.47,.15)))*rider.z;
      float shine=sin(.182*p.x+.071*p.y+frostTime*.38+wide*.94);
      outgoingLight*=snow*(1.-.49*shadow);
      outgoingLight+=vec3(.16,.88,1.14)*arrows*(.94+.34*cos(line*.54+frostTime*6.));
      outgoingLight+=vec3(.62,1.18,1.)*crest;
      outgoingLight+=vec3(.86,.34,.032)*exp(-.15*pow(abs(halfWidth-16.3),2.)-.038*lipDist*lipDist);
      outgoingLight+=vec3(.014,.081,.083)*(.6+.54*shine)+vec3(.57,.239,.045)*(lamp+.42*warmth);
      outgoingLight+=vec3(.89,.38,.064)*exp(-dot(delta,delta)*.3)*rider.w;
      // Star-like ice crystals are locked to the snow, never the camera.
      vec2 tile=p*1.67;
      float roll=texture2D(noiseMap,(floor(tile)+.5)/128.).r;
      vec2 grain=abs(fract(tile)-vec2(.13+.74*roll,.13+.74*fract(17.*roll)));
      float glint=exp(-min(grain.x,grain.y)*62.-max(grain.x,grain.y)*12.);
      glint*=pow(.5+.5*cos(frostTime*(2.+roll*5.)+roll*102.),12.);
      outgoingLight+=vec3(2.9,3.8,4.4)*glint*(1.-smoothstep(9.,49.,length(cameraPosition-snowPos)));
      #include <opaque_fragment>`)
  }
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Wind-carved cirque';mesh.receiveShadow=true;parent.add(mesh)
  let last=-1,previous=0
  function update(q,reset){
    if(reset){ink.fill(0);marks.needsUpdate=true;last=-1}
    const contact=1-smooth(q.y-surface(q.x,q.s),.04,1.7)
    rider.set(q.x,q.s,contact,q.phase==='meet'?0:contact*(.27+.89*smooth(q.surge,0,.4)))
    const row=floor((q.s+1.5)*N/span)
    if(!q.air&&row!==last){
      const start=last<0||row-last>20?row-5:last
      for(let k=max(0,start);k<=row;k++){
        const x=last<0?q.x:lerp(previous,q.x,(k-start)/max(1,row-start))
        const b=128+x/.16
        ink[k*4]=floor(b);ink[k*4+1]=(b-floor(b))*255;ink[k*4+2]=255;ink[k*4+3]=255*(cos(q.yaw||0)-.69)/.31
      }
      marks.needsUpdate=true
    }
    if(q.air)last=-1
    else if(last!==row){last=row;previous=q.x}
    const from=max(0,floor((q.s-38+46)/(mobile?1:.8)))
    geo.setDrawRange(from*(w-1)*6,(w-1)*6*min(h-1-from,Math.ceil(446/(mobile?1:.8))))
  }
  return {update,marks}
}

// Staggered boughs, scalloped green hems under overlapping snow pillows.
function spruce(simple){
  const rgb=[],pos=[],idx=[],col=new T.Color(),rand=random(914),levels=simple?4:6,n=simple?7:12
  for(let k=0;k<levels;k++){
    const base=.055+.782*k/levels,rad=.24*(1-.79*k/levels),rise=.372-.09*k/levels
    const first=pos.length/3,rows=simple?[[1,0,0x195066],[.88,.27,0x96bad1],[.048,1,ice]]:
      [[.8,0,0x0b2637],[1,.036,0x18455a],[.96,.171,0x74a7c7],[.71,.405,ice],[.048,1,ice]]
    for(const [w,h,c] of rows){
      for(let j=0;j<n;j++){
        const a=TAU*j/n+k*2.39,b=j%2,spread=w*rad*(.94+.08*rand()-.13*b)
        pos.push(spread*cos(a),base+rise*h+.035*b*w+.017*rand()*w,spread*sin(a))
        col.set(c).multiplyScalar(.85+.16*rand());rgb.push(col.r,col.g,col.b)
      }
    }
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const a=first+i*n+j,b=first+i*n+(j+1)%n
      idx.push(a,a+n,b,b,a+n,b+n)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}
function starGeometry(){
  const points=[]
  for(let k=0;k<10;k++){
    const a=PI*k/5,r=k%2?.46:1
    points.push(new T.Vector2(r*sin(a),r*cos(a)))
  }
  const g=new T.ExtrudeGeometry(new T.Shape(points),{depth:.18,bevelSegments:1,bevelThickness:.13,bevelSize:.054})
  return g.translate(0,0,-.09)
}

// Stitched swallowtails. Only the free end moves, so the cloth never
// separates from the candy-striped mast. One draw call for all eight flags.
function pennants(root,clock){
  const points=[],colors=[],flex=[],tint=new T.Color()
  for(const s of crests)for(const side of [-1,1]){
    const x=16.3*side,y=surface(x,s)+6.65
    for(let i=0;i<16;i++)for(let j=0;j<8;j++){
      const gold=j===0||j===7||i===0
      tint.set(gold?0xffdb75:abs(i-10+abs(j-3.5)*1.5)<1.6?ice:0xf21d39)
      for(const [a,b] of [[0,0],[1,1],[1,0],[0,0],[0,1],[1,1]]){
        const u=(i+a)/16,v=(j+b)/8
        const span=4.95-1.42*(1-abs(2*v-1))
        points.push(x-side*u*span,y-v*2.83,-s)
        colors.push(tint.r,tint.g,tint.b);flex.push(u)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
  const cloth=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false})
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.seconds=clock
    shader.vertexShader='uniform float seconds; attribute float flex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float ripple=flex*10.-seconds*5.+position.z+position.x*.17;
      transformed.z+=flex*(.48*sin(ripple)+.14*sin(2.4*ripple));
      transformed.y+=flex*(.24*cos(ripple)-.31);
      vColor.rgb*=1.1+.36*cos(ripple);
    `)
  }
  const mesh=new T.Mesh(geo,cloth)
  mesh.name='Kicker flags';root.add(mesh)
}

function surroundings(root){
  const rand=random(72050),tmp=new T.Object3D(),col=new T.Color()
  const bough=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const matte=new T.MeshLambertMaterial({flatShading:true}),lamp=new T.MeshBasicMaterial({toneMapped:false})
  const shapes={
    distant:[spruce(true),bough],fir:[spruce(false),bough],rock:[new T.DodecahedronGeometry(1,0),matte],
    box:[new T.BoxGeometry(),matte],orb:[new T.OctahedronGeometry(1),lamp],window:[new T.BoxGeometry(),lamp],
    topper:[starGeometry(),lamp]
  }
  const batches=new Map(),layers=[]
  function item(key,c,x,y,s,w,h=w,d=w,roll=0,yaw=0){
    tmp.position.set(x,y,-s);tmp.rotation.set(0,yaw,roll);tmp.scale.set(w,h,d);tmp.updateMatrix()
    col.set(c)
    if(key==='window'||key==='orb'||key==='topper')col.multiplyScalar(2.42)
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(...tmp.matrix.elements,col.r,col.g,col.b)
  }
  function finish(mid){
    const group=new T.Group();root.add(group);layers.push({mid,group})
    for(const [kind,batch] of batches){
      const [geo,material]=shapes[kind],count=batch.length/19
      const mesh=new T.InstancedMesh(geo,material,count)
      for(let k=0;k<count;k++){
        tmp.matrix.fromArray(batch,k*19);mesh.setMatrixAt(k,tmp.matrix)
        mesh.setColorAt(k,col.fromArray(batch,k*19+16))
      }
      mesh.name='Valley '+kind
      mesh.receiveShadow=material!==lamp&&kind!=='distant'
      mesh.castShadow=mesh.receiveShadow
      mesh.computeBoundingSphere();group.add(mesh)
    }
    batches.clear()
  }
  function tree(x,s,h,far=false){
    const y=ridge(x,s)
    item(far?'distant':'fir',0xffffff,x,y-.41,s,h*.94,h,h*.94,0,rand()*TAU)
    if(!far)item('box',0x5c3c39,x,y,s,h*.056,h*.42,h*.056)
  }
  function lantern(x,s,y){
    item('box',0x553435,x,y+1.24,s,.164,2.9,.164)
    for(const off of [1.73,2.12,2.45])item('box',red,x,y+off,s,.19,.178,.19)
    item('window',amber,x,y+2.83,s,.46,.64,.46)
    for(const dy of [2.54,3.17])item('box',brass,x,y+dy,s,.64,.104,.64)
    item('rock',ice,x,y+3.26,s,.51,.22,.52)
  }
  // Several distinct glades let the rider look across the valley between stands.
  for(let m=0;m<8;m++){
    const mid=m*96+24
    for(const sign of [-1,1]){
      for(let i=0;i<16;i++){
        const s=mid-48+i*6+5*rand()
        if(s>605&&s<693)continue
        const gaps=sin(.047*s+sign*1.7)
        if(gaps<.77)tree(sign*(21.6+rand()*5),s,7+rand()*9)
        if(rand()<.45){
          const x=sign*(19.8+rand()*2.2),y=surface(x,s)
          item('rock',0x536e88,x,y+.55,s,2.86,1.73,2.02,.37)
          item('rock',ice,x,y+1.62,s,2.86,.94,2.14,.28)
        }
      }
      for(let i=0;i<(mobile?36:68);i++){
        const x=sign*(29+rand()*64),s=mid-48+rand()*96
        if(abs(x)<49&&s>608&&s<689)continue
        if(rand()+.49*sin(s*.039+sign)<.19)continue
        tree(x,s,6+rand()*16,true)
      }
    }
    for(let i=0;i<4;i++){
      const s=mid-24+i*24
      if(s>0&&s<582)for(const x of [-18,18])lantern(x,s,surface(x,s))
    }
    finish(mid)
  }
  for(const s of crests){
    for(const sign of [-1,1]){
      const x=16.3*sign,y=surface(x,s)
      for(let i=0;i<15;i++)item('box',i%2?red:ice,x,y+i*.46,s,.31,.46,.31)
      item('orb',amber,x,y+6.97,s,.62)
      item('topper',amber,x,y+7.86,s,.93)
      for(const h of [1.52,2.52,3.52])for(const side of [-1,1])
        item('window',0x62ffde,x+side*.64,y+h,s-.31,1.58,.29,.2,-side*.58)
      for(let i=1;i<7;i++){
        const ds=s-i*3.4
        item('orb',0x69ffe6,x,surface(x,ds)+.51,ds,.33)
      }
      for(let n=1;n<10;n++){
        const a=x-sign*n*1.72
        item('orb',n%2?amber:ice,a,surface(a,s-2.4)+.48,s-2.4,.225)
      }
    }
  }
  finish(330)
  function lodge(x,s,w){
    const z=s-w*.31
    item('box',red,x,2.2,s,w,4.6,w*.61)
    for(let j=0;j<16;j++)item('box',j%3===0?0x813334:0x9b3b32,x,.26*j,s,w+.3,.23,w*.621)
    for(let j=0;j<10;j++)item('box',0x8e3233,x,4.53+j*.295,s,w*(1-.094*j),.34,w*.59)
    for(const sign of [-1,1]){
      for(const [y,c] of [[5.86,0x481e2a],[6.26,ice]])item('box',c,x+sign*w*.279,y,s,w*.69,.51,w*.78,-sign*Math.atan(6.7/w))
      for(const dx of [.204,.382]){
        const u=x+w*dx*sign
        item('box',0x59323f,u,2.34,z-.17,1.72,2.28,.19)
        item('window',amber,u,2.34,z-.29,1.39,1.92,.1)
        item('box',0x582e2a,u,2.34,z-.4,1.41,.11,.08)
        item('box',0x582e2a,u,2.34,z-.4,.11,2.01,.08)
        item('box',ice,u,1.35,z-.35,1.74,.19,.4)
      }
      for(let i=0;i<13;i++)item('orb',i%3?amber:0xff4b37,x+sign*i*w*.044,7.23-i*.296,s-w*.41,.121)
    }
    item('box',0x421f20,x,1.51,z-.22,1.79,3.05,.44)
    item('window',0xffe6a1,x,2.23,z-.47,1.34,.83,.11)
    item('box',0x633948,x+w*.25,6.53,s,1.02,3.1,1.12)
    item('box',ice,x+w*.25,8.12,s,1.29,.29,1.43)
    item('topper',amber,x,5.34,z-.29,.86)
  }
  for(const sign of [-1,1]){
    lodge(22*sign,674,13.4);lodge(39*sign,653,13)
    for(let k=0;k<13;k++)tree(sign*(9+k*2.84),686+rand()*12,9+rand()*9)
    for(let i=0;i<7;i++){
      const s=613+i*8,x=sign*(17.8+cos(i*.9)*1.76)
      lantern(x,s,0)
      if(i<6){
        const next=sign*(17.8+cos((i+1)*.9)*1.76)
        for(let j=1;j<=16;j++){
          const f=j/17
          item('orb',j%3?amber:0xff3d34,lerp(x,next,f),2.65-.82*sin(f*PI),s+f*8,.087)
        }
      }
    }
  }
  tree(0,680,16)
  for(let i=0;i<218;i++){
    const y=i/218,a=y*52,r=3.82*(1-y)+.19
    item('orb',[amber,0xff293a,0x50ffc3,ice][i%4],r*sin(a),1.2+14.7*y,680+r*cos(a),.128)
  }
  item('topper',amber,0,16.9,680,1.47)
  // Wax lanterns in the snow frame the high overhead shot.
  for(let i=0;i<48;i++){
    const a=TAU*i/48,x=10*sin(a),s=646+11*cos(a)
    if(s<642&&abs(x)<4.8)continue
    item('box',red,x,.18,s,.33,.41,.33)
    item('window',amber,x,.5,s,.3,.28,.3)
    item('box',brass,x,.66,s,.41,.08,.41)
  }
  finish(651)
  return s=>{
    for(const {group,mid} of layers){
      group.visible=mid===330||(s<mid+100&&s>mid-450)
      if(group.visible)for(const o of group.children)o.castShadow=o.receiveShadow&&abs(s-mid)<115
    }
  }
}

function markers(root,q){
  const pine=spruce(false),boulder=new T.DodecahedronGeometry(1,0),light=new T.OctahedronGeometry()
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const stone=new T.MeshLambertMaterial({color:0x465373,flatShading:true}),snow=new T.MeshLambertMaterial({color:ice})
  const warm=new T.MeshBasicMaterial({color:new T.Color(amber).multiplyScalar(3)})
  const scarlet=new T.MeshBasicMaterial({color:new T.Color(0xff2121).multiplyScalar(2)})
  const mint=new T.MeshBasicMaterial({color:new T.Color(0x59ffdd).multiplyScalar(2)})
  const hoop=new T.TorusGeometry(1.43,.052,6,36),goldStar=starGeometry()
  const gold=new T.MeshStandardMaterial({color:0xffed77,metalness:.28,roughness:.27,emissive:0xff980e,emissiveIntensity:1.55})
  function mesh(parent,g,m,x=0,y=0,z=0,w=1,h=w,d=w){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d)
    o.castShadow=o.receiveShadow=m.isMeshLambertMaterial===true;parent.add(o);return o
  }
  const obstacles=q.obstacles.map(o=>{
    const group=new T.Group()
    const tree=o.kind==='pine'
    group.position.set(o.x,surface(o.x,o.s),-o.s)
    if(tree){
      mesh(group,pine,leaves,0,-.14,0,7.36,8,7.36)
      mesh(group,boulder,stone,0,.4,0,.28,.7,.28)
    }else{
      mesh(group,boulder,stone,0,.9,0,1.76,1.46,1.85)
      mesh(group,boulder,snow,0,1.78,0,1.64,.78,1.71)
    }
    const y=tree?3.8:1.28,z=tree?1.32:1.72
    for(const sign of [-1,1])mesh(group,light,scarlet,0,y,z,.91,.19,.19).rotation.z=sign*.77
    return {group,tree,age:0}
  })
  const gates=q.gates.map(g=>{
    const group=new T.Group()
    group.position.set(g.x,g.y,-g.s)
    const star=mesh(group,goldStar,gold),rim=mesh(group,hoop,g.air?mint:warm)
    for(let i=0;i<5;i++){
      const a=i/5*TAU
      mesh(rim,light,warm,1.43*sin(a),1.43*cos(a),0,.136)
    }
    return {group,star,rim}
  })
  // Keep the pickup rings and warning markers down to one draw per finish.
  // Trees in front of the follow camera fade to dots as the player passes.
  for(const mat of [stone,leaves,snow,scarlet]){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float depthPass=smoothstep(2.,8.,1./gl_FragCoord.w);
        if(depthPass<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))>=depthPass)discard;`)
    }
  }
  const bucket=new Map()
  function copy(m){
    const target=m.userData.batch
    if(target)target.setMatrixAt(target.count++,m.matrixWorld)
  }
  const pieces=obstacles.concat(gates)
  for(const o of pieces){
    o.group.traverse(m=>{
      if(!m.isMesh)return
      const key=m.material.id+'/'+m.geometry.id
      if(!bucket.has(key))bucket.set(key,[])
      bucket.get(key).push(m)
    })
  }
  const batches=[]
  for(const list of bucket.values()){
    const source=list[0]
    const mesh=new T.InstancedMesh(source.geometry,source.material,list.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=source.receiveShadow
    mesh.name='Slalom'
    root.add(mesh);batches.push(mesh)
    for(const src of list)src.userData.batch=mesh
  }
  return (q,t,dt,reset)=>{
    for(let i=0;i<obstacles.length;i++){
      const a=obstacles[i],o=q.obstacles[i]
      const f=abs(q.s-o.s)
      a.group.visible=f<397&&o.s>q.s-18
      a.age=o.hit&&!reset?a.age+dt:0
      a.group.rotation.z=a.tree?sin(a.age*13)*exp(-a.age*2.7)*.5:0
    }
    for(let i=0;i<gates.length;i++){
      const a=gates[i],g=q.gates[i]
      a.group.visible=!g.taken&&!g.missed&&g.s-q.s<408
      a.star.rotation.set(.16*sin(t*3+i),.64*sin(t*2.18+i),.15*cos(t*3+i))
      a.rim.rotation.z=t*.86+i
      a.group.scale.setScalar(1+.068*cos(4.5*t+i))
    }
    for(const mesh of batches)mesh.count=0
    for(const piece of pieces){
      if(!piece.group.visible)continue
      piece.group.updateMatrixWorld(true)
      piece.group.traverse(copy)
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}

function drifts(root,noise){
  const rand=random(321),cap=mobile?168:320
  const puffs=Array.from({length:cap},()=>({life:0}))
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const vec=()=>new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  const centers=vec(),attrs=vec()
  geo.setAttribute('puff',centers);geo.setAttribute('attrs',attrs);geo.instanceCount=0
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{field:{value:noise}},
    vertexShader:`
    attribute vec4 puff,attrs;
    varying vec2 uv0;
    varying vec4 v;
    void main(){
      vec4 mv=modelViewMatrix*vec4(puff.xyz,1.);
      float sn=sin(attrs.x),cs=cos(attrs.x);
      mv.xy+=mat2(cs,sn,-sn,cs)*position.xy*puff.w;
      uv0=position.xy;v=attrs;v.z*=smoothstep(1.7,4.1,-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    uniform sampler2D field;
    varying vec2 uv0;
    varying vec4 v;
    void main(){
      float r=dot(uv0,uv0);
      float a=texture2D(field,uv0*.038+v.y).r;
      float b=texture2D(field,uv0*.133-v.y).r;
      float opacity=max(0.,1.-r+.49*(a-.5)+.22*(b-.5));
      float shape=1.-smoothstep(.72,1.,r);
      vec3 color=mix(vec3(.32,.54,.88),vec3(.95,1.,1.22),clamp(.42*a+.26*b+.31+.28*uv0.y,0.,1.));
      if(v.w>.5)color+=vec3(.8);
      gl_FragColor=vec4(color,shape*opacity*v.z);
      #include <colorspace_fragment>
    }`})
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.name='Champagne snow';root.add(mesh)
  let buffer=0,cursor=0,prevLand=0,prevHit=0
  function toss(q,side,burst){
    const a=puffs[cursor++%cap]
    a.ice=rand()<.52
    a.x=q.x+side*(.8+rand()*.28)
    a.y=q.y+.12+rand()*.27
    a.s=q.s-1.6+rand()*2.9
    a.vx=q.vx*.48+side*(1.9+rand()*4)*(1+burst*.8)
    a.vy=q.vy*.42+rand()*(3.25+burst*4)+.57
    a.vs=q.speed*(.34+rand()*.38)
    a.seed=rand();a.size=a.ice?.02+rand()*.106:.36+rand()*.49
    a.life=a.span=a.ice?.27+rand()*.5:.31+rand()*.35
  }
  return (q,t,dt,reset)=>{
    if(reset){
      buffer=prevLand=prevHit=0
      for(const a of puffs)a.life=0
    }
    if(q.phase==='push'&&q.phaseTime>0){
      buffer+=dt*(mobile?60:108)*(q.drive*2.9+(q.phaseTime<.14?9:0))
      while(buffer>=1){
        buffer--
        const side=cursor%2?-1:1
        toss(q,side,1)
        const a=puffs[(cursor-1)%cap]
        a.x=q.x+side*.96;a.s=q.s+.44-q.drive*.32
        a.vs=-1.9-rand()*3
        a.vy=(q.phaseTime<.14?5.4:1.75)+rand()*2.2
        a.vx*=.43
      }
    }
    const hit=q.hit>prevHit+.3,land=q.landing>prevLand+.35
    if(land||hit)for(let k=0;k<cap*.42;k++)toss(q,k%2?-1:1,1)
    prevLand=q.landing;prevHit=q.hit
    if(!q.air&&q.speed>1){
      buffer+=dt*(mobile?6.6:12)*(q.speed+.34*abs(q.vx))
      while(buffer>=1){buffer--;toss(q,cursor%2?-1:1,0)}
    }
    let count=0
    for(const a of puffs){
      a.life-=dt
      if(a.life<=0)continue
      const k=1-a.life/a.span
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.s+=a.vs*dt;a.vy-=dt*(a.ice?12:5.7)
      centers.setXYZW(count,a.x,a.y,-a.s,a.size*(a.ice?1:.64+k*1.72))
      attrs.setXYZW(count++,a.seed*TAU+k*1.22,a.seed,(1-k*k)*(a.ice?.9:.47),+a.ice)
    }
    centers.needsUpdate=attrs.needsUpdate=true
    geo.instanceCount=count;mesh.visible=!!count
  }
}

export function makeSlope(scene){
  const root=new T.Group();root.name='Puderpasset';scene.add(root)
  const rand=random(707)
  const noise=new T.DataTexture(Uint8Array.from({length:128*128},()=>rand()*255),128,128,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.minFilter=T.LinearMipmapLinearFilter;noise.magFilter=T.LinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true
  const clock={value:0},snow=powder(root,noise,clock),scenery=surroundings(root),drift=drifts(root,noise)
  pennants(root,clock)
  let state,last=0,course
  return {root,update(q,t,dt){
    const reset=q!==state||last>q.s
    state=q;last=q.s;clock.value=t
    if(!course)course=markers(root,q)
    snow.update(q,reset);scenery(q.s);course(q,t,dt,reset);drift(q,t,dt,reset)
  },dispose(){
    const assets=new Set([noise,snow.marks])
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      if(o.geometry)assets.add(o.geometry)
      if(o.material)assets.add(o.material)
    })
    for(const item of assets)item.dispose()
    root.removeFromParent();root.clear()
  }}
}
