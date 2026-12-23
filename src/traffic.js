import * as T from 'three'
const {sin,cos,min,max,abs,hypot}=Math,ease=T.MathUtils.smoothstep

// Passing distances are fixed so an approaching aircraft never follows the
// player into a delivery. The last pass is beyond the final fork and rejoins.
export function initTraffic(run){
  const n=run.i,passes=[n?184:276,978,1790]
  if(n>1)passes.push(2366)
  run.traffic={warning:'',crossings:passes.map((pass,j)=>{
    const g=run.rings.find(q=>q.s>=pass) || run.rings[run.rings.length-1]
    const snow=j===(n<2?1-n:3)
    return {pass,snow,bx:g.x*.65,by:snow?18:Math.max(14,g.y-1),dir:(j+n)%2?1:-1}
  })}
}
export function stepTraffic(run,dt){
  const {traffic:c,p}=run
  c.warning=''
  for(const a of c.crossings){
    const d=a.pass-p.s,m=p.s%400
    a.active=run.mode==='fly'&&d<205&&d>-30
    if(!a.active)continue
    const f=ease(d,20,164),snow=a.snow
    a.x=a.bx+a.dir*f*8*sin(d*.025)
    a.y=a.by+f*3.1*cos(d*.036)
    a.s=a.pass+4+d*(snow?.17:.67)
    a.bank=f*a.dir*.27*cos(d*.036)
    a.swing=.53*sin(2*run.clock)
    if(a.hit||run.shot||!run.i&&p.s<135||(m>300||m<37)&&p.s<2100||run.fork&&!run.fork.chosen)continue
    const dx=p.x-a.bx,dy=p.y+1.6-a.by
    if(d>0&&d<=140){
      if(snow&&abs(dx)<6.2)c.warning='Snögubbe! '+(dx<0?'← Vänster':'Höger →')
      if(!snow&&abs(dx)<11)c.warning='Flygplan! '+(dy<-4.4?'Håll lågt':dy>4.4?'Håll högt':dy<0?'↓ Dyk':'↑ Stig')
    }
    if(abs(d)>max(3.6,p.speed*dt)||run.fork&&p.s<run.fork.s+125)continue
    const hit=snow?hypot(dx,dy)<4.45||hypot(dx,dy-4.3)<3.15||
      hypot(dx-5*sin(a.swing),dy+2.7+5*cos(a.swing))<2.64 :
      abs(dx)<9.2&&abs(dy)<1.76||hypot(dx,dy)<3.15||
      abs(abs(dx)-3.4)<2.4&&abs(dy)<2.45
    if(!hit)continue
    a.hit=true;c.warning=''
    if(run.cooldown>0)continue
    run.energy=max(0,run.energy-.2);run.shake=.71;run.cooldown=1
    p.speed*=.76;p.vx+=dx<0?-3:3
    run.inform('ram','Smäll!  −20 % turbo','#ffae81',p.x,p.y+1.6,-p.s-4)
  }
}

// Only one pass visible at a time. Reuse three draws for the entire course.
export function makeTraffic(scene,run){
  const root=new T.Group(),dummy=new T.Object3D(),color=new T.Color()
  root.name='Mötande trafik'
  scene.add(root)
  const paint=new T.MeshStandardMaterial({roughness:.36,metalness:.1})
  function mesh(g,m,n){
    const b=new T.InstancedMesh(g,m,n)
    b.frustumCulled=false;b.count=0
    b.setColorAt(0,color)
    b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    b.instanceColor.setUsage(T.DynamicDrawUsage)
    root.add(b);return b
  }
  const ball=mesh(new T.SphereGeometry(1,14,9),paint,40)
  const box=mesh(new T.BoxGeometry(2,2,2),paint,25)
  const lamp=mesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({fog:false,toneMapped:false}),14)
  const red=0xe21739,white=0xfff8ec,ink=0x10213e,gold=0xffb827
  function part(m,c,x,y,z,w,h=w,l=w,r=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,l);dummy.rotation.z=r
    dummy.updateMatrix()
    m.setMatrixAt(m.count,dummy.matrix)
    m.setColorAt(m.count++,color.set(c))
  }
  function update(run,t,dt,preview){
    const a=run.traffic.crossings.find(v=>v.active)
    root.visible=!!(a&&!preview&&run.mode==='fly')
    if(!root.visible)return
    const d=a.pass-run.p.s
    root.position.set(a.x,a.y,-a.s);root.rotation.z=a.bank
    root.scale.setScalar(min(ease(d,-30,-16),1-ease(d,166,205)))
    ball.count=box.count=lamp.count=0
    if(root.userData.postPlane)root.userData.postPlane.visible=false
    if(!a.snow&&root.userData.postPlane&&a.pass!==978){
      const plane=root.userData.postPlane
      plane.visible=true
      plane.rotation.y=.065*Math.sin(t*1.6)
      const sea=!!plane.userData.float
      const nose=sea?5.27:7.19
      const blink=.17+.36*max(0,sin(t*8))**5
      for(const h of [-1,1])part(lamp,h>0?0xff2849:0x42ff9b,h*8.46,sea?.74:1.17,.23,blink)
      for(let j=0;j<4;j++)part(box,0xb38449,0,0,nose,.075,1.41,.045,t*29+j*.7854)
      part(lamp,0xffdb9c,0,0,nose+.11,.22)
    }else if(!a.snow){
      // Polished twin-engine Christmas post plane.
      part(ball,red,0,0,0,1.31,1.44,5.25)
      part(ball,white,0,-.34,0,1.34,.9,5.24)
      part(ball,ink,0,.76,2,1.04,.94,2.38)
      part(box,red,0,1.44,-4.41,.2,1.72,.87)
      part(box,white,0,1.17,-4.05,3.54,.12,.87)
      part(box,gold,0,2.55,-4.41,.23,.23,.9)
      part(ball,red,0,0,4.78,.73,.76,.58)
      for(const h of [-1,1]){
        part(ball,white,h*4,-.13,0,4.6,.27,1.58,h*.038)
        part(ball,red,h*7.57,0,0,1.09,.2,1.04)
        part(ball,red,h*3.4,0,.1,.79,.86,2.03)
        part(ball,ink,h*3.4,0,1.94,.56,.58,.44)
        for(let i=0;i<2;i++)part(box,ink,h*3.4,0,2.46,.133,1.65,.079,t*27*h+i*1.57)
        part(ball,gold,h*3.4,0,2.56,.34,.34,.45)
        for(let i=0;i<4;i++)part(ball,ink,h*(1.29-.05*i),.21,1-i*.95,.13,.24,.31)
        const blink=.31+.44*max(0,sin(t*8))**5
        part(lamp,0xff0a15,h*8.46,0,.55,blink)
        part(lamp,0xfff8cb,h*2,-.08,1.52,.49)
        part(lamp,0xfff8cb,h*2,-.08,1.52,1.11,.1,.1)
      }
    }else{
      // Snowman balloon, with a pendulum hung below the envelope.
      part(ball,white,0,0,0,3.5)
      part(ball,white,0,4.35,0,2.37)
      part(ball,red,0,2.67,0,2.77,.67,2.7)
      part(box,red,1.36,1.6,2.78,.55,1.49,.18,.27)
      part(ball,ink,0,6.12,0,2.8,.26,2.52)
      part(box,ink,0,7.09,0,1.49,1.09,1.38)
      part(box,red,0,6.62,0,1.53,.27,1.42)
      part(ball,0xff7810,.24,4.44,2.33,.57,.45,1.29)
      for(const h of [-1,1]){
        part(ball,ink,h*.85,5.05,2.09,.33)
        part(lamp,white,h*.85-.07,5.14,2.39,.12)
        part(box,0x964327,3.85*h,1,0,2.1,.19,.19,h*.53)
        part(ball,red,5.66*h,2,0,.8,.93,.8,h*.53)
        part(ball,ink,h*.83,4,2.21,.17)
        part(ball,ink,h*.44,3.76,2.28,.17)
      }
      for(const h of [-1,0,1])part(ball,ink,0,h*1.03,3.43-.19*h*h,.31)
      const u=a.swing,x=5*sin(u),y=-2.7-5*cos(u)
      part(box,gold,x*.5,(y-2.7)*.5,0,.075,2.5,.075,u)
      part(box,red,x,y,0,1.2,1.2,1.2,u)
      part(box,gold,x,y,0,.26,1.24,1.24,u)
      part(box,gold,x,y,0,1.24,.26,1.24,u)
    }
    for(const b of [box,ball,lamp])b.instanceColor.needsUpdate=b.instanceMatrix.needsUpdate=true
  }
  return {root,update,dispose(){
    root.removeFromParent()
    paint.dispose();lamp.material.dispose()
    for(const b of [box,ball,lamp]){b.geometry.dispose();b.dispose()}
  }}
}
