import * as T from 'three'

export function initDamage(r){
  r.max=r.hp=3;r.broken=false;r.lastHit=-2
  r.repairRings=0;r.lastRing=r.ringsHit
}
export function damageEvent(r,name){
  if(r.hp==null||r.broken||r.shield>0&&['ram','bonk','splat','hit'].includes(name)||r.mode==='end'||r.mode==='crash')return
  if(['hit','ram','splat','bonk'].includes(name)){
    if(r.clock-r.lastHit>=1){
      r.lastHit=r.clock
      r.broken=--r.hp===0
    }
    return
  }
  if(name==='ringMiss')r.repairRings=0
  // Other collectibles also use the ring sound. Only real hoops change ringsHit.
  if(name==='ring'&&r.ringsHit!==r.lastRing){
    r.lastRing=r.ringsHit
    if(++r.repairRings<3)return
    r.repairRings=0
  }else if(name!=='success'||!r.tasks[r.cur-1]?.perfect)return
  if(r.hp<r.max){
    r.hp++
    r.inform('repair','Släden lagad!  +1','#aaffdc')
  }
}

// Two batches follow the runner edges. Smoke widens as it rises while the
// sparks fall on short arcs. Time-based phases survive slow frames.
export function makeDamage(scene){
  const root=new T.Group(),m=new T.Object3D(),g=new T.IcosahedronGeometry(.5)
  function batch(color,opacity){
    const b=new T.InstancedMesh(g,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}),40)
    b.frustumCulled=false;root.add(b);return b
  }
  const mist=batch(0x68728d,.23),fire=batch(0xff9121,.95)
  fire.material.color.multiplyScalar(3)
  scene.add(root)
  return {root,update(r,p,t,dt,preview){
    root.visible=!preview&&r.hp<r.max
    if(!root.visible)return
    root.position.set(p.x,p.y,-p.s)
    const n=r.hp>1?12:40
    for(const b of root.children){
      const hot=b===fire
      b.count=n
      for(let j=0;j<n;j++){
        const side=j%2?1:-1,u=(t*(hot?2.8:1.55)+j*.618)%1
        const w=hot?.098*(1-u):.94*Math.sin(Math.PI*u)
        const y=hot?u*(2.4-2.6*u):u*(1.9+.43*Math.cos(j))
        m.position.set(side*(.83+u*.53*Math.sin(j*8))-.14*u*p.vx,.34+y,1.27+u*(hot?3.7:5.5))
        m.scale.set(w,w,hot?4*w:w)
        m.updateMatrix();b.setMatrixAt(j,m.matrix)
      }
      b.instanceMatrix.needsUpdate=true
    }
  },dispose(){
    root.removeFromParent();g.dispose()
    for(const b of root.children){b.material.dispose();b.dispose()}
  }}
}
