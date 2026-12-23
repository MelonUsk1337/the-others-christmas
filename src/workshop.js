import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import url from '../assets/workshop.glb'

// The esbuild data URL contains the GLB and its JPEG. Feeding its bytes
// straight to the parser keeps the standalone file independent of HTTP.
function unpack(url) {
  const b64=url.slice(url.indexOf(',')+1)
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(b64).buffer
  const raw=atob(b64),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return bytes.buffer
}

// Reuse the albedo sample in linear RGB. Saturated amber panes glow, while
// red timber, the shaded golden trim and bright snow stay mostly light-driven.
function windows(material) {
  material.map.anisotropy=4
  material.customProgramCacheKey=()=> 'workshop-lanterns-v1'
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 dye = diffuseColor.rgb;
      float lamp = smoothstep(.54,.91,dye.r) * smoothstep(.29,.55,dye.g)
                 * smoothstep(.38,.67,dye.r-dye.b);
      totalEmissiveRadiance += lamp * vec3(1.76,.91,.16);
    `)
  }
}

export async function workshop() {
  try {
    const {scene}=await new GLTFLoader().parseAsync(unpack(url),'')
    scene.name='Lapland • Tripo workshop'
    scene.traverse(o=>{
      if(!o.isMesh)return
      if(!o.material.map)throw new Error('Missing workshop texture')
      windows(o.material)
      o.castShadow=true
      o.receiveShadow=true
    })
    return scene
  } catch(error) {
    // The sleigh run remains playable if a browser refuses to decode the JPEG.
    console.warn('Workshop model unavailable',error)
    return null
  }
}

import {Group,Mesh,MeshBasicMaterial,CircleGeometry,DoubleSide} from 'three'
import spruce from '../assets/spruce.glb'
import kapok from '../assets/kapok.glb'
import piranha from '../assets/piranha.glb'
import cab from '../assets/taxi.glb'
import plane from '../assets/biplane.glb'
import cabin from '../assets/chalet.glb'
import hare from '../assets/hare.glb'
import fox from '../assets/fox.glb'
import capuchin from '../assets/capuchin.glb'
import paris from '../assets/paris.glb'
import ramen from '../assets/ramen.glb'
import seaplane from '../assets/seaplane.glb'
import balloon from '../assets/balloon.glb'
import bus from '../assets/bus.glb'
import boat from '../assets/boat.glb'
import plow from '../assets/plow.glb'
import motorcycle from '../assets/motorcycle.glb'
import ev from '../assets/ev.glb'
import elf from '../assets/elf.glb'
import fan from '../assets/fan.glb'
import snowman from '../assets/snowman.glb'
import coffee from '../assets/coffee.glb'
import courier from '../assets/courier.glb'
import {walk,spectators} from './visitors.js'
import {gaitGeometry,gait} from './animal-motion.js'
import carousel from '../assets/carousel.glb'
import palm from '../assets/palm.glb'
import beachhouse from '../assets/beachhouse.glb'
import brownstone from '../assets/brownstone.glb'
import arcade from '../assets/arcade.glb'
import chapel from '../assets/chapel.glb'
import robot from '../assets/robot.glb'
import bauble from '../assets/ornament.glb'
import airship from '../assets/airship.glb'
import train from '../assets/train.glb'
import bell from '../assets/bell.glb'
import monster from '../assets/monster.glb'
import gingerbread from '../assets/gingerbread.glb'
import nutcracker from '../assets/nutcracker.glb'
import kimono from '../assets/kimono.glb'
import raincoat from '../assets/raincoat.glb'
import accordion from '../assets/accordion.glb'
import baguette from '../assets/baguette.glb'
const crowds=[[fan,snowman],[baguette,accordion],[kimono,raincoat],[coffee,courier],[]]
import {registerBank} from './bank.js'
const cache=new Map()
function ornament(file){
  if(!cache.has(file))cache.set(file,new GLTFLoader().parseAsync(unpack(file),'').then(({scene})=>{
    const mesh=scene.getObjectByProperty('isMesh',true)
    if(!mesh||!mesh.material.map)throw Error('Missing festive prop texture')
    mesh.material.map.anisotropy=4
    mesh.castShadow=mesh.receiveShadow=mesh.userData.mini=true
    if([cabin,paris,ramen,chapel,brownstone,beachhouse].includes(file))windows(mesh.material)
    if(crowds.slice(1).some(row=>row.includes(file)))walk(mesh.material)
    return mesh
  }).catch(e=>{console.warn('Optional prop',e);return null}))
  return cache.get(file)
}
function place(root,mesh,x,y,s,size,yaw){
  if(!mesh)return
  const o=mesh.clone()
  o.position.set(x,y,-s);o.scale.setScalar(size);o.rotation.y=yaw
  root.add(o)
  return o
}
export async function dress(view,run,group){
  registerBank(run)
  const n=run.i, nordic=n===0,tropics=n===4
  const ground=(x,s)=>view.valley?.groundAt(x,s)??(n===3?-.09:0)
  const files=[nordic&&spruce,tropics&&kapok,tropics?seaplane:plane,run.road&&cab,nordic&&cabin,
    nordic&&hare,nordic&&fox,tropics&&capuchin,n===1&&paris,n===2&&ramen,
    n===1&&bus,tropics&&boat,nordic&&plow,run.road&&motorcycle,run.road&&ev,elf,balloon]
  const [pine,jungle,air,taxi,chalet,bunny,vixen,ape,bakery,noodles,coach,launch,snowtruck,bike,car,thief,aerostat]=await Promise.all(files.map(f=>f?ornament(f):null))
  const crowd=await Promise.all(crowds[n].map(ornament))
  const localFiles=[[chapel,train],[carousel],[arcade],[brownstone],[beachhouse,palm]][n]||[]
  const local=await Promise.all(localFiles.map(ornament))
  const toys=run.hunt?[]:await Promise.all([gingerbread,robot,nutcracker,monster,bauble,bell,airship].map(ornament))
  if(group!==view.props)return
  if(tropics && view.fish){
    // Each lagoon owns one live skeleton. The asset is packed into the offline build.
    const {scene}=await new GLTFLoader().parseAsync(unpack(piranha),'')
    if(group!==view.props)return
    view.fish.mount(scene)
    view.bends.add(scene)
  }
  if(toys.length)deployToys(view,toys)
  if(crowd.length&&n>0&&n<4)spectators(view,group,...crowd)
  const fans=[]
  if(nordic)for(const [i,s] of [19,26,41,71,79,107,114,141].entries()){
    const who=i%2,side=(i>>1)%2?-1:1
    const o=place(group,crowd[who],side*(8.2+.65*who),.36,s,who?2.36:1.93,-side*.98)
    if(o)fans.push({o,s,who})
  }
  if(pine){
    // Leave headroom for the reindeer, keep the ornate crowns outside the lane.
    for(const [j,d] of [23,73,118,199,357,475,630,852,930,1150,1440,1680,1970,2080,2350].entries()){
      const x=(j%2?1:-1)*(j<3?10.3:24.6)
      const tree=place(group,pine,x,ground(x,d)-.25,d,j<3?8.6:13.8+j%4,j*1.84)
      tree.castShadow=j<3
    }
  }
  if(jungle){
    for(let i=0;i<17;i++){
      const d=76+141*i
      const tree=place(group,jungle,(i%2?-1:1)*(44+i%3*3),-.57,d,26+5*(i%4),i*2.7)
      tree.castShadow=false
    }
  }
  if(chalet){
    for(const o of view.workshops.children)o.visible=o.position.x*o.position.z<0?o.position.z< -40:o.position.z> -40
    place(group,chalet,19,-.32,32,12.7,-1.03)
    place(group,chalet,-19,-.32,86,13.2,1.14)
  }
  if(taxi)view.avenue.installCab(taxi)
  if(bike)view.avenue.installCab(bike,1,2.38)
  if(car)view.avenue.installCab(car,2,4.76)
  if(thief&&view.rival){
    view.rival.dress(thief)
    view.bends.add(view.rival.root)
  }
  // Alternate the existing snow globes and drones with striped balloons.
  // Leave their original animated red beacons visible for the warning pulse.
  let number=0
  if(aerostat)for(const h of run.hazards){
    if(h.kind||number++%2)continue
    for(const o of h.node.children)o.visible=o===h.warning
    place(h.node,aerostat,0,-3.65,0,5.84,.32)
  }
  const stamps=[]
  const clear=(x,s,room=14)=>!(run.list||run.tasks).some(h=>Math.abs(h.s-s)<room&&Math.abs(h.x-x)<12)
  // More regional landmarks, set safely off the existing route and delivery roofs.
  // Keep the original scenery and collision geometry intact.
  for(let i=0;i<local.length;i++){
    const mesh=local[i];if(!mesh)continue
    for(let j=0;j<(n===4&&i===1?10:4);j++){
      const side=j%2?1:-1,d=96+i*115+j*(n===4&&i===1?223:537)
      const x=side*(n===4&&i===1?33:n===0?32:n===3?39:31)
      if(!clear(x,d,28))continue
      const size=[[19,7],[12],[21],[24],[16,12]][n][i]
      const actor=place(group,mesh,x,ground(x,d)-.18,d,size,-side*.65)
      actor.name='Tripo landmark '+mesh.name
    }
  }
  if(bakery||noodles){
    for(let i=0;i<10;i++){
      const side=noodles?-1:i%2?1:-1,d=i*260+85,x=side*(bakery?23.2:22.3)
      if(clear(x,d))place(group,bakery||noodles,x,-.03,d,bakery?11.8:6.4,-side*1.14)
    }
  }
  if(launch||coach||snowtruck){
    for(const [i,s] of (launch?[118,634,1057,1718,2180]:coach?[60,585,1165,1650,2050]:[53,124,186]).entries()){
      const side=i%2?-1:1,x=side*(launch?12:coach?10.3:12.9)
      if(!clear(x,s,33))continue
      const actor=place(group,launch||coach||snowtruck,x,launch?-.59:0,s,launch?8.2:coach?7.3:7.8,launch?-side*.82:i%2?3.11:.03)
      stamps.push({actor,x,s,side})
    }
  }
  // Every animal has its own accelerating stride and jump arc. Reuse a
  // handful of textured meshes as each crossing disappears behind the camera.
  if(bunny||vixen||ape){
    const hooks=view.life.root.userData
    const geometries=[bunny,vixen,ape].map((m,id)=>m&&gaitGeometry(m.geometry,id))
    const pools=[bunny,vixen,ape].map((m,id)=>m?Array.from({length:4},()=>{
      const o=place(group,m,0,0,0,1,0)
      o.geometry=geometries[id];o.updateMorphTargets()
      o.name=['Snow hare • bound','Fox • gallop','Capuchin • scamper'][id]
      return o
    }):[])
    const dispose=view.life.dispose
    view.life.dispose=()=>{for(const g of geometries)g?.dispose();dispose()}
    const counts=[0,0,0]
    hooks.begin=()=>{counts.fill(0);for(const pool of pools)for(const o of pool)o.visible=false}
    hooks.visitor=(id,x,y,z,yaw,k,a,leap)=>{
      const o=pools[id][counts[id]++]
      if(!o)return false
      o.visible=true;o.userData.moving=true
      const size=[1.57,1.98,1.77][id]*k,squash=.035*Math.cos(a)
      o.scale.set(size*(1+squash*.41),size*(1-squash),size*(1+squash*.42))
      o.position.set(x,y-.51*k,z)
      o.rotation.set(-.13*Math.sin(a),yaw,.044*Math.cos(a),'YXZ')
      gait(o,a)
      return true
    }
    for(const pool of pools)for(const o of pool)o.userData.moving=true
  }
  const scenery=group.children.filter(o=>o.userData.mini&&!o.userData.moving)
  const update=view.life.update
  view.life.update=(r,p,t,dt,preview)=>{
    update(r,p,t,dt,preview)
    for(const o of scenery){
      const d=-o.position.z-p.s
      o.visible=d<538&&d> -80
      o.castShadow=o.visible&&d<84&&d> -15
    }
    for(const {o,s,who} of fans){
      if(!o.visible)continue
      const d=s-p.s
      o.rotation.y=-Math.sign(o.position.x)*(.73+.8*Math.exp(-.0022*d*d))
      o.rotation.z=.074*Math.sin(5.3*t+s)
      if(!who)o.position.y=.36+.41*Math.max(0,Math.sin(7*t+s))
    }
    for(const {actor,x,s,side} of stamps){
      if(!actor.visible)continue
      if(launch){
        actor.rotation.z=.074*Math.sin(1.7*t+s)
        actor.rotation.x=.062*Math.cos(2.4*t+s)
        actor.position.y=-.59+.15*Math.sin(2.1*t+s)
        actor.position.x=x+side*2*Math.sin(.53*t+s)
      }else if(coach)actor.position.z=-s+side*14*Math.sin(.37*t+s)
      else actor.position.y=.12+.027*Math.sin(26*t)
    }
  }
  if(air){
    const mount=new Group()
    mount.userData.float=tropics
    const planeModel=place(mount,air,0,tropics?-2.41:-2.91,0,17.2,0)
    planeModel.name='Christmas airmail'
    const blur=new Mesh(new CircleGeometry(1.42,32),new MeshBasicMaterial({color:0xffe6bd,transparent:true,opacity:.18,depthWrite:false,side:DoubleSide}))
    blur.position.set(0,0,tropics?5.23:7.13);mount.add(blur)
    view.traffic.root.userData.postPlane=mount
    view.traffic.root.add(mount)
    view.bends.add(mount)
    const release=view.traffic.dispose
    view.traffic.dispose=()=>{blur.geometry.dispose();blur.material.dispose();release()}
  }
}

// Shared meshes: seven new toy attackers plus the original flying baubles.
// Ground-centred GLBs are lifted around the same collision centre.
function deployToys(view,models){
  const root=view.combat.root
  const slots=models.map(mesh=>mesh&&Array.from({length:3},()=>{
    const o=mesh.clone();o.name='Tripo attacker '+mesh.name;o.visible=false;o.castShadow=false;root.add(o);return o
  }))
  view.bends.add(root)
  const active=[]
  root.userData.begin=()=>{for(const o of active)o.visible=false;active.length=0}
  root.userData.attacker=(enemy,time,scale,bank)=>{
    if(enemy.pass%5===0&&!enemy.hard)return false
    const type=(Math.floor(enemy.pass/20)+enemy.form)%slots.length
    const model=slots[type]?.find(m=>!m.visible)
    if(!model)return false
    active.push(model);model.visible=true
    const a=enemy.pass+time*5
    if(!model.geometry.boundingBox)model.geometry.computeBoundingBox()
    const size=scale*(type===6?4.65:4.05)
    model.position.set(enemy.x,enemy.y-model.geometry.boundingBox.max.y*size*.5,-enemy.s)
    model.scale.setScalar(size)
    model.rotation.set(.15*Math.cos(a),.31*Math.sin(a*.84),bank*1.8,'YXZ')
    return true
  }
}
