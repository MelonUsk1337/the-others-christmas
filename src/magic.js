import * as T from 'three'
import {clamp,smooth,mix,end,shotAt} from './run.js'

// Light painted into a pair of curving sheets instead of a static HUD arrow.
export function makeRoute(scene){
  const pl=new T.PlaneGeometry(1,1,16,24),root=new T.Group()
  scene.add(root)
  const material=new T.ShaderMaterial({
    uniforms:{uT:{value:0},fade:{value:1},gold:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;uniform float uT;
      void main(){v=uv;vec3 p=position;p.z+=.07*sin(8.*uv.y+uT*3.)+.09*cos(uv.x*4.+uT*2.7);
      p.x+=.035*sin(uv.y*8.0+uT*5.)*(1.-uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uT,fade,gold;
      void main(){vec2 q=vec2(abs(v.x-.5)*2.,v.y);
        float edge=q.y+.46*q.x-.83;
        float d=abs(edge)+max(0.,q.x-.73)*.66;
        float tail=exp(-abs(edge)*7.)*(1.-smoothstep(.76,.94,q.x));
        float w=sin(107.*v.x+sin(28.*v.x+uT*3.)+3.*v.y+uT*2.);
        float sparks=pow(max(0.,w*sin(53.*v.y-uT*9.)),10.);
        float ray=exp(-abs(edge)*3.)*(.46+.33*w+sparks)*smoothstep(.0,.3,v.y)*(1.-smoothstep(.65,.95,q.x))*step(edge,.0);
        float core=(1.-smoothstep(.056,.087,d));
        float bend=exp(-abs(edge+.18)*46.)*(1.-smoothstep(.33,.56,q.x));
        vec3 col=mix(vec3(.032,.94,.62),vec3(1.,.51,.075),gold)*(tail*1.14+core+ray*1.3)+vec3(.39,.8,1.)*pow(core,2.)*.77+vec3(.32,.54,.88)*bend;
        gl_FragColor=vec4(col,fade);
        #include <colorspace_fragment>
      }`
  })
  const arrows=Array.from({length:5},()=>{const a=new T.Mesh(pl,material.clone());root.add(a);a.renderOrder=10;return a})
  const beacon=new T.Mesh(new T.CylinderGeometry(3.2,2.4,1,40,1,true),new T.ShaderMaterial({
    uniforms:{uT:{value:0},tint:{value:new T.Color()},fade:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uT,fade;uniform vec3 tint;
    void main(){float ray=pow(max(0.,sin(119.38*v.x+uT+sin(62.83*v.x-uT))),6.);
     float ripple=pow(max(0.,sin(v.y*14.-3.*uT)),12.);
     gl_FragColor=vec4(tint,fade*(.085+.28*ray+.23*ripple)*pow(1.-v.y,2.));
     #include <colorspace_fragment>
    }`
  }));root.add(beacon)
  const aimRing=new T.Mesh(new T.TorusGeometry(1.8,.112,6,40),new T.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:.9,depthTest:false,depthWrite:false}));aimRing.rotation.x=-1.24;aimRing.renderOrder=16;root.add(aimRing)
  const dots=new T.InstancedMesh(new T.OctahedronGeometry(.125),new T.MeshBasicMaterial({color:0xffe99b,transparent:true,opacity:.93,depthWrite:false}),16)
  root.add(dots);dots.frustumCulled=false
  const transform=new T.Object3D()
  let route
  return {root,update(run,t,show){
    const p=run.p,task=run.target?.mail||run.target,aim=run.extras?run.trajectory:run.aim
    root.visible=show&&run.mode==='fly'
    if(!root.visible)return
    if(route!==run){
      route=run
      this.path=[{x:0,y:p.y+2,s:0},...run.rings,...run.tasks.map((b,i)=>({...run.goal(i),y:run.goal(i).y+1.6})),{s:end,x:0,y:18}].sort((a,b)=>a.s-b.s)
    }
    const path=this.path
    const to=task?task.s-p.s:end-p.s
    for(let i=0;i<arrows.length;i++){
      const a=arrows[i],s=(Math.floor(p.s/29)+1+i)*29, d=s-p.s
      a.visible=s<end+5&&d<to-10&&d>8
      if(!a.visible)continue
      const k=path.findIndex(n=>n.s>=s)
      if(k<1){a.visible=false;continue}
      const u=path[k-1],v=path[k],f=smooth(u.s,v.s,s)
      const x=mix(u.x,v.x,f),y=mix(u.y,v.y,f)+4+Math.sin(2.6*t+s)*.26
      const mag=clamp(d*.157,5.3,12)
      a.position.set(x,y,-s);a.scale.set(mag,mag*.67,mag*.48)
      a.rotation.z=-clamp((x-p.x)*.081,-1.34,1.34)
      const m=a.material.uniforms
      m.gold.value=task?.type==='drop'&&to<145?1:0
      m.uT.value=t+s;m.fade.value=smooth(9,24,d)*(1-smooth(88,142,d))*(.65+.24*Math.cos(s*.043-t*4.3))*(1-smooth(0,40,55-to))
    }
    beacon.visible=!!task&&to<285&&to>1
    if(beacon.visible){
      beacon.position.set(task.x,task.h+13,-task.s);beacon.scale.y=26
      const u=beacon.material.uniforms;u.fade.value=smooth(0,14,to)*(1-smooth(205,285,to));u.uT.value=t;u.tint.value.set(task.type==='land'?0x22ffd8:0xffbf4b)
    }
    dots.visible=aimRing.visible=!!(aim?.hit&&to<125)
    if(dots.visible){
      const h=aim.hit
      aimRing.position.set(h.x,task.h+2.67,-h.s)
      aimRing.material.color.set(aim.bank?0xffdc42:aim.ready?0x61ffce:0xffce68)
      dots.material.color.copy(aimRing.material.color)
      for(let j=0;j<16;j++){
        const f=(j+((t*8)%1))/16, t1=(aim.t||h.t)*f,fall=(1-Math.exp(-.35*t1))/.35
        if(aim.t){
          const q=shotAt(aim,t1)
          transform.position.set(q.x,q.y,-q.s)
        }else transform.position.set(p.x+run.wind*t1+(p.vx*.57-run.wind)*fall,h.y+h.vy*t1-4.905*t1*t1,-p.s-p.speed*fall)
        transform.scale.setScalar(.6+.75*f);transform.updateMatrix();dots.setMatrixAt(j,transform.matrix)
      }
      dots.instanceMatrix.needsUpdate=true
    }
  }}
}

// Three-level glow, in linear light. The screen pass converts to sRGB exactly once.
export function makeGlow(renderer){
  const half=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const world=new T.WebGLRenderTarget(1,1,{type:half,depthBuffer:true,samples:0})
  const low=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{type:half,depthBuffer:false}))
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const soften=new T.ShaderMaterial({vertexShader,uniforms:{src:{value:null},stepUV:{value:new T.Vector2()},threshold:{value:0}},
    fragmentShader:`varying vec2 v;uniform sampler2D src;uniform vec2 stepUV;uniform float threshold;
    vec3 pick(vec2 uv){vec3 a=min(vec3(3.),texture2D(src,uv).rgb);float peak=max(max(a.r,a.g),a.b);
    return a*mix(1.,smoothstep(.6,1.18,peak),threshold);}
    void main(){vec2 e=stepUV;
      vec3 a=pick(v)*4.+pick(v+e)+pick(v-e)+pick(v+vec2(e.x,-e.y))+pick(v+vec2(-e.x,e.y));
      gl_FragColor=vec4(a*.125,1.);}`})
  const combine=new T.ShaderMaterial({vertexShader,uniforms:{src:{value:world.texture},a:{value:low[0].texture},b:{value:low[1].texture},c:{value:low[2].texture},rush:{value:0},power:{value:1},light:{value:0}},
    fragmentShader:`varying vec2 v;uniform sampler2D src,a,b,c;uniform float rush,power,light;
      void main(){vec3 col=texture2D(src,v).rgb;
        vec3 glow=.18*texture2D(a,v).rgb+.29*texture2D(b,v).rgb+.53*texture2D(c,v).rgb;
        vec2 d=v-.5;
        float edge=smoothstep(.04,.51,dot(d,d));
        if(rush>.01){
          vec2 off=d*.034*edge*rush;
          col=.56*col+.26*texture2D(src,v-off).rgb+.18*texture2D(src,v-2.*off).rgb;
        }
        vec2 dx=vec2(.056,0.);
        vec3 ray=texture2D(c,v-dx).rgb+texture2D(c,v+dx).rgb;
        col+=power*(glow+ray*vec3(.082,.071,.056));
        col=col*(1.-edge*.18)+vec3(.002,.003,.009)*exp(-col*6.);
        col=col*(1.+.055*power)+vec3(.24,.31,.48)*light;
        col=mix(col,vec3(1.)-.18*exp(-(col-.82)*5.5),step(vec3(.82),col));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),soften);quad.frustumCulled=false;scene.add(quad)
  return {size(w,h){world.setSize(w,h);for(let i=0;i<3;i++){const f=[3,7,17][i];low[i].setSize(Math.max(1,w/f|0),Math.max(1,h/f|0))}},
    render(worldScene,viewCamera,power,light,rush=0){
      combine.uniforms.rush.value=rush
      renderer.setRenderTarget(world);renderer.render(worldScene,viewCamera)
      quad.material=soften
      let prev=world
      for(const level of low){
        const u=soften.uniforms
        u.threshold.value=prev===world?1:0;u.src.value=prev.texture
        u.stepUV.value.set(1.22/prev.width,1.22/prev.height)
        renderer.setRenderTarget(level);renderer.render(scene,camera);prev=level
      }
      quad.material=combine;combine.uniforms.power.value=power;combine.uniforms.light.value=light
      renderer.setRenderTarget(null);renderer.render(scene,camera)
    }}
}
