import * as T from 'three';

/* Snow, rain, twin sleigh wakes, embers, powder, delivery fireworks, lightning.
 * Every effect is batched. Weather follows a wrapping world grid, not the
 * camera orientation, so a sweeping camera actually moves through the snow. */
const {max,min,sin,cos,PI}=Math, TAU=2*PI;
const clamp=x=>max(0,min(1,x));
function randomSequence(seed){
  let x=seed;
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
}
function quads(){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);return g;
}
function attribute(g,name,width,count,instanced=false){
  const A=instanced?T.InstancedBufferAttribute:T.BufferAttribute;
  const a=new A(new Float32Array(count*width),width).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,a);return a;
}
function effect(group,name,g,uniforms,vertexShader,fragmentShader,additive,order){
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending,
    side:T.DoubleSide,toneMapped:false,forceSinglePass:true
  });
  const mesh=new T.Mesh(g,material);
  mesh.name=name;mesh.renderOrder=order;mesh.frustumCulled=false;
  group.add(mesh);
  return mesh;
}
// The crown of each impact and its expanding ripples share the same world
// position and clock. Camera motion just selects which tiles are rendered.
export const rainImpactGLSL=`
  const float dropSpacing=2.06;
  vec3 rainHit(vec2 cell,float time){
    vec3 hash3=fract(cell.xyx*vec3(.1031,.1030,.0973));
    hash3+=dot(hash3,hash3.yzx+33.33);
    vec3 seeds3=fract((hash3.xxy+hash3.yxx)*hash3.zyx);
    float phase=fract(time*(1.16+.48*seeds3.z)+19.71*seeds3.x);
    return vec3((cell+.244+.512*seeds3.xy)*dropSpacing,phase);
  }
`;
function rainCrowns(group){
  const g=quads(),cells=[];
  for(let x=-14;x<14;x++)for(let z=-49;z<1;z++)cells.push(x,z);
  g.setAttribute('tile',new T.InstancedBufferAttribute(new Float32Array(cells),2));
  g.instanceCount=cells.length/2;
  const u={clock:{value:0},gust:{value:0}};
  const m=effect(group,'Rain • street splashes',g,u,`
    ${rainImpactGLSL}
    attribute vec2 tile;
    uniform float clock,gust;
    varying vec2 uv0;
    varying vec4 tint;
    varying float age;
    void main(){
      vec2 cell=tile+vec2(0.,floor(cameraPosition.z/dropSpacing));
      vec3 impact=rainHit(cell,clock);
      vec3 p=vec3(impact.x,.025,impact.y);
      age=min(1.,impact.z*2.83);
      float depth=length(p-cameraPosition);
      float fade=1.-smoothstep(52.,94.,depth);
      float crown=4.*age*(1.-age);
      float size=(.26+.098*gust)*(.72+.3*fract(17.16*impact.x));
      vec2 corner=vec2(position.x,.5+.5*position.y);
      vec4 view=viewMatrix*vec4(p,1.);
      view.xy+=vec2(corner.x*(.27+age),corner.y*crown)*size;
      gl_Position=projectionMatrix*view;
      uv0=corner;
      vec3 hue=mix(vec3(.21,.89,1.),vec3(1.,.28,.6),.5+.5*cos(.17*impact.y+.33*impact.x));
      tint=vec4(mix(hue,vec3(.77,.85,1.),.41),fade*(1.-age)*(.78+.18*gust));
    }
  `,`
    varying vec2 uv0;
    varying vec4 tint;
    varying float age;
    void main(){
      float x=abs(uv0.x),y=uv0.y;
      float crown=exp(-19.*abs(x-(.25+.64*y)));
      float fleck=exp(-32.*abs(x-(.045+.31*y)))*smoothstep(.41,.69,y);
      float streaks=.53+.47*sin(27.*x+7.*y);
      float shade=(.73*crown*streaks+fleck+exp(-8.*y-x*3.))*(1.-.38*y);
      gl_FragColor=vec4(tint.rgb,tint.a*shade);
      #include <colorspace_fragment>
    }
  `,true,1);
  return (time,storm,camera)=>{
    u.clock.value=time;u.gust.value=storm;
    m.visible=camera.position.y<91;
  };
}

function precipitation(group,index,random){
  const wet=index===2||index===4, tropic=index===4;
  const g=quads(),maxCount=index===2?7200:wet?5800:10000;
  const seeds=new Float32Array(maxCount*4);
  for(let i=0;i<maxCount;i++){
    seeds[i*4]=random();seeds[i*4+1]=random();seeds[i*4+2]=random();
    seeds[i*4+3]=(i+.5)/maxCount;
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  const uniforms={time:{value:0},gust:{value:0},amount:{value:0},spark:{value:0},
    travel:{value:new T.Vector2()},velocity:{value:new T.Vector3()}};
  const m=effect(group,wet?'Monsoon':'Spindrift',g,uniforms,`
    #define WET ${wet?1:0}
    #define TOKYO ${index===2?1:0}
    attribute vec4 seed;
    uniform float time,gust,amount,spark;
    uniform vec2 travel;
    uniform vec3 velocity;
    varying vec2 uv0;
    varying vec4 tint;
    varying float detail;
    void main(){
      vec3 span=vec3(57.,36.,57.);
      float phi=seed.z*398.+seed.y*265.;
      float size=fract(179.67*seed.x+287.28*seed.y);
      float drift=.7+size*.46;
      float flutter=sin(phi+time*(.8+seed.x*.65));
      vec3 q=seed.xyz*span;
      q.x+=travel.x*drift;
      #if WET
        float rate=14.+size*7.;
        q.y-=rate*time;
        float radius=.011+size*.007;
      #else
        float rate=.53+size*.73;
        q.x+=flutter*(.38+.51*gust);
        q.z+=.77*cos(phi+time*.71);
        q.y+=.36*cos(phi+time*1.12)-rate*travel.y;
        float radius=.022+.063*size*size;
      #endif
      vec3 delta=mod(q-cameraPosition+span*.5,span)-span*.5;
      vec3 world=delta+cameraPosition;
      vec4 view=viewMatrix*vec4(world,1.);
      float depth=max(.001,-view.z);
      float edge=1.-smoothstep(.76,1.,max(max(abs(delta.x)/28.5,abs(delta.z)/28.5),abs(delta.y)/18.));
      float coverage=edge*smoothstep(1.35,4.7,depth)*smoothstep(.03,.46,world.y);
      float visibility=coverage*(1.-smoothstep(amount-.015,amount,seed.w));
      vec3 shift=velocity;
      #if WET
        shift.y-=rate;
      #else
        shift.y-=rate*(1.+2.9*gust);
        shift.x+=flutter;
      #endif
      vec3 eyeVelocity=mat3(viewMatrix)*shift;
      vec2 projected=eyeVelocity.xy+view.xy*(eyeVelocity.z/depth);
      float speed=length(projected);
      vec2 dir=speed>.001?projected/speed:vec2(0.,1.);
      vec2 across=vec2(dir.y,-dir.x);
      #if WET
        float halfLen=radius+min(.46,speed*(.008+.004*size));
        vec3 hue=mix(vec3(.32,.54,.93),vec3(.69,.87,1.),size);
        float alpha=(.15+.16*size+.086*gust);
        #if TOKYO
          float side=.5+.5*cos(.17*world.z+.33*world.x);
          vec3 neon=mix(vec3(.091,.81,1.),vec3(1.,.14,.47),side);
          hue=mix(hue,neon,.24+.46*smoothstep(3.,25.,abs(world.x)));
          alpha*=1.24;
          halfLen*=1.18;
        #endif
      #else
        float halfLen=radius+min(.175,speed*(.00085+.0024*gust));
        vec3 hue=mix(vec3(.58,.8,1.),vec3(1.,.992,.966),seed.x);
        float alpha=.46+.24*size+.15*gust+.092*flutter;
      #endif
      float limit=smoothstep(.8,2.4,depth);
      view.xy+=limit*(radius*position.x*across+halfLen*position.y*dir);
      gl_Position=projectionMatrix*view;
      uv0=position.xy;
      detail=sin(phi+time*.5);
      tint=vec4(hue+spark*.32,visibility*alpha);
    }
  `,`
    #define WET ${wet?1:0}
    varying vec2 uv0;
    varying vec4 tint;
    varying float detail;
    void main(){
      #if WET
        float mask=(1.-smoothstep(.08,.99,abs(uv0.x)))*(1.-smoothstep(.53,1.,abs(uv0.y)));
      #else
        float r=dot(uv0,uv0);
        float mask=mix(1.-smoothstep(.1,.77,r),exp(-3.8*r),.44+.4*detail);
      #endif
      gl_FragColor=vec4(tint.rgb,tint.a*mask);
      #include <colorspace_fragment>
    }
  `,false,5);
  g.instanceCount=0;
  let windX=0;
  return function weather(p,t,dt,storm,wind,flash){
    const u=uniforms;
    const squall=clamp(.19+1.48*(cos(.236*t+2.13)+.221*sin(.58*t)-.48));
    const density=tropic?max(storm,squall)*.98:
      wet?.61+.39*storm:(index===0?.254:.162)+(index===0?.746:.838)*storm;
    const breeze=wind*(wet?.71:.8)+.93*sin(t*.71)+storm*(wind>=0?1:-1)*3.1;
    g.instanceCount=min(maxCount,Math.ceil(density*maxCount));
    m.visible=g.instanceCount>0;
    windX+=breeze*dt;
    u.travel.value.x=windX;u.travel.value.y+=dt*(1+2.9*storm);
    u.velocity.value.set(breeze-(p.vx||0),-(p.vy||0),p.speed||0);
    u.time.value=t;u.gust.value=storm;u.amount.value=density;u.spark.value=flash;
  };
}

// A single mesh for both runners. The vertex shader turns a sampled 3D
// centreline into a camera-facing ribbon with a soft core and two filaments.
function wakes(group){
  const count=51,g=new T.BufferGeometry(),indices=[];
  const point=attribute(g,'position',3,4*count), tangent=attribute(g,'tangent3',3,4*count);
  const a=attribute(g,'edge',3,4*count);
  for(let j=0;j<2;j++)for(let i=0;i<count;i++){
    const k=2*(j*count+i);
    a.setXYZ(k,-1,i/(count-1),j*PI);
    a.setXYZ(k+1,1,i/(count-1),j*PI);
    if(i<count-1)indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  g.setIndex(indices);
  const u={time:{value:0},power:{value:0},strength:{value:0}};
  const m=effect(group,'Starlight wakes',g,u,`
    attribute vec3 tangent3;
    attribute vec3 edge;
    uniform float power,time,strength;
    varying vec4 ribbon;
    void main(){
      vec4 view=modelViewMatrix*vec4(position,1.);
      vec3 axis=mat3(modelViewMatrix)*tangent3;
      float depth=max(.1,-view.z);
      vec2 dir=axis.xy+view.xy*(axis.z/depth);
      vec2 ortho=length(dir)>.0001?normalize(vec2(dir.y,-dir.x)):vec2(1.,0.);
      float d=edge.y;
      float width=(.174+.129*power)*(.72+1.85*d)*(1.-.52*d);
      view.xy+=ortho*edge.x*width;
      gl_Position=projectionMatrix*view;
      ribbon=vec4(edge.x,d,edge.z,strength*smoothstep(1.2,3.8,depth));
    }
  `,`
    uniform float time,power;
    varying vec4 ribbon;
    void main(){
      float x=ribbon.x,d=ribbon.y;
      float phase=17.*d-4.*time+ribbon.z;
      float winding=.33*sin(phase)*smoothstep(.0,.21,d);
      float halo=exp(-4.7*x*x);
      float core=exp(-99.*pow(abs(x-.42*winding),2.));
      float glint=exp(-287.*pow(abs(x+winding),2.))*(.36+.24*cos(phase));
      float alpha=(.4*halo+.86*core+glint)*(1.-smoothstep(.03,1.,d))*ribbon.w;
      vec3 tint=mix(vec3(1.,.21,.021),vec3(1.,.91,.54),core+glint*.72);
      tint=mix(tint,vec3(1.,.79,.32),power*.36);
      gl_FragColor=vec4(tint,min(1.,alpha));
      #include <colorspace_fragment>
    }
  `,true,3);
  const paths=[[],[]];
  for(const path of paths)for(let i=0;i<count;i++)path.push(new T.Vector3());
  let age=0;
  const prev=new T.Vector3(),v=new T.Vector3();
  return function trail(tips,t,dt,p,boost,teleport,drift){
    u.time.value=t;u.power.value=boost;
    u.strength.value=clamp((.9+boost*.27)*p.air+min(1,p.speed/15)*.64);
    m.visible=u.strength.value>.01;
    age+=dt;
    const tick=1/60, steps=min(6,Math.floor(age/tick));
    age-=steps*tick;
    for(let j=0;j<2;j++){
      const path=paths[j],tip=tips[j];
      if(teleport){
        for(let i=0;i<count;i++)path[i].copy(tip);
      }else{
        prev.copy(path[0]);
        for(let i=count-1;i>=1;i--){
          if(i>steps)path[i].copy(path[i-steps]);
          else path[i].lerpVectors(tip,prev,i/steps);
          path[i].x+=(j?1:-1)*dt*(.56+.31*boost);
          path[i].y+=dt*(.42+.41*sin(4*t+i*.08+j*PI));
          path[i].z+=drift*dt;
        }
      }
      path[0].copy(tip);
      for(let i=0;i<count;i++){
        const k=2*(j*count+i),pt=path[i];
        v.subVectors(path[min(count-1,i+1)],path[max(0,i-1)]);
        point.setXYZ(k,pt.x,pt.y,pt.z);point.setXYZ(k+1,pt.x,pt.y,pt.z);
        tangent.setXYZ(k,v.x,v.y,v.z);tangent.setXYZ(k+1,v.x,v.y,v.z);
      }
    }
    point.needsUpdate=tangent.needsUpdate=true;
  };
}

function embers(group,random){
  const limit=1450;
  const g=quads(),center=attribute(g,'center3',3,limit,true);
  const color=attribute(g,'shade',3,limit,true), state=attribute(g,'state4',4,limit,true);
  const m=effect(group,'Stardust, snow spray and fireworks',g,{},`
    attribute vec3 center3;
    attribute vec3 shade;
    attribute vec4 state4;
    varying vec2 uv0;
    varying vec4 tint;
    varying float flake;
    void main(){
      vec4 view=modelViewMatrix*vec4(center3,1.);
      float a=state4.z;
      mat2 spin=mat2(cos(a),-sin(a),sin(a),cos(a));
      view.xy+=spin*position.xy*state4.x;
      gl_Position=projectionMatrix*view;
      uv0=position.xy;flake=state4.w;
      tint=vec4(shade,state4.y*smoothstep(.86,2.9,-view.z));
    }
  `,`
    varying vec2 uv0;
    varying vec4 tint;
    varying float flake;
    void main(){
      vec2 s=abs(uv0);
      float r2=dot(s,s);
      float core=exp(-31.*r2);
      float halo=exp(-4.33*r2);
      float rays=exp(-27.*min(s.x,s.y)-1.9*max(s.x,s.y));
      float shape=flake<.5?(.28*halo+.93*core+.93*rays):mix(.46*halo,halo+.27*core,.48);
      vec3 hue=mix(tint.rgb,vec3(1.,.979,.909),.51*core*(1.-flake));
      gl_FragColor=vec4(hue,min(1.,shape*tint.a));
      #include <colorspace_fragment>
    }
  `,true,4);
  g.instanceCount=0;
  const pool=Array.from({length:limit},()=>({p:new T.Vector3(),v:new T.Vector3(),shade:new T.Color(),
    life:0,age:0,size:0,kind:0,theta:0,spin:0}));
  let cursor=0,emit=0,spray=0;
  function launch(x,y,z,vx,vy,vz,tint,life,size,kind){
    const item=pool[cursor++%limit];
    item.p.set(x,y,z);item.v.set(vx,vy,vz);
    item.shade.set(tint);item.life=life;item.age=0;item.size=size;
    item.theta=TAU*random();item.spin=random()*4-2;item.kind=kind;
  }
  function burst(x,y,z,tint=0xffd350,n=64){
    for(let i=0;i<min(670,n);i++){
      const angle=TAU*random(),h=random()*2-1;
      const speed=(2.7+random()*5.6)*(i%4?1:.49),r=speed*Math.sqrt(1-h*h);
      launch(x,y,z,r*cos(angle),speed*h+1.94,r*sin(angle),i%4?tint:0xffe6a1,
        .55+random()*.83,.139+random()**2*.365,2);
    }
  }
  function sparkles(tips,p,t,dt,boost,wind,teleport,drift){
    // Reset tail debris when teleporting back to the track or changing scenes.
    if(teleport)for(const e of pool)if(e.kind!==2)e.life=0;
    const power=clamp(.65*p.air+.54*min(1,p.speed/17)+boost);
    emit+=dt*power*(59+67*boost);
    spray+=dt*(1-p.air)*min(1,p.speed/14)*152;
    for(const tip of tips){
      const sign=tip===tips[0]?-1:1;
      for(let i=0;i<Math.floor(emit);i++){
        const d=random(),q=random(),z=random()*dt*p.speed;
        launch(tip.x+.08*(random()-.5),tip.y+.03,tip.z+z,sign*(.65+q)+random()-.5,
          1.45*random()+.21,-.37*p.speed+1.4,d<.24?0xfff4b2:d<.51?0xff9a27:0xffcb43,
          .254+random()*.484,.051+.17*q**3,0);
      }
      for(let i=0;i<Math.floor(spray);i++){
        const r=random();
        launch(tip.x,p.phase?tip.y:.112,tip.z-.2+random()*.53,sign*(1.15+3.48*random())+wind*.064,
          .74+3.1*random(),-p.speed*(.27+.42*random()),0xc2e9ff,.185+.40*random(),.046+.206*r**2,1);
      }
    }
    emit%=1;spray%=1;
    let active=0;
    const damping=Math.exp(-1.26*dt);
    for(const e of pool){
      if(e.life<=0)continue;
      e.age+=dt;
      const a=e.age/e.life;
      if(a>=1){e.life=0;continue;}
      const snow=e.kind===1, firework=e.kind===2;
      if(firework)e.v.multiplyScalar(damping);
      e.v.y-=dt*(firework?6.85:snow?12.4:.82);
      e.v.x+=dt*wind*(snow?.17:.11);
      e.p.addScaledVector(e.v,dt);
      if(!firework)e.p.z+=drift*dt;
      if(e.p.y<.024){e.life=0;continue;}
      const k=active++,twinkle=sin(e.theta+t*(firework?20:13)+4*a);
      const alpha=(1.-a*a)*(snow?.56:firework?.91+.19*twinkle:.87+.32*twinkle);
      const scale=e.size*(snow?.72+1.41*a:(1-.52*a)*(1+.22*twinkle));
      center.setXYZ(k,e.p.x,e.p.y,e.p.z);
      color.setXYZ(k,e.shade.r,e.shade.g,e.shade.b);
      state.setXYZW(k,scale,alpha,e.theta+e.spin*e.age,snow?1:0);
    }
    g.instanceCount=active;
    m.visible=active>0;
    if(active)center.needsUpdate=color.needsUpdate=state.needsUpdate=true;
  }
  return {sparkles,burst};
}

function lightning(group,random){
  const capacity=480,g=new T.BufferGeometry(),indices=[];
  const point=attribute(g,'position',3,4*capacity),profile=attribute(g,'profile',2,4*capacity);
  for(let i=0;i<capacity;i++){
    const n=i*4;
    indices.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  g.setIndex(indices);g.setDrawRange(0,0);
  const u={lightning:{value:0}};
  const m=effect(group,'Fork lightning',g,u,`
    attribute vec2 profile;
    varying vec2 crossSection;
    void main(){
      crossSection=profile;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,`
    varying vec2 crossSection;
    uniform float lightning;
    void main(){
      float r=crossSection.x*crossSection.x;
      float inner=exp(-102.*r);
      float halo=exp(-4.*r);
      vec3 hue=mix(vec3(.29,.44,1.),vec3(.923,.994,1.),inner);
      gl_FragColor=vec4(hue,(.47*halo+.93*inner)*crossSection.y*lightning);
      #include <colorspace_fragment>
    }
  `,true,2);
  m.visible=false;
  const forward=new T.Vector3(),right=new T.Vector3(),origin=new T.Vector3();
  let n=0,last=0;
  function segment(x0,y0,x1,y1,w,a){
    if(n>=capacity)return;
    const k=4*n++;
    const len=max(.01,Math.hypot(x1-x0,y1-y0));
    const dx=(y0-y1)*w/len,dy=(x1-x0)*w/len;
    for(let j=0;j<4;j++){
      const q=j%2?1:-1,r=(j<2?x0:x1)+dx*q;
      point.setXYZ(k+j,origin.x+right.x*r,(j<2?y0:y1)+dy*q,origin.z+right.z*r);
      profile.setXY(k+j,q,a);
    }
  }
  function fork(x,y,length,slope,scale,level){
    const steps=level===0?54:level===1?17:8;
    let z=x,h=y;
    for(let i=0;i<steps;i++){
      const d=(i+1)/steps;
      const w=scale*(1-.45*d);
      const nx=z+length*(slope+2.7*(random()-.5))/steps,ny=y-length*d;
      segment(z,h,nx,ny,w,level===0?.97:level===1?.59:.31);
      if(level<2 && i%10===5 && i<steps-3){
        const delta=random()>.5?1:-1;
        fork(nx,ny,length*(.124+random()*.23),slope+delta*(.49+.54*random()),scale*.562,level+1);
      }
      z=nx;h=ny;
    }
  }
  return function strike(camera,t,flash){
    if(flash>.13&&(last<=.13||flash-last>.39)){
      camera.getWorldDirection(forward);
      forward.y=0;forward.normalize();right.set(-forward.z,0,forward.x);
      origin.copy(camera.position).addScaledVector(forward,104+random()*23);
      const side=random()>.5?1:-1;
      n=0;
      fork(side*(19+random()*31),origin.y+61,origin.y+63,(random()-.5)*.51,1.67,0);
      g.setDrawRange(0,n*6);
      point.needsUpdate=profile.needsUpdate=true;
    }
    last=flash;
    u.lightning.value=flash*(.86+.14*cos(t*33));
    m.visible=flash>.028&&n>0;
  };
}

export function makeParticles(scene,index){
  const group=new T.Group();
  group.name='Weather & magic';scene.add(group);
  const random=randomSequence(9282+index*59);
  const weather=precipitation(group,index,random),trail=wakes(group);
  const splashes=index===2?rainCrowns(group):null;
  const {sparkles,burst}=embers(group,random),strike=lightning(group,random);
  const orientation=new T.Euler(0,0,0,'YXZ');
  const tips=[new T.Vector3(),new T.Vector3()];
  const last=new T.Vector3(),location=new T.Vector3();
  let started=false;
  function update(p,camera,t,dt,storm=0,boost=0,wind=0,flash=0){
    dt=max(0,min(.095,dt));
    const speed=p.speed||0;
    location.set(p.x,p.y,-p.s);
    const teleport=!started || location.distanceToSquared(last)>100;
    const drift=!teleport&&Math.abs(location.z-last.z)<1e-5?
      (speed>0?speed:p.air*6):0;
    orientation.set(p.pitch||0,p.yaw||0,(p.bank||0)+(p.spin||0),'YXZ');
    for(let j=0;j<2;j++)tips[j].set(j?.86:-.86,.137,1.487).applyEuler(orientation).add(location);
    weather(p,t,dt,storm,wind,flash);
    if(splashes)splashes(t,storm,camera);
    trail(tips,t,dt,p,boost,teleport,drift);
    sparkles(tips,p,t,dt,boost,wind,teleport,drift);
    strike(camera,t,flash);
    started=true;last.copy(location);
  }
  function dispose(){
    group.removeFromParent();
    group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  }
  return {update,burst,dispose};
}
