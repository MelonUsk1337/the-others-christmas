import {InstancedMesh,Object3D,DynamicDrawUsage} from 'three'

// A lean and a foot swing at each step. The smooth falloff at the hip leaves
// the garments, parcels, coffee and umbrellas attached to the upper body.
export function walk(material){
 const key=material.customProgramCacheKey(),before=material.onBeforeCompile
 material.customProgramCacheKey=()=>key+'-visitors'
 material.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer)
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      float stride=clamp(instanceMatrix[1].z*6.,-1.,1.);
      float foot=1.-smoothstep(.0,.37,position.y);
      float stepDir=smoothstep(-.025,.025,position.x)*2.-1.;
      transformed.z+=.105*foot*stepDir*stride;
      transformed.y+=.037*foot*max(0.,stepDir*stride);
    #endif
   `)
 }
}
export function spectators(view,group,left,right){
 const dummy=new Object3D(),hooks=view.life.root.userData
 const actors=[left,right].map(mesh=>{
   if(!mesh)return null
   const inst=new InstancedMesh(mesh.geometry,mesh.material,18)
   inst.instanceMatrix.setUsage(DynamicDrawUsage)
   inst.userData.moving=inst.userData.mini=true
   inst.count=0;inst.frustumCulled=false;inst.receiveShadow=true
   group.add(inst)
   return inst
 })
 const dispose=view.life.dispose
 view.life.dispose=()=>{for(const inst of actors)inst?.dispose();dispose()}
 hooks.begin=()=>{for(const inst of actors)if(inst){inst.count=0;inst.instanceMatrix.needsUpdate=true}}
 hooks.passer=(id,x,y,z,k,a,dir,side)=>{
    const inst=actors[id]
    if(!inst||inst.count>=18)return false
    const bob=Math.cos(2*a)*.032
    dummy.position.set(x,y+.04+bob,z)
    dummy.scale.setScalar(k*(view.last===2?2.54:2.08))
    dummy.rotation.set(.072*Math.sin(a), (dir===1?Math.PI+side*.17:-side*.17),.041*Math.sin(a),'YXZ')
    dummy.updateMatrix()
    inst.setMatrixAt(inst.count++,dummy.matrix)
    return true
 }
}
