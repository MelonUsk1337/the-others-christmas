import * as THREE from 'three'

// Hero silhouettes. Coordinates local to each plot, in metres.
export function landmark(style,x,z,{box,light,beam,dot,glow,pole,wall,orb,tree,shadow}) {
  const brass=0xe89446, cream=0xffdb87, pearl=0xfff0cc, slate=0x526387
  const signs=[-1,1]
  function tier(y,r,h,c=brass){box(x,y,z,2*r,h,2*r,c);light(x,y-h*.45,z,2*r+.1,h*.15,2*r+.1,cream)}
  if(style==='eiffel'||style==='tokyo'){
    const tokyo=style==='tokyo'
    const levels=tokyo?[[0,24],[19,19],[38,14],[57,8],[66,6],[82,4.7],[112,3.8],[124,3],[138,.85]]:
       [[0,27],[14,20],[26,15],[41,10],[58,7],[79,4],[108,2.4],[136,1.3]]
    for(const a of signs) for(const b of signs){
      for(let i=1;i<levels.length;i++){
        const [u,r]=levels[i-1],[v,s]=levels[i],w=1.6/(1+.38*i)
        const c=tokyo?(i%2?0xff481b:0xf8e6d9):0xda8e3c
        const base=[x+a*r,u,z+b*r], top=[x+a*s,v,z+b*s]
        beam(...base,...top,w,c,true)
        for(let l=0;l<3;l++){
          const k=l/3, f=(l+1)/3, h=u+(v-u)*k, H=u+(v-u)*f, R=r+(s-r)*k, S=r+(s-r)*f
          // Two outer pillars with a close lattice between them, solid upper mast.
          const span=i<3?R-(tokyo?2:4.7):0, sp=i<3?S-(tokyo?2:4.7):0
          beam(x+a*R,h,z+b*R,x-a*R+2*a*span,h,z+b*R,w*.67,c,true)
          beam(x+a*R,h,z+b*R,x-a*S+2*a*sp,H,z+b*S,w*.4,c,true)
          beam(x+a*R,h,z+b*R,x+a*S,H,z-b*S+2*b*sp,w*.35,c,true)
          if(i<3)beam(x-a*R+2*a*span,h,z+b*R,x-a*S+2*a*sp,H,z+b*S,w*.72,c,true)
          dot(x+a*R,h,z+b*R,w*.74,cream)
        }
      }
    }
    if(!tokyo) for(const a of signs) for(let d=0;d<2;d++) {
      const pt=t=>{const h=18*Math.cos(t),v=17*Math.sin(t),r=a*(22-h*.27)
        return d?[x+v,h,z+r]:[x+r,h,z+v]}
      for(let j=0;j<20;j++) beam(...pt((j-10)*.157), ...pt((j-9)*.157),1.25,brass,true)
    }
    if(tokyo){ tier(66,10,7,0xdd4c22);tier(71,8,2,0xd7d8f8);tier(112,6,6) }
    else {tier(26,18,3);tier(58,9.5,2.2);tier(135,4,3)}
    for(let i=0;i<4;i++){pole(x,139+i*3,z,1.1-.18*i,3,i%2?cream:0xff2e26,true)}
    dot(x,150,z,.8,0xff7668);glow(x,150,z,15,0xff6e43);glow(x,136,z,26,0xffbd67)
  } else if(style==='lighthouse'){
    const vermilion=0xca4031, ink=0x293d53
    shadow(x,z,24)
    pole(x,.87,z,6.45,1.74,0x645751)
    for(let i=0;i<7;i++){
      const r=4.2-i*.31, y=3.14+i*3.1
      pole(x,y,z,r,3.15,i%2?vermilion:0xfff0cc)
      for(const d of signs){
        light(x+d*(r-.04),y,z,.14,1.38,.54,cream)
        light(x,y,z+d*(r-.04),.54,1.38,.14,cream)
      }
    }
    pole(x,23.58,z,3.63,.65,ink)
    pole(x,24.12,z,3.38,.48,vermilion)
    pole(x,25.9,z,1.88,3.2,0xffe6a3,true)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=a+Math.PI/6
      const p=r=>[x+Math.cos(a)*r,z+Math.sin(a)*r]
      const [u,v]=p(3.35),[m,n]=p(1.95)
      pole(u,24.6,v,.055,1.42,ink)
      beam(u,25.23,v,x+Math.cos(b)*3.35,25.23,z+Math.sin(b)*3.35,.075,ink)
      pole(m,25.91,n,.095,3.24,ink)
      dot(u,25.3,v,.12,cream)
    }
    for(let j=0;j<6;j++)pole(x,27.6+j*.37,z,2.77-j*.45,.45,vermilion)
    pole(x,30.4,z,.096,2.33,ink);dot(x,31.66,z,.24,cream)
    glow(x,26,z,21,0xffc45b)
    glow(x-Math.sign(x)*2.12,26,z,12,0xffe095)
  } else if(style==='arch'){
    const sand=0xc6ab94
    for(const a of signs){
      box(x,10,z+a*10,13,20,9,sand)
      for(const b of signs)for(const d of signs){
        box(x+b*6.7,10,z+a*10+d*3.4,.7,18,.8,0xf4d4a9)
        light(x+b*7,.4,z+a*10+d*3.4,.7,.5,.5,cream)
        glow(x+b*7,2,z+a*10+d*3.4,8,0xffc15d)
      }
    }
    for(let i=0;i<18;i++){
      const vz=(i-8.5)*.62,y=12+Math.sqrt(31-vz*vz)
      box(x,(24+y)/2,z+vz,13,24-y,.66,sand)
    }
    box(x,21,z,13.4,6,29,sand);box(x,19,z,14,.7,30,0xf3dbbe)
    box(x,24.5,z,15,.8,31,0xf3dbbe);light(x,24,z,14.4,.25,30,cream)
    box(x,26,z,13.8,2.4,30,sand)
    for(let i=-6;i<=6;i++)for(const a of signs)box(x+7*a,26,z+i*2,.4,1.2,1.5,0xa08c75)
    for(let i=0;i<10;i++)tree(x+10,0,z-33+i*7,6,0)
  }else if(style==='empire'){
    let h=0
    for(const [w,H] of [[43,20],[35,14],[28,50],[23,7],[17,9],[13,10],[9,9]]){
      wall(x,h+H/2,z,w,H,w,0xbfb1a2)
      const c=h<85?cream:h<98?0xfb3c42:h<110?0xf9eed2:0x5efeb6
      for(const a of signs) for(let i=-4;i<=4;i++){
        box(x+a*w*.5,h+H/2,z+w*i/8,.66,H,.72,0xafaaa2)
        box(x+w*i/8,h+H/2,z+a*w*.5,.72,H,.66,0xafaaa2)
        if(h>=80){
          light(x+a*w*.52,h+H/2,z+w*i/8,.3,H*.9,.4,c)
          light(x+w*i/8,h+H/2,z+a*w*.52,.4,H*.9,.3,c)
        }
      }
      h+=H;tier(h,w*.5+.7,1.3,slate)
      if(h>=96)glow(x,h,z,w*3,c)
    }
    pole(x,124,z,2.1,14,pearl,true);pole(x,138,z,.4,17,slate)
    for(let i=0;i<=6;i++)dot(x,130+3*i,z,.65,i%2?pearl:0xff4343)
    glow(x,148,z,10,0xff4343)
  }else if(style==='wheel'){
    const r=28, y=33
    const pt=(t,s)=>[x+s,y+r*Math.cos(t),z+r*Math.sin(t)]
    for(const d of signs)for(const a of signs)beam(x+6*d,0,z+13*a,x+2*d,y,z,1.1,slate)
    for(let i=0;i<48;i++){
      let t=i*Math.PI/24
      const c=[0xff99ee,0x849bff,0x1af1fc,0xcac1ff][Math.floor(i/12)]
      for(const d of signs)beam(...pt(t,d),...pt(t+Math.PI/24,d),.38,c,true)
      if(i%2===0){
        beam(x,y,z,...pt(t,0),.15,0x829dcc,true)
        const [a,b,f]=pt(t,0)
        box(a,b-1,f,2.8,2.2,2,slate);light(a,b-.7,f,2.9,1,2.1,c)
        glow(a,b,f,5,c)
      }
    }
    orb(x,y,z,3.5,2,2,slate);glow(x,y,z,12,pearl)
  }else if(style==='bridge'){
    for(let i=-2;i<2;i++){
      const t=z+i*92
      if(i!==-2){
        for(const d of signs){
          box(x+d*5,17,t,3,34,4,0xa08c89)
          box(x+d*5,34,t,4,2,6,0xeedbc1)
          dot(x+d*5,35,t,.5,pearl);glow(x+d*5,35,t,6,cream)
        }
        box(x,30,t,12,4,4,0xa29391)
      }
      box(x,11,t+46,14,1.1,92,slate)
      for(const d of signs)for(let k=0;k<16;k++){
        const pt=n=>[x+d*5,15+18*((n-8)/8)**2,t+n*92/16]
        const [a,b,c]=pt(k)
        beam(a,b,c,...pt(k+1),.24,cream,true)
        beam(a,11,c,a,b,c,.13,slate);dot(a,12,c,.33,pearl)
      }
    }
  }else if(style==='mill'){
    // Snow-covered stone mill on a forest ridge.
    pole(x,5,z,3.7,10,0x9d6450)
    for(let i=0;i<8;i++)pole(x,10+i*.52,z,4.9-.5*i,.8,0xdef2ff)
    for(let j=0;j<4;j++){
      const p=v=>[x+Math.cos(.55+j*1.571)*v,10+Math.sin(.55+j*1.571)*v,z+5.25]
      beam(...p(0),...p(8),.3,0x673422);beam(...p(2.5),...p(8),.98,0xe8c094)
      dot(...p(8),.22,cream)
    }
    for(const d of signs)light(x+3.45*d,6,z,.6,1.7,.9,cream)
    dot(x,10,z+5.48,.65,brass)
  }else if(style==='church'){
    box(x,7,z,9,14,9,0x843d35)
    for(const d of signs){
      for(let j=-1;j<2;j++){
        light(x+4.53*d,10,z+j*2,.1,4,1,cream)
        light(x+j*2,10,z+4.53*d,1,4,.1,cream)
      }
      glow(x+4.6*d,10,z,9,0xff9d42)
    }
    for(let i=0;i<13;i++)box(x,14+i*.95,z,11-.8*i,1.3,11-.8*i,0xc5deed)
    pole(x,27.7,z,.1,3.4,brass);light(x,28.5,z,2,.18,.18,cream)
    dot(x,29.3,z,.35,cream);glow(x,29.3,z,6,cream)
  }
}

// A continuous arc of distant districts. It has a very slow parallax of its
// own, independent of the fogged street-level chunks. The three overlapping
// belts ensure there are silhouettes all the way across a wide opening shot.
export function urbanHorizon(index,clock,random) {
  const Paris=index===1, Tokyo=index===2
  const objects=[]
  const palette=Paris?[0xffbf58,0xffb456,0xffdfa1,0xf3bc99]:
    Tokyo?[0x55eeff,0xd66dfb,0xff439f,0x899cff,0xa7ddfe]:
    [0xffc574,0x9accff,0xffda93,0xff7571,0xa3bcff]
  function stack(x,y,z,w,h,d,angle,c){objects.push({x,y,z,w,h,d,angle,c})}
  for(let row=0;row<3;row++){
    const count=[124,161,205][row]
    for(let b=0;b<count;b++){
      const angle=(b/count-.5)*3.95+random()*.009
      const distance=573+128*row+random()*54
      const x=Math.sin(angle)*distance,z=-Math.cos(angle)*distance
      const group=.5+.5*Math.cos(angle*12.7-1.6)+.25*Math.sin(angle*41)
      const w=(13+random()*21)*(1-.056*row)
      const d=15+random()*24
      const c=palette[Math.floor(random()*palette.length)]
      let h=(38+row*16+(63+random()*63)*group)*(.65+.38*random())
      if(Paris)h*=.43+.46*Math.exp(-((angle+.47)**2)/.013)
      if(!Paris&&Math.abs(angle)>.3&&b%9===3)h+=56
      h=Math.max(16,h)
      stack(x,h*.5-1,z,w,h+2,d,-angle,c)
      if(random()>.39){
        const crown=h*(.04+random()*.13)
        stack(x,h+crown*.5,z,w*.69,crown,d*.7,-angle,c)
        if(random()>.64)stack(x,h+crown+9,z,1.3,18,1.3,-angle,0xff663e)
      }
    }
  }
  const geo=new THREE.BoxGeometry()
  const material=new THREE.ShaderMaterial({
    uniforms:{
      clock,
      air:{value:new THREE.Color(Paris?0xaa8eac:Tokyo?0x434173:0x736387)},
      twilight:{value:new THREE.Color(Paris?0x57415d:Tokyo?0x151836:0x242442)},
      haze:{value:0}
    },
    vertexShader:`
      varying vec2 cells;
      varying vec3 lamps;
      varying float mist,sideShade,face,beacon;
      void main(){
        float w=length(instanceMatrix[0].xyz);
        float h=length(instanceMatrix[1].xyz);
        float d=length(instanceMatrix[2].xyz);
        float run=mix(w,d,abs(normal.x));
        cells=uv*max(vec2(1.),floor(vec2(run/4.7,h/5.18)));
        lamps=instanceColor;
        mist=clamp((length(instanceMatrix[3].xz)-550.)/420.,0.,1.);
        face=1.-abs(normal.y);
        sideShade=.87-.29*abs(normal.x);
        beacon=step(w,1.45);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 cells;
      varying vec3 lamps;
      varying float mist,sideShade,face,beacon;
      uniform vec3 twilight,air;
      uniform float clock,haze;
      void main(){
        vec2 g=floor(cells);
        vec2 box=abs(fract(cells)-.5);
        float id=fract(sin(dot(g,vec2(18.9,113.713))+lamps.b*155.12)*437.13);
        float on=step(.51,id)*face;
        float px=max(fwidth(cells.x),fwidth(cells.y));
        float pixel=mix(1.-smoothstep(.15,.36,max(box.x,box.y)),.24,smoothstep(.55,1.8,px));
        float shimmer=.67+.33*sin(clock*1.6+id*22.);
        vec3 col=twilight*sideShade;
        col+=lamps*(.19*on*pixel*shimmer+beacon*.27);
        col=mix(col,air,min(.95,.23+.61*mist+haze*.42));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  const belt=new THREE.InstancedMesh(geo,material,objects.length)
  const o=new THREE.Object3D(),color=new THREE.Color()
  objects.forEach(({x,y,z,w,h,d,angle,c},i)=>{
    o.position.set(x,y,z);o.rotation.y=angle;o.scale.set(w,h,d);o.updateMatrix()
    belt.setMatrixAt(i,o.matrix);belt.setColorAt(i,color.set(c))
  })
  belt.name='Distant city'
  return belt
}
