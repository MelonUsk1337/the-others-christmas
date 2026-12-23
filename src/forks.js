import * as T from 'three'

const clamp=(v,a=-1,b=1)=>Math.min(b,Math.max(a,v))
const mix=(a,b,t)=>a+(b-a)*t
const ease=(a,b,d)=>{const u=clamp((d-a)/(b-a),0,1);return u*u*(3-2*u)}
const label=f=>String(f.penalty).replace('.',',')
const IN=126, OUT=125, R=2.45
const goldY=f=>f.road&&f.s===2140?19:f.y

// Anchor each fork to the existing ring line. Branches join the line again
// before the final approach to a roof, or the end of the course.
export function createForks(run){
  run.fork=null
  run.forks=[540,1340,2140].map((s,i)=>{
    const at=d=>run.rings.find(g=>g.s===s+d)
    const a=at(-49),b=at(26),c=at(106)
    const dir=(run.i+i)%2?1:-1
    if(b.x*dir<0){
      const last=run.tasks[2*i].x,next=run.tasks[2*i+1]?.x??0
      b.x=clamp(last*.4+dir*(7+run.i),-16,16)
      a.x=mix(last,b.x,.6)
      c.x=mix(b.x,next,.74)
    }
    return {s,dir,x:b.x,y:b.y,mid:b,src:a,dst:c,chosen:0,good:null,penalty:3+.5*run.i}
  })
  return run.forks
}

// Both the light geometry and the banking assist sample this same curve.
function lane(f,d,detour){
  const entering=ease(-63,0,d),exit=ease(detour?42:25,106,d)
  const width=Math.max(7,Math.abs(f.x))
  const miss=detour&&!f.road&&f.good===false?ease(0,39,d):0
  const x=detour?-f.dir*(6.5+11.5*miss):mix(f.dir*width,f.x,ease(0,26,d))
  const y=detour?goldY(f)+9*miss:f.y
  return [mix(mix(f.src.x,x,entering),f.dst.x,exit),mix(mix(f.src.y,y,entering),f.dst.y,exit)]
}

export function steerFork(run,u){
  const p=run.p
  const f=run.fork=run.forks.find(j=>j.s-p.s<=IN&&p.s-j.s<OUT)||null
  if(f)f.prevY=p.y
  if(!f||f.road||f.good!==false)return u
  // The headwind on the outer lane carries the team up the bank, then
  // releases them gradually towards the shared exit. Never rewrite p.x/s.
  const d=p.s-f.s
  const [x,y]=lane(f,d+16,true)
  const pull=.9*(1-ease(58,100,d))
  if(!pull)return u
  const steer=clamp((x-p.x-p.vx*.12)*.15)
  const lift=clamp((y-1.6-p.y-p.vy*.14)*.2)
  return {...u,steer:mix(u.steer||0,steer,pull),lift:mix(u.lift||0,lift,pull)}
}

export function resolveFork(run,s0,x0){
  const f=run.fork,p=run.p
  if(!f||f.chosen||p.s<f.s||s0>f.s)return
  const t=clamp((f.s-s0)/Math.max(.0001,p.s-s0),0,1)
  const x=mix(x0,p.x,t)*f.dir,y=mix(f.prevY??p.y,p.y,t)+1.55
  f.gold=Math.hypot(x+6.5,y-goldY(f))<=R
  f.good=f.gold||x>=2
  f.chosen=x>=2?f.dir:-f.dir
  if(f.gold){
    // There is a hoop on both branches but only one scoring opportunity.
    const g=f.mid
    f.mainX=g.x;f.mainY=g.y
    g.x=-6.5*f.dir;g.y=goldY(f)
    g.node?.position.set(g.x,g.y,-g.s)
    run.time+=3
    run.inform('shortcut','Guldport!  +3 s','#ffde76',p.x,p.y+1,-p.s-4)
  }else if(f.good){
    run.energy=Math.min(1,run.energy+.24)
    run.inform('shortcut','Genväg!  +24 % turbo','#81ffdf',p.x,p.y+1,-p.s-4)
  }else{
    run.surf=null
    run.time=Math.max(0,run.time-f.penalty)
    run.inform('detour','Omväg  −'+label(f)+' s','#ffba7d')
    if(!run.time)run.end(false)
  }
}

export function forkHint(run){
  const f=run.fork
  if(!f||run.mode!=='fly'||run.shot)return null
  const d=f.s-run.p.s
  if(d< -94)return null
  if(f.gold)return {guide:'Guldport  +3 s',help:'Följ guldspåret'}
  if(f.chosen)return f.good?{guide:'Genväg',help:'Följ det turkosa spåret'}:
    {guide:'Omväg  −'+label(f)+' s',help:'Följ den yttre kurvan tillbaka'}
  const offset=goldY(f)-run.p.y-1.55
  const hint=Math.abs(offset)>2&&!(f.road&&f.s<1400)?(offset>0?'↑ Stig ':'↓ Dyk ')+Math.round(Math.abs(offset))+' m till guld':'Pricka guldporten'
  return {guide:f.dir<0?'← Turbo  ·  +3 s →':'← +3 s  ·  Turbo →',
    help:hint+' · Miss −'+label(f)+' s'}
}

const vertexShader=`
varying vec2 v; varying float dist;
void main(){
 v=uv;
 vec4 p=modelViewMatrix*vec4(position,1.);
 dist=-p.z;
 gl_Position=projectionMatrix*p;
}`
const fragmentShader=`
uniform float clock,fade;
uniform vec3 tint;
varying vec2 v; varying float dist;
void main(){
 float u=2.*v.x-1., a=abs(u), z=v.y*8.-clock*1.72;
 float curtain=pow(.5+.5*cos(25.*u+sin(z*1.2+u*3.)+z),4.);
 float shimmer=pow(.5+.5*sin(6.283*z+u),6.);
 float edge=exp(-abs(a-.78)*19.);
 float strength=edge*(1.+.7*shimmer)+(.13+.22*curtain+.15*shimmer)*(1.-smoothstep(.76,1.,a));
 vec3 c=tint*strength+vec3(.3,.48,1.)*edge*shimmer;
 float alpha=fade*smoothstep(0.,.16,v.y)*(1.-smoothstep(.86,1.,v.y))*smoothstep(3.,16.,dist)*(1.-smoothstep(135.,245.,dist));
 gl_FragColor=vec4(c,alpha);
}`

export function makeForkView(scene){
  const root=new T.Group()
  root.visible=false;root.name='Julvägar';scene.add(root)
  const count=82
  const transparent={transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}
  const lanes=[false,true].map(detour=>{
    const tint=new T.Color(detour?0xffc332:0x42ffcb)
    const uniforms={tint:{value:tint},clock:{value:0},fade:{value:0}}
    const geo=new T.PlaneGeometry(1,1,6,count)
    const road=new T.Mesh(geo,new T.ShaderMaterial({...transparent,uniforms,vertexShader,fragmentShader}))
    const gate=new T.Group()
    const frame=new T.MeshBasicMaterial({...transparent,color:tint.clone().multiplyScalar(2)})
    const arch=new T.Mesh(new T.TorusGeometry(6.4,.15,5,50,Math.PI),frame)
    arch.scale.y=1.38;arch.position.y=-1.67
    gate.add(arch)
    const flecks=new T.InstancedMesh(new T.OctahedronGeometry(.28),frame,19)
    const dummy=new T.Object3D()
    for(let i=0;i<19;i++){
      const a=i/18*Math.PI
      dummy.position.set(6.43*Math.cos(a),8.83*Math.sin(a)-1.67,0)
      dummy.scale.y=i%3?.96:2.32
      dummy.updateMatrix()
      flecks.setMatrixAt(i,dummy.matrix)
    }
    gate.add(flecks)
    const glyph=new T.Shape()
    if(detour){
      // A clock over a narrow, true-to-size target.
      gate.add(new T.Mesh(new T.TorusGeometry(R,.131,5,40),frame))
      glyph.moveTo(-.13,1.07);glyph.lineTo(.13,1.07);glyph.lineTo(.13,0);glyph.lineTo(.78,-.29);glyph.lineTo(.66,-.56);glyph.lineTo(-.13,-.14)
    }else{
      glyph.moveTo(-2.7,.55);glyph.lineTo(.09,.55);glyph.lineTo(-.36,2.1)
      glyph.lineTo(2.62,0);glyph.lineTo(-.36,-2.1);glyph.lineTo(.09,-.55);glyph.lineTo(-2.7,-.55)
    }
    const sign=new T.Group(),face=new T.ShapeGeometry(glyph)
    sign.add(new T.Mesh(face,frame))
    if(detour)sign.add(new T.Mesh(new T.TorusGeometry(1.47,.15,4,30),frame))
    gate.add(sign)
    root.add(road,gate)
    function rebuild(f){
      const xyz=geo.attributes.position
      for(let j=0;j<=count;j++){
        const d=124-200*j/count
        const [x,y]=lane(f,d,detour)
        for(let i=0;i<=6;i++){
          const u=i/3-1
          xyz.setXYZ(j*7+i,x+u*5.7,y-1.9+u*u*.62,-f.s-d)
        }
      }
      xyz.needsUpdate=true
      geo.computeBoundingSphere()
      const [x,y]=lane(f,0,detour)
      gate.position.set(x,y,-f.s)
      sign.rotation.z=detour?0:-f.dir*.55
      sign.scale.x=detour?1:f.dir
    }
    return {rebuild,update(f,d,t){
      const selected=f.chosen&&(f.chosen===f.dir)===detour
      const fade=ease(-IN,-93,d)*(1-ease(85,OUT,d))
      gate.visible=d<0
      frame.opacity=fade*(1-ease(-14,0,d))*(.81+.15*Math.sin(t*5))
      sign.position.y=4.2+.22*Math.sin(t*3)
      uniforms.clock.value=t
      uniforms.fade.value=fade*(selected?1-ease(0,22,d):detour?.58:.93)
    }}
  })
  let last,ghost,miss
  return {root,update(run,t,show){
    const f=run.fork
    root.visible=!!(show&&f&&run.mode==='fly')
    if(!root.visible)return false
    const d=run.p.s-f.s
    if(f!==last){
      ghost?.removeFromParent()
      ghost=f.mid.node?.clone()
      if(ghost){
        ghost.position.set(-6.5*f.dir,goldY(f),-f.mid.s)
        root.add(ghost)
      }
    }
    if(ghost){
      if(f.gold)ghost.position.set(f.mainX,f.mainY,-f.mid.s)
      ghost.visible=d<14
      ghost.scale.setScalar(ease(-IN,-91,d)*(1-ease(0,14,d)))
      ghost.rotation.z=t*.2
    }
    for(const l of lanes){
      if(f!==last||miss!==f.good)l.rebuild(f)
      l.update(f,d,t)
    }
    last=f;miss=f.good
    return d<85
  }}
}
