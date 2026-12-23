import {quartiers} from './quartiers.js'
import {troop} from './coconuts.js'
import * as THREE from 'three'
import {landmark,urbanHorizon} from './landmarks.js'
import {rainImpactGLSL} from './particles.js'

// Shared by the road and the reflected billboards. The water mask belongs
// to the asphalt, while reflections move with the eye. Texture coordinates
// stay in world units so individual pools don't slide under the sleigh.
const wetPavement=`
  ${rainImpactGLSL}
  float waterNoise(vec2 p){return texture2D(field,p/256.).r;}
  float waterHeight(vec2 p){
    vec2 g=p*vec2(.182,.093);
    float broad=waterNoise(g);
    float wetPatch=waterNoise(g*2.35+.43*broad);
    float rough=waterNoise(p*2.31);
    float gutter=1.-smoothstep(.0,1.56,abs(abs(p.x)-13.37));
    return .57*broad+.30*wetPatch+.13*rough+.11*gutter;
  }
  vec3 waterRings(vec2 p,float t){
    vec3 impact=rainHit(floor(p/dropSpacing),t);
    vec2 d=p-impact.xy;
    float r=length(d),a=impact.z;
    float w=max(.014,.68*length(fwidth(p)));
    float u=abs(r-(.041+.419*a));
    float inner=abs(r-(.017+.299*a));
    float ring=1.-smoothstep(0.,w,u);
    ring+=.57*(1.-smoothstep(0.,w,inner));
    ring*=smoothstep(.0,.13,a)*(1.-a)*(1.-smoothstep(.06,.32,w));
    return vec3(ring*d/max(.016,r),ring);
  }
`

// A true planar reflection of the real signs, using their instance matrices,
// live texture atlas, UV selection and animated sweep. Project the negative-Y
// virtual image onto the street and preserve the original homogeneous W, so
// the glyphs have the correct perspective from any flight height and yaw.
function wetSigns(atlas,field,clock,gust){
  return new THREE.ShaderMaterial({
    uniforms:{poster:{value:atlas},field:{value:field},iTime:clock,gust},
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    forceSinglePass:true,side:THREE.DoubleSide,toneMapped:false,
    vertexShader:`
      varying vec3 virtualPoint;
      varying vec2 uv0;
      varying float slot;
      void main(){
        vec2 stretch=vec2(1.38,1.19);
        uv0=.5+(uv-.5)*stretch;
        vec4 p=modelMatrix*instanceMatrix*vec4(position.xy*stretch,0.,1.);
        p.y=-p.y;
        virtualPoint=p.xyz;
        float projection=.99991*cameraPosition.y/max(.05,cameraPosition.y-p.y);
        vec3 hit=mix(cameraPosition,p.xyz,projection);
        gl_Position=(projectionMatrix*viewMatrix*vec4(hit,1.))/projection;
        slot=mod(floor(abs(instanceMatrix[3].z*10.)),16.);
      }`,
    fragmentShader:`
      uniform sampler2D poster,field;
      uniform float iTime,gust;
      varying vec3 virtualPoint;
      varying vec2 uv0;
      varying float slot;
      ${wetPavement}
      void main(){
        vec3 hit=mix(cameraPosition,virtualPoint,cameraPosition.y/(cameraPosition.y-virtualPoint.y));
        vec2 p=hit.xz;
        float dist=length(hit-cameraPosition);
        float mask=1.-smoothstep(82.,232.-75.*gust,dist);
        mask*=1.-smoothstep(24.,29.,abs(p.x));
        float wet=smoothstep(.376,.546,waterHeight(p));
        vec3 ring=waterRings(p,iTime);
        float grain=waterNoise(p*vec2(2.4,8.7)+vec2(.0,.7*iTime))-.5;
        float ripple=waterNoise(p*vec2(.72,2.1)+vec2(.155*iTime,.0))-.5;
        float broken=waterNoise(p*vec2(2.1,.42));
        vec2 uv=uv0+vec2(.093*grain+.047*ripple,.037*grain+.039*ripple)
                         *mix(3.1,.69,wet)+ring.xy*vec2(.058,.024);
        vec2 d=abs(uv-.5);
        float frame=(1.-smoothstep(.48,.53,d.x))*(1.-smoothstep(.48,.52,d.y));
        float glow=exp(-7.3*max(.0,d.x-.31)-13.*max(.0,d.y-.39));
        vec2 atlasUV=clamp(uv,vec2(.015),vec2(.985))*vec2(.060,.249)+vec2(.001+slot/16.,.0004);
        vec3 signColor=texture2D(poster,atlasUV).rgb;
        float phase=iTime*3.1+slot*4.76;
        float pulse=1.08+.39*sin(phase)+1.4*pow(.5+.5*sin(atlasUV.y*19.-phase*1.6),4.);
        vec3 ink=texture2D(poster,vec2(.005+slot/16.,.123)).rgb;
        vec3 tint=mix(signColor,signColor*max(ink,vec3(.143)),.42);
        vec3 reflected=tint*frame*pulse+ink*glow*.23;
        float gloss=mix(.055+.19*broken,.58+.21*broken,wet);
        float spec=1.-clamp(cameraPosition.y/max(dist,.1),.0,1.);
        gl_FragColor=vec4(reflected,mask*gloss*(.67+.34*spec));
        #include <colorspace_fragment>
      }`
  })
}
import {makeTropics,headlandGeometry,plantHeadland,shoreWidth,rainforestMaterial,understoryGeometry} from './tropics.js'

// The floor stays centred on the camera. All sampling is in world coordinates
// so the wet paint, ice, ruts and surf stay glued to the route.
function floor(index,noise) {
  const material=new THREE.ShaderMaterial({
    fog:true,lights:true,
    defines:{ZONE:index},
    uniforms:{...THREE.UniformsUtils.merge([THREE.UniformsLib.fog,THREE.UniformsLib.lights]),
      iTime:{value:0},gust:{value:0},morning:{value:0},field:{value:noise}},
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorld;
      void main(){
        vec4 worldPosition=modelMatrix*vec4(position,1.);
        vWorld=worldPosition.xyz;
        vec3 transformedNormal=normalMatrix*normal;
        #include <shadowmap_vertex>
        vec4 mvPosition=viewMatrix*vec4(vWorld,1.);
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
      varying vec3 vWorld;
      uniform sampler2D field;
      uniform float iTime,gust,morning;
      float rnd(vec2 p){return texture2D(field,p/256.).r;}
      #if ZONE == 2
        ${wetPavement}
      #endif
      float band(float w,float v){float d=max(.012,.65*fwidth(v));return 1.-smoothstep(w-d,w+d,abs(v));}
      #if ZONE == 0
        // The narrow gaps between the two closest cells become ice fissures.
        float crack(vec2 p){
          vec2 uv=fract(p),cell=floor(p);
          float d0=5.,d1=5.;
          for(int u=-1;u<=1;u++)for(int v=-1;v<=1;v++){
            vec2 k=vec2(float(u),float(v));
            vec3 q=fract((cell+k).xyx*vec3(.11369,.13787,.19241));
            q+=dot(q,q.yzx+17.17);
            vec2 pt=k-uv+fract((q.xx+q.yz)*q.zy)*.83+.08;
            float d=dot(pt,pt);
            d1=min(d1,max(d0,d));d0=min(d0,d);
          }
          return 1.-smoothstep(.001,.017,d1-d0);
        }
      #endif
      void main(){
        vec2 p=vWorld.xz;
        float x=abs(p.x),z=p.y;
        float broad=rnd(p*.062);
        float fine=rnd(p*2.7);
        float haze=rnd(p*.38);
        vec3 col;
        #if ZONE == 0
          if(x<80.&&z< -890.&&z> -1530.)discard;
          // Snow on rolling drifts with an icy ribbon and compacted ski tracks.
          float road=1.-smoothstep(5.,7.,x+haze*1.1-.55+broad);
          float drift=sin(.51*z+.74*p.x+4.*broad+haze*.24);
          col=mix(vec3(.30,.48,.65),vec3(.73,.88,.96),broad*.82+haze*.17+drift*.096);
          col=mix(col,vec3(.43,.64,.78)+.10*fine+.06*drift,road*.72);
          float runner=abs(x-1.08+.05*sin(z*.56)+.012*fine);
          col-=.10*band(.09,runner)*road;
          col+=.11*band(.045,runner-.12)*road;
          col+=.055*band(.35,x-5.3+.32*haze)*road;
          col+=.085*(fine-.5);
          float sparkle=pow(rnd(p*15.),26.)*pow(.5+.5*sin(iTime*2.+82.*fine),5.);
          col+=vec3(.8,.98,1.)*sparkle;
          // Warm pools under the braziers, much cooler moving aurora wash.
          float torch=exp(-.078*pow(abs(x-10.14),2.)-.06*pow(abs(mod(z+8.,16.)-8.),2.));
          col+=vec3(.66,.34,.075)*torch*(1.-smoothstep(110.,155.,-z))*(.91+.09*sin(iTime*3.1+z*.32));
          float ribbon=.5+.5*sin(p.x*.12+z*.04+.65*iTime+3.*broad+sin(z*.071-iTime*.22));
          vec3 shine=mix(vec3(.33,.19,.81),vec3(.05,.94,.71),ribbon);
          shine=mix(shine,vec3(1.,.51,.19),morning);
          col+=morning*(.7+.3*drift)*vec3(.22,.067,.017);
          col+=shine*(.04+pow(ribbon,4.)*.14)*(.44+.56*haze);
          // The lake opens out after the high valley. A feathered shoreline
          // joins the snow at both shores and under the pines at either side.
          float lake=smoothstep(1800.,1810.,-z)*(1.-smoothstep(2320.,2330.,-z));
          lake*=1.-smoothstep(76.,85.,x+3.1*(haze-.45));
          if(lake>.001){
            vec3 eye=normalize(cameraPosition-vWorld);
            float fresnel=pow(1.-clamp(eye.y,0.,1.),2.);
            vec2 reflected=p+eye.xz*(7.+13.*fresnel);
            float veil=.5+.5*sin(.16*reflected.x+.048*reflected.y+sin(z*.067+.25*iTime)*1.8+iTime*.56+fine*.19);
            float rime=smoothstep(.72,.93,broad*.54+haze*.27+fine*.19);
            float fissure=crack(p*.082+.023*fine+.083*haze);
            vec3 ice=mix(vec3(.053,.21,.34),vec3(.21,.56,.67),haze*.33+broad*.67);
            ice+=vec3(.37,.52,.9)*(.035+.23*fresnel);
            ice+=shine*(.15+.52*fresnel)*pow(veil,2.4);
            float solar=eye.x+.276+.071*(fine-.5)+.043*(haze-.5);
            float gilded=exp(-solar*solar*125.)*smoothstep(.48,.91,morning);
            ice+=vec3(1.,.55,.16)*gilded*(.27+.54*fine)*(.32+.68*fresnel);
            ice+=vec3(.24,.063,.071)*morning*fresnel;
            ice+=vec3(.47,.74,.91)*(.39*fissure+.075*fine);
            ice=mix(ice,vec3(.74,.87,.96),.64*rime);
            col=mix(col,ice,lake);
          }
          // Sparse, world-locked four-point glitter that doesn't crawl as
          // the camera moves. Fade it before its footprint is sub-pixel.
          vec2 tile=p*.68,cell=floor(tile);
          float seed=texture2D(field,(cell+.5)/256.).r;
          vec2 glint=abs(fract(tile)-vec2(.18+.64*seed,.22+.56*fract(17.*seed)));
          float glimmer=pow(.5+.5*sin(iTime*(2.+seed*2.)+seed*79.),15.);
          float star=exp(-60.*min(glint.x,glint.y)-13.*max(glint.x,glint.y));
          col+=vec3(.77,.94,1.)*star*glimmer*(1.-smoothstep(13.,61.,length(cameraPosition-vWorld)));
          col*=1.-.15*gust;
        #elif ZONE == 4
          vec2 ripple=vec2(p.x*.46,p.y*2.);
          float t=iTime;
          float wav=rnd(ripple+vec2(.4*t,-t))*.56+rnd(ripple*3.4+vec2(t,.2*t))*.29+rnd(ripple*.26+vec2(-.37*t,0))*.15;
          float side=sign(p.x),s=-z;
          float outerCoast=114.+18.*sin(s*.017*side+.8)+15.*cos(s*.044)+8.*sin(s*.076+.2);
          float landEnd=s+115.+7.*sin(x*.086)+12.*cos(.048*x+1.5*side);
          float edge=min(min(x,outerCoast-x+21.),landEnd+21.);
          // A string of volcanic islets offshore, each with a wet beach
          // and a travelling line of surf around the headland.
          float cellIndex=floor((s-23.*side+85.)/170.);
          float islandX=183.+27.*sin(1.7*cellIndex+side);
          float islandZ=170.*cellIndex+23.*side;
          float island=length(vec2((x-islandX)/32.,(s-islandZ)/43.));
          edge=max(edge,21.+27.*(1.-island));
          edge+=3.8*broad+1.9*haze+.55*sin(.8*z+t*.9)+.36*fine;
          float shore=smoothstep(21.,21.7,edge);
          float deep=smoothstep(8.,22.,edge);
          vec3 sea=mix(vec3(.05,.29,.39),vec3(.095,.72,.69),deep*.91+wav*.16);
          sea+=mix(vec3(.12,.25,.26),vec3(.44,.30,.21),smoothstep(.2,.8,broad))*(wav*2.-.63);
          vec3 slope=normalize(cameraPosition-vWorld);
          float path=exp(-abs(slope.x-.155+(wav-.5)*.24)*10.);
          sea+=vec3(1.,.69,.32)*path*(.44+smoothstep(.62,.76,wav));
          sea+=vec3(.04,.19,.15)*pow(max(0.,sin(.3*x+.12*z+7.*broad+wav*3.)),5.)*deep;
          sea+=.65*vec3(1.,.91,.73)*smoothstep(.77,.86,wav);
          // Irregular wind-driven capillary rings during tropical showers.
          float wet=gust*(1.-smoothstep(8.,66.,length(cameraPosition-vWorld)));
          if(wet>.01){
            vec2 grid=p*1.36;
            float delay=rnd(floor(grid)+.5);
            float age=fract(.97*t+delay*13.21);
            vec2 centre=vec2(.26)+.48*fract(delay*vec2(16.1,23.41));
            float ring=abs(length(fract(grid)-centre)-.25*age);
            float splash=(1.-smoothstep(.01,.033,ring))*(1.-age);
            sea+=vec3(.53,.87,.91)*splash*wet;
          }
          float froth=band(.28,edge-21.+.5*sin(t+z)+wav)*.65+band(.15,edge-19.75+.39*cos(.9*t+z*.31)+.63*wav)*.37;
          vec3 sand=mix(vec3(.88,.65,.41),vec3(1.,.88,.62),.56*broad+.28*fine+.16*haze);
          sand*=.74+.26*smoothstep(21.,23.,edge);
          col=mix(sea,sand,shore)+froth;
          vec3 fern=mix(vec3(.085,.245,.178),vec3(.43,.64,.19),.41*broad+.37*haze+.22*fine);
          col=mix(col,fern,smoothstep(26.,29.,edge));
        #else
          const bool neon=ZONE==2;
          vec3 dark=neon?vec3(.037,.045,.112):vec3(.135,.156,.23);
          float junction=abs(mod(z+52.,104.)-52.);
          float line=max(band(.08,mod(x+2.,4.)-2.)*(1.-smoothstep(2.,2.2,mod(z,5.)))*step(.6,x),band(.12,x-.26));
          float lane=1.-smoothstep(13.97,14.04,x);
          float cross=max(band(.12,junction-11.),band(1.7,junction-8.)*band(.35,mod(x+.6,1.2)-.6));
          float divider=max(band(.1,x-13.6),line)*smoothstep(11.,12.,junction);
          vec3 road=dark+.031*(fine+haze-.8)+.06*(broad-.5);
          road=mix(road,mix(vec3(.52,.59,.65),vec3(.93,.61,.27),1.-step(.6,x)),divider*.72);
          road=mix(road,vec3(.46,.51,.55),cross*(.82-.3*fine));
          float seam=max(band(.02,mod(z,2.)-1.),band(.02,mod(x,2.)-1.));
          float slush=haze*.54+fine*.22+broad*.24;
          vec3 walk=neon?vec3(.116,.115,.22):vec3(.45,.54,.67)+.37*(slush-.45);
          walk-=.068*seam;
          walk+=.14*band(.21,x-14.2);
          float snow=neon?0.:smoothstep(13.,14.1,x+1.5*slush)*.95;
          float street=max(lane,1.-smoothstep(5.,6.,junction));
          col=mix(walk,road,street*(1.-snow));
          #if ZONE == 2
            vec3 eye=normalize(cameraPosition-vWorld);
            float eyeDistance=length(cameraPosition-vWorld);
            float grazing=pow(1.-clamp(eye.y,.0,1.),2.);
            float water=waterHeight(p);
            float lake=smoothstep(.402,.48,water);
            float border=smoothstep(.378,.433,water)*(1.-smoothstep(.433,.492,water));
            vec3 ring=waterRings(p,iTime);
            vec2 glimmer=p+ring.xy*.092;
            float asphalt=rnd(glimmer*vec2(3.3,1.43));
            float oil=rnd(glimmer*vec2(.15,.024));
            float pulse=.89+.17*sin(iTime*2.7+.047*z+.45*p.x);
            float jitter=(asphalt-.5)*.49+(haze-.5)*.69;
            float wetX=glimmer.x+.26*jitter;
            float pool=exp(-.027*pow(abs(mod(z+6.,26.)-13.),2.)-.11*pow(abs(x-23.),2.));
            // Broad specular pools in wheel ruts pick up neon from the lane.
            vec3 neonTone=mix(vec3(.015,.8,1.),vec3(.98,.024,.57),smoothstep(.26,.66,oil));
            float streak=pow(rnd(vec2(wetX*.96,z*.017)),3.);
            float rainStripe=rnd(glimmer*vec2(4.3,.14));
            vec3 reflection=neonTone*(.077+.28*streak+.078*rainStripe)*pulse;
            reflection+=vec3(.165,.23,.55)*(.42+.68*grazing);
            float wet=lake*.83+.17;
            col=mix(col*.84,reflection,.54*wet);
            col+=vec3(.26,.32,.61)*pool*(.41+.34*lake);
            col+=neonTone*streak*(.32+.41*wet)*(.57+.69*asphalt);
            col+=neonTone*border*.21;
            col+=vec3(.55,.79,.96)*ring.z*wet*(.66+.22*gust);
            col+=mix(neonTone,vec3(1.),.29)*pow(asphalt,12.)*.21*wet;
            col*=.94+.086*rainStripe;
          #else
          // Narrow vertical streaks broken up into puddles.
          float uvx=p.x+.22*(fine-.5)+.19*(haze-.5);
          float pool=exp(-.045*pow(abs(mod(z+12.,24.)-12.),2.)-.13*pow(abs(x-15.),2.));
          vec3 lamp=neon?vec3(.42,.64,1.):vec3(1.,.66,.25);
          col+=lamp*pool*.42;
          float streetLight=rnd(vec2(uvx*1.25,z*.014));
          float puddle=smoothstep(.39,.84,slush)*.5+.5;
          float streak=smoothstep(.55,.94,streetLight)*puddle*(.33+.67*fine);
          vec3 tint=neon?mix(vec3(.02,.84,1.),vec3(.99,.026,.64),smoothstep(.25,.68,rnd(vec2(uvx*.18,z*.013)))):mix(vec3(.23,.36,.78),vec3(1.,.65,.31),broad);
          float pulse=.93+.32*sin(iTime*2.7+.047*z+.45*p.x);
          col+=tint*streak*(neon?1.34:.61)*pulse;
          col+=tint*exp(-abs(x-10.-(fine-.5)*1.74)*.42)*puddle*(neon?.37:.16)*pulse;
          col+=tint*pow(fine,15.)*.15;
          #endif
        #endif
        // Ease out near the edges of the camera-following light frustum.
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec2 lightUV=abs(vDirectionalShadowCoord[0].xy/vDirectionalShadowCoord[0].w-.5);
          float blend=1.-smoothstep(.35,.495,max(lightUV.x,lightUV.y));
          if(blend>.0){
            col*=mix(vec3(1.),vec3(.59,.68,.82),blend*(1.-getShadowMask()));
          }
        #endif
        gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000,1,208).rotateX(-Math.PI*.5),material)
  mesh.receiveShadow=true
  return mesh
}

// A triangulated irregular mountain bowl. The flanks have their own aerial
// perspective so ridgelines keep their colour behind the gameplay mist.
function mountains(index,rand,morning,fieldMap) {
  const tropical=index===4, verts=[],cols=[], color=new THREE.Color()
  const A=new THREE.Vector3(),B=A.clone(),C=A.clone(),N=A.clone(),E=A.clone()
  const dark=new THREE.Color(tropical?0x304954:0x18365c)
  const rock=new THREE.Color(tropical?0x53756b:0x3c668a)
  const sun=new THREE.Color(tropical?0xd2906e:0xa0e0fc)
  const ice=new THREE.Color(tropical?0x683845:0x507da9)
  const fog=new THREE.Color(tropical?0xe39579:0x4084a0)
  const r=new Float32Array(65536)
  for(let i=0;i<r.length;i++)r[i]=rand()*2-1
  const get=(x,y)=>r[(x&255)+((y&255)<<8)]
  const noise=(x,y)=>{
    let a=Math.floor(x),b=Math.floor(y),f=x-a,g=y-b
    return (get(a,b)*(1-f)+get(a+1,b)*f)*(1-g)+(get(a,b+1)*(1-f)+get(a+1,b+1)*f)*g
  }
  for(let layer=0;layer<2;layer++){
    const n=layer===1?288:224,rows=layer===1?24:12
    const base=layer===1?390:690,depth=layer===1?260:230
    const grid=[]
    for(let i=0;i<=n;i++){
      const angle=Math.PI*2*i/n, s=Math.sin(angle), c=Math.cos(angle)
      const u=7.21*s+14.1, v=6.9*c+65
      const peak=1-Math.abs(noise(u*.68,v*.68+layer*7))
      const face=1-Math.abs(noise(u*2,v*2+layer*7))
      let height=layer===1?(64+peak*68+face*45):(152+peak*120+face*79)
      // Leave clean sightlines to the aurora and sunrise, with taller
      // peaks on either side. The bowl itself rotates as the team travels.
      height*=1-.61*Math.max(c,0)**4.4
      const bearing=Math.atan2(s,c)
      height*=1-(tropical?.44:.64)*Math.exp(-((bearing-(tropical?-.054:.36))**2)/.024)
      if(tropical){
        const dist=Math.abs(Math.atan2(s,c)-.393)
        height*=.44
        if(!layer)height+=242*Math.max(0,1-Math.max(.038,dist)*2.65)**1.28
      }
      for(let j=0;j<=rows;j++){
        const f=j/rows, drift=noise(u+2*f,v+4*f)
        const ridge=Math.abs(noise(u*4+drift,v*4+2*f))
        const spur=noise(u*12+3*f,v*12+f*.4)
        const rad=base+depth*f+36*drift+22*ridge+6*spur
        const y=-14+height*Math.pow(f,1.32)+23*ridge+7*spur+4*rand()
        grid.push(new THREE.Vector3(s*rad,y,-c*rad))
      }
    }
    function tri(i,j,k){
      A.copy(grid[i]);B.copy(grid[j]);C.copy(grid[k])
      N.subVectors(B,A).cross(E.subVectors(C,A)).normalize()
      if(N.y<0)N.negate()
      const light=THREE.MathUtils.clamp(N.x*.75+N.y*.66+.1*N.z,0,1)
      const snow=THREE.MathUtils.smoothstep(A.y+(N.y-.6)*66+rand()*12,layer?34:88,layer?83:147)
      color.copy(dark).lerp(rock,light)
      if(!tropical)color.lerp(ice.clone().lerp(sun,light*light),snow)
      else color.lerp(sun,snow*light*.49)
      color.lerp(fog,(layer?.12:.35)+.22*(1-THREE.MathUtils.smoothstep(A.y,0,90)))
      for(const q of [A,B,C]){verts.push(q.x,q.y,q.z);cols.push(color.r,color.g,color.b)}
    }
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      const k=i*(rows+1)+j
      tri(k,k+1,k+rows+1);tri(k+1,k+rows+2,k+rows+1)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3))
  const m=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false})
  if(tropical)m.onBeforeCompile=shader=>{
    shader.uniforms.ridgeNoise={value:fieldMap}
    shader.vertexShader='varying vec3 ridgePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ridgePos=position;
    `)
    shader.fragmentShader='varying vec3 ridgePos;uniform sampler2D ridgeNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvRock=(ridgePos.xz+ridgePos.y*vec2(.42,.93))/256.;
      float ridge=texture2D(ridgeNoise,uvRock*.052).r;
      float wood=texture2D(ridgeNoise,uvRock*.294).r;
      float grain=texture2D(ridgeNoise,uvRock*1.15).r;
      float relief=.27*ridge+.42*wood+.31*grain;
      float foot=1.-smoothstep(31.,138.,ridgePos.y+19.*ridge);
      vec3 grove=mix(vec3(.015,.058,.072),vec3(.076,.171,.102),relief);
      vec3 haze=vec3(.53,.235,.141)*(.24+.09*ridge);
      vec3 col=mix(diffuseColor.rgb,grove+haze,.74*foot);
      diffuseColor.rgb=col*(.76+.47*relief);
    `)
  }
  if(!tropical)m.onBeforeCompile=shader=>{
    shader.uniforms.morning=morning
    shader.fragmentShader='uniform float morning;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 cobalt=diffuseColor.rgb*vec3(.95,.57,.88)+vec3(.045,.015,.04);
      vec3 rose=cobalt+vec3(.79,.24,.02)*smoothstep(.10,.74,diffuseColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,rose,morning);
    `)
  }
  return new THREE.Mesh(geo,m)
}

// Crags with radiating ridges. Exposed faces are dark basalt and the broad
// shelves between them collect snow. Instances vary in aspect and orientation.
function alpineCrag(rand){
  const pos=[],rgb=[],c=new THREE.Color()
  const ridges=18,profile=[1,.88,.69,.48,.21,.03],levels=[]
  const spine=Array.from({length:ridges},(_,i)=>(i%2?.67:.93)+.11*rand())
  for(let j=0;j<profile.length;j++){
    const ring=[]
    for(let i=0;i<ridges;i++){
      const a=i*Math.PI*2/ridges+.14*j
      const r=spine[i]*profile[j]*(.87+rand()*.19)
      const y=j===0?-.09:j===5?1-.06*rand():j*.2-.13*rand()
      ring.push([Math.cos(a)*r+.13*y,y,Math.sin(a)*r-.16*y])
    }
    levels.push(ring)
  }
  function facet(a,b,d,r){
    const snow=r>.68, f=.86+.19*rand()
    c.set(snow?0xd4eaf6:r>.39?0x759db3:0x344c61).multiplyScalar(f)
    for(const v of [a,b,d]){pos.push(...v);rgb.push(c.r,c.g,c.b)}
  }
  for(let j=0;j<5;j++)for(let i=0;i<ridges;i++){
    const a=levels[j],b=levels[j+1],k=(i+1)%ridges
    const snow=j/5+.18*rand()
    facet(a[i],b[i],a[k],snow)
    facet(b[i],b[k],a[k],snow+rand()*.19)
    if(j===4)facet(b[i],[.13,1.04,-.16],b[k],1)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  geo.computeVertexNormals()
  return geo
}

// A small, reusable hand-faceted fir or palm. The lower edges of each bough
// are scalloped so the snow hangs in separate, shaded folds.
function foliage(tropical,rand){
  const pos=[],rgb=[],c=new THREE.Color()
  function tri(a,b,d,col,k=1){
    c.set(col).multiplyScalar(k)
    for(const v of [a,b,d]){pos.push(...v);rgb.push(c.r,c.g,c.b)}
  }
  function quad(a,b,d,e,col,k=1){tri(a,d,b,col,k);tri(a,e,d,col,k)}
  function at(r,h,t,bend=0){return [bend+r*Math.cos(t),h,r*Math.sin(t)]}
  if(!tropical){
    for(let i=0;i<5;i++){
      const count=10, start=i*.873
      const level=.08+i*.16, height=.42-.036*i, w=.50-i*.077
      const green=i===0?0x0b2d36:0x15434b
      const ring=[]
      for(let j=0;j<count;j++){
        const angle=start+Math.PI*2*j/count
        const tip=j%2===0, y=level+rand()*.026+(tip?0:.05)
        const r=w*(.91+rand()*.12)*(tip?1:.86)
        ring.push([at(r*.93,y-.024,angle),at(r,y+.022,angle),at(r*.89,y+.089,angle)])
      }
      for(let j=0;j<count;j++){
        const a=ring[j],b=ring[(j+1)%count]
        quad(a[0],b[0],b[1],a[1],green)
        quad(a[1],b[1],b[2],a[2],0x8db7d0,.84+.24*rand())
        tri(a[2],[0,level+height,0],b[2],0xd4eafa,.88+.17*rand())
        tri(a[0],b[0],[0,level+.115,0],green)
      }
    }
    for(let j=0;j<5;j++){
      const a=j*1.257,b=a+1.257
      quad(at(.045,0,a),at(.045,0,b),at(.03,.25,b),at(.03,.25,a),0x6a483d)
    }
  }else{
    for(let j=0;j<5;j++){
      const a=j*1.257,b=a+1.257
      for(let k=0;k<6;k++){
        const p=(n,t)=>at(.027-.002*n,.13*n,t,Math.sin(.36*n)*.134)
        quad(p(k,a),p(k,b),p(k+1,b),p(k+1,a),k%2?0xa16445:0x8c593d)
      }
    }
    const leaves=[0x287356,0x469849,0x7fae46,0x186c46,0x5b974d]
    for(let j=0;j<11;j++){
      const a=j*2.399, l=.31+.23*rand(), lift=.73+.15*(j%3)
      function p(u,side){
        const w=Math.sin(u*Math.PI)*side*.068
        const h=.779+lift*u-(lift+.22-.115*(j%3))*u*u-1.07*Math.abs(w)
        return [.105+l*u*Math.cos(a)-w*Math.sin(a),h,l*u*Math.sin(a)+w*Math.cos(a)]
      }
      for(let k=0;k<5;k++) for(const d of [-1,1]){
        const a0=k*.2, a1=a0+.2
        quad(p(a0,0),p(a0+.04,d),p(a1,d),p(a1,0),leaves[j%5],.72+.35*rand())
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  geo.computeVertexNormals()
  return geo
}
function canvas(size,height=size){
  const a=document.createElement('canvas');a.width=size;a.height=height
  const p=a.getContext('2d')
  const map=new THREE.CanvasTexture(a)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return {p,map}
}
function facade(index,rnd){
  const Paris=index===1, Tokyo=index===2
  const base=canvas(1024), lit=canvas(1024)
  const hues=Tokyo?['#6ec0ff','#48fdf4','#ff83b7','#ffe5ab','#979bff','#d7ecff']:
    Paris?['#ffb554','#ffd888','#ffc465','#fff7cc']:['#ffc972','#ffe2ad','#ffdb95','#b3dcff','#7b9bd2']
  const bg=base.p,gl=lit.p
  bg.fillStyle=Paris?'#f4e3d3':'#d6dae4';bg.fillRect(0,0,1024,1024)
  gl.fillStyle='black';gl.fillRect(0,0,1024,1024)
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const x=i*64,y=j*64, w=Paris?27:Tokyo?56:42,h=Paris?43:Tokyo?29:38
    const l=x+(64-w)*.5,t=y+(64-h)*.5
    bg.fillStyle='#25243833';bg.fillRect(x,y+1,64,2);bg.fillRect(x,y,1,64)
    if(Paris){
      bg.fillStyle='#866355';bg.fillRect(l-4,t-4,w+8,h+9)
      bg.fillStyle='#fff4e0';bg.fillRect(l-5,t-5,w+10,5);bg.fillRect(l-6,t+h,w+12,4)
      // Rusticated masonry.
      bg.fillStyle='#67584722'
      for(let k=0;k<6;k++)bg.fillRect(x,y+k*10,64,1)
    }else{
      bg.fillStyle='#272e56';bg.fillRect(x,t-4,64,h+6)
      bg.fillStyle='#787883';bg.fillRect(x,y+60,64,4)
    }
    bg.fillStyle=rnd()>.4?'#151d37':'#263958';bg.fillRect(l,t,w,h)
    if(rnd()>(Paris?.34:Tokyo?.47:.57)){
      const color=hues[Math.floor(rnd()*hues.length)]
      const gradient=gl.createLinearGradient(l,t,l,t+h)
      gradient.addColorStop(0,color);gradient.addColorStop(.46,color);gradient.addColorStop(1,color+'70')
      gl.fillStyle=gradient;gl.globalAlpha=rnd()*.57+.38
      gl.fillRect(l,t,w,h)
      if(rnd()>.42){gl.fillStyle='#05090df0';gl.fillRect(l,t,w,h*rnd()*.63)}
      if(rnd()>.5){gl.fillStyle='#090818dc';gl.fillRect(l+rnd()*w*.65,t+h*.7,w*.34,h*.3)}
      gl.globalAlpha=1
      gl.fillStyle='#01050b';gl.fillRect(l+w*.5,t,2,h)
      if(Paris||rnd()<.28)gl.fillRect(l,t+h*.36,w,2)
    }
    if(Paris&&j%3!==0){
      for(const p of [bg,gl]){
        p.fillStyle='#171525';p.fillRect(l-5,t+h-12,w+10,2);p.fillRect(l-5,t+h,w+10,3)
        for(let k=-4;k<w+4;k+=4)p.fillRect(l+k,t+h-12,1,13)
      }
    }
  }
  const m=new THREE.MeshLambertMaterial({map:base.map,emissiveMap:lit.map,emissive:0xffffff,emissiveIntensity:Tokyo?1.1:1.28})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float wide=mix(size.z,size.x,abs(normal.z));
      vMapUv=uv*max(vec2(1.),floor(vec2(wide,size.y)/vec2(2.65,3.3)+.5))/16.;
      vMapUv+=floor(abs(instanceMatrix[3].xz))/16.;
      if(abs(normal.y)>.9)vMapUv=vec2(.0002,.0002);
      vEmissiveMapUv=vMapUv;
    `)
  }
  return m
}
function signs(clock){
  const {p,map}=canvas(1024,1024)
  const words=['星の夜','北極便','東京','冬の空','雪の花','青鳥','ゲーム','魔法','夜空','光の森','喫茶','聖夜','ラーメン','流れ星','ホテル','贈り物']
  const inks=['#ff2b77','#22edff','#b989ff','#ffe567']
  for(let i=0;i<16;i++){
    const x=i*64,ink=inks[(i+Math.floor(i/5))%4]
    p.fillStyle='#170f38';p.fillRect(x,0,64,1024)
    for(let j=0;j<4;j++){
      const y=j*256,word=words[i]
      p.shadowColor=ink;p.shadowBlur=7;p.strokeStyle=ink;p.lineWidth=2.8
      p.strokeRect(x+4,y+4,56,248)
      p.fillStyle=i%3===0?ink:'#fefafa'
      p.textAlign='center';p.textBaseline='middle'
      p.font='bold 41px sans-serif'
      const q=214/word.length
      for(let k=0;k<word.length;k++)p.fillText(word[k],x+32,y+21+q*(k+.5))
      p.shadowBlur=0
    }
  }
  const m=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false})
  m.onBeforeCompile=shader=>{
    shader.uniforms.neonClock=clock
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv=uv*vec2(.060,.249)+vec2(.001+mod(floor(abs(instanceMatrix[3].z*10.)),16.)/16.,.0004);
    `)
    shader.fragmentShader='uniform float neonClock;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float phase=neonClock*3.1+floor(vMapUv.x*16.)*4.76;
      float sweep=pow(.5+.5*sin(vMapUv.y*19.-phase*1.6),4.);
      diffuseColor.rgb*=1.08+.39*sin(phase)+1.4*sweep;
    `)
  }
  return m
}
// Thin luminous cores and soft falloff in a single camera-facing strip.
// The long axis is in world space, so light chases follow the façades.
function tubes(clock){
  return new THREE.ShaderMaterial({
    uniforms:{clock},transparent:true,side:THREE.DoubleSide,forceSinglePass:true,
    depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec3 tint; varying vec2 coord;
      varying float phase,attenuation;
      uniform float clock;
      void main(){
        vec3 p=instanceMatrix[3].xyz;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec3 axis=(modelViewMatrix*vec4(instanceMatrix[1].xyz,0.)).xyz;
        vec2 lateral=vec2(-axis.y,axis.x)/max(.001,length(axis.xy));
        float width=length(instanceMatrix[0].xyz);
        mv.xyz+=axis*position.y;
        mv.xy+=lateral*position.x*width;
        mv.z+=.13;
        coord=uv;
        phase=clock*2.7+.047*p.z+.038*p.x+.045*p.y;
        attenuation=1.-smoothstep(130.,416.,-mv.z);
        tint=instanceColor;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec2 coord;
      varying float phase,attenuation;
      void main(){
        float d=abs(coord.x-.5)*2.;
        float core=1.-smoothstep(.012,.061+min(.08,fwidth(d)),d);
        float glow=.46*pow(max(0.,1.-d),3.);
        float pulse=.80+.28*sin(phase)+.61*pow(.5+.5*cos(phase*1.35-6.28*coord.y),4.);
        float mask=min(1.,(.94*core+glow)*pulse)*attenuation;
        gl_FragColor=vec4(tint+core*core*.21,mask);
        #include <colorspace_fragment>
      }`
  })
}
function haloMaterial(clock){
  return new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{clock},
    vertexShader:`
      varying vec3 tint; varying vec2 coord;
      uniform float clock;
      void main(){
        vec4 mv=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        float shimmer=sin(clock*2.7+instanceMatrix[3].z*.047+instanceMatrix[3].y*.85);
        mv.xy+=position.xy*length(instanceMatrix[0].xyz)*(1.12+shimmer*.16);
        coord=uv-.5;
        tint=instanceColor*(1.-smoothstep(123.,390.,-mv.z))*(1.15+shimmer*.48);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec2 coord;
      void main(){
        float d=length(coord)*2.;
        float strength=.41*pow(max(0.,1.-d),3.)+.46*exp(-16.*d*d);
        gl_FragColor=vec4(tint,strength);
        #include <colorspace_fragment>
      }`
  })
}
function chimneyMaterial(clock,gust,noise){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock,gust,field:{value:noise}},
    vertexShader:`
      varying vec2 coord;varying float alpha,age;
      uniform float clock,gust;
      void main(){
        vec3 origin=instanceMatrix[3].xyz;
        age=fract(clock*.135+instanceMatrix[0].x+origin.z*.264);
        vec3 drift=vec3((2.3+gust*8.)*age*age+sin(age*6.+origin.z)*age,7.*age,age*1.35);
        vec4 mv=modelViewMatrix*vec4(origin+drift,1.);
        mv.xy+=position.xy*(.98+5.*age);
        coord=uv-.5;
        alpha=.24*(1.-smoothstep(.17,1.,age))*(1.-smoothstep(42.,162.,-mv.z));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 coord;varying float alpha,age;
      uniform sampler2D field;
      void main(){
        float eddy=texture2D(field,coord*.018+age*.027).r;
        float edge=1.-smoothstep(.04,.47,length(coord)+(eddy-.5)*.24);
        gl_FragColor=vec4(.74,.82,.86,edge*alpha);
      }`
  })
}
// Opaque fog alone leaves a hard silhouette on the sky when an entire
// district is enabled. Sub-pixel coverage dissolves the last few percent
// before it reaches the scene's culling range. The pattern is screen-stable.
function mistEdge(material){
  if(material.userData.hasMistEdge||material.isShaderMaterial)return
  material.userData.hasMistEdge=true
  const modify=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-mist-edge'
  material.onBeforeCompile=(shader,renderer)=>{
    modify.call(material,shader,renderer)
    shader.vertexShader='varying float districtRange;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      districtRange=length(mvPosition.xyz);
    `)
    shader.fragmentShader='varying float districtRange;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
      #include <fog_fragment>
      #if defined(USE_FOG) && !defined(FOG_EXP2)
        float horizon=min(458.,fogFar);
      #else
        float horizon=445.;
      #endif
      if(districtRange>horizon*.87){
        float coverage=smoothstep(horizon*.87,horizon*1.12,districtRange);
        float sampleID=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(coverage>=sampleID)discard;
      }
    `)
  }
}

export function makeWorld(scene,index=0,seed=421) {
  let n=(Number(seed)||421)+index*1009>>>0
  function rand(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
  const choice=a=>a[Math.floor(rand()*a.length)]
  const fin=index===0, paris=index===1, tokyo=index===2, ny=index===3, trop=index===4, city=!fin&&!trop
  const root=new THREE.Group();root.name='Scenery';scene.add(root)
  const noiseBytes=new Uint8Array(256*256)
  for(let i=0;i<noiseBytes.length;i++)noiseBytes[i]=rand()*256
  const noise=new THREE.DataTexture(noiseBytes,256,256,THREE.RedFormat)
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping
  noise.magFilter=THREE.LinearFilter
  noise.minFilter=THREE.LinearMipmapLinearFilter;noise.generateMipmaps=true
  noise.needsUpdate=true
  const ground=floor(index,noise), ridges=city?null:mountains(index,rand,ground.material.uniforms.morning,noise)
  if(ny)ground.position.y=-.09
  root.add(ground)
  if(ridges)root.add(ridges)

  const cluster=[],resources=new Set([noise,ground.geometry,ground.material])
  if(ridges){resources.add(ridges.geometry);resources.add(ridges.material)}
  const shadowTex=canvas(64)
  const blur=shadowTex.p.createRadialGradient(32,32,1,32,32,32)
  blur.addColorStop(0,'#000');blur.addColorStop(.35,'#000000ad');blur.addColorStop(.74,'#0000003a');blur.addColorStop(1,'#00000000')
  shadowTex.p.fillStyle=blur;shadowTex.p.fillRect(0,0,64,64)
  const matte=new THREE.MeshLambertMaterial()
  const luminous=new THREE.MeshBasicMaterial({toneMapped:false})
  const clock=ground.material.uniforms.iTime,gust=ground.material.uniforms.gust
  const tropics=trop?makeTropics(root,seed):null
  if(tropics)for(const m of troop())tropics.plant(m.x+Math.sign(m.x)*1.1,m.s,(m.y+.72)/.786,9.3)
  const cityscape=city?urbanHorizon(index,clock,rand):null
  if(cityscape){
    root.add(cityscape)
    resources.add(cityscape);resources.add(cityscape.geometry);resources.add(cityscape.material)
  }
  const greenery=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  greenery.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;shader.uniforms.gust=gust
    shader.vertexShader='uniform float clock,gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=clock*1.77+instanceMatrix[3].z*.14+instanceMatrix[3].x*.24;
      float sway=.013*sin(phase)+(.03+.015*sin(phase*1.72))*gust;
      transformed.x+=sway*position.y*position.y;
    `)
  }
  const shadeMat=new THREE.MeshBasicMaterial({map:shadowTex.map,color:0x111931,transparent:true,opacity:trop?.55:.58,depthWrite:false})
  const cube=new THREE.BoxGeometry(), lo=new THREE.DodecahedronGeometry(1,0), tube=new THREE.CylinderGeometry(1,1,1,8)
  const sheet=new THREE.PlaneGeometry(1,1), flat=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI*.5)
  const shapes={
    box:[cube,matte],light:[cube,luminous],orb:[lo,matte],dot:[lo,luminous],bar:[tube,matte],flame:[tube,luminous],
    glow:[sheet,haloMaterial(clock)],shadow:[flat,shadeMat],pine:[foliage(trop,rand),greenery],
    ...(fin?{smoke:[sheet,chimneyMaterial(clock,gust,noise)],crag:[alpineCrag(rand),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})]}:{}),
    ...(trop?{canopy:[lo,rainforestMaterial(noise)],headland:[headlandGeometry(rand),rainforestMaterial(noise,true)],fern:[understoryGeometry(rand),greenery]}:{}),
    ...(city?{wall:[cube,facade(index,rand)],strip:[sheet,tubes(clock)]}:{}),
    ...(tokyo?{sign:[sheet,signs(clock)]}:{})
  }
  // Spread warm window light from the destination along the next block.
  const wave={value:new THREE.Vector2(-999,10)}
  for(const mat of [luminous,shapes.wall?.[1]].filter(Boolean)){
    const prev=mat.onBeforeCompile
    mat.onBeforeCompile=function(sh,r){
      prev.call(this,sh,r)
      sh.uniforms.yuleWave=wave
      sh.vertexShader='uniform vec2 yuleWave; varying float litHouse;\n'+sh.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        float houseS=-instanceMatrix[3].z-yuleWave.x;
        float age=yuleWave.y-(abs(houseS)+abs(instanceMatrix[3].x)*.44)/74.;
        litHouse=step(-24.,houseS)*step(houseS,274.)*smoothstep(.0,.13,age)*(1.-smoothstep(1.75,3.8,age));
      `)
      sh.fragmentShader='varying float litHouse;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight+=vec3(2.4,1.05,.26)*litHouse*${mat===luminous?'1.':'(.052+smoothstep(.018,.28,totalEmissiveRadiance.r))'};
        #include <opaque_fragment>
      `)
    }
  }
  if(tokyo)shapes.reflection=[sheet,wetSigns(shapes.sign[1].map,noise,clock,gust)]
  for(const [g,m] of Object.values(shapes)){
    mistEdge(m)
    resources.add(g);resources.add(m)
    if(m.map)resources.add(m.map);if(m.emissiveMap)resources.add(m.emissiveMap)
  }
  const tmp=new THREE.Object3D(),color=new THREE.Color(),direction=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0)
  const queue=new Map()
  function place(key,c){
    tmp.updateMatrix()
    if(!queue.has(key))queue.set(key,[])
    const list=queue.get(key)
    list.push(...tmp.matrix.elements)
    color.set(c);list.push(color.r,color.g,color.b)
  }
  function put(key,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz)
    place(key,c)
    if(key==='sign')place('reflection',c)
  }
  function beam(x,y,z,X,H,Z,w,c,lit=false){
    direction.set(X-x,H-y,Z-z)
    const length=direction.length()
    if(length<.0001)return
    tmp.position.set((x+X)/2,(y+H)/2,(z+Z)/2)
    tmp.scale.set(w,length,w)
    tmp.quaternion.setFromUnitVectors(Y,direction.normalize())
    place(lit?'light':'box',c)
  }
  function strip(x,y,z,X,H,Z,w,c){
    direction.set(X-x,H-y,Z-z)
    const length=direction.length()
    if(length<.0001)return
    tmp.position.set((x+X)/2,(y+H)/2,(z+Z)/2)
    tmp.scale.set(w,length,1)
    tmp.quaternion.setFromUnitVectors(Y,direction.normalize())
    place('strip',c)
  }
  function commit(start,end,name='District'){
    const group=new THREE.Group();group.name=name
    for(const [key,items] of queue){
      const [geo,mat]=shapes[key],count=items.length/19
      const mesh=new THREE.InstancedMesh(geo,mat,count)
      mesh.name=key
      const tint=new Float32Array(count*3)
      for(let i=0;i<count;i++){
        for(let j=0;j<16;j++)mesh.instanceMatrix.array[i*16+j]=items[i*19+j]
        for(let j=0;j<3;j++)tint[i*3+j]=items[i*19+16+j]
      }
      mesh.instanceColor=new THREE.InstancedBufferAttribute(tint,3)
      mesh.matrixAutoUpdate=false
      mesh.computeBoundingSphere()
      if(key==='reflection'){mesh.renderOrder=-1;mesh.frustumCulled=false}
      if(key==='glow')mesh.renderOrder=2
      if(key==='shadow')mesh.renderOrder=-2
      if(key==='pine'||key==='box'||key==='wall')mesh.receiveShadow=true
      group.add(mesh);resources.add(mesh)
    }
    queue.clear();root.add(group)
    cluster.push({group,start,end});return group
  }
  const box=(...a)=>put('box',...a),light=(...a)=>put('light',...a),orb=(...a)=>put('orb',...a),wall=(...a)=>put('wall',...a)
  const dot=(x,y,z,r,c)=>put('dot',x,y,z,r,r,r,c)
  const glow=(x,y,z,r,c)=>put('glow',x,y,z,r,r,1,c)
  const pole=(x,y,z,r,h,c,lit=false)=>put(lit?'flame':'bar',x,y,z,r,h,r,c)
  const shadow=(x,z,w,d=w)=>put('shadow',x,.032,z,w,1,d,0xffffff)
  const fir=[0x99b0bc,0xc0cddb,0xd3e0fa,0xd6e8ed,0xe9f9ff]
  const white=0xeaf4fe,gold=0xffce68,amber=0xff9a36,lantern=0xffebad,iron=0x29354a,wood=0x582e24
  const garland=[0xff4143,0xffcf5d,0x52f7ec,0xffe6aa]
  const sides=[-1,1], TAU=Math.PI*2
  function tree(x,y,z,h,decorated=0){
    const natural=h*(trop?.83+rand()*.36:.44+rand()*.24)
    // Account for wind and the rotated crown at the corridor boundary.
    const limit=fin&&-z<138?9.12:25.12
    const w=Math.min(natural,(Math.abs(x)-limit)/(trop?.91:.79))
    put('pine',x,y,z,w,h,w,trop?0xffffff:choice(fir),0,rand()*TAU)
    if(h>4)shadow(x,z,w*1.67,w*1.95)
    if(!decorated||trop)return
    const points=decorated===2?54:25
    for(let i=0;i<points;i++){
      const u=i/points,angle=19*u+z
      const r=w*(.54-.37*u)
      const a=x+Math.sin(angle)*r,b=y+h*(.12+u*.71),f=z+Math.cos(angle)*r
      const c=garland[i%4]
      dot(a,b,f,Math.min(.125,h*.017),c)
      if(i%4===0)glow(a,b,f,Math.min(1.7,h*.18),c)
    }
    // A solid eight-point star in two planes.
    for(let j=0;j<4;j++)light(x,y+h*1.023,z,h*.045,h*.137,h*.023,gold,0,0,j*.785)
    glow(x,y+h*1.023,z,h*.43,gold)
  }
  function festoon(x,y,z,a,b,c,count=10,sag=.66,colour=true){
    let last=[x,y,z]
    for(let k=1;k<=count;k++){
      const u=k/count,p=[x+(a-x)*u,y+(b-y)*u-sag*4*u*(1-u),z+(c-z)*u]
      const tint=colour?garland[k%4]:lantern
      beam(...last,...p,.027,iron)
      dot(p[0],p[1]-.08,p[2],.109,tint)
      if(k%2===1)glow(p[0],p[1]-.08,p[2],1.43,tint)
      last=p
    }
  }
  function lamp(x,z,h=4.2,lit=lantern){
    const side=Math.sign(x),a=x-.66*side
    pole(x,h*.5,z,.074,h,iron)
    pole(x,.39,z,.17,.78,iron)
    pole(x,.11,z,.26,.22,iron)
    beam(x,h-.16,z,a,h-.16,z,.1,iron)
    beam(x,h-.78,z,a,h-.16,z,.066,iron)
    dot(x,h+.1,z,.1,gold)
    box(a,h-.26,z,.51,.13,.51,iron)
    light(a,h-.58,z,.31,.53,.31,lit)
    box(a,h-.87,z,.42,.12,.42,iron)
    glow(a,h-.58,z,3.8,lit)
    shadow(x,z,1.9)
  }
  const parts={box,light,beam,dot,glow,pole,wall,orb,tree,shadow}
  // A local X axis faces the road; the gables point toward the centre line.
  function chalet(x,z,h,w,d,close=false){
    const sign=Math.sign(x),front=x-sign*w*.5
    const paint=choice(trop?[0x73cfc5,0xffdf83,0xeda881,0xe35c49]:[0xad4134,0x8d362c,0x672b27,0xa35539,0x265065])
    const roof=trop?choice([0xa34429,0x98483b,0x745137]):white
    const pitch=trop?.39:.67, half=d*.5, eave=(half+.67)/Math.cos(pitch),dy=Math.tan(pitch)*half
    const timber=trop?0x753e33:0x65312a
    const trim=trop?0xfef5c0:0xf9dfbe
    shadow(x,z,w*2.35,d*2.25)
    box(x,h*.5,z,w,h,d,paint)
    box(x,.24,z,w+.28,.5,d+.28,0x4d4647)
    // Fill the gable by overlapping the pitched roof with tapered courses.
    const courses=close?11:6
    for(let j=0;j<courses;j++)box(x,h+dy*(j+.5)/courses,z,w-.025,dy/courses+.025,d*(1-(j+.14)/courses),paint)
    for(const a of sides){
      const pos=z+a*(half*.5+.335),v=h+dy*.5-.335*Math.tan(pitch)
      box(x,v,pos,w+1.6,.41,eave,timber,a*pitch)
      box(x,v+.29,pos,w+1.8,trop?.22:.41,eave+.09,roof,a*pitch)
      box(front-sign*.06,h/2,z+a*(half-.13),.18,h,.26,trim)
      if(close){
        beam(front-sign*.81,h+dy,z,front-sign*.81,h-.56,z+a*(half+.66),.16,trim)
        box(x,h-.5,z+a*(half+.68),w+1.7,.22,.21,timber)
        if(!trop)for(let k=0;k<8;k++){
          const length=rand()*.62+.16
          orb(front-sign*.88,h+dy-(dy+.59)*k/8-.5*length,z+a*(half+.69)*k/8,.075,length*.58,.088,white)
        }
      }
    }
    const door=front-sign*.049
    box(door,1.36,z,.16,2.7,1.46,wood)
    light(door-sign*.09,1.95,z,.026,.81,.81,lantern)
    if(close)dot(door-sign*.16,1.16,z+.52,.09,amber)
    box(door-sign*.39,.15,z,.96,.29,2.16,trim)
    box(door-sign*.39,2.91,z,1.1,.18,2.33,trim)
    function window(a,b,c,dir,w0,height,frame){
      const out=dir===0?-sign:dir
      const rect=(offset,y0,u,v,thick,col,lit=false)=>{
        const draw=lit?light:box
        if(dir===0)draw(a+out*offset,b+y0,c,thick,v,u,col)
        else draw(a,b+y0,c+out*offset,u,v,thick,col)
      }
      const col=choice([0xffae45,0xffcc66,0xffdd93,0xffe7a9])
      rect(.05,0,w0+.21,height+.21,.13,trim)
      rect(.13,0,w0,height,.04,col,true)
      rect(.16,0,.063,height,.048,timber)
      rect(.16,height*.1,w0,.067,.05,timber)
      if(frame){
        rect(.17,-height*.55,w0+.38,.12,.28,roof)
        glow(a+(dir===0?out*.22:0),b,c+(dir===0?0:out*.22),w0*2.48,amber)
      }
    }
    window(front,h+.78,z,0,1.14,1.18,close)
    for(const side of sides){
      window(front,1.75,z+side*d*.275,0,1.23,1.32,close)
      if(h>5.7)window(front,4.54,z+side*d*.275,0,1.12,1.21,close)
      if(side>0||close)for(let j=0;j<(close?3:2);j++)window(x+(j-(close?1:.5))*w*.26,1.91,z+side*half,side,1.27,1.54,close)
    }
    if(!trop){
      const cx=x+.21*w,cz=z-d*.19,cy=h+dy
      box(cx,cy-.29,cz,.89,2.88,.94,0x85403b)
      box(cx,cy+1.05,cz,1.18,.37,1.26,0x552c30)
      box(cx,cy+1.29,cz,1.11,.16,1.15,white)
      box(cx,cy+1.38,cz,.73,.021,.79,iron)
      if(fin)for(let k=0;k<8;k++)put('smoke',cx,cy+1.42,cz,.1+k/8,1,1,white)
    }
    if(close){
      for(let i=1;i<h*3.1;i++)box(front-sign*.007,i*.316,z,.026,.024,d-.52,0x472121)
      festoon(front-sign*.95,h-.1,z-half,front-sign*.95,h-.1,z+half,14,.62,true)
      festoon(x-w*.5,h-.73,z+half+.76,x+w*.5,h-.73,z+half+.76,12,.43,false)
      // Evergreen wreath over the front door.
      for(let i=0;i<14;i++){
        const a=i/14*TAU
        orb(door-sign*.24,3.55+.41*Math.cos(a),z+.41*Math.sin(a),.12,.17,.17,0x115337)
        if(i%3===0)dot(door-sign*.35,3.55+.41*Math.cos(a),z+.41*Math.sin(a),.061,0xff3237)
      }
    }
  }
  function launch(){
    // The pair of larger workshop lots is kept clear for the imported models.
    for(const d of sides){
      for(const s of [-26,-7,11,52,68,106,125]){
        const x=d*(18.6+rand()*2.2)
        chalet(x,-s+(s===11?d*1.6:0),4.3+rand()*1.1,10.6,9.8,true)
      }
      for(const s of [-17,1,20,43,60,76,96,116,132]){
        const x=d*(s===20||s===96?13.5:12.98)
        tree(x,0,-s,6.1+rand()*3.4,s===20||s===96?2:1)
      }
      for(let j=-1;j<9;j++){
        const s=j*16, x=d*10.8
        lamp(x,-s,4.35)
        if(j<8)festoon(x,4.15,-s,x,4.15,-s-16,15,.92)
        for(let b=0;b<2;b++){
          const y=rand()*.36
          orb(d*(11.8+.6*rand()),-.05,-s-3-7*b,1.42,.51+y,4.26,0xccdeed)
        }
        // Striped stakes against the edges of the snowy rally track.
        for(let k=0;k<2;k++){
          const a=d*9.52,b=-s-k*8
          pole(a,.52,b,.077,1.04,0xa31c24)
          for(let i=0;i<3;i++)pole(a,.23+i*.32,b,.081,.15,white)
          dot(a,1.09,b,.13,lantern);glow(a,1.09,b,1.12,amber)
        }
      }
      for(let i=0;i<19;i++)tree(d*(32+rand()*6),0,-i*9+18,5+rand()*11)
    }
    commit(-42,156,'Village de départ')
  }
  function block(x,z,w,h,d,row){
    const a=Math.sign(x),near=row===0&&z<=0
    const paint=paris?choice([0xb59b88,0xe5c9ab,0xccb8a2,0xf2cda8]):
      tokyo?choice([0x292c50,0x485892,0x35485d,0x421f54,0x4f4d84]):
      choice([0x8e6761,0x83546c,0x3e5073,0x557191,0x5a6081])
    const face=x-a*w*.5
    wall(x,h*.5,z,w,h,d,paint)
    box(x,h,z,w+.41,.62,d+.46,paris?0xf9dfcb:0x58617b)
    if(near){
      shadow(x,z,w*2.15,d*1.85)
      box(x,1.93,z,w+.32,3.8,d+.37,iron)
      const span=d/5
      for(let j=0;j<5;j++){
        const c=tokyo?choice([0xff72db,0x8facf0,0x50c3fd]):choice([0xefaa55,0xee8d45,0xffd69a])
        light(face-a*.24,1.75,z+(j-2)*span,.12,2.38,span-.39,c)
        box(face-a*.28,1.75,z+(j-2)*span,.13,2.51,.1,iron)
      }
      box(face-a*.56,3.63,z,1.61,.39,d+.4,choice([0xad1f29,0x286454,0x3c4774]))
      light(face-a*1.4,3.56,z,.055,.12,d,lantern)
      if(!tokyo)box(face-a*.59,3.86,z,1.73,.11,d+.42,white)
    }
    if(paris){
      const roof=choice([0x414c6a,0x46465a,0x4e5e79])
      box(x,h+1.79,z,w-1.6,3.1,d-.94,roof)
      box(x,h+3.45,z,w-2.1,.22,d-1.2,0xc0cedb)
      if(near){
        const fx=face-a*.65,b=z+d*.5+.35
        strip(fx,h+.52,b,fx,h+.52,z-d*.5,2.4,0xffac57)
        strip(fx,h+.52,b,x+a*w*.5,h+.52,b,2.4,0xffca76)
        glow(fx,h+.72,b,4.6,0xffb348)
        for(const y of [5.1,h-3.1]){
          box(face-a*.43,y,z,.95,.25,d+.18,0xf4ddc8)
          box(face-a*.83,y+.75,z,.12,.12,d,iron)
          for(let j=-3;j<=3;j++)box(face-a*.83,y+.37,z+j*d/7,.12,.74,.12,iron)
        }
        for(let j=-2;j<=2;j++){
          const vz=z+j*d*.17
          box(face-a*.3,h+1.41,vz,1.2,2.4,1.73,0xc6b7a0)
          light(face-a*.93,h+1.36,vz,.057,1.66,1.08,rand()>.52?lantern:0x273652)
          box(face-a*.4,h+2.67,vz,1.44,.27,2.12,0xe3e6ee)
        }
      }
      for(const d0 of sides){
        box(x,h+3.51,z+d0*d*.33,3,2,1.4,0x77514c)
        if(near)for(let k=-1;k<=1;k++)pole(x+k,h+4.85,z+d0*d*.33,.22,.91,0x8d4a3d)
      }
    }else{
      const tier=rand()>.51&&(z<=0||row>=2)
      if(tier){
        const ph=4+rand()*11
        wall(x,h+ph*.5,z,w*.73,ph,d*.72,paint)
        h+=ph;box(x,h,z,w*.75,.47,d*.73,0x61728a)
      }
      if(!tokyo)box(x,h+.28,z,tier?w*.77:w+.49,.18,tier?d*.75:d+.49,0xc8d7e8)
      if(row<2){
        box(x-w*.17,h+1.64,z,4.6,2.74,5.5,0x566075)
        box(x+w*.16,h+.89,z-2,2.91,1.33,4.2,0x5c6982)
        if(rand()>.36){
          pole(x-w*.17,h+5,z,.082,6,iron)
          dot(x-w*.17,h+8,z,.21,0xff233e);glow(x-w*.17,h+8,z,3.5,0xff283a)
        }else if(ny){
          for(let i=0;i<4;i++)box(x+(i%2?1.27:-1.27)+1,h+1.4,z+(i<2?1.3:-1.3)+2,.17,3,.17,iron)
          pole(x+1,h+4.6,z+2,2.1,3.9,0x75513f);pole(x+1,h+6.6,z+2,2.27,.45,white)
        }
      }
      if(tokyo){
        const tint=choice([0xfa3a9d,0x37edff,0xa17aff,0x54f3ff,0xfebb58])
        const yMt=1+rand()*2
        for(const side of sides){
          light(x+side*(w*.5+.08),h*.46,z+d*.5+.1,.22,h*.88,.24,tint)
          light(x,h*.8-yMt,z+side*(d*.5+.12),w+.18,.17,.19,tint)
        }
        const fx=face-a*.29,front=z+d*.5+.32
        strip(fx,.91,front,fx,h*.91,front,near?5.7:4.7,tint)
        strip(fx,h*.8-yMt,front,x+a*w*.5,h*.8-yMt,front,3.8,tint)
        if(row<2){
          strip(fx,h-.28,front,fx,h-.28,z-d*.5,4.9,tint)
          glow(fx,h-.18,front,11,tint)
        }
        if(near){
          // Signboards project away from the façade, perpendicular to travel.
          for(const j of sides){
            const u=face-(a>0?1.26:1.7)*a,v=10+rand()*7,b=z+j*d*.338
            box(u,v,b,3.17,12.58,.44,0x180f30)
            put('sign',u,v,b+.24,3.08,12.41,1,0xffffff)
            light(u-1.61*a,v,b,.1,12.69,.55,tint)
            glow(u,v,b+.27,8.2,tint)
            strip(u-1.62*a,v-6.3,b+.33,u-1.62*a,v+6.3,b+.33,3.65,tint)
          }
          put('sign',face-a*.13,11.4,z,3.6,14.4,1,0xffffff,0,-a*Math.PI*.5)
          // Higher blades reflect into the middle of the road even when
          // the player flies above the low shop-front signs.
          if(h>42&&Math.floor(-z/21)%2===(a>0?1:0)){
            const x0=face-a*2.12,y0=Math.min(h-10,.38*h+17),z0=z+d*.409
            box(x0,y0,z0,4.42,17.92,.58,0x151029)
            put('sign',x0,y0,z0+.32,4.26,17.76,1,0xffffff)
            strip(x0-a*2.24,y0-8.94,z0+.33,x0-a*2.24,y0+8.94,z0+.33,4.72,tint)
          }
          for(let i=0;i<5;i++)light(face-a*.28,5+i*.35,z,.12,.16,d*.84,tint)
          if(rand()>.26){
            const half=d*.5-1.75
            for(let k=0;k<=8;k++){
              const b=z+half*(k*.25-1)
              light(face-a*1.15,3.05,b,.38,.77,.46,k%2?0xff434f:lantern)
              if(k%2)glow(face-a*1.39,3.05,b,1.6,0xff4c64)
            }
          }
        }
      }else if(near){
        for(const a0 of sides)box(face-a*.17,h*.5,z+a0*(d/2-.23),.53,h,.65,0x896e6a)
        light(x,h-.41,z+d*.5+.042,w,.18,.09,choice([0xf19452,0xc1dbff,0xea5252]))
        if(rand()>.45)for(let k=0;k<4;k++){
          box(face-.86*a,6.8+3.3*k,z,1.77,.16,4.2,iron)
          box(face-1.69*a,7.53+3.3*k,z,.12,.12,4.2,iron)
          for(const u of sides)beam(face-1.65*a,6.8+3.3*k,z+u*1.6,face-1.65*a,10.1+3.3*k,z-u*1.6,.083,iron)
        }
      }
      if(ny&&row<3){
        const tint=choice([0x4ddfff,0xff668e,0xffbb60,0x927eff])
        const fy=h-.2,fx=face-a*.32,b=z+d*.5+.29
        strip(fx,fy,b,x+a*w*.5,fy,b,4.8,tint)
        strip(fx,fy,b,fx,fy,z-d*.5,4.8,tint)
        if(near||h>44)strip(fx,fy,b,fx,h*.39,b,4.36,tint)
        glow(fx,fy,b,8.5,tint)
      }
    }
  }
  // The viaduct sits outside the flight path. A single moving train is
  // recycled once the last carriage has left the camera's rear quarter.
  const rail=tokyo||ny, railX=27.01
  function viaduct(offset){
    box(railX,6.53,-offset-130,3.54,.48,260.08,0x414963)
    for(const a of sides){
      box(railX+a*.83,6.89,-offset-130,.117,.18,260.08,0xb4bdc4)
      box(railX+a*1.72,6.95,-offset-130,.12,.43,260.08,0x33394d)
      light(railX+a*1.79,6.87,-offset-130,.06,.073,260.08,tokyo?0x77ddff:0xffae5f)
    }
    for(let i=0;i<13;i++){
      const z=-offset-i*20
      box(railX,3.06,z,.86,6.2,1.43,0x506075)
      box(railX,5.91,z,3.22,.81,1.57,0x535f77)
      box(railX,.48,z,1.35,.96,1.78,0x45496a)
      shadow(railX,z,4.62)
      light(railX-1.3,5.43,z,.37,.11,1.2,lantern)
      glow(railX-1.3,5.42,z,2.1,amber)
    }
  }
  function buildExpress(){
    const trim=tokyo?0x2adac1:0xdd8632,body=tokyo?0xdbe6ee:0x848893
    for(let i=0;i<5;i++){
      const z=-i*16.5
      box(railX,8.94,z,2.68,2.92,16,body)
      box(railX,10.48,z,2.42,.34,15.46,0x515e72)
      box(railX,10.77,z,1.7,.34,6.2,0x6a7280)
      box(railX,7.44,z,2.46,.63,14.4,0x242b3d)
      box(railX,8.27,z,2.75,.26,16.06,trim)
      box(railX,9.33,z,2.71,1.13,16.1,0x1b2440)
      if(i!==0)box(railX,8.9,z+8.25,2.26,2.6,.65,0x23293c)
      for(const d of sides){
        const x=railX+d*1.373
        for(let j=0;j<10;j++){
          const b=z+(j-4.5)*1.48
          if(j===1||j===8){
            box(x,8.85,b,.06,2.48,1.36,0x606885)
            for(const a of sides)light(x+d*.042,9.26,b+a*.31,.06,.8,.51,0xefca8c)
          }else{
            light(x,9.28,b,.06,.89,1.27,j%3?0xffdb94:0xfff0cc)
            if((j+2*i)%3===0)box(x+d*.046,9.04,b+.19,.09,.46,.31,0x544157)
          }
        }
        for(const a of sides)box(railX+d*.89,7.23,z+a*5.45,.31,.52,1.78,0x242d3e)
      }
    }
    box(railX,9.43,8.1,2.3,1.32,.19,0x1a3241)
    light(railX,10.15,8.13,1.56,.19,.16,trim)
    for(const d of sides){
      dot(railX+d*.89,8.23,8.09,.16,lantern)
      glow(railX+d*.89,8.23,8.21,3.7,lantern)
      dot(railX+d*.91,8.2,-74.08,.14,0xff463d)
    }
    return commit(-500,3300,'Express')
  }
  // The opening forecourt keeps the monument readable during the descent.
  // Rooflines step down around a reflecting pool and a small winter market.
  function forecourt(side,lx){
    const tint=tokyo?0x3addee:ny?0xffba57:0xffdd9d
    const blue=tokyo?0x155686:0x5fabc2
    for(let j=0;j<4;j++){
      const z=-10-21*j
      block(110*side,z,24,paris?13:14+j*3,19,1)
      block(85*side,z,14,9.9,17,1)
    }
    box(lx,.12,-47,15,.28,66,iron)
    box(lx,.28,-47,14,.12,65,blue)
    for(const d of sides){
      const px=lx+7.5*d
      strip(px,.44,-79,px,.44,-15,2.4,tint)
      light(px,.39,-47,.21,.08,65,tint)
      for(let j=0;j<7;j++){
        const z=-15-j*10
        glow(px,.42,z,3.8,tint)
        if(j%2===0)lamp(px,z,3.72,tint)
      }
    }
    for(let k=0;k<6;k++){
      const z=-7-14*k,x=side*42.5
      if(k%2===0)tree(x,0,z,9.4+rand()*2.5,2)
      else{
        const roof=tokyo?0xb13175:0xba272c
        box(x,1.87,z,9,3.74,7.89,0x793d31)
        for(const d of sides){
          box(x,4.59,z+2*d,10,.23,4.74,roof,.46*d)
          light(x,3.61,z+4.14*d,9.86,.19,.16,tint)
          light(x+4.54*d,1.86,z,.16,1.66,6.11,lantern)
        }
        glow(x-side*4.68,1.83,z,7.6,amber)
      }
      const ax=side*32.5
      lamp(ax,z,4.72,tint)
      if(k!==5)festoon(ax,4.5,z,ax,4.5,z-14,12,.73,!paris)
    }
  }
  function district(k,offset){
    if(paris||tokyo)quartiers(index,offset,parts,260,26)
    if(rail)viaduct(offset)
    const site=paris?{0:['eiffel',1,68,124],4:['arch',-1,39,126],8:['wheel',1,47,105]}:
      tokyo?{0:['tokyo',-1,69,127],4:['wheel',1,43,105],8:['tokyo',1,86,125]}:
      {0:['empire',1,64,125],4:['bridge',-1,54,132],8:['wheel',1,44,114]}
    const plot=site[k]
    if(plot){
      const lx=plot[1]*plot[2],lz=-offset-plot[3]
      landmark(plot[0],lx,lz,parts)
      if(k===0){
        forecourt(plot[1],lx)
        const col=paris?0xffbc47:tokyo?0xff7048:0xffe6af
        glow(lx,139,lz+2,46,col)
        if(!ny)for(const d of sides){
          const alts=paris?[[0,27],[26,15],[58,7],[79,4],[135,1.3]]:[[0,24],[38,14],[66,6],[82,4.7],[137,1]]
          for(let j=1;j<alts.length;j++){
            const [y0,r0]=alts[j-1],[y1,r1]=alts[j]
            strip(lx+d*r0,y0,lz+r0,lx+d*r1,y1,lz+r1,7.3,col)
          }
        }
      }
    }
    for(const a of sides){
      for(let row=0;row<4;row++){
        const space=[21,27,36,47][row]
        for(let i=0;i<Math.floor(260/space);i++){
          const t=space*i+space*.5, s=offset+t
          const near=row===0
          if(ny&&a<0&&row<2&&Math.abs(s-1172)<204)continue
          if(plot&&a===plot[1]&&row<3){
            const distance=t-plot[3]
            if(plot[0]==='bridge'||(distance>-145&&distance<55))continue
          }
          const w=space*(.64+.31*rand()),d=space*(.81+.16*rand())
          const x=a*([31,54,87,135][row]+w*.5+rand()*2.2)
          // A shallow lit apron under the camera gives way to a high,
          // densely packed downtown behind the opening landmark.
          const rates=paris?[14,17,20,25]:tokyo?[39,58,77,91]:[40,60,79,93]
          const approach=THREE.MathUtils.smoothstep(s,-48-row*16,97-row*12)
          const rate=THREE.MathUtils.lerp([8,12,16,24][row],rates[row],approach)
          const h=3.3*Math.max(2,Math.round((rate*(.74+.66*rand()))/3.3))
          block(x,-s,w,h,d,row)
          if(near&&rand()>.37)shadow(x,-s,w*2,d*2)
        }
      }
      // Outlying roofs are still real geometry during the high aerial shot.
      // Unlike the street-side blocks they share only two draw batches.
      if(k<=1)for(let band=0;band<4;band++)for(let j=0;j<10;j++){
        const x=a*(202+34*band),s=offset+13+26*j,z=-s
        const h=3.3*Math.floor((paris?4+rand()*5:11+rand()*21)*(s<0?.46:1))
        const w=22+rand()*10,d=18+rand()*6.2
        wall(x,h*.5,z,w,h,d,paris?0xb7a58d:0x535377)
        box(x,h,z,w+.45,.88,d+.53,paris?0x676581:0x45496a)
      }
      if(rail&&a>0)continue
      for(let j=0;j<10;j++){
        const s=offset+j*26+7
        lamp(a*26.6,-s,tokyo?7:5.62,tokyo?0x94dfff:lantern)
        if(!tokyo&&j%3===0)tree(a*29.1,0,-s-8,6+rand()*3,1)
        if(!tokyo&&j<9)festoon(a*26.6,5.4,-s,a*26.6,5.4,-s-26,15,1.08,ny)
      }
    }
  }
  function woodland(k,offset){
    const village=k===0||k===3||k===5||k===8
    const reserve=(s,pad)=>s>=890-pad&&s<=1530+pad||s>=1800-pad&&s<=2330+pad
    for(const d of sides){
      for(let j=0;j<16;j++){
        const s=offset+j*16.25+7
        if(s<142||reserve(s,21))continue
        const x=d*(33.2+rand()*3.4)
        const hero=(k===0&&d===1&&j===10)||(k===5&&d===-1&&j===4)
        if(hero)landmark(k===0?'church':'mill',x,-s,parts)
        else if(village&&rand()>.27)chalet(x,-s,4.6+rand()*2,10.4,10,false)
        else tree(x,0,-s,10+rand()*10,rand()>.77?1:0)
        tree(d*(29.4+rand()*2.1),0,-s-7.9,4.7+rand()*5.6)
        orb(d*(31+rand()*1.5),-.7,-s-8,4,1.3+rand()*2.3,9.1,0xccdeed)
        if(village&&j%2===0)lamp(d*26.9,-s,5.1)
      }
      for(let j=0;j<38;j++){
        const s=offset+rand()*260
        if(reserve(s,19))continue
        tree(d*(45+rand()*57),0,-s,6+rand()*16)
      }
      // A sequence of steep, snow-striped headlands gives the high passes
      // their changing silhouette, in front of the distant glacial bowl.
      for(let j=0;j<8;j++){
        const s=offset+j*32.5, r=28+rand()*17
        if(reserve(s,78))continue
        const high=!village&&k%2===1&&!(d>0&&s>2310)
        const x=d*((high?89:133)+rand()*38)
        const h=(high?37:16)+rand()*(high?74:37)
        put('crag',x,-.4,-s,r,h,r*1.21,0xffffff,0,rand()*TAU)
        orb(x-d*r*.75,-4,-s,r*.38,h*.25,r*.87,0x7890a0)
        orb(x-d*r*.73,-1,-s,r*.37,h*.235,r*.91,0xabc8df)
        for(let i=0;i<3;i++)tree(x-d*r*.84,0,-s+i*6,7+rand()*14)
      }
    }
  }
  function coast(k,offset){
    for(const d of sides){
      for(let j=0;j<12;j++){
        const t=offset+21.66*j+10.8,x=d*(36+rand()*5),z=-t
        if(t< -84)continue
        const height=7.6+rand()*8.35
        tropics.plant(d*(29.28+rand()*.72),t-6.2+rand(),height,7.44+rand()*.86)
        if(j%3!==0)tropics.plant(d*(28.74+rand()*.74),t+8.13-rand(),6.9+rand()*6.2,6.35+rand()*.77)
        const beacon=(k===0&&d===-1&&j===7)||(k===7&&d===1&&j===5)
        if(beacon){
          landmark('lighthouse',x,z,parts)
          for(let a=0;a<8;a++){
            const u=a*Math.PI*.25
            orb(x+Math.cos(u)*5,.18,z+Math.sin(u)*5,3.6,1.74,3.4,0x655349)
          }
          continue
        }else if((j+2*k+d)%3!==0&&k!==4&&k!==7){
          chalet(x,z,4.24+rand()*.8,10.4,11.8,j%4===0)
          const a=d*27.42
          lamp(a,z,4.36)
          festoon(a,4.1,z,x-d*6,4.05,z+6,10,.89)
          // Slatted wooden deck by the water.
          for(let i=0;i<9;i++)box(d*(26+i*.57),.22,z,.54,.35,4,0xb46a3c)
          for(const sign of sides)pole(d*26,.57,z+sign*2,.125,1.18,wood)
          if(j%2){
            const ax=d*28.5,bz=z-5.3
            pole(ax,1.46,bz,.053,2.92,0xffd4a9)
            for(let u=0;u<8;u++){
              const a=u*Math.PI*.25
              put('box',ax+Math.sin(a)*.89,2.61,bz+Math.cos(a)*.89,1.22,.11,1.84,u%2?0xf9584d:0xffedd0,.28,a,0)
            }
            for(const sign of sides){
              box(ax,.39,bz+sign,2.66,.14,.77,0xffefd4)
              box(ax+.95*d,.71,bz+sign,1.1,.15,.77,0xff9f3c,0,0,d*.63)
              for(const leg of sides)box(ax+leg,.18,bz+sign,.12,.35,.64,wood)
            }
          }
        }else{
          put('headland',x,0,z,6+rand()*2,2+rand()*5,10,0xffffff)
          put('canopy',x,1.4,z,6,3+rand()*4,8,0x4f8142)
        }
        for(let i=0;i<2;i++){
          const height=6+rand()*6
          tree(d*(34.6+rand()*3.3),0,z+(i===0?-8:7+i*2),height)
        }
        for(let m=0;m<8;m++){
          const side=m<4?-1:1,dist=side*(4+1.65*(m%4)+rand())
          const scale=1.65+rand()*1.8
          const px=d*(28.9+rand()*2.2)
          put('fern',px,0,z+dist,scale,1.6+rand()*1.9,scale,0xffffff,0,rand()*TAU)
          shadow(px,z+dist,scale*1.22)
          if(m%2===0)put('canopy',px+d*1.57,.74,z+dist,2.1,1.9+rand()*1.24,2.46,choice([0x6a9928,0x497331,0x297549]))
        }
      }
      for(let j=0;j<30;j++){
        const s=offset+rand()*260
        if(s< -84)continue
        tree(d*(47+rand()*16),0,-s,11+rand()*16)
        put('canopy',d*(47+rand()*8),2.6,-s,5+rand()*4,4+rand()*8,6+rand()*5,choice([0x278447,0x3b7537,0x3c9135]))
      }
      for(let j=0;j<6;j++){
        const s=offset+j*43.33+20
        if(s< -98)continue
        const width=shoreWidth(d,s)
        const mid=(width+45)*.5
        const h=14+rand()*38+(j===2?11:0)
        plantHeadland(put,rand,d*mid,s,(width-38)*.5,h,30+rand()*12,.87)
      }
      for(let j=-1;j<18;j++){
        const s=170*j+23*d
        if(s<offset||s>=offset+260)continue
        const x=d*(183+27*Math.sin(1.7*j+d))
        plantHeadland(put,rand,x,s,30,18+rand()*23,40,.73)
        for(let m=0;m<6;m++)tree(x-d*(21+rand()*6),0,-s-16+rand()*32,8+rand()*9)
        plantHeadland(put,rand,d*(274+rand()*30),s+29,41+rand()*48,29+rand()*56,65,.56)
      }
    }
  }
  if(fin)launch()
  const express=rail?buildExpress():null
  for(let k=fin?0:-1;k<11;k++){
    const start=k*260
    if(city)district(k,start)
    else if(fin)woodland(k,start)
    else coast(k,start)
    commit(start-85,start+345,'District '+k)
  }
  function update(s,t,dt,storm=0,p,run){
    wave.value.set(run?.wave?.s??-999,run?.wave?run.clock-run.wave.time:10)
    if(tropics)tropics.update(s,t,dt,storm,p)
    if(express)express.position.z=-s-560+((s+16*t+304)%790)
    if(cityscape){
      cityscape.position.z=-s
      cityscape.rotation.y=.085*Math.sin(s*.00074)
      cityscape.material.uniforms.haze.value=storm
      if(scene.fog)cityscape.material.uniforms.air.value.copy(scene.fog.color)
    }
    ground.position.z=-s
    ground.material.uniforms.iTime.value=t
    ground.material.uniforms.gust.value=storm
    ground.material.uniforms.morning.value=fin?THREE.MathUtils.smoothstep(s,1040,2230):0
    if(ridges){
      ridges.position.z=-s
      ridges.rotation.y=Math.sin(s*.00125)*.21
    }
    for(const part of cluster){
      part.group.visible=s>=part.start-575&&s<=part.end+575
      if(part.group.visible){
        const close=s>=part.start-83&&s<=part.end+84
        for(const mesh of part.group.children)mesh.castShadow=close&&mesh.receiveShadow
      }
    }
  }
  function dispose(){
    if(tropics)tropics.dispose()
    root.removeFromParent()
    for(const resource of resources)resource.dispose()
    resources.clear();cluster.length=0;root.clear()
  }
  update(0,0,0,0)
  return {update,dispose}
}
