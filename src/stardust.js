import * as T from 'three'
export function makeDust(scene,team,mobile){
  const count=mobile?520:1152
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(count*3),3),spark=new T.BufferAttribute(new Float32Array(count*4),4)
  geo.setAttribute('position',pos);geo.setAttribute('spark',spark)
  const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{height:{value:1}},vertexShader:`
    attribute vec4 spark; uniform float height; varying vec4 tint;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(height*spark.w/max(1.,-mv.z),1.,54.);
      tint=vec4(spark.rgb,smoothstep(1.7,5.,-mv.z));
    }`,fragmentShader:`
    varying vec4 tint;
    void main(){
      vec2 q=abs(2.*gl_PointCoord-1.);
      float r=length(q);
      float star=pow(max(0.,1.-min(q.x,q.y)*11.),2.)*max(0.,1.-r);
      float glow=pow(max(0.,1.-r),3.);
      gl_FragColor=vec4(tint.rgb*(glow+star),tint.a);
    }`})
  const pts=new T.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=6;scene.add(pts)
  const pool=Array.from({length:count},()=>({life:0})),origin=new T.Vector3(),pom=team.root.getObjectByName('Pompom')
  const palette=[0xffcb49,0xfff8cf,0x42ffdf,0xff3850,0x83aaff].map(c=>new T.Color(c))
  const g=new T.PlaneGeometry(1,1,16,96),road=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
  const cols=new T.BufferAttribute(new Float32Array(g.attributes.position.count*4),4)
  g.setAttribute('color',cols);road.frustumCulled=false;road.visible=false;scene.add(road)
  let dyes=[],current,age=5,head=0,budget=0
  function spawn(pt,burst,i){
    const a=pool[head++%count],r=Math.random,theta=burst?i*2.399:r()*6.28
    const radius=burst?8+r()*4:1+r()*2
    a.x=pt.x;a.y=pt.y;a.z=pt.z
    a.dx=radius*Math.cos(theta);a.dy=burst?radius*Math.sin(theta):r()*3
    a.dz=burst?4*r()-2:r()*2
    a.max=a.life=.32+r()*.45;a.size=(burst?.28:.12)+r()**3*.36
    a.c=!burst&&dyes.length?dyes[head%dyes.length]:palette[burst?i%2:Math.floor(r()*5)];a.seed=r()*10
  }
  return {road,update(run,p,t,dt,height){
    if(current!==run){current=run;dyes=(run.dye||[]).map(hex=>new T.Color(hex));age=5;budget=0;for(const a of pool)a.life=0}
    mat.uniforms.height.value=height
    if(age<.37&&run.bellAge>=.37){
      team.bell.localToWorld(origin.set(0,-.55,0))
      for(let j=0;j<175;j++)spawn(origin,true,j)
    }
    age=run.bellAge
    budget+=dt*(mobile?235:420)*(.35+Math.min(1,p.speed/25)+run.boost*.47+(p.drift||0)*1.3)
    while(budget>=1){
      budget--
      const side=head%2?1:-1
      if(pom&&head%5===0)pom.getWorldPosition(origin)
      else team.root.localToWorld(origin.set(side*(.91+Math.random()*.15),.19+.23*Math.random(),1.1+Math.random()*1.1))
      spawn(origin,false,0)
      if(run.slide>0){
        const trail=pool[(head-1)%count]
        trail.c=palette[run.slide>=.68?0:2];trail.dx-=p.vx*.38;trail.size*=1.33
      }
    }
    let n=0
    for(const a of pool){
      if((a.life-=dt)<=0)continue
      a.x+=dt*(a.dx+run.wind*.24);a.dy-=dt*4.8;a.y+=a.dy*dt;a.z+=dt*(a.dz-p.speed*.49)
      const l=a.life/a.max,b=l*(1.9+1.2*Math.sin(t*23+a.seed))
      pos.setXYZ(n,a.x,a.y,a.z);spark.setXYZW(n++,a.c.r*b,a.c.g*b,a.c.b*b,a.size*(.4+l))
    }
    geo.setDrawRange(0,n);pos.needsUpdate=spark.needsUpdate=true
    road.visible=!!run.surf
    if(!road.visible)return
    const stop=run.surf.end,start=Math.max(run.surf.start,p.s-14)
    for(let i=0;i<=96;i++){
      const s=start+(stop-start)*i/96,line=run.path(s)
      for(let j=0;j<=16;j++){
        const k=i*17+j,u=j/8-1,h=Math.abs(u),a=Math.sin(9*u+s*.21+t*4)
        g.attributes.position.setXYZ(k,line.x+u*6,line.y-1.6+h**4*(2+a*.45),-s)
        cols.setXYZW(k,.21+.2*a,1.3-.51*a,1.24+.4*a,(.12+.05*a+.46*h**6)*Math.min(1,(stop-s)/23))
      }
    }
    g.attributes.position.needsUpdate=cols.needsUpdate=true
  }}
}
