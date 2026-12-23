import * as T from 'three'
const start=n=>2040+75*n

export function initWishes(r){
  r.letters=r.illuminated=r.wR=r.wC=r.wH=0
  const names=[...r.names,'Kim','Alex']
  const prompts=['Pricka mitten',r.road?'Undvik bilkrockar':'Sortera alla rätt','Ta två ringar',
    r.road?'Träffa med snöboll':'Sortera utan tips','Spara 40 % turbo']
  for(const a of r.tasks){
    a.wish=names[a.n]+' · '+prompts[a.n]
    a.fulfilled=null;a.lit=false
  }
}

// Called immediately after the standard delivery reward, which restores 24%.
export function finishWish(r,a){
  if(a.fulfilled!==null)return
  const crashes=r.avenue?.crashes||0,hits=r.combat.hits
  const met=[a.perfect,r.road?crashes===r.wC:r.correct===3,
    r.ringsHit-r.wR>=2,r.road?hits>r.wH:!r.hintUsed,r.energy>=.64]
  r.wC=crashes;r.wR=r.ringsHit;r.wH=hits
  a.fulfilled=!!(a.ok&&met[a.n])
  if(a.fulfilled){
    r.letters++;r.score+=200
    r.inform('wish','Önskan uppfylld!  +200','#fff2ab')
  }
}

export function stepWishes(r,dt){
  if(r.p.s<2040||r.mode!=='fly'||r.solo)return
  for(const a of r.tasks)if(a.ok&&!a.lit&&r.p.s>=start(a.n)){
    a.lit=true;r.illuminated++
    r.inform('chime','Kvarter tända  '+r.illuminated+'/5','#ffdf89')
  }
}

// Each neighbourhood is one draw call. Windows and roof contours brighten
// ahead of the team, then pass overhead as an illuminated festival arch.
export function makeWishes(scene){
  const root=new T.Group(),geo=new T.BoxGeometry(),m=new T.Object3D(),c=new T.Color()
  scene.add(root)
  for(let n=0;n<5;n++){
    const b=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),336)
    b.count=0;root.add(b)
    const gold=0xffc559,white=0xfff1c3,hue=[0xff3162,0x55ffdc,0xffac20,0xff59b8,0x6fdcff][n]
    function light(x,y,z,w,h,d,col,a=0){
      m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=a
      m.updateMatrix();b.setMatrixAt(b.count,m.matrix)
      b.setColorAt(b.count++,c.setHex(col))
    }
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const z=15-17*j,y=15+3*((j+n+side+2)%5)
        light(side*27.6,y/2,z,6,y,12.4,0x15122e)
        for(let l=-2;l<=2;l++){
          const d=z+2.32*l
          for(let k=0;k<4;k++){
            const color=(k+l+n+j)%3?gold:white
            light(side*24.4,y-2-2.6*k,d,.23,1.56,1.22,color)
          }
          light(side*24.2,y+2.6-1.2*Math.abs(l),d,.38,.42,2.4,hue)
        }
        light(side*24.3,y,z,.39,.19,11.44,white)
      }
    }
    for(let i=-42;i<=42;i++){
      const u=i/42,x=u*24,y=34.5+3*u*u+.94*Math.cos(u*9.42)
      light(x,y,0,.59,.12,.17,gold)
      light(x,y-.51,.12,.39,.53,.39,i%3?hue:white,.77)
    }
    for(let i=0;i<4;i++)light(0,32.4,0,.32,i%2?3.4:5,.3,white,i*.7854)
    b.position.z=-start(n)-55
  }
  return {root,update(r,p,t,dt,preview){
    root.visible=!preview&&!r.hunt&&p.s>1570
    if(!root.visible)return
    for(const [n,b] of root.children.entries()){
      const d=p.s-start(n)
      b.visible=d<142
      b.scale.x=r.road?.64:1
      const power=r.tasks[n].lit?T.MathUtils.smoothstep(d,0,14):0
      b.material.color.setScalar(.018+power*(3+.58*Math.sin(t*5+n)+4*Math.exp(-.053*d)))
    }
  },dispose(){
    root.removeFromParent();geo.dispose()
    for(const b of root.children){b.material.dispose();b.dispose()}
  }}
}
