import {hitchPose} from './traces.js'
import * as THREE from 'three'

const {sin,cos,abs,min,max,floor,ceil,exp,PI}=Math
const TAU=2*PI
const smooth=THREE.MathUtils.smoothstep
const mix=(a,b,u)=>a+(b-a)*u
const bell=x=>exp(-x*x)

// Metres of loose snow above compacted ice, shared with the spray emitters.
export function powderDepth(s){
  return 1.145*(1-smooth(s,8,135))
}

// A fixed metric grid. Eight lateral samples span the distance from the
// centre to either gilt runner. The near patch and distant LOD share their
// edge vertices and GPU buffers, so there is no seam as the sleigh moves.
const NX=225,NZ=1041,DX=.86/8,DS=.15,S0=-18
const N=NX*NZ,HALF=(NX-1)/2,ROW=(NX-1)*6
const rowAt=s=>max(0,min(NZ-1,floor((s-S0)/DS)))
const posS=j=>S0+j*DS

function indices(stride){
  const count=(NZ-1)/stride
  const idx=new Uint32Array(ROW*count)
  let k=0
  for(let j=0;j<NZ-1;j+=stride){
    for(let i=0;i<NX-1;i++){
      const a=j*NX+i,b=a+1,c=a+stride*NX,d=c+1
      idx[k++]=a;idx[k++]=b;idx[k++]=c
      idx[k++]=b;idx[k++]=d;idx[k++]=c
    }
  }
  return new THREE.BufferAttribute(idx,1)
}
function snowField(){
  let seed=8127799
  const pixels=new Uint8Array(256*256)
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    pixels[i]=seed>>>24
  }
  const map=new THREE.DataTexture(pixels,256,256,THREE.RedFormat)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
function surface(field){
  return new THREE.ShaderMaterial({
    fog:true,lights:true,
    uniforms:{...THREE.UniformsUtils.merge([THREE.UniformsLib.fog,THREE.UniformsLib.lights]),
      crystalField:{value:field},seconds:{value:0},sled:{value:new THREE.Vector4()}},
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      attribute vec3 imprint;
      varying vec3 vSurface, vUp, vMark;
      void main(){
        vec4 worldPosition=modelMatrix*vec4(position,1.);
        vec3 transformedNormal=normalMatrix*normal;
        #include <shadowmap_vertex>
        vSurface=worldPosition.xyz;
        vUp=normal;
        vMark=imprint;
        vec4 mvPosition=viewMatrix*worldPosition;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform sampler2D crystalField;
      uniform float seconds;
      uniform vec4 sled;
      varying vec3 vSurface,vUp,vMark;
      float grain(vec2 p){return texture2D(crystalField,p/256.).r;}
      float falloff(vec2 p){return exp(-dot(p,p));}
      void main(){
        vec2 st=vSurface.xz;
        float x=abs(st.x),s=-st.y;
        vec3 eye=normalize(cameraPosition-vSurface);
        float fine=grain(st*5.8);
        float coarse=grain(st*.47);
        float broad=grain(st*.098);
        vec3 n=normalize(vUp+vec3(fine-.5,.0,coarse-.5)*.064);
        vec3 sun=normalize(vec3(.64,1.,.48));
        vec3 moon=normalize(vec3(-.72,.47,-.91));
        float a=max(0.,dot(n,sun)),b=max(0.,dot(n,moon));
        float shadow=1.;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec2 lightUV=abs(vDirectionalShadowCoord[0].xy/vDirectionalShadowCoord[0].w-.5);
          float weight=1.-smoothstep(.36,.495,max(lightUV.x,lightUV.y));
          if(weight>.0)shadow=mix(1.,getShadowMask(),weight);
        #endif
        // Cold shaded grooves, a warmer lip facing the key and soft
        // backscatter along the crest. Packed snow takes a narrower highlight.
        float packedSnow=vMark.x,runner=vMark.y,ridge=vMark.z;
        vec3 snow=vec3(.16,.33,.52)+vec3(.21,.32,.37)*b;
        snow+=a*(.36+.64*shadow)*vec3(.46,.395,.315);
        snow+=vec3(.08,.095,.073)*n.y;
        snow+=vec3(.08,.095,.12)*ridge;
        snow*=mix(vec3(1.),vec3(.61,.79,.92),packedSnow);
        snow*=1.-.41*runner;
        float glancing=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        snow+=vec3(.095,.18,.19)*glancing*(.36+.64*ridge);
        float sheen=pow(max(0.,dot(n,normalize(sun+eye))),42.);
        snow+=vec3(.26,.31,.34)*sheen*shadow*(.45+.91*packedSnow);
        snow+=.055*(coarse-.5)+.086*(broad-.5)+.052*(fine-.5);
        // Warm roadside lights, moving jade reflection, and a slight blue
        // occlusion in the hollow directly under the team.
        float pool=falloff(vec2((x-10.14)*.29,(mod(st.y+8.,16.)-8.)*.25));
        snow+=vec3(.59,.265,.043)*pool*(.94+.06*sin(3.1*seconds+st.y*.32));
        float ribbon=.5+.5*sin(.12*st.x+.04*st.y+seconds*.65+3.*broad+sin(st.y*.071-seconds*.22));
        snow+=mix(vec3(.31,.18,.76),vec3(.04,.87,.61),ribbon)*(.04+.14*pow(ribbon,4.))*(.36+.59*coarse);
        vec2 q=vec2(st.x-sled.x,s-sled.y);
        float u=abs(dot(q,sled.zw)),v=dot(q,vec2(-sled.w,sled.z));
        float contact=falloff(vec2(u*.83,v*.48));
        contact+=.59*falloff(vec2((u-1.)*1.72,(v-4.08)*.83));
        contact+=.56*falloff(vec2((u-.97)*1.72,(v-7.62)*.83));
        contact+=.56*falloff(vec2(u*1.64,(v-11.16)*.83));
        snow*=1.-.38*contact;
        snow+=vec3(.61,.24,.05)*falloff(vec2((u-.8)*1.97,(v+1.49)*1.68));
        snow+=vec3(.51,.025,.014)*falloff(vec2(u*1.02,(v-12.47)*.76));
        vec2 tiles=st*1.36;
        float id=texture2D(crystalField,(floor(tiles)+.5)/256.).r;
        vec2 p=abs(fract(tiles)-vec2(.17+.66*id,.2+.6*fract(17.*id)));
        float speck=exp(-48.*min(p.x,p.y)-10.*max(p.x,p.y));
        float flash=pow(.5+.5*sin(seconds*(2.+id*1.9)+id*156.),16.);
        snow+=vec3(.74,.97,1.)*speck*flash*(1.-smoothstep(8.,51.,length(cameraPosition-vSurface)));
        // Join the older snow below the drift without changing the route.
        vec3 base=mix(vec3(.43,.64,.78),vec3(.57,.72,.84),smoothstep(5.,8.,x));
        snow=mix(base,snow,smoothstep(.0,.118,vSurface.y)+packedSnow*(1.-smoothstep(.0,.118,vSurface.y)));
        gl_FragColor=vec4(pow(max(vec3(0.),snow),vec3(2.2)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
}

export function makePowder(scene){
  const root=new THREE.Group()
  root.name='Deep powder'
  scene.add(root)
  const field=snowField(),material=surface(field)
  const xyz=new Float32Array(N*3),norm=new Float32Array(N*3),marks=new Float32Array(N*3)
  const base=new Float32Array(N),hoof=new Float32Array(N)
  const attrs=[xyz,norm,marks].map(data=>new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage))
  function sheet(step,name){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',attrs[0]);g.setAttribute('normal',attrs[1]);g.setAttribute('imprint',attrs[2])
    g.setIndex(indices(step))
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,-60),84)
    const m=new THREE.Mesh(g,material)
    m.name=name;m.receiveShadow=true
    root.add(m)
    return g
  }
  const near=sheet(1,'Churned powder'),far=sheet(5,'Unbroken drifts'),trailSheet=sheet(5,'Compressed snow behind sleigh')
  const rows=new Float32Array(NZ),railL=new Float32Array(NZ),railR=new Float32Array(NZ)
  for(let j=0;j<NZ;j++){
    const s=posS(j),d=powderDepth(s)*smooth(s,-17,-5.7)
    rows[j]=d
    for(let i=0;i<NX;i++){
      const n=j*NX+i,k=n*3,x=(i-HALF)*DX,u=abs(x)
      const verge=1-smooth(u,8.35,11.86)
      const windswept=.052*sin(.94*x+.26*s+.66*sin(.71*s))+.036*sin(x*2.35-.74*s)+.022*cos(x*4.3+.19*s)
      const bank=.262*bell((u-7.74+.45*sin(.21*s))*.68)*(1+.27*cos(.5*s-x))
      const ripples=.047*powderRipple(x,s)
      const y=d*verge*(1+windswept+bank+ripples)-.009
      xyz[k]=x;xyz[k+1]=base[n]=y;xyz[k+2]=-s
    }
  }
  function powderRipple(x,s){
    return sin(x*.63+s*.21+1.61*sin(.71*x+.41*s))*.57+.29*sin(5.1*x-.93*s)+.14*cos(8.95*s+3.26*x)
  }
  function normals(from,to){
    for(let j=from;j<=to;j++){
      const first=j===0,last=j===NZ-1
      for(let i=0;i<NX;i++){
        const k=(j*NX+i)*3
        const nx=(xyz[k+1-(i?3:0)]-xyz[k+1+(i===NX-1?0:3)])*.5/DX
        const nz=(xyz[k+1+(last?0:3*NX)]-xyz[k+1-(first?0:3*NX)])*.5/DS
        const len=1/Math.sqrt(1+nx*nx+nz*nz)
        norm[k]=nx*len;norm[k+1]=len;norm[k+2]=nz*len
      }
    }
  }
  function dirty(from,to){
    for(const attr of attrs){
      attr.clearUpdateRanges()
      attr.addUpdateRange(from*NX*3,(to-from+1)*NX*3)
      attr.needsUpdate=true
    }
  }
  let lastS=-1,lastX=0,lastYaw=0,mode=false,resetAll=true
  function reset(){
    for(let n=0;n<N;n++)xyz[n*3+1]=base[n]
    marks.fill(0);hoof.fill(0);railL.fill(NaN);railR.fill(NaN)
    normals(0,NZ-1);resetAll=true
  }
  // Rasterise the actual contact lines, independently for left and right.
  // Rotation offsets each ski both laterally and longitudinally; painting
  // between samples avoids gaps on a slow frame or when crossing a drift.
  function pass(a,b,x0,x1,out){
    const delta=b-a
    if(abs(delta)<1e-6)return
    const first=max(0,ceil((min(a,b)-S0)/DS)),last=min(NZ-1,rowAt(max(a,b)))
    for(let j=first;j<=last;j++)out[j]=mix(x0,x1,(posS(j)-a)/delta)
  }
  const span={}
  function update(p,t=0,dt=0,preview=false){
    const s=p.s||0,x=p.x||0,yaw=p.yaw||0
    const restart=lastS<0||s<lastS-.002||s-lastS>13||mode!==preview
    mode=preview;root.visible=s<605
    if(!root.visible){lastS=s;return}
    const c=cos(yaw),a=sin(yaw),speed=max(0,p.speed||0)
    const {rx,mx,fx}=hitchPose(span,yaw,p.frontAngle||0,p.midAngle||0,p.rearAngle||0)
    const rz=-span.rz,mz=-span.mz,fz=-span.fz
    if(restart){
      reset();lastS=s;lastX=x;lastYaw=yaw
    }
    const uniform=material.uniforms
    uniform.seconds.value=t
    uniform.sled.value.set(x,s,c,a)
    const start=floor(rowAt(max(-18,s-23))/5)*5,join=min(NZ-1,ceil(rowAt(s+23)/5)*5)
    trailSheet.setDrawRange(0,start/5*ROW)
    near.setDrawRange(start*ROW,(join-start)*ROW)
    far.setDrawRange(join/5*ROW,(NZ-1-join)/5*ROW)
    if(s>162){lastS=s;return}
    if(!restart&&s===lastS&&x===lastX&&yaw===lastYaw&&speed===0)return
    const oldA=sin(lastYaw),oldC=cos(lastYaw)
    pass(lastS-.86*oldA,s-.86*a,lastX-.86*oldC,x-.86*c,railL)
    pass(lastS+.86*oldA,s+.86*a,lastX+.86*oldC,x+.86*c,railR)
    const effort=smooth(speed,.2,15),push=effort*(.79+.21*smooth(speed,11,34))
    const turn=max(-1,min(1,(p.vx||0)*.112))
    const from=rowAt(min(lastS,s)-13.5),to=rowAt(s+15.2)
    for(let j=from;j<=to;j++){
      const path=posS(j),ds=path-s,d=rows[j]
      if(d<.002)continue
      const l=railL[j],r=railR[j],written=Number.isFinite(l+r)
      const mid=written?(l+r)*.5:x,span=written?max(.57,abs(r-l)*.5):.86
      const trail=written?smooth(-ds,.06,1.61):0
      const rowJitter=sin(7.84*path)*.018+cos(3.21*path)*.017
      for(let i=0;i<NX;i++){
        const n=j*NX+i,k=n*3,worldX=xyz[k],dx=worldX-x
        const local=dx*c+ds*a,u=abs(local),v=ds*c-dx*a
        const lane=abs(worldX-mid)
        let h=base[n],press=0,gash=0,crest=0
        if(h<=0)continue
        // Five channels ahead of the sleigh follow the actual trace angle.
        // Each pair tramples the soft bed, leaving staggered, cloven prints.
        // Store the deepest compaction, including places the team turned away from.
        if(v>1&&v<12.7){
          const front=v>(mz+fz)/2,middle=v>(rz+mz)/2
          const local=dx*c+ds*a-(front?fx:middle?mx:rx),u=abs(local)
          const leader=1-smooth(u,.19,.81)
          const lead=(1-smooth(abs(v-fz),.49,1.36))
          const pair=1-smooth(abs(u-1.0),.15,.84)
          const stride=max(1-smooth(abs(v-rz),.5,1.61),1-smooth(abs(v-mz),.56,1.72))
          const foot=leader*lead+pair*stride
          const hollow=foot*.676
          const offset=front?u:abs(u-1.)
          const cloven=1-smooth(abs(offset-.166),.025,.146)
          const stagger=.5+.5*cos(path*5.31+(local<0?2.19:0)+(offset<.166?.7:0))
          const print=cloven*(.041+.099*stagger*stagger)*foot
          const crossing=(1-smooth(u,1.11,1.91))*smooth(v,1,2.4)*(1-smooth(v,8.1,10.64))
          hoof[n]=max(hoof[n],min(.843,hollow+print+.105*crossing))
          const rim=bell((offset-.623)*6.2)*max(lead,stride)
          crest+=.095*rim
        }
        if(hoof[n]>0){
          h=mix(h,.075*d,hoof[n])
          press=hoof[n]*.81
        }
        // The hull packs a broad path but each runner cuts a much narrower
        // trough. Small shoulders catch the light along both sides of each cut.
        if(trail>0&&lane<span+2.35){
          const edge=lane-span,distance=abs(edge)
          const packed=trail*(1-smooth(edge,.062,.61))
          const cut=1-smooth(distance,.033,.183)
          const lip=bell((distance-.213)*18)
          const floorHeight=d*(.419+rowJitter+.075*lip-.336*cut)
          h=mix(h,min(h+.064*d,floorHeight),packed)
          gash=packed*cut;press=max(press,packed*.82)
          const heap=bell((edge-.736+.073*cos(path*2.35))*2.76)
          crest+=trail*(.246+rowJitter)*heap
          if(ds> -12.8){
            const outward=edge-.69+.154*ds
            const wake=bell(outward*2.1)*bell(ds*.16)
            crest+=trail*push*wake*(.171+.059*sin(ds*3.1-s*1.12))
          }
        }
        if(u<3.82&&v> -5.9&&v<3.74){
          // The submerged box sweeps powder to its sides. A rounded berm
          // wraps the front and runs down both sides, then relaxes into
          // the persistent shoulders. More snow builds on the turning side.
          const under=(1-smooth(u,.74,1.24))*(1-smooth(abs(v),1.11,1.79))
          h=mix(h,.33*d,under)
          press=max(press,.56*under)
          const side=local<0?-1:1,skid=1+side*turn*.23
          const front=1.6+.38*max(0,1-u*u*.52)
          const bow=bell((v-front)*2.12)*(1-smooth(u,1.05,1.93))
          const shoulder=1.32+.086*sin(v*1.69+s*1.4)+.138*max(0,1-v)
          const roll=bell((u-shoulder)*3.02)*bell((v-.44)*.42)
          const wave=(.62+.38*cos(v*3.13-.83*s+side*.6))*bell((u-shoulder-.47)*3.65)*bell((v+.48)*.35)
          crest+=skid*((.069+push*.32)*bow+(.038+push*(.323+.085*sin(v*3.9+s*1.36)))*roll+push*.211*wave)
        }
        xyz[k+1]=h+d*crest
        marks[k]=press;marks[k+1]=gash;marks[k+2]=min(1,crest*2.4)
      }
    }
    const first=max(0,from-1),last=min(NZ-1,to+1)
    normals(first,last)
    if(resetAll){dirty(0,NZ-1);resetAll=false}
    else dirty(first,last)
    lastS=s;lastX=x;lastYaw=yaw
  }
  function dispose(){
    root.removeFromParent();near.dispose();far.dispose();trailSheet.dispose()
    material.dispose();field.dispose();root.clear()
  }
  update({s:0,x:0},0,0,false)
  return {root,update,dispose}
}
