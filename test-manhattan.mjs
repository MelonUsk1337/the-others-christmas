import * as T from 'three'
import {makeBends} from './src/route-curve.js'
import {makeManhattan} from './src/manhattan.js'
import {strict as assert} from 'node:assert'
const labels=new Set()
globalThis.document={createElement(type){
  assert.equal(type,'canvas')
  return {getContext(){return {fillRect(){},fillText(s){labels.add(s)}}}}
}}
for(let i=0;i<2;i++){
  const scene=new T.Scene(),start=performance.now(),ny=makeManhattan(scene)
  assert(labels.has('TIMES SQ')&&labels.has('BROADWAY')&&labels.has('42ND ST'))
  assert.equal(ny.root.parent,scene)
  const road=ny.root.children[0]
  road.geometry.computeBoundingBox()
  assert(road.geometry.boundingBox.min.x<=-12&&road.geometry.boundingBox.max.x>=12)
  assert(Math.abs(road.geometry.boundingBox.min.y)<1e-10)
  const material=road.material
  for(const shader of [material.vertexShader,material.fragmentShader]){
    for(const [,chunk] of shader.matchAll(/#include <(\w+)>/g))assert(chunk in T.ShaderChunk)
  }
  const m=new T.Matrix4(),v=new T.Vector3(),obb=new T.Box3()
  makeBends().add(ny.root)
  const materials=new Set()
  ny.root.traverse(o=>{if(o.isMesh)materials.add(o.material)})
  for(const mat of materials){
    const sh={uniforms:{},vertexShader:mat.vertexShader||T.ShaderLib.basic.vertexShader,fragmentShader:mat.fragmentShader||T.ShaderLib.basic.fragmentShader}
    mat.onBeforeCompile(sh,{})
    assert('uBend' in sh.uniforms)
    if(mat.map)assert('neonTime' in sh.uniforms)
    for(const src of [sh.vertexShader,sh.fragmentShader]){
      assert(!/[^\s]#(?:include|if|else|endif)/.test(src))
      for(const [,chunk] of src.matchAll(/#include <(\w+)>/g))assert(chunk in T.ShaderChunk)
    }
  }
  let instances=0
  const windows=[400,800,1200,1600,2000].flatMap(a=>[-1,1].map(side=>new T.Box3().setFromCenterAndSize(new T.Vector3(side*12.2,5.1,-a),new T.Vector3(1.7,3.2,10))))
  ny.root.traverse(o=>{
    if(!o.isInstancedMesh)return
    o.geometry.computeBoundingBox()
    for(let n=0;n<o.count;n++){
      o.getMatrixAt(n,m)
      assert(m.elements.every(Number.isFinite))
      obb.copy(o.geometry.boundingBox).applyMatrix4(m)
      assert(obb.min.x>=11.99||obb.max.x<=-11.99||obb.min.y>6.70,'driveable area must be clear')
      assert(!windows.some(w=>w.intersectsBox(obb)),'clear delivery windows')
      instances++
    }
  })
  let peak=0
  for(let s=0;s<=2400;s+=6){
    ny.update({p:{s}},s/40,1/30,false)
    const groups=ny.root.children.filter(g=>g.visible&&g.isGroup)
    assert(groups.length>=3&&groups.length<=5)
    let draws=0
    ny.root.traverseVisible(o=>{if(o.isMesh)draws++})
    peak=Math.max(peak,draws)
    assert.equal(material.uniforms.time.value,s/40)
    v.set(0,0,-s)
    assert(road.geometry.boundingBox.containsPoint(v))
  }
  assert(peak<=17)
  assert(instances>18000)
  ny.dispose()
  assert(!scene.children.length)
  console.log('PASS Manhattan',instances,'instances,',peak,'draws max,',Math.round(performance.now()-start),'ms incl checks')
}
