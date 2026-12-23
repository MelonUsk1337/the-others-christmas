import * as T from 'three'

// Billboard lettering is painted once into a single, self-contained texture.
// The same linear palette drives the shop roofs and projected wet reflections.
const paint=[0xff3764,0x33ebff,0xffbc47,0x5effae,0xc17bff,0xff6245,0x7dc5ff,0xffdf78]
function atlas(){
  const c=document.createElement('canvas');c.width=c.height=1024
  const p=c.getContext('2d')
  p.textAlign='center'
  ;['TIMES SQ','BROADWAY','5TH AVE','NORTH POLE','NYC','MIDTOWN','42ND ST','MANHATTAN'].forEach((label,i)=>{
    const x=i%2*512,y=(i>>1)*256,col='#'+paint[i].toString(16)
    p.fillStyle='#080823';p.fillRect(x,y,512,256)
    p.fillStyle=p.shadowColor=col;p.shadowBlur=14
    for(let j=7;j<510;j+=14)for(const h of [9,245])p.fillRect(x+j,y+h,6,6)
    p.font='bold 34px sans-serif'
    p.fillText(['★  NEW  YORK  ★','★  THEATRE  ★','★  NEW  YORK  ★','★  EXPRESS  ★','★  HAPPY HOLIDAYS  ★','★  SKATING  ★','★  DINER  ★','★  WINTER  ★'][i],x+256,y+67,460)
    p.font='900 148px sans-serif'
    p.fillText(label,x+256,y+213,457)
    p.fillStyle='#fffcec';p.shadowBlur=0
    p.fillText(label,x+256,y+209,457)
  })
  const a=new T.CanvasTexture(c);a.colorSpace=T.SRGBColorSpace;a.anisotropy=4;return a
}

function street(time,map){
  const pavement=new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),time,marquee:{value:map},palette:{value:paint.map(c=>new T.Color(c))}},
    vertexShader:`
    #include <fog_pars_vertex>
    varying vec2 uvRoad;
    void main(){
      vec4 mvPosition=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      uvRoad=position.xz;
      #include <fog_vertex>
    }`,
    fragmentShader:`
    #include <fog_pars_fragment>
    varying vec2 uvRoad;
    uniform vec3 palette[8];
    uniform float time;
    uniform sampler2D marquee;
    float grain(vec2 a){
      vec3 v=fract(floor(a).xyx*vec3(.1031,.103,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    void main(){
      vec2 p=uvRoad;
      float x=abs(p.x),s=-p.y;
      float n=grain(p*vec2(23.,17.)), m=grain(p*vec2(11.,.69));
      float a=max(.012,.63*fwidth(p.x));
      float d=abs(mod(x+2.,4.)-2.);
      float offset=abs(mod(s,96.)-48.);
      float crossing=step(6.7,offset)*step(offset,10.6)*step(.49,fract(.833333*x));
      float mark=(1.-smoothstep(.085-a,.085+a,d))*step(11.,offset)*step(.58,fract(s*.125));
      float curb=1.-smoothstep(.09-a,.09+a,abs(x-11.78));
      float divider=(1.-smoothstep(.065-a,.065+a,abs(x-.125)))*step(11.,offset);
      float tyre=abs(d-1.11);
      vec3 color=vec3(.019,.028,.064)*(.83+.39*n+.55*m-.4*exp(-20.*tyre*tyre));
      color+=vec3(.48,.55,.69)*max(crossing,max(mark*step(.4,x),curb))*(.62+.38*n);
      color+=vec3(1.,.51,.055)*divider;
      // Intersect the mirrored sightline with a glowing screen on each side.
      // Break its image up with asphalt grain, thawing ruts and horizontal ripples.
      vec2 ray=(p-cameraPosition.xz)/max(.4,cameraPosition.y);
      float ripple=(n-.5)*.8+(grain(vec2(p.x*1.6,s*5.))-.5)*1.3;
      float wet=.5+.24*sin(.85*s+x*2.)+.13*cos(.62*s+6.2*x)+m*.43;
      for(int i=0;i<2;i++){
        float side=i==0?-1.:1.;
        float h=(17.42-side*p.x)/max(.01,side*ray.x);
        float z=s-ray.y*h+ripple;
        int idx=int(mod(floor(z/24.)*3.+(i==0?1.:0.),8.));
        float center=mod(z,96.);
        float offsetBillboard=center>=24.&&center<48.?3.:center>=48.&&center<72.?-3.:0.;
        float du=mod(z,24.)-12.+offsetBillboard;
        float blur=abs(du);
        float panel=(1.-smoothstep(3.,10.,blur))*(1.-smoothstep(3.,8.,abs(h-9.)));

        vec2 st=vec2(.5-side*du/11.3,.5+(h-7.11+ripple*.4)/4.);
        vec2 base=vec2(mod(float(idx),2.),3.-floor(float(idx)*.5));
        vec3 neonPrint=textureLod(marquee,(base+clamp(st,.015,.985))*vec2(.5,.25),2.25).rgb;
        float screenMask=1.-smoothstep(.42,.55,max(abs(st.x-.5),abs(st.y-.5)));
        color+=palette[idx]*panel*wet*(.10+.32*n)*(.87+.13*sin(time*2.+z));
        color+=neonPrint*screenMask*wet*.38;
      }

      float lamp=abs(mod(s-4.,24.)-12.);
      float trail=abs(mod(s+ray.y*(-8.4)-48.+ripple+48.,96.)-48.);
      vec3 festive=mix(vec3(1.,.04,.09),vec3(1.,.57,.14),step(.14,fract((p.x+8.4*ray.x)*.68)));
      if(s-ray.y*8.4<1190.)color+=festive*exp(-trail*.55)*n*wet*.38;
      color+=vec3(1.,.56,.19)*exp(-.54*abs(x-9.9+ripple)-.16*lamp)*(.17+.85*m)*wet;
      color+=vec3(.57,.74,.96)*smoothstep(11.45,12.1,x+.34*n+.08*sin(s*4.));
      // Twin pools of light from the convoy wash across the lane markers.
      float ahead=cameraPosition.z-p.y;
      float spot=abs(abs(p.x-cameraPosition.x)-1.5);
      color+=vec3(.62,.54,.34)*exp(-.058*spot*spot-.005*pow(abs(ahead-22.),2.))*(.12+.15*n);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`
  })
  const plane=new T.PlaneGeometry(48,3456).rotateX(-Math.PI/2).translate(0,0,-1200)
  return new T.Mesh(plane,pavement)
}

export function makeManhattan(scene){
  const root=new T.Group(),time={value:0},map=atlas()
  root.name='Manhattan • Broadway'
  scene.add(root)
  const road=street(time,map);root.add(road)
  const basic=new T.MeshBasicMaterial(),billboard=new T.MeshBasicMaterial({map,color:new T.Color(1.7,1.7,1.7)})

  // Street masonry and office windows share one instanced pass. Encode a
  // window grid as a varying only on façades, leaving the ornaments solid.
  basic.onBeforeCompile=shader=>{
    shader.uniforms.streetTime=time
    shader.vertexShader='varying vec3 district;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 wall=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 dim=abs(vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z));
      bool office=dim.x>4.&&dim.y>8.&&abs(normal.y)<.2;
      district=vec3(abs(normal.x)>.5?wall.z:wall.x,wall.y,office?1.:0.);
      vColor*=.77+.22*normal.y+.12*normal.z;
    `)
    shader.fragmentShader='varying vec3 district;uniform float streetTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(district.z>.5){
        vec2 st=district.xy*vec2(.65,.326);
        vec2 f=abs(fract(st)-.5);
        float id=fract(52.982*fract(dot(floor(st),vec2(.06711,.005837))));
        vec3 glow=mix(vec3(.24,.57,.98),vec3(1.,.66,.25),step(.31,id));
        float pane=(1.-smoothstep(.275,.31,f.x))*(1.-smoothstep(.305,.35,f.y))*smoothstep(.01,.033,f.x);
        diffuseColor.rgb+=glow*pane*step(.22,id)*(.18+.64*id);
        diffuseColor.rgb+=.042*smoothstep(.43,.48,f.x);
      }
      if(diffuseColor.r>1.||diffuseColor.g>1.||diffuseColor.b>1.)
        diffuseColor.rgb*=1.+.21*sin(streetTime*3.+district.y*1.6+district.x*.42);
    `)
  }
  billboard.onBeforeCompile=shader=>{
    shader.uniforms.neonTime=time
    shader.fragmentShader='uniform float neonTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float row=floor(vMapUv.y*4.)+floor(vMapUv.x*2.)*4.;
      float flash=sin(neonTime*2.7+row);
      diffuseColor.rgb*=1.+.18*flash+.65*pow(max(0.,sin(34.*vMapUv.y-3.1*neonTime)),14.);
    `)
  }
  const boxes=new T.BoxGeometry(),round=new T.OctahedronGeometry(),trees=new T.ConeGeometry(1,1,7)
  const m=new T.Object3D(),c=new T.Color(),groups=[]
  const reserved=z=>Math.abs(z+400*Math.round(-z/400))<6&&z< -200&&z> -2200
  const iron=0x172239,white=0xe0f3ff,amber=0xffb644,red=0xd82043,green=0x096252
  const {sin,cos,PI}=Math
  for(let k=-1;k<16;k++){
    const block=new T.Group(),start=k*192
    root.add(block);groups.push([block,start])
    const parts=[[],[],[]],pos=[],uv=[],ix=[]
    function sign(i,x,y,z,w,h,ang){
      const o=pos.length/3,dx=cos(ang)*w/2,dz=-sin(ang)*w/2
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        pos.push(x+a*dx,y+b*h/2,z+a*dz)
        uv.push((i%2+.5+.49*a)/2,1-((i>>1)+.5-.48*b)/4)
      }
      ix.push(o,o+1,o+2,o,o+2,o+3)
    }
    function box(x,y,z,w,h,d,col,bright=1,angle=0,kind=0,yaw=0){
      parts[kind].push([x,y,z,w,h,d,col,bright,angle,yaw])
    }
    const gem=(x,y,z,r,col,b=3)=>box(x,y,z,r,r,r,col,b,0,1)
    for(let j=0;j<8;j++){
      const n=k*8+j,z=-24*n-12,cross=j%4===1
      for(const a of [-1,1]){
        const i=(n*3+(a<0?1:0))&7,tint=paint[i],brown=[0x3c2b44,0x2d233b,0x253454,0x412c37][i%4]
        const x=12.8*a,v=z-4
        // At crossings leave a real gap between the shops and sidewalk curbs.
        const dz=cross?6:j%4===2?-6:0
        const l=24-Math.abs(dz),q=z+dz/2,height=9+i%4*2
        box(18.9*a,.08,q,13.8,.22,l,0x8597ae)
        box(13*a,.17,q,1.76,.29,l,white)
        box(21*a,height/2,q,5.9,height,l-.5,brown)
        box(21*a,height,q,6.41,.4,l,white)
        box(17.2*a,4.52,q,2.1,.61,l,red)
        box(16.1*a,4.55,q,.09,.21,l,tint,3)
        box(17.1*a,4.9,q,2.33,.18,l,white)
        for(let u=0;u<6;u++){
          const f=q+(u-2.5)*l/6
          box(18*a,2.3,f,.18,3.54,l/6-.36,(u+i)%3?amber:tint,1.3)
          box(17.8*a,2.2,f,.16,3.74,.096,iron)
          box(17.9*a,3.25,f,.23,.09,l/6,iron)
          box(17.9*a,6.7,f,.21,2.4,l/6-.62,(u+i)%4?0xffe6a8:0x374463)
          box(12.85*a,.24,f,.46+.35*sin(f),.36+.19*cos(f),l/6*.77,white,1,0,1)
        }
        // Luminous corner blades face approaching traffic, paired with a longer
        // marquee over the glass storefront and a narrow rim of bulbs.
        sign(i,17.42*a,7.11,q,11.3,4,-a*PI/2)
        box(16.9*a,9.4,z,6.5,3.8,.33,tint,1.65)
        sign(i,16.9*a,9.4,z+.18,6.26,3.56,0)
        if(i%3!==1){
          box(19*a,14,q,2,9,12,iron)
          sign((i+2)%8,17.92*a,14,q,11.8,8.5,-a*PI/2)
          box(18*a,18.3,q,.6,.35,12.4,tint,2)
        }

        const edge=17.72*a,roof=a*21.6
        // Lit cornices, vertical piers and small triangular pennants.
        box(edge,height-.53,q,.7,.42,l-.28,0x714451)
        box(edge,height-.23,q,.75,.095,l-.34,tint,2.4)
        for(const e of [-1,1]){
          const end=q+e*(l*.5-.53)
          box(edge,height*.5,end,.45,height,.53,iron)
          box(a*17.46,height*.53,end,.072,height*.84,.11,amber,1.66)
          box(edge,height,end,.83,.44,.96,white)
          box(16.42*a,4.2,end,.19,1.09,.77,e>0?green:red,1,.27*a)
        }
        // At lift-off the shops give way to a canyon of taller setbacks.
        const zone=Math.floor(41*(1+sin(n*3.81+a*74.7)))%8
        const rise=n>=48
        if(zone<=(rise?3:1)){
          const h=height+(rise?14:8)+zone*3
          box(roof,(h+height)/2,q,5.6,h-height,l-3,brown)
          box(roof,h,q,6.11,.48,l-2.5,white)
          for(const d of [-1,1]){
            const f=q+d*(l/2-1.6)
            box(18.64*a,(h+height)/2,f,.42,h-height,.7,iron)
            box(18.38*a,(h+height)/2,f,.21,h-height,.17,tint,2.8)
          }
          if(zone<1){
            // Art Deco crown with sequential tiers and a glowing spire.
            for(let u=0;u<4;u++){
              const w=5.6-.86*u,y=h+1.23+u*2.35
              box(roof,y,q,w,2.3,w*2.18,brown)
              box(roof,y+.86,q,w+.14,.26,w*2.18+.08,u%2?0x2ce6ae:red,2)
              for(let d=-2;d<=2;d++)box(roof-a*w*.51,y,q+d*w*.43,.14,1.74,.22,amber,2.8)
            }
            box(roof,h+12.3,q,.3,6,.31,amber,2)
            gem(roof,h+15.35,q,.45,red,4)
          }else{
            // Tiny glowing windows continue around an open-air observation deck.
            box(roof,h+.55,q,4,1.2,l-4,iron)
            box(roof,h+1.24,q,4.3,.15,l-3.8,amber,2)
            for(let dot=-3;dot<=3;dot++)gem(roof-a*2,h+1.55,q+dot*1.65,.18,dot%2?red:amber)
          }
        }else if(zone<6){
          // A cedar water tank with an octagonal plan, steel hoops and snow cap.
          const f=q+3.26
          for(const d of [-1,1])for(const u of [-1,1]){
            box(roof+d,height+1.63,f+u,.23,3.3,.23,iron)
            box(roof,height+1.63,f+d,.136,3.54,.136,iron,1,u*.57)
          }
          box(roof,height+3.09,f,4.03,.22,4.04,iron)
          for(let b=0;b<8;b++){
            const angle=b*PI/4
            box(roof+1.54*cos(angle),height+5.23,f+1.54*sin(angle),.13,4.1,1.36,b%2?0xaf704d:0x7d4737,1,0,0,-angle)
          }
          for(let u=0;u<3;u++)for(let d=0;d<2;d++)box(roof,height+3.71+u*1.48+.01*d,f,3.24,.14,3.24,iron,1,0,0,d*.785)
          box(roof,height+7.86,f,2.69,1.62,2.69,white,1,0,2)
          gem(roof,height+8.81,f,.17,red)
        }else{
          // Rooftop firs carry illuminated ornaments and a tall star finial.
          const f=q+1.9
          for(let b=0;b<4;b++){
            const r=3.15-b*.48,y=height+2.35+b*2.03
            box(roof,y,f,r,4.72,r,green,1.2,0,2)
            box(roof,y+.61,f,r*.83,4.12,r*.83,white,.78,0,2)
            for(let u=0;u<10;u++){
              const phase=u*1.83
              gem(roof+r*.89*cos(phase),y-1.7+.3*sin(u),f+r*.89*sin(phase),.216,u%3?tint:amber,3.5)
            }
          }
          for(let b=0;b<4;b++)box(roof,height+11.53,f,.21,b%2?2.36:3.26,.2,amber,3,b*PI/4)
          gem(roof,height+11.53,f,.54,white)
        }

        // Shooting stars edge the skyline above the final kilometre.
        // Gold wire faces the oncoming sleigh and the comet tail recedes
        // down the avenue, revealing its depth as the player comes abreast.
        if(rise&&j===3&&a===(k%2?1:-1)){
          const y=height+36,hx=a*21
          box(hx,y-18,q,.36,36,.36,iron)
          for(let u=0;u<10;u++){
            const angle=u*PI/5,R=u%2?3.5:7.85,N=u%2?7.85:3.5
            const px=R*sin(angle),py=R*cos(angle)
            const dx=N*sin(angle+PI/5)-px,dy=N*cos(angle+PI/5)-py
            box(hx+px+dx/2,y+py+dy/2,q,Math.hypot(dx,dy)+.14,.36,.39,amber,3.8,Math.atan2(dy,dx))
            gem(hx+px,y+py,q,.47,white,3)
          }
          for(let row=-1;row<=1;row++){
            for(let u=0;u<23;u++){
              const v=u/22
              gem(hx+a*(v*6+row*.7),y+row*(v+1.6)+4.2*sin(4.1*v)-v*8,q-1.6*u,.48-.31*v,row===0?amber:0xffe6bc,4)
            }
          }
        }
        // Iron lanterns, golden globes, evergreen wreaths with holly berries.
        const skyway=n>=50
        if(!reserved(v)){
          box(x,3.83,v,.14,7.66,.14,iron)
          box(x,.65,v,.39,1.3,.39,iron)
          box(a*(skyway?13.9:11.88),7.66,v,2.35,.135,.14,iron)
          box(a*(skyway?14.91:10.91),7.25,v,.46,.74,.48,amber,5)
          box(a*(skyway?14.91:10.91),7.69,v,.74,.16,.72,iron)
          for(let b=0;b<12;b++){
            const w=b*PI/6,lx=x+.52*sin(w),ly=4.5+.52*cos(w)
            gem(lx,ly,v+.22,.20,green,1)
            gem(lx,ly,v+.44,.081,b%3?amber:red)
          }
          for(const h of [-1,1])box(x+h*.25,3.99,v+.39,.52,.33,.15,red,1,h*.42)
        }
        if(cross&&!reserved(z-6)&&!skyway){
          // A signal bridge high enough for the entire convoy.
          box(x,4.4,z-6,.19,8.8,.19,iron)
          box(a*9.4,8.8,z-6,7.2,.15,.15,iron)
          box(a*6,7.93,z-6,.73,1.85,.49,amber)
          box(a*6,7.93,z-5.73,.63,1.72,.1,iron)
          for(const d of [-1,0,1])gem(a*6,7.93+.53*d,z-5.58,.23,d<0?0x1dff9c:0x462c33,d<0?5:1)
        }else if(!cross&&!reserved(z+1)){
          const tx=14.75*a,tz=z+1
          box(tx,1,tz,.49,2,.49,0x69352a)
          for(let u=0;u<3;u++){
            const r=1.77-.37*u,y=2.15+1.23*u
            box(tx,y,tz,r,2.98,r,green,.72+u*.16,0,2)
            box(tx,y+.33,tz,r*.84,2.59,r*.84,white,1,0,2)
            for(let f=0;f<7;f++){
              const angle=f*2.7
              gem(tx+.88*r*cos(angle),y-.88+.15*sin(f),tz+.88*r*sin(angle),.108,f%2?amber:tint)
            }
          }
          gem(tx,6.15,tz,.27,amber,5)
          // Hydrants and blue post boxes.
          if(!reserved(z+7)){
            box(x,.69,z+7,.4,.91,.4,red)
            box(x,.92,z+7,.72,.21,.23,red)
            gem(x,1.2,z+7,.24,red,1)
          }
          if(!reserved(z-8)){
            box(14*a,.9,z-8,.9,1.35,1.27,0x124d99)
            box(14*a,1.6,z-8,.93,.14,1.3,white)
            box(14*a,1.21,z-7.34,.66,.17,.06,iron)
          }
        }
      }
      if(cross&&!reserved(z-12)&&n<50){
        for(let b=-28;b<=28;b++){
          const u=b/28,x=12.8*u,y=8.3+1.6*u*u
          box(x,y,z-12,.52,.13,.14,green,1,.24*u)
          gem(x,y-.16,z-12,.112,b%3?amber:red,4)
        }
      }
    }
    parts.forEach((list,index)=>{
      const batch=new T.InstancedMesh([boxes,round,trees][index],basic,list.length)
      for(let j=0;j<list.length;j++){
        const [x,y,z,w,h,d,col,b,angle,yaw]=list[j]
        m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(0,yaw,angle);m.updateMatrix()
        batch.setMatrixAt(j,m.matrix);batch.setColorAt(j,c.setHex(col).multiplyScalar(b))
      }
      block.add(batch)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix)
    block.add(new T.Mesh(g,billboard))
  }
  function update(run,t,dt,preview){
    time.value=t
    for(const [obj,start] of groups)obj.visible=run.p.s>start-473&&run.p.s<start+290
  }
  function dispose(){
    root.removeFromParent()
    root.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()})
    for(const v of [road.material,basic,billboard,map,boxes,round,trees])v.dispose()
    root.clear()
  }
  update({p:{s:0}},0)
  return {root,update,dispose}
}
