import * as T from 'three'
const {abs,sin,cos,floor,max}=Math,ease=T.MathUtils.smoothstep
const sides=[-1,1],dark=0x171831,ivory=0xfff1bc,red=0xff2144
const dyes=[0xe52749,0x04ac9e,0xffac20,0x548cff,0xe33097,0x7742b0,0x277762]
const faces=[0xffb184,0x994933,0xc37a50]

export function makeCitylife(scene,index){
  const ny=index===3,rain=index===2,root=new T.Group(),m=new T.Object3D(),c=new T.Color()
  scene.add(root)
  function pool(g,capacity,material=new T.MeshLambertMaterial()){
    const b=new T.InstancedMesh(g,material,capacity)
    b.count=0;b.frustumCulled=false
    b.setColorAt(0,c);b.instanceColor.setUsage(T.DynamicDrawUsage);b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(b)
    return b
  }
  const box=pool(new T.BoxGeometry(),1060),orb=pool(new T.SphereGeometry(.5,7,5),768)
  const lamps=pool(new T.SphereGeometry(.5,6,4),128,new T.MeshBasicMaterial({toneMapped:false}))
  const puddle=pool(new T.PlaneGeometry(1,1).rotateX(-1.571),104,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec3 c;varying vec2 v;void main(){v=uv-.5;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 c;varying vec2 v;void main(){gl_FragColor=vec4(c,exp(-dot(v,v)*19.)*(.44+.18*cos(v.y*199.)));}`
  }))
  let x,y,z,k
  function part(batch,col,u,v,w,a,b=a,d=a,r=0,light=1){
    m.position.set(x+u*k,y+v*k,z+w*k);m.scale.set(a*k,b*k,d*k);m.rotation.x=r
    m.updateMatrix();batch.setMatrixAt(batch.count,m.matrix)
    batch.setColorAt(batch.count++,c.setHex(col).multiplyScalar(light))
  }
  function update(run,p,t){
    root.userData.begin?.()
    for(const b of root.children)b.count=0
    // Generate moving rows in world coordinates. Fade the distant end of
    // the row and allow room behind the chase camera before recycling.
    for(const side of sides)for(const dir of sides){
      const shift=dir*1.35*t+11*dir+5*side
      for(let j=floor((p.s-shift)/21)-2;j<(p.s-shift)/21+7;j++){
        for(let l=0;l<2+(j%3===0);l++){
          const i=abs(j*13+l+side*31+dir*11+9999),s=j*21+shift+l*2.7+3*sin(j*2.1+dir),d=s-p.s
          k=(1-ease(d,88,138))*ease(d,-38,-24)
          if(!k)continue
          x=side*(ny?16.68+dir*.46:15.63+dir*.71)+.1*sin(i);z=-s
          y=ny?.19*ease(abs(s%96-48),5,7):0
          for(const h of run.list||run.tasks||[])if(abs(h.x-x)<7.5)k*=ease(abs(s-h.s),h.type==='land'?12:7,16)
          if(!k)continue
          k*=.88+.09*(i%4)
          const a=t*5.8+i,step=sin(a)*.46,bob=.035*cos(2*a)
          if(i%7===1&&root.userData.passer?.((i>>1)&1,x,y,z,k,a,dir,side))continue
          const coat=dyes[i%7],scarf=dyes[(i+3)%7]
          for(const e of sides){
            const r=e*step
            const lift=.12*max(0,e*dir*cos(a))
            part(box,dark,e*.122,.4+lift/2,-.33*sin(r),.17,.69-lift,.19,r)
            part(box,dark,e*.122,.086+lift,-.62*sin(r)-dir*.05,.2,.17,.31)
            part(box,coat,e*.293,1.08+bob,.25*sin(r),.15,.62,.19,-r)
          }
          y+=bob*k
          part(box,coat,0,.98,0,.52,.76,.41)
          part(orb,faces[i%3],0,1.55,0,.43)
          for(const e of sides)part(orb,dark,e*.086,1.535,-dir*.197,.052)
          part(orb,scarf,0,1.359,0,.61,.18,.51)
          part(box,scarf,.11,1.18,.24*dir,.135,.52,.09,dir*(.43+.2*sin(a)))
          part(orb,coat,0,1.72,0,.51,.31,.52)
          part(orb,ivory,0,1.886,0,.16)
          if(rain&&i%3){
            part(box,dark,.31,1.59,0,.039,1.34,.039)
            part(orb,scarf,.15,2.1,0,1.27,.46,1.27)
          }
        }
      }
      // Manhattan has its own moving, playable traffic. Elsewhere two
      // lanes each way arc around the landing buildings. Tokyo keeps left.
      if(!ny){
        const flow=rain?-side:side,offset=flow*t*(11+2*dir)+side*15+dir*9
        for(let j=floor((p.s-offset)/42)-1;j<(p.s-offset)/42+5;j++){
          const s=42*j+offset+8*sin(j*2+dir),d=s-p.s,i=abs(j+9901+side+dir*3),bike=i%4===0
          k=(1-ease(d,146,208))*ease(d,-42,-23)
          if(!k)continue
          x=side*(4+dir*2)
          for(const h of run.tasks||[]){
            const f=1-ease(abs(s-h.s),16,74)
            x+=f*(-Math.sign(h.x)*6.32-.22*x)
          }
          y=0;z=-s
          const col=dyes[i%7],pulse=1+.32*sin(7*t+i)
          if(bike){
            part(orb,col,0,.72,0,.59,.63,1.77)
            part(box,dark,0,1.1,0,.55,.81,.45,-flow*.38)
            part(orb,col,0,1.63,-flow*.21,.48)
          }else{
            part(box,col,0,.68,0,1.92,.74,4.27)
            part(box,0x243758,0,1.21,.17*flow,1.72,.59,2.43)
            part(box,col,0,1.52,.17*flow,1.73,.11,2.38)
          }
          for(const e of sides){
            for(const l of sides)if(!bike||l===1)part(orb,dark,bike?0:l*.93,.36,e*(bike?.76:1.35),.28,.72,.72)
            if(bike&&e===1)continue
            for(const h of sides){
              const tail=flow===h,u=bike?0:e*.69,w=h*(bike?.96:2.16),color=tail?red:ivory
              part(lamps,color,u,.8,w,.43,.21,.17,0,pulse*3)
              part(puddle,color,u,.055,w+2*h,1.84,1,tail?6:9,0,pulse)
            }
          }
        }
      }
    }
    // Small commuter aircraft above the playable airspace.
    for(const side of sides){
      const offset=side*(23*t+115)
      for(let j=floor((p.s-offset)/305);j<(p.s-offset)/305+1.35;j++){
        const s=j*305+offset
        k=ease(s-p.s,45,95)*(1-ease(s-p.s,285,387))
        if(!k)continue
        x=side*5;y=58+9*side;z=-s
        part(orb,ivory,0,0,0,2.28,2.58,15)
        part(box,ivory,0,0,0,16,.47,2.55)
        part(box,red,0,0,6*side,6,.47,1.4)
        part(box,red,0,1.33,6*side,.36,3,1.72,side*.35)
        for(const e of sides){
          part(orb,dark,e*3,-.74,0,1.28,1.28,3.8)
          part(lamps,e*side>0?0x38ffb1:red,e*8,0,0,.71,.67,.68,0,1+7*sin(4*t)**16)
        }
      }
    }
    for(const b of root.children)b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
  }
  return {root,update,dispose(){
    root.removeFromParent()
    for(const b of root.children){b.geometry.dispose();b.material.dispose();b.dispose()}
  }}
}
