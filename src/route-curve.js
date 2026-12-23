import {Vector4} from 'three'
import {clamp,smooth} from './run.js'

// Map s (arc distance) to the current tangent frame of a winding centreline.
// Use the same offset for the road, forest, flying targets and projected HUD.
// Municipal grids are intentionally straight, including Tokyo's mirror plane.
const decorated = new WeakSet()
export function makeBends(){
  const bend={value:new Vector4()}
  const shaderCode=`
    uniform vec4 uBend;
    void main(){
      straightRoad();
      if(uBend.x!=0. && gl_Position.w>0.){
        vec3 eye=vec3(gl_Position.x/projectionMatrix[0][0],gl_Position.y/projectionMatrix[1][1],-gl_Position.w);
        float d=clamp(-dot(eye,viewMatrix[2].xyz)-uBend.w,0.,580.);
        float a=uBend.y;
        float k=d*uBend.z;
        float dx=uBend.x*(sin(a+k)-sin(a)-cos(a)*k)*smoothstep(8.,34.,d);
        gl_Position.x+=projectionMatrix[0][0]*dx;
      }
    }`
  function apply(mat){
    if(!mat||decorated.has(mat)||mat.isSpriteMaterial)return
    decorated.add(mat)
    const previous=mat.onBeforeCompile
    const key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-bends'
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      if(!/void\s+main\s*\(/.test(shader.vertexShader))return
      shader.uniforms.uBend=bend
      shader.vertexShader=shader.vertexShader.replace(/void\s+main\s*\(/,'void straightRoad(')+shaderCode
    }
    mat.needsUpdate=true
  }
  return {
    add(...roots){
      for(const root of roots)root?.traverse(o=>{
        if(o.name==='Distant city'||o.name==='Sky dome'||o.name==='Aurora')return
        if(Array.isArray(o.material))o.material.forEach(apply);else apply(o.material)
      })
    },
    set(n,s,pan,camZ){
      const size=n===4?23:n===0?17.5:0
      const k=n===4?.0093:.0106
      const phase=n===4?.5:-.45
      bend.value.set(size*(1-.59*pan),s*k+phase,k,camZ+s)
    },
    offset(d){
      const {x:size,y:a,z:k}=bend.value
      const t=clamp(d,0,580)*k
      return size*(Math.sin(a+t)-Math.sin(a)-Math.cos(a)*t)*smooth(8,34,d)
    }
  }
}
