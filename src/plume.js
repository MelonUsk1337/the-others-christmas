import * as T from 'three'
import {powderDepth} from './powder.js'

const {min,max,sin,cos,abs,sqrt,exp,PI}=Math
const TAU=2*PI,clip=x=>min(1,max(0,x)),mix=(a,b,f)=>a+(b-a)*f
const smooth=T.MathUtils.smoothstep
function sequence(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// A tileable density field, generated once. Low frequencies soften the lobes,
// while the extra octaves break the surface up into dry, granular powder.
function densityMap(){
  const random=sequence(112),size=128,bytes=new Uint8Array(size*size)
  const field=new Float32Array(bytes.length)
  for(const n of [4,8,16,32,64,128]){
    const values=Float32Array.from({length:n*n},random)
    const v=(x,y)=>values[(x%n)+(y%n)*n]
    for(let i=0;i<field.length;i++){
      const u=(i%size)*n/size,w=Math.floor(i/size)*n/size
      const x=Math.floor(u),y=Math.floor(w),f=smooth(u-x,0,1),g=smooth(w-y,0,1)
      field[i]+=(mix(mix(v(x,y),v(x+1,y),f),mix(v(x,y+1),v(x+1,y+1),f),g)-.5)*(.84*(4/n)**.58)
    }
  }
  for(let i=0;i<field.length;i++)bytes[i]=Math.round(255*clip(.5+field[i]))
  const tex=new T.DataTexture(bytes,size,size,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

const volumeVertex=`
  attribute vec4 centre;
  attribute vec4 motion;
  uniform sampler2D density;
  varying vec2 uvSnow;
  varying vec3 normalView,eyeRay;
  varying vec4 air;
  void main(){
    float c=cos(motion.x),s=sin(motion.x);
    vec3 n=position;
    n.xy=mat2(c,s,-s,c)*n.xy;
    vec2 sampleAt=position.xy*.32+position.z*vec2(.17,.089)+motion.y;
    float puff=texture2D(density,sampleAt).r;
    float bulge=.71+.36*puff+.09*sin(position.z*9.+motion.y*19.);
    vec3 extent=vec3(1.11,.82,1.31);
    vec3 w=centre.xyz+n*extent*bulge*centre.w;
    vec4 eye=modelViewMatrix*vec4(w,1.);
    normalView=normalMatrix*(n/extent);
    eyeRay=-eye.xyz;
    uvSnow=sampleAt+vec2(.021,.071)*motion.z;
    air=vec4(n.y*.58+n.x*.26+n.z*.33,motion.w,motion.z,
      smoothstep(.015,.23,w.y)*smoothstep(1.1,2.7,-eye.z));
    gl_Position=projectionMatrix*eye;
  }`
const volumeFragment=`
  uniform sampler2D density;
  varying vec2 uvSnow;
  varying vec3 normalView,eyeRay;
  varying vec4 air;
  void main(){
    vec3 n=normalize(normalView);
    float field=texture2D(density,uvSnow).r;
    float flakes=texture2D(density,2.74*uvSnow-air.z*.073).r;
    float curled=.72*field+.28*flakes;
    float edge=smoothstep(-.08,.84,dot(n,normalize(eyeRay))+.36*(curled-.5));
    float opacity=air.y*air.w*edge*(.23+1.12*curled);
    float sun=clamp(.48+.57*air.x+.41*(curled-.5),0.,1.);
    vec3 colour=mix(vec3(.30,.48,.73),vec3(.86,.95,1.13),sun);
    colour+=vec3(.22,.19,.12)*smoothstep(.72,.93,flakes);
    gl_FragColor=vec4(colour,min(.85,opacity));
    #include <colorspace_fragment>
  }`

// Coarser snow travels farther than the entrained dust. These are tumbling
// facets, with narrow highlights that move with both the camera and the chip.
const chipVertex=`
  attribute vec4 centre;
  attribute vec4 motion;
  varying vec4 tint;
  void main(){
    float a=motion.x,b=motion.y+a*.73;
    mat3 r=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.)*
           mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
    vec3 w=centre.xyz+r*(position*vec3(1.23,.73,1.)*centre.w);
    vec4 eye=modelViewMatrix*vec4(w,1.);
    vec3 n=normalize(r*normal);
    vec3 light=vec3(.501,.781,.371);
    vec3 h=normalize(light+normalize(cameraPosition-w));
    float glint=pow(max(0.,dot(n,h)),15.);
    float sun=.5+.5*dot(n,light);
    tint=vec4(mix(vec3(.41,.64,.92),vec3(1.,1.08,1.19),sun)+glint*2.9,
      motion.w*smoothstep(1.4,2.8,-eye.z));
    gl_Position=projectionMatrix*eye;
  }`
const chipFragment=`
  varying vec4 tint;
  void main(){
    gl_FragColor=tint;
    #include <colorspace_fragment>
  }`

function layer(root,name,primitive,count,uniforms,vertexShader,fragmentShader,order,blending=T.NormalBlending){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',primitive.attributes.position)
  g.setAttribute('normal',primitive.attributes.normal)
  g.setIndex(primitive.index)
  const centre=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage)
  const motion=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('centre',centre);g.setAttribute('motion',motion)
  g.instanceCount=0
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    transparent:true,depthWrite:false,toneMapped:false,blending})
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.name=name;mesh.renderOrder=order
  root.add(mesh)
  function packet(i,x,y,z,size,angle,seed,age,alpha){
    centre.setXYZW(i,x,y,z,size)
    motion.setXYZW(i,angle,seed,age,alpha)
  }
  function finish(total){
    g.instanceCount=total;mesh.visible=total>0
    if(total){
      for(const a of [centre,motion]){
        a.clearUpdateRanges();a.addUpdateRange(0,total*4);a.needsUpdate=true
      }
    }
  }
  return {packet,finish}
}

// A small glint with the same trajectory as its parent crystal.
const sparkleVertex=`
  attribute vec4 centre;
  attribute vec4 motion;
  varying vec2 q;
  varying float power;
  void main(){
    vec4 eye=modelViewMatrix*vec4(centre.xyz,1.);
    float s=sin(motion.x),c=cos(motion.x);
    q=position.xy*2.;
    eye.xy+=mat2(c,s,-s,c)*q*centre.w;
    gl_Position=projectionMatrix*eye;
    power=motion.w*smoothstep(1.84,3.,-eye.z);
  }`
const sparkleFragment=`
  varying vec2 q;
  varying float power;
  void main(){
    vec2 uv=abs(q);
    float r=dot(uv,uv);
    float star=exp(-32.*r)+exp(-24.*min(uv.x,uv.y)-3.4*r);
    gl_FragColor=vec4(1.71,2.14,2.60,.66*power*star);
    #include <colorspace_fragment>
  }`

function particles(capacity){
  return Array.from({length:capacity},()=>({
    life:0,born:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,drag:0,
    radius:0,spin:0,seed:0,opacity:0
  }))
}

export function makePlume(scene){
  const root=new T.Group()
  root.name='Lapland • deep powder';root.visible=false;scene.add(root)
  const map=densityMap(),uniforms={density:{value:map}}
  const rolls=particles(360),chips=particles(1536),maxLights=112
  const clouds=layer(root,'Rolling powder',new T.IcosahedronGeometry(1,2),rolls.length,
    uniforms,volumeVertex,volumeFragment,1)
  const flecks=layer(root,'Airborne snow',new T.OctahedronGeometry(1),chips.length,
    {},chipVertex,chipFragment,2)
  const stars=layer(root,'Glints',new T.PlaneGeometry(1,1),maxLights,
    {},sparkleVertex,sparkleFragment,3,T.AdditiveBlending)

  const random=sequence(1602),foot=new T.Vector3(),hooves=[]
  let rig=null,rollId=0,chipId=0,elapsed=0,remaining=0,stroke=0
  let lastS=-1,lastX=0,lastYaw=0,lastSpeed=0,lastVx=0
  function reset(){
    for(const a of rolls)a.life=0
    for(const a of chips)a.life=0
    for(const h of hooves)h.planted=false
    remaining=0;stroke=0
    clouds.finish(0);flecks.finish(0);stars.finish(0)
    root.visible=false
  }

  // At bow, stern and hooves the collision imparts different forward, lateral
  // and vertical impulses. The outside bank throws more snow in a skid.
  function spray(x,z,side,yaw,speed,vx,kind,born){
    const depth=powderDepth(-z)
    const strength=clip(speed/2.5)*(.23+.77*sqrt(depth/1.145))*smooth(z,-135,-131)
    if(strength<.012)return
    const hoof=kind===2,bow=kind===0
    const ca=cos(yaw),sa=sin(yaw)
    const slip=ca*vx+sa*speed
    const load=1+side*max(-.39,min(.39,.052*vx+.069*slip))
    const y=.069+depth*(hoof?.239:bow?.848:.573)
    const kick=clip(speed/7)
    const out=(hoof?.64+.084*speed:bow?1.37+.224*speed:1.04+.163*speed)*load
    const up=(hoof?1.2+.102*speed:bow?1.85+.149*speed:1.14+.112*speed)*sqrt(load)
    const extent=(hoof?.219:bow?.498:.373)*(.59+.41*kick)*(.56+.44*strength)
    const count=1+(bow&&random()<.45?1:0)
    const grains=1+Math.floor((hoof?4:bow?5:3)*strength*load*random())
    for(let i=0;i<count+grains;i++){
      const cloud=i<count
      const a=cloud?rolls[rollId++%rolls.length]:chips[chipId++%chips.length]
      const d=random(),r=random(),sideways=side*out*(.63+random()*.83)
      const momentum=(hoof?.034:bow?.268:.162)+random()*(hoof?.161:.405)
      const spread=hoof?.085:.148
      a.born=born
      a.x=x+spread*(random()-.5)
      a.y=y+.083*random()
      a.z=z+spread*(random()-.5)
      a.vx=vx*momentum+ca*sideways
      a.vz=-speed*momentum-sa*sideways+(hoof?2.16*random():random()-.5)
      a.vy=up*(cloud?.74+.71*r:.64+1.06*r)*(.58+.42*kick)
      a.drag=cloud?3.37+1.32*d:1.14+1.45*d
      a.radius=cloud?extent*(.65+.65*random()):(.014+.052*r*r)*(.6+.54*strength)
      a.spin=(cloud?-side:(d<.5?-1:1))*(cloud?2.35+random()*3.43:7+random()*22)
      a.seed=random()
      a.life=cloud?(hoof?.355:bow?.535:.651)+.258*d:.45+.57*d
      a.opacity=(cloud?(hoof?.46:bow?.61:.454):.94)*strength
    }
  }

  function contacts(p){
    // Use the animated joints, including changes in stance as the team speeds
    // up. A planted hoof emits only once until it actually clears the track.
    if(!rig||!rig.parent){
      hooves.length=0
      rig=scene.getObjectByName('Midwinter Express')
      if(!rig)return
      rig.traverse(o=>{if(o.name==='Cloven hoof')hooves.push({node:o,planted:false})})
    }
    rig.updateWorldMatrix(true,true)
    const yaw=p.yaw||0,ca=cos(yaw),sa=sin(yaw)
    for(const h of hooves){
      foot.set(0,-.112,-.027).applyMatrix4(h.node.matrixWorld)
      const rise=foot.y-(p.y||0)
      if(rise>.143)h.planted=false
      if(rise>.087||h.planted)continue
      h.planted=true
      const localX=(foot.x-p.x)*ca-(foot.z+p.s)*sa
      spray(foot.x,foot.z,localX<0?-1:1,yaw,p.speed,p.vx||0,2,elapsed)
    }
  }

  // Advance a pair of distance-based emitters through the actual trajectory
  // between the last two frames. This avoids clumps at low frame rates and
  // prevents the wake from following the chassis sideways after a turn.
  function runners(p,dt,distance){
    const step=.285
    let at=step-remaining
    while(at<=distance) {
      const f=at/distance
      const yaw=mix(lastYaw,p.yaw||0,f),ca=cos(yaw),sa=sin(yaw)
      const x=mix(lastX,p.x,f),z=-mix(lastS,p.s,f)
      const speed=mix(lastSpeed,p.speed,f),vx=mix(lastVx,p.vx||0,f)
      const born=elapsed-(1-f)*dt,width=.88+.329*clip(powderDepth(-z))
      for(let side=-1;side<=1;side+=2){
        const edge=side*(width+.037*sin(stroke*1.03+side))
        spray(x+edge*ca-1.656*sa,z-edge*sa-1.656*ca,side,yaw,speed,vx,0,born)
        if(stroke%2===0)
          spray(x+edge*.881*ca+1.54*sa,z-edge*.881*sa+1.54*ca,side,yaw,speed,vx,1,born)
      }
      at+=step;stroke++
    }
    remaining=step-(at-distance)
  }

  function draw(pool,batch,cloud,time){
    let n=0,lights=0
    for(const a of pool){
      if(a.life===0)continue
      const age=elapsed-a.born,k=age/a.life
      if(k>=1){a.life=0;continue}
      // Closed-form linear drag plus gravity. Small grains settle quickly,
      // while the larger roll entrains air and curls before it collapses.
      const distance=-Math.expm1(-a.drag*age)/a.drag
      const drop=9.81*(age-distance)/a.drag
      const angle=a.spin*age+TAU*a.seed
      const x=a.x+a.vx*distance
      const y=a.y+a.vy*distance-drop
      const z=a.z+a.vz*distance
      if(y<(cloud?-a.radius:.01)){a.life=0;continue}
      const alpha=a.opacity*(1-smooth(k,cloud?.28:.49,1))
      const size=a.radius*(cloud?.52+1.31*(1-exp(-5.2*age)):1-k*k*.72)
      batch.packet(n++,x,y,z,size,angle,a.seed,k,alpha)
      if(!cloud&&a.seed>.73&&lights<maxLights){
        const light=sin(21*time+a.seed*204.33)
        if(light>.78)stars.packet(lights++,x,y,z,size*3.23,.25*angle,0,k,
          alpha*smooth(light,.78,1))
      }
    }
    batch.finish(n)
    if(!cloud)stars.finish(lights)
    return n
  }

  function update(p,t=elapsed,dt=0,preview=false){
    dt=min(.25,max(0,dt||0))
    const distance=Math.hypot(p.s-lastS,p.x-lastX)
    const jump=lastS<0||p.s<lastS-.15||distance>max(6,dt*62)
    const idle=preview||p.s>196||p.s<0
    if(jump||(idle&&root.visible))reset()
    if(!idle){
      elapsed+=dt
      if(dt>0&&p.s<135&&p.speed>.075&&(p.air||0)<.16&&(p.y||0)<.33){
        if(!jump&&distance>.0001)runners(p,dt,distance)
        contacts(p)
      }
      if(root.visible||p.s<135){
        const count=draw(rolls,clouds,true,t)+draw(chips,flecks,false,t)
        root.visible=count>0
      }
    }
    lastS=p.s;lastX=p.x;lastYaw=p.yaw||0;lastSpeed=p.speed||0;lastVx=p.vx||0
  }
  function dispose(){
    root.removeFromParent()
    for(const o of root.children){o.geometry.dispose();o.material.dispose()}
    map.dispose()
    hooves.length=0;rig=null
  }
  return {root,update,dispose}
}
