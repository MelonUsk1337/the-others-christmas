import {makeCitylife} from './citylife.js'
import {makeWildlife} from './wildlife.js'
import {makeRevenge} from './revenge.js'
import {makeRival} from './rival.js'
import {makeWishes} from './wishes.js'
import {makeDamage} from './damage.js'
import {makeFish} from './fish.js'
import {makeAvenue} from './avenue.js'
import {makeManhattan} from './manhattan.js'
import {makeCrash} from './crash.js'
import {makeTraffic} from './traffic.js'
import {makeForkView} from './forks.js'
import {makeCombat} from './combat.js'
import {makeSlope} from './slope.js'
import {alpineCamera} from './alpine-camera.js'
import {makePowder} from './powder.js'
import {makePlume} from './plume.js'
import {setChase} from './chase.js'
import {makeBends} from './route-curve.js'
import * as T from 'three'
import {makeSky} from './sky.js'
import {makeDust} from './stardust.js'
import {makeTeam} from './team.js'
import {makeValley} from './valley.js'
import {makeWorld} from './world.js'
import {makeParticles} from './particles.js'
import {makeRoute,makeGlow} from './magic.js'
import {monkey,makeTroll,ring,hazard,house,gift} from './props.js'
import {stages,clamp,smooth,mix,shotAt,end} from './run.js'
import {workshop,dress} from './workshop.js'
import {cinematicPose} from './cinematics.js'
import {trickPose} from './downhill.js'
const V=T.Vector3,C=T.Color
const v=new V(),aim=new V(),sunrise=new C(0xffbb95),warm=new C(0xffe6bd)
const fogs=stages.map(b=>new C(b[2]))
const workshopReady=workshop()
function dispose(root){
  const res=new Set()
  root.traverse(o=>{if(o.isMesh&&!o.userData.mini){res.add(o.geometry);res.add(o.material)}})
  for(const item of res)item.dispose()
  root.removeFromParent()
}
function shadow(){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float strength;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.001,.006,.04,strength*pow(max(0.,1.-d*d),3.));}'})
  const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2)
  const root=new T.Group()
  for(const [x,z,w,h] of [[0,0,6,9],[-1,-4,2.4,4],[1,-4,2.4,4],[-1,-7.2,2.4,4],[1,-7.2,2.4,4],[0,-10.7,2.4,4]]){
    const o=new T.Mesh(g,m);o.scale.set(w,1,h);o.position.set(x,0,z);root.add(o)
  }
  return {root,m}
}
export class View{
  constructor(stage){
    this.mobile=navigator.maxTouchPoints>0||innerWidth<700||document.body.classList.contains("mobile")
    this.r=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false})
    this.r.debug.onShaderError=(gl,program,vertex,frag)=>{
      const error=document.getElementById('error');error.hidden=false
      error.textContent=(gl.getProgramInfoLog(program)||'')+' '+gl.getShaderInfoLog(vertex)+' '+gl.getShaderInfoLog(frag)
    }
    this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFShadowMap
    this.r.domElement.setAttribute('aria-label','The Others Christmas • 3D')
    stage.append(this.r.domElement)
    const scene=this.scene=new T.Scene()
    scene.fog=new T.Fog(fogs[0],110,395)
    this.camera=new T.PerspectiveCamera(60,1,.24,1400)
    this.glow=makeGlow(this.r);this.bends=makeBends()
    this.hemi=new T.HemisphereLight(0xd0e6ff,0x9284bf,1.65)
    const key=this.key=new T.DirectionalLight(0xffdca2,2)
    key.castShadow=true;Object.assign(key.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:.25,far:158});key.shadow.camera.updateProjectionMatrix()
    const shadowSize=this.mobile?768:1536;key.shadow.mapSize.set(shadowSize,shadowSize);key.shadow.bias=-.0002;key.shadow.normalBias=.035
    this.rim=new T.DirectionalLight(0x74cfff,1.65);this.rim.position.set(-5,3,-7)
    this.fill=new T.PointLight(0xffb54d,17,9,2)
    this.team=makeTeam();this.dust=makeDust(scene,this.team,this.mobile);this.shadow=shadow();this.guide=makeRoute(scene)
    this.junctions=makeForkView(scene);this.bends.add(this.junctions.root)
    scene.add(this.team.root,key,key.target,this.hemi,this.rim,this.fill,this.shadow.root)
    this.presents=gift();this.presents.scale.setScalar(1.7);scene.add(this.presents)
    this.workshops=new T.Group();scene.add(this.workshops)
    this.quality=1;this.bob=0;this.mean=16;this.frames=0
    this.resize()
  }
  resize(){
    const x=innerWidth||1200,y=innerHeight||720
    const ratio=Math.min(this.mobile?1.32:1.7,devicePixelRatio||1,Math.sqrt((this.mobile?580000:2350000)/(x*y)))*this.quality
    const w=Math.round(x*ratio),h=Math.round(y*ratio)
    this.r.setSize(w,h,false);this.glow.size(w,h)
    this.camera.aspect=x/y;this.camera.updateProjectionMatrix()
  }
  async load(run){
    const n=run.i,scene=this.scene
    if(this.alpine){
      this.alpine.slope.dispose();this.alpine.sky.dispose();this.alpine.particles.dispose()
      this.alpine.sun.shadow.dispose()
      this.alpine=null
    }
    this.avenue?.dispose();this.avenue=null;this.street?.dispose();this.street=null;this.crash?.dispose();this.crash=null
    this.fish?.dispose();this.fish=null
    this.combat?.dispose();this.combat=null;this.traffic?.dispose();this.traffic=null
    for(const key of ['rival','revenge','damage','wishes','life']){this[key]?.dispose();this[key]=null}
    if(run.solo){
      // A standalone ride does not allocate the 2.4 km delivery route.
      this.team.root.removeFromParent()
      if(this.props){dispose(this.props);this.props=null}
      for(const key of ['powder','plume','world','sky','particles','valley']){
        this[key]?.dispose()
        this[key]=null
      }
      this.last=-1
      this.startAlpine()
      this.turnView=this.bob=this.orbit=this.blend=this.chase=this.requested=0
      return
    }
    scene.add(this.team.root)
    if(run.road){this.street=makeManhattan(scene);this.avenue=makeAvenue(scene,run);this.crash=makeCrash(scene,run);this.bends.add(this.street.root,this.avenue.root)}
    if(n===4){this.fish=makeFish(scene);this.bends.add(this.fish.root)}
    if(run.gear){
      this.rival=makeRival(scene,run);this.revenge=makeRevenge(scene,run)
      this.wishes=makeWishes(scene);this.damage=makeDamage(scene)
      this.bends.add(this.rival.root,this.rival.counter,this.revenge.root,this.wishes.root)
    }
    this.life=n===0||n===4?makeWildlife(scene,n):makeCitylife(scene,n)
    this.bends.add(this.life.root)
    this.traffic=makeTraffic(scene,run);this.bends.add(this.traffic.root)
    this.combat=makeCombat(scene,run);this.bends.add(this.combat.root)
    if(this.last!==n){
      this.powder?.dispose();this.plume?.dispose();this.world?.dispose();this.sky?.dispose();this.particles?.dispose();this.valley?.dispose()
      this.sky=makeSky(scene,n);this.world=makeWorld(scene,n,421)
      this.valley=n?null:makeValley(scene);this.particles=makeParticles(scene,n)
      this.powder=n?null:makePowder(scene);this.plume=n?null:makePlume(scene)
      this.last=n
    }
    if(this.props)dispose(this.props)
    const group=this.props=new T.Group();scene.add(group)
    for(const a of run.monkeys){
      const m=a.visual=monkey();group.add(m.root,m.nut)
      m.root.position.set(a.x,a.y,-a.s);m.root.rotation.y=-Math.sign(a.x)*.46
      m.root.scale.x=-Math.sign(a.x)
    }
    for(const [i,o] of run.trolls.entries()){
      const [node,shot]=makeTroll(i);o.node=node;o.shot=shot;group.add(node,shot)
    }
    const hoop=ring()
    for(const o of run.rings){
      o.node=hoop.clone();o.node.position.set(o.x,o.y,-o.s);group.add(o.node)
    }
    const model=await workshopReady
    for(const [i,o] of run.hazards.entries()){
      o.node=hazard(n,i,o.kind==='globe'&&!model?'bauble':o.kind)
      if(o.kind==='globe'&&model){
        const house=model.clone();house.scale.setScalar(.175);house.position.y=-.96;house.rotation.y=-.26
        house.traverse(m=>{m.castShadow=false;m.userData.mini=true})
        o.node.add(house)
      }
      o.warning=o.node.getObjectByName('warning');group.add(o.node)
    }
    for(const o of run.tasks){if(run.road){o.node=this.crash.gate(o);continue}o.node=house(n,o.type,o.h);o.node.position.set(o.x,0,-o.s);group.add(o.node)}
    this.workshops.visible=n===0
    if(n===0&&!this.workshops.children.length){
      const base=await workshopReady
      if(base&&!this.workshops.children.length)for(const d of [32,86])for(const x of [-19,19]){
        const b=base.clone();b.position.set(x,-.2,-d);b.rotation.y=-Math.sign(x)*(d===32?1.06:1.28)
        this.workshops.add(b)
      }
    }
    if(run.extras){
      const pool={}
      for(const o of run.extras){
        o.node=(pool[o.h]??=house(n,'drop',o.h)).clone()
        o.node.position.set(o.x,0,-o.s)
        if(run.road)o.node.scale.x=.68
        group.add(o.node)
      }
    }
    // Delivery roofs must keep their original navigable height. Where the
    // glacial floor opens into a deep gorge, anchor each address to a snowy
    // rocky promontory rather than leaving its house suspended in mid-air.
    if(this.valley){
      const rock=new T.MeshStandardMaterial({color:0x71899c,roughness:.98,flatShading:true})
      const cap=new T.MeshStandardMaterial({color:0xd9eaf4,roughness:.91,flatShading:true})
      for(const a of [...run.tasks,...(run.extras||[])]){
        const y=this.valley.groundAt(a.x,a.s)
        if(y>=-.7)continue
        const base=Math.min(y,this.valley.groundAt(a.x-6,a.s-6),this.valley.groundAt(a.x+6,a.s+6))-2
        const rockNode=new T.Mesh(new T.CylinderGeometry(a.type==='land'?14:10,Math.max(13,Math.min(25,-base*.39)),.1-base,7,3),rock)
        rockNode.name='Grounded alpine delivery outcrop'
        rockNode.position.set(a.x,(base+.1)/2,-a.s);rockNode.rotation.y=a.s*.043
        rockNode.receiveShadow=true;group.add(rockNode)
        const snow=new T.Mesh(new T.CylinderGeometry(a.type==='land'?14:10,a.type==='land'?14.8:10.8,.65,7,1),cap)
        snow.position.set(a.x,-.23,-a.s);snow.rotation.y=rockNode.rotation.y;snow.receiveShadow=true;group.add(snow)
      }
    }
    await dress(this,run,group)
    this.bends.add(this.dust.road,this.powder?.root,this.props,this.workshops,this.guide.root,this.presents,scene.getObjectByName('Scenery'),scene.getObjectByName('Nordic highlands'))
    this.bob=0;this.orbit=0;this.blend=0;this.chase=0;this.requested=0
  }
  startAlpine(){
    const scene=new T.Scene()
    scene.fog=new T.Fog(0x9ab8e2,65,390)
    const sun=new T.DirectionalLight(0xffdb9c,2.55)
    sun.castShadow=true;sun.shadow.mapSize.setScalar(this.mobile?768:1536)
    Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:.1,far:170})
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00032;sun.shadow.normalBias=.043
    const hemi=new T.HemisphereLight(0xc0e1ff,0xa48ab4,1.48)
    const rim=new T.DirectionalLight(0x86bdff,1.36);rim.position.set(-5,3,-7)
    const fill=new T.PointLight(0xffab4a,16,8)
    scene.add(sun,sun.target,hemi,rim,fill)
    this.alpine={scene,sky:makeSky(scene,0),particles:makeParticles(scene,0),slope:makeSlope(scene),sun,hemi,fill}
  }
  drawAlpine(run,t,dt){
    if(!this.alpine)this.startAlpine()
    const {sun,hemi,sky,slope,scene,fill,particles}=this.alpine
    const {camera,team}=this,q=run.descent
    if(team.root.parent!==scene)scene.add(team.root)
    const meet=q.phase==='meet'||q.phase==='done'
    const dawn=.23+.43*smooth(80,635,q.s)
    const wind=2.1+1.95*Math.sin(1.47*t)
    const gust=.12+.34*smooth(222,296,q.s)*(1-smooth(324,408,q.s))
    scene.fog.color.set(0x8dafe0).lerp(sunrise,dawn*.72)
    sun.target.position.set(q.x,q.y-4,-q.s-10)
    sun.position.copy(sun.target.position).add(v.set(-41,45,-39))
    hemi.intensity=1.38+dawn*.55;sun.intensity=1.74+dawn*1.04
    fill.position.set(q.x,q.y+2.7,-q.s+1.4)
    fill.intensity=meet?24:12
    team.root.position.set(q.x,q.y+.035,-q.s)
    const trick=trickPose(q)
    team.root.rotation.set(q.pitch+trick.pitch,q.yaw+trick.yaw,q.bank,'YXZ')
    const meetTime=q.phase==='done'?6:q.phaseTime
    team.update(t,dt,{...q,descent:q,turn:clamp(q.vx/13,-1,1),wind,progress:run.solo?q.s/640:run.p.s/end,bellAge:meet&&meetTime>=4.98?meetTime-4.98:5})
    alpineCamera(camera,q,dt)
    sky.update(camera,t,gust,0,dawn)
    slope.update(q,t,dt)
    particles.update(q,camera,t,dt,gust,q.boost,wind,0)
    this.glow.render(scene,camera,.37+q.boost*.13,0,.68*q.boost)
  }
  burst(x,y,z,color,n){(this.team.root.parent===this.scene?this.particles:this.alpine?.particles)?.burst(x,y,z,color,n)}
  project(x,y,s){
    v.set(x,y,-s).applyMatrix4(this.camera.matrixWorldInverse)
    const dx=this.bends.offset(s-this.distance),depth=-v.z
    v.applyMatrix4(this.camera.projectionMatrix)
    v.x+=this.camera.projectionMatrix.elements[0]*dx/Math.max(.1,depth)
    return {x:clamp(.5+.5*v.x,.095,.905),y:clamp(.5-.5*v.y,.3,.81),visible:v.z>=-1&&v.z<=1}
  }
  draw(run,t,dt,preview=false,intro=0,finale=-1){
    if(run.descent)return this.drawAlpine(run,t,dt)
    if(this.team.root.parent!==this.scene)this.scene.add(this.team.root)
    const {camera,scene,key,hemi,rim,team}=this
    const {i:n,storm,wind,dawn,flash,shake,boost}=run
    const start=preview?1:intro
    const pan=smooth(0,1,start)
    const p=finale>=0?{...run.p,y:Math.max(run.p.y,17)+18*smooth(0,1,finale),air:1,speed:14,bank:.11*Math.sin(finale*6.28),pitch:.08,yaw:0}:start>0&&n!==0?{...run.p,s:-178*start,y:15+79*pan,speed:30,pitch:-.16*Math.sin(start*Math.PI)}:run.p
    const s=p.s
    this.world.update(s,t,dt,storm,p,run)
    this.street?.update(run,t,dt,preview)
    this.avenue?.update(run,t,dt,preview)
    this.valley?.update(s,t,dt,storm)
    scene.fog.color.copy(fogs[n]).lerp(sunrise,dawn*.88).lerp(new C(n===2?0x514575:0x9bb7cf),storm*.57)
    scene.fog.near=mix(125+pan*84,39,storm)
    scene.fog.far=mix(398+pan*74,149,storm)
    hemi.intensity=(n===2?1.3:1.64)+.8*dawn+1.6*flash
    hemi.color.set(n===2?0xbbbaff:n===4?0xfff0ec:0xbad9ff).lerp(warm,dawn*.53)
    key.intensity=(n===2?1.28:n===0?1.72:2.05)+dawn*.71+flash*3
    key.color.set(n===0?0xd4e6ff:n===2?0xf9a3df:0xffdfb1).lerp(sunrise,dawn)
    key.target.position.set(p.x,p.y*.52,-s-16)
    key.position.copy(key.target.position).add(v.set(32,50,24-60*dawn))
    this.fill.position.set(p.x,p.y+3.3,-s+1.3)
    this.fill.intensity=10+Math.max(0,1-Math.abs(run.bellAge-.4)*5)*42+Math.sin(t*5)+boost*7
    rim.color.set(n===2?0x61d7ff:0x75cfff).lerp(warm,dawn)
    team.update(t,dt,{...p,bellAge:run.bellAge,turn:clamp(p.vx/13,-1,1),boost,wind,progress:clamp(s/end)})
    team.root.position.set(p.x,p.y+.035,-s)
    team.root.rotation.set(p.pitch,p.yaw,p.bank+(p.spin||0),'YXZ')
    this.dust.update(run,p,t,dt,this.r.domElement.height)
    this.powder?.update(p,t,dt,preview)
    this.plume?.update(p,t,dt,preview)
    const sh=this.shadow
    sh.root.visible=n!==0||s<889||s>1544
    sh.root.position.set(p.x,.057,-s);sh.root.rotation.y=p.yaw
    for(let i=0;i<5;i++){
      const d=team.team[i].body,shade=sh.root.children[i+1]
      shade.position.set(d.position.x,0,d.position.z);shade.rotation.y=d.rotation.y
    }
    sh.m.uniforms.strength.value=.57/(1+.24*p.y)
    this.bob=mix(this.bob,(run.mode==='land'?smooth(.0,.83,run.motion.t/run.motion.duration):run.mode==='sort'?1:0),1-Math.exp(-dt*3.1))
    const b=this.bob,air=p.air
    const camDist=(9.6+1.1*air+boost*.7)*Math.max(1,Math.min(1.54,1/camera.aspect))
    const skid=p.drift||0
    const arc=Math.min(1,Math.abs((p.frontAngle||0)-(p.rearAngle||0))+.5*Math.abs(p.midAngle||0))
    this.turnView=mix(this.turnView||0,arc,1-Math.exp(-dt*6.5))
    const alt=5.58+1.15*air+b*2.7+1.13*this.turnView
    const side=preview&&n===0?1:0
    camera.position.set(p.x-p.vx*(.085+.13*skid)+4*b+pan*(n?13:0)+shake*Math.sin(71*t)*.26,p.y+alt+Math.sin(t*1.74)*.085+shake*Math.sin(56*t)*.31+pan*2,-s+camDist+pan*(n?10:0))
    aim.set(p.x+p.vx*.14+(p.midAngle||0)*1.3,p.y+1.65+air*.07+p.vy*.24+b*1.3,-s-16+4*b)
    if(pan&&n)aim.lerp(v.set(n===2?-24:16,p.y-47,-s-216),pan)
    if(side){
      camera.position.set(12.8+1.2*Math.sin(.28*t),3.4+.34*Math.sin(.36*t),-12.5)
      aim.set(0,.1,-6.8)
    }
    const reveal=n||preview?0:1-smooth(0,39,s)
    camera.position.x+=reveal*3.9
    camera.position.y-=reveal*2.15
    camera.position.z-=reveal*1.8
    aim.x+=reveal*.52
    aim.z+=reveal*10
    camera.fov=57+Math.max(0,-p.vy)*.36+boost*10+skid*5+pan*5+Math.max(0,1.12-camera.aspect)*24
    if(this.blend===0)this.orbit=this.requested
    this.blend=clamp(this.blend+dt*(this.orbit&&this.orbit===this.requested?1:-1)/(this.orbit===2?.66:.43))
    if(this.blend>0)setChase(camera,aim,p,t,this.orbit,smooth(0,1,this.blend))
    this.crash?.update(run,p,t,dt,preview||intro>0,camera,aim)
    if(!preview&&intro>0)cinematicPose(n,intro,p,camera,aim)
    if(finale>=0){
      const a=.1+finale*2.6,r=20+finale*10
      camera.position.set(p.x+Math.sin(a)*r,p.y+5+finale*10,-s+Math.cos(a)*r)
      aim.set(p.x,p.y+1,-s-5);camera.fov=52+finale*8
    }
    camera.updateProjectionMatrix()
    camera.lookAt(aim);camera.rotateZ(p.bank*.123+shake*.02*Math.cos(t*46))
    camera.updateMatrixWorld()
    this.distance=s;this.bends.set(n,s,pan,camera.position.z)
    this.sky.update(camera,t,storm,flash,dawn)
    this.rival?.update(run,t,dt,preview)
    this.revenge?.update(run,t,dt,preview)
    this.wishes?.update(run,p,t,dt,preview)
    this.damage?.update(run,p,t,dt,preview)
    this.life.update(run,p,t,dt,preview)
    this.traffic.update(run,t,dt,preview||intro>0||run.road&&s<1200)
    this.fish?.update(run,t,preview||intro>0)
    this.combat.update(run,t,dt,preview||intro>0||run.road&&s<1200)
    const forkVisible=this.junctions.update(run,t,!preview&&intro<.1)
    this.guide.update(run,t,!preview&&intro<.1&&(!forkVisible||!!run.chimney))
    this.particles.update(p,camera,t,dt,storm,boost,wind,flash)
    for(const a of run.monkeys){
      const {root,hand,nut}=a.visual,b=a.nut,d=a.s-s
      root.visible=d>-46&&d<289
      const scale=1-smooth(202,289,d)
      root.scale.set(-Math.sign(a.x)*scale,scale,scale)
      root.position.y=a.y+.11*Math.sin(5*t)
      root.rotation.z=.12*Math.sin(4*t)
      hand.rotation.z=a.done?-.37:.18+1.55*Math.sin(a.windup*3.1)
      hand.rotation.x=a.done?1.12:.17
      nut.visible=!!b||(!a.done&&root.visible)
      if(b){
        nut.position.set(b.x,b.y,-b.s);nut.rotation.set(b.age*6,b.age*2,0);nut.scale.setScalar(1)
      }else if(nut.visible){
        hand.localToWorld(nut.position.set(.97,.22,.05));nut.scale.setScalar(.76*scale)
      }
    }
    for(const o of run.trolls){
      const m=o.node,b=o.ball,w=Math.min(1,o.windup/.52),q=o.squash||0
      m.visible=s<195
      m.position.set(o.x,o.y+(o.flying?0:.072*Math.cos(8*t+o.x)),-o.s)
      m.rotation.set(o.flying?o.tilt:-w*.3*(o.thrown?0:1),0,o.flying?o.spin:.12*Math.sin(6*t+o.x))
      m.scale.set(1+.64*q,1-q,1+.54*q)
      o.shot.visible=!!b||(!o.flying&&o.thrower&&!o.thrown&&w>0)
      if(b)o.shot.position.set(b.x,b.y,-b.s)
      else o.shot.position.set(o.x+.78*(1-w),o.y+.4+1.56*w,-o.s+.14)
    }
    for(const o of run.hazards){
      const d=o.s-s;o.node.visible=!o.destroyed&&!o.hit&&Math.abs(d)<520
      if(!o.node.visible)continue
      o.node.position.set(o.x,o.cy,-o.s);o.node.rotation.set(0,.3*Math.sin(t+o.phase),.13*Math.sin(t*2+o.phase))
      if(o.kind==='bauble')o.node.rotation.y=t*1.5+o.phase
      if(o.warning)o.warning.material.color.setScalar(.78+.46*Math.cos(t*8))
    }
    for(const o of run.rings){o.node.visible=!o.caught&&o.s>s-520&&o.s<s+520;o.node.rotation.z=t*.2}
    for(const o of run.tasks)o.node.visible=o.s>s-520&&o.s<s+520
    if(run.extras)for(const o of run.extras)o.node.visible=o.s>s-60&&o.s<s+530
    const q=run.airmail||run.shot
    this.presents.visible=!!q
    if(q){
      this.presents.scale.setScalar(q.to?.60+1.1*smooth(0,.19,q.age):1.7)
      const r=shotAt(q,q.age);if(q.street)r.y+=2.6*Math.sin(q.age/q.t*Math.PI);this.presents.position.set(r.x,r.y,-r.s)
      this.presents.rotation.set(q.age*5,q.age*3,q.age*2)
    }
    this.glow.render(scene,camera,(finale>=0?.65:n===2?.55:n===4?.22:.37)+boost*.15,flash*.65,boost)
  }
}
