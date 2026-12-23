import {flotilla} from './coastal.js'
import * as THREE from 'three'

const {sin,cos,abs,min,max,exp,PI}=Math, TAU=2*PI
const smooth=THREE.MathUtils.smoothstep
const fract=a=>a-Math.floor(a)
function sequence(seed){
  let x=seed>>>0
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}
function sculpt(){
  const p=[],tint=[],flex=[],c=new THREE.Color()
  function tri(a,b,d,color,k=1){
    c.set(color).multiplyScalar(k)
    for(const v of [a,b,d]){
      p.push(v[0],v[1],v[2]);tint.push(c.r,c.g,c.b);flex.push(v[3]||0)
    }
  }
  function quad(a,b,d,e,color,k=1){tri(a,b,d,color,k);tri(a,d,e,color,k)}
  function geo(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3))
    g.setAttribute('flex',new THREE.Float32BufferAttribute(flex,1))
    g.computeVertexNormals();return g
  }
  return {tri,quad,geo}
}
const polar=(a,r,h,x=0,z=0)=>[x+cos(a)*r,h,z+sin(a)*r]
const bend=q=>.092*q+.051*sin(q*PI)
const palmTop=.786

// Local +X leans towards the lagoon. Curved trunks, growth rings, coconuts,
// rachises and individual split leaflets are part of the same instanced mesh.
function palmGeometry(r){
  const {tri,quad,geo}=sculpt()
  for(let k=0;k<12;k++){
    const ring=(j,a)=>polar(a,.0215-.00084*j,palmTop*j/12,bend(j/12))
    for(let i=0;i<6;i++){
      const a=i*TAU/6,b=a+TAU/6
      quad(ring(k,a),ring(k,b),ring(k+1,b),ring(k+1,a),k%2?0xa36947:0xb88654,.85+.25*r())
    }
  }
  for(let i=0;i<5;i++){
    const a=TAU*i/5,x=.093+cos(a)*.024,z=sin(a)*.024
    for(let j=0;j<5;j++){
      const u=j*TAU/5,p=polar(u,.019,.763,x,z),q=polar(u+TAU/5,.019,.763,x,z)
      tri([x,.787,z],p,q,0xaf892e)
      tri([x,.738,z],q,p,0x80592e)
    }
  }
  const shades=[0x86b82b,0x42993b,0x95c142,0x21833f,0x3f9933,0x589923]
  for(let i=0;i<13;i++){
    const a=i*2.39996,u=cos(a),v=sin(a),ext=.275+.101*r()
    const sag=[.25,.134,.074,-.012][i%4],peak=.61+r()*.26
    const base=shades[i%shades.length]
    function leaf(t,off=0,drop=0){
      const x=.092+u*ext*t-v*off,z=v*ext*t+u*off
      return [x,palmTop+peak*t*(1-t)-sag*t-drop,z,t]
    }
    for(let j=0;j<9;j++){
      const f=j/9,g=f+.111
      const w=.063*(.26+.74*sin((f+.053)*PI))*(.81+.24*r())
      const tip=.061+.031*r()
      for(const d of [-1,1]){
        const a0=leaf(f),a1=leaf(g),b0=leaf(f+tip,d*w,w*.8)
        const b1=leaf(g+tip-.024,d*w*.88,w*.93)
        quad(a0,b0,b1,a1,base,.73+r()*.36+.09*d)
      }
      if(j%2===0)quad(leaf(f,-.003),leaf(f,.003),leaf(g,.003),leaf(g,-.003),0x92ad47)
    }
  }
  return geo()
}

// A curved, folded blade so flutter changes both its silhouette and light.
function bladeGeometry(){
  const {tri,geo}=sculpt()
  const a=[-.54,.01,0],b=[-.14,.13,0],c=[.54,-.055,0]
  for(const d of [-1,1]){
    const u=[-.19,.024,d*.2],v=[.19,-.01,d*.175]
    tri(a,u,b,0xe9f9cb);tri(u,v,b,d<0?0xc0e499:0xf2f9c4);tri(b,v,c,0xddf1bd)
  }
  return geo()
}

// Scatter clumps: broad plantain leaves, small red heliconia, curling ferns,
// taller grass. Their vertex flex weights leave the roots fixed to the sand.
export function understoryGeometry(r){
  const {tri,quad,geo}=sculpt()
  const palette=[0x1b7b47,0x6ab22d,0x9aaa26,0x398635,0x4d9d3e]
  for(let j=0;j<13;j++){
    const a=j*2.39996,u=cos(a),v=sin(a),ext=.24+.29*r(),h=.4+r()*.53
    function leaf(t,w=0){
      const q=ext*t,side=sin(t*PI)*w*.12
      return [u*q-v*side,h*(1.68*t-1.11*t*t)-.7*abs(side),v*q+u*side,t]
    }
    for(const d of [-1,1]){
      const mid=leaf(.45),edge=leaf(.52,d)
      tri(leaf(0),edge,mid,palette[j%5],.52+.22*r())
      tri(mid,edge,leaf(1),palette[j%5],.91+.14*r())
    }
  }
  for(let i=0;i<18;i++){
    const a=i*2.39996,r0=.15+.22*r(),h=.21+.28*r()
    const tip=polar(a,.48,h);tip.push(1)
    tri(polar(a-.086,r0,0),tip,polar(a+.086,r0,0),i%2?0x82aa2c:0x9ebd3d)
  }
  for(let n=0;n<3;n++){
    const x=(n-1)*.177,h=.61+r()*.37,z=.09*sin(n*3)
    quad([x-.012,0,z],[x+.012,0,z],[x+.017,h,z,1],[x-.017,h,z,1],0x277334)
    for(let k=0;k<4;k++){
      const u=k%2?1:-1,y=h-.075*k
      tri([x,y-.061,z,1],[x+.12*u,y+.048,z+.031,1],[x,y+.018,z,1],k===0?0xffbe29:0xff4631)
    }
  }
  // Folded hibiscus petals with long golden stamens above the ferns.
  for(let n=0;n<3;n++){
    const x=(n-1)*.177,h=.61+.22*cos(n*4),z=.09*sin(n*3)
    const center=[x,h,z,1]
    quad([x-.014,0,z],[x+.014,0,z],[x+.015,h,z,1],[x-.015,h,z,1],0x246321)
    for(let i=0;i<5;i++){
      const pt=(a,d,y)=>[x+d*cos(a),h+y-.075*sin(a),z+d*sin(a),1]
      const a=i*TAU/5+n
      quad(center,pt(a-.57,.133,.046),pt(a,.19,.075),pt(a+.57,.134,.043),n?0xff2983:0xff781c)
    }
    tri([x-.028,h,z,1],[x+.028,h,z,1],[x+.021,h+.17,z+.094,1],0xffe449)
  }
  return geo()
}

// One parametric surface is shared by the cliff mesh and the trees rooted
// on it. It keeps whole forests attached to the irregular volcanic slopes.
function hillside(a,u){
  const radius=(1.03-.94*u)*(.89+.054*sin(3*a+.26)+.056*sin(5*a+2*u)+.033*cos(7*a+.5))
  const h=-.054+u*(1.042+.073*sin(4*a-1.6)+.041*sin(3*a+1.6))
  return polar(a,radius,h,.1*u,.07*u)
}
export function headlandGeometry(r){
  const {tri,quad,geo}=sculpt()
  const rings=[],n=19
  for(let j=0;j<6;j++){
    const ring=[]
    for(let i=0;i<n;i++){
      const a=TAU*i/n
      ring.push(hillside(a,j*.2))
    }
    rings.push(ring)
  }
  for(let j=0;j<5;j++)for(let i=0;i<n;i++){
    const k=(i+1)%n,a=rings[j],b=rings[j+1]
    const c=j===0?0x9e8154:j===1&&i%3?0x395e39:0x247042
    quad(a[i],b[i],b[k],a[k],c,.66+.44*r())
    if(j===4)tri(b[i],[.14,1.02,.08],b[k],0x489545,.61+.43*r())
  }
  return geo()
}

export function rainforestMaterial(field,rocks=false){
  const material=new THREE.MeshLambertMaterial({vertexColors:rocks,side:THREE.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.canopyNoise={value:field}
    shader.vertexShader='varying vec3 junglePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      junglePoint=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='varying vec3 junglePoint;uniform sampler2D canopyNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 jungleUV=(junglePoint.xz+vec2(.55,-.77)*junglePoint.y)/256.;
      float boughs=texture2D(canopyNoise,jungleUV*.53).r;
      float leaf=texture2D(canopyNoise,jungleUV*3.2).r;
      float stipple=texture2D(canopyNoise,jungleUV*9.47).r;
      float shade=.56*boughs+.27*leaf+.17*stipple;
      diffuseColor.rgb*=.31+1.63*shade;
      diffuseColor.rgb+=vec3(.135,.189,.014)*smoothstep(.59,.83,shade);
      diffuseColor.rgb+=vec3(.13,.21,.03)*pow(stipple,6.);
    `)
  }
  return material
}

export function shoreWidth(side,s){
  return 114+18*sin(s*.017*side+.8)+15*cos(s*.044)+8*sin(s*.076+.2)
}

// Nested masses of jungle on each headland, with some groups of trees
// rising above the crowns and other clumps stepping down into the surf.
export function plantHeadland(put,rand,x,s,rx,h,rz,density=1){
  put('headland',x,.04,-s,rx,h,rz,0xffffff)
  const colors=[0x246e3e,0x337c36,0x225d39,0x438831,0x66a237,0x398436,0x5c9739,0x187052]
  const n=Math.max(2,Math.round(4*density))
  for(let row=0;row<n;row++){
    const u=(row+.38)/n
    const count=Math.floor((18-12*u)*density)
    for(let j=0;j<count;j++){
      const a=TAU*(j+rand()*.3)/count+row*2.39
      const [ax,y,az]=hillside(a,u+.12*rand())
      const tx=x+ax*rx,tz=-s+az*rz
      const size=(.129+.162*rand())*Math.min(rx,rz)
      const height=size*(.81+.47*rand())
      const tone=colors[Math.floor(rand()*colors.length)]
      put('canopy',tx,y*h+.27*height,tz,size,height,size*1.14,tone,.14*rand(),TAU*rand())
      if((j+row)%3===0){
        put('canopy',tx+.58*size,y*h+.78*height,tz-.27*size,size*.68,height*.7,size*.73,0x559933,0,TAU*rand())
      }
    }
  }
}

function windShader(shader,clock,storm){
  shader.uniforms.coastTime=clock;shader.uniforms.coastStorm=storm
  shader.vertexShader='uniform float coastTime,coastStorm; attribute float flex; attribute vec4 wake;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=wake.w+coastTime*1.95;
    float bendWeight=clamp(position.y/.786,0.,1.);
    bendWeight=bendWeight*bendWeight*(3.-2.*bendWeight);
    float breeze=(.008+.019*coastStorm)*sin(phase);
    transformed.xz+=(wake.xy+breeze*vec2(.65,.39))*max(bendWeight,flex*.89);
    float flutter=(.011+coastStorm*.022+wake.z)*
      sin(coastTime*7.7+phase*.4+9.*position.z+position.x*11.+flex*2.);
    transformed.y+=flex*flutter;
    transformed.z+=flex*flutter*.63;
  `)
}

export function makeTropics(root,seed){
  const rand=sequence(((Number(seed)||421)+419)>>>0)
  const clock={value:0},storm={value:0}
  const fleet=flotilla(root)
  const treeMax=132,leafMax=592
  const palmGeo=palmGeometry(rand),bladeGeo=bladeGeometry()
  const wake=new THREE.InstancedBufferAttribute(new Float32Array(treeMax*4),4).setUsage(THREE.DynamicDrawUsage)
  palmGeo.setAttribute('wake',wake)
  const palmMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
  palmMat.onBeforeCompile=depth.onBeforeCompile=shader=>windShader(shader,clock,storm)
  const palms=new THREE.InstancedMesh(palmGeo,palmMat,treeMax)
  palms.customDepthMaterial=depth
  palms.name='Coconut palms';palms.receiveShadow=palms.castShadow=true
  const bladeMat=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:0x7d9952,shininess:12})
  const leaves=new THREE.InstancedMesh(bladeGeo,bladeMat,leafMax)
  leaves.name='Falling leaves'
  for(const mesh of [palms,leaves]){
    mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled=false;root.add(mesh)
  }
  const trees=[],burstPool=Array.from({length:302},()=>({age:20}))
  const hues=[0x9ecc35,0x86bf41,0x479833,0xc3cf39,0x46a944,0xd1a43b,0x5ba935,0xc8bd53]
  const tmp=new THREE.Object3D(),color=new THREE.Color()
  let cursor=0,prevS=null
  function plant(x,s,h,w){
    const side=Math.sign(x),a=(side>0?PI:0)+(rand()-.5)*.49
    const c=cos(a),d=sin(a),phase=rand()*TAU
    trees.push({x,s,h,w,a,c,d,phase,side,age:10,force:0,
      tip:x+c*w*.305,top:h*(.677+.125*rand()),duration:2.13+.51*rand(),
      shade:.84+.3*rand(),rate:7.8+1.6*rand()})
  }
  function blade(x,y,s,size,id,roll,pitch,yaw){
    if(size<.005||leaves.count===leafMax)return
    tmp.position.set(x,y,-s);tmp.scale.set(size,size*.81,size*(.7+.38*fract(id*7.1)))
    tmp.rotation.set(pitch,yaw,roll,'YXZ');tmp.updateMatrix()
    leaves.setMatrixAt(leaves.count,tmp.matrix)
    leaves.setColorAt(leaves.count++,color.set(hues[Math.floor(fract(id)*hues.length)]))
  }
  function burst(tree,p,force){
    const radius=tree.w*.127
    const count=Math.floor(5+force*24)
    for(let i=0;i<count;i++){
      const b=burstPool[cursor++%burstPool.length],r=rand()
      b.age=0;b.life=2.18+1.25*rand();b.side=tree.side;b.r=r
      b.x=tree.tip+radius*(rand()-.5)
      b.y=tree.top+radius*(rand()-.5)
      b.s=tree.s+(rand()-.5)*radius*2.4
      b.size=.13+.22*rand()
      b.vx=(p.vx||0)*.32-tree.side*(5.2+9.4*force)*(.72+.56*rand())
      b.vy=(p.vy||0)*.24+(rand()-.33)*(6+force*6)
      b.speed=p.speed*(.44+.51*rand())*min(1,.53+force)
      b.spin=(4+10*rand())*(rand()>.5?1:-1)
      b.omega=(3.8+3.1*rand())*tree.side
      b.swirl=(.45+1.33*rand())*force
    }
  }
  const ambient=Array.from({length:175},()=>({
    z:rand()*131,phase:rand(),h:8+.1*rand()+11*rand(),rate:.08+.09*rand(),
    sign:rand()>.48?-1:1,span:12+rand()*39,size:.09+.19*rand(),spin:rand()*8-4
  }))
  function update(s,t,dt,weather,p){
    const step=min(.12,max(0,dt||0))
    fleet.update(s,t)
    clock.value=t;storm.value=weather
    if(prevS!==null&&(s<prevS-1||s>prevS+19)){
      for(const b of burstPool)b.age=20
      for(const tree of trees){tree.age=10;tree.force=0}
    }
    prevS=s
    palms.count=leaves.count=0
    const moving=p&&p.speed>6&&p.y<20&&step>0
    for(const tree of trees){
      const ds=tree.s-s
      if(ds>=289||ds< -47||palms.count>=treeMax)continue
      tree.age+=step
      if(moving&&ds<18.5&&ds>1&&tree.age>tree.duration){
        // The leading pair reaches a frond before the sleigh. Project the
        // heading along the actual traces, then weight by altitude and speed.
        const along=min(11.9,ds)
        const lateral=p.x-sin(p.yaw||0)*along
        const height=p.y+1.18+sin(p.pitch||0)*along
        const gap=abs(lateral-tree.tip)
        const strength=(1-smooth(gap,2.4,13.3))*(1-smooth(abs(height-tree.top),2.6,10.7))*
          (1-smooth(p.y,11.4,19.5))*(.17+.92*smooth(p.speed,6,46))
        if(strength>.052){
          tree.age=0;tree.force=strength
          burst(tree,p,strength)
        }
      }
      const i=palms.count++
      const age=tree.age, force=tree.force
      // Damped trunk rebound plus faster residual motion of the leaflets.
      const k=force*exp(-2.27*age)*sin(tree.rate*age)
      const dx=tree.side*.84*k,dz=-1.52*k
      wake.setXYZW(i,(tree.c*dx-tree.d*dz)/tree.w,(tree.d*dx+tree.c*dz)/tree.w,
        force*.172*exp(-2.81*age),tree.phase)
      const fade=1-smooth(ds,202,289)
      tmp.position.set(tree.x,0,-tree.s);tmp.rotation.set(0,tree.a,0)
      tmp.scale.set(tree.w*fade,tree.h*fade,tree.w*fade);tmp.updateMatrix()
      palms.setMatrixAt(i,tmp.matrix)
      palms.setColorAt(i,color.setScalar(tree.shade))
    }
    // Ambient leaves cross the route with a gust and settle under gravity.
    // The volume wraps beyond the near and far fade bands in world space.
    for(const a of ambient){
      const phase=fract(a.phase+t*a.rate)
      const d=fract((a.z-s+.37*t+18)/131)*131-18
      const u=t*2.34+a.phase*76
      const x=a.sign*(26-phase*a.span)+sin(u)*.55+weather*1.8*sin(u*.46)
      const y=a.h*(1-phase)+sin(u*1.6)*.18
      const fade=smooth(phase,0,.056)*(1-smooth(phase,.88,1))*(1-smooth(d,67,113))*smooth(d,-18,-10)
      blade(x,y,s+d,a.size*fade,a.phase,sin(u)*1.12,u*.36,a.spin*t+a.phase)
    }
    // Closed-form linear drag, gravity and a short-lived pair of counter-
    // rotating vortices. These stay in world space as the sleigh turns away.
    for(const b of burstPool){
      if(b.age>=b.life||b.age>=5)continue
      const age=b.age+=step
      const drift=(1-exp(-1.3*age))/1.3,stream=(1-exp(-.94*age))/.94
      const spin=b.omega*age,eddy=b.swirl*(1-exp(-5*age))*exp(-.87*age)
      const x=b.x+b.vx*drift+eddy*cos(spin)+.3*sin(7*age+b.r*16)
      const y=b.y+(b.vy+3.2)*drift-3.2*age+eddy*sin(spin)+.14*sin(9*age+b.r*74)
      const pos=b.s+b.speed*stream
      if(y<.08||pos<s-14){b.age=20;continue}
      const taper=smooth(age,0,.041)*(1-smooth(age,b.life*.77,b.life))*smooth(pos-s,-14,-9)
      blade(x,y,pos,b.size*taper,b.r,age*b.spin,b.r*TAU+spin,.7*spin)
    }
    wake.needsUpdate=true
    for(const mesh of [palms,leaves]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  function dispose(){
    for(const m of [palms,leaves]){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose()}
    fleet.dispose()
    depth.dispose();trees.length=0
  }
  return {plant,update,dispose}
}
