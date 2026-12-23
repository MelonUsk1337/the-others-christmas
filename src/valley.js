import {iceFish} from './coastal.js'
import * as T from 'three';

/* Glacial terrain in metres. The surrounding floor has a rectangular opening
 * at ±80 m, s=890..1530. Negative elevations are below the flight corridor.
 * All meshes are stationary; near banks, peaks, and river have true parallax. */
const {max,min,sin,cos,pow,abs,floor,PI}=Math, TAU=2*PI;
const clamp=t=>max(0,min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const falls=[{s:1068,side:1,h:35},{s:1372,side:-1,h:43}];
const iceY=-68;
function seed(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}

function landforms(){
  const random=seed(919);
  const bytes=new Uint8Array(256*256);
  for(let i=0;i<bytes.length;i++)bytes[i]=random()*256;
  const get=(x,y)=>bytes[(x&255)+256*(y&255)]/127.5-1;
  function noise(x,z){
    const i=floor(x),j=floor(z),u=x-i,v=z-j;
    return mix(mix(get(i,j),get(i+1,j),u),mix(get(i,j+1),get(i+1,j+1),u),v);
  }
  // [absolute x, route distance s, height, radius X, radius along track].
  // Unequal shoulders give the peaks broad cirques and narrow arêtes.
  const peaks=[
    [[113,920,112,94,83],[183,1015,194,136,135],[111,1112,129,84,86],
     [214,1175,232,174,128],[136,1269,175,124,99],[117,1413,132,95,116],[207,1491,214,129,138]],
    [[171,888,118,101,110],[121,995,142,88,103],[173,1095,215,141,123],
     [99,1182,95,70,83],[174,1282,194,124,113],[131,1421,145,98,117],[201,1475,178,132,105]],
    [[190,1822,148,91,142],[147,1925,111,75,97],[226,2012,233,145,153],
     [144,2081,133,81,101],[174,2169,184,100,98],[232,2285,251,154,132]],
    [[211,1840,212,143,169],[161,1928,152,91,87],[231,2012,190,152,103],
     [139,2083,99,66,74],[186,2178,189,118,101],[152,2249,124,92,143],[242,2316,214,152,93]]
  ];
  function massif(x,s,side,lake){
    const dir=side>0?1:0;
    const dx=noise(x*.021,s*.023)*7+noise(s*.073,x*.048)*2.6;
    const ds=noise(s*.022,-x*.017)*13+noise(s*.052,x*.084)*3;
    const r=peaks[dir+(lake?2:0)];
    let highest=0;
    for(let i=0;i<r.length;i++){
      const p=r[i],u=(x+dx-p[0])/p[3],v=(s+ds-p[1])/p[4];
      const d=Math.sqrt(u*u+v*v);
      if(d>1.16)continue;
      highest=max(highest,(1-d*.91)*p[2]);
    }
    const ridge=1-abs(noise(.058*x+3*dir,.043*s+dx*.032));
    const spine=1-abs(noise(.11*x+.017*s,.088*s));
    const scree=noise(x*.26,s*.24);
    const broken=23*(ridge-.6)+9*(spine-.6)+3.6*scree;
    const shoulder=16+14*noise(.014*s,side*x*.016)+7*noise(.09*x,s*.046);
    return max(0,highest+.34*shoulder+broken*(.65+.65*clamp(highest/180)),
      shoulder+.45*broken)*(1-ease(259,327,x));
  }
  const river=s=>7.3*sin(.025*s+4.16)+2.84*sin(.053*s+.434);
  function valley(X,s){
    const x=abs(X),sign=X<0?-1:1,edge=min(s-890,1530-s);
    const gravel=noise(X*.24,s*.27);
    const frost=noise(X*.095,s*.089);
    const drift=noise(X*.032,s*.04);
    // The river cuts a curved blue channel, flanked by successive shelves.
    const d=abs(X-river(s)),b=d+1.5*frost+3.1*drift;
    let base=-78+18*ease(6,18,b)+4*ease(11,28,b);
    base+=max(0,ease(13,25,d))*(1.7*gravel+2.55*frost+4.38*drift);
    const bench=x+2.4*drift+1.9*frost+4.5*sin(s*.035+sign);
    base+=15*ease(16,26,bench);
    const rise=base*ease(0,50+5*drift,edge);
    const fjord=rise+max(0,x-21)*ease(0,22,edge)*.28;
    let y=edge<0?-.148:fjord;
    if(x>25){
      const rock=massif(x,s,sign,false);
      const gate=ease(-32,48,edge);
      const spur=pow(.5+.5*cos(s*.026+sign*2.13),5);
      const rib=pow(.5+.5*sin(.078*s+1.7*sign+1.29*drift),3);
      const ridge=14+6*sin(s*.046)+5.2*drift+6.6*frost+1.37*gravel;
      // Two glacial terraces leave room for trees to colonise the sides.
      // Alternating spurs narrow the view before the wide, wooded bowls.
      const lip=max(25.5,33+6.2*drift+4.8*sin(s*.032+sign)-3.4*spur);
      const shelf=-21+5.3*sin(s*.063)+2.73*drift+1.47*frost+.4*gravel;
      const shoulder=3.4+7.61*sin(s*.032+sign*2.7)+4.22*drift+1.07*frost+.31*gravel;
      const bluff=spur*(27+11*rib+2.6*frost)+5.5*rib;
      const treeline=shoulder+11*ease(46,79,x)+bluff;
      const peak=rock+ridge*(1-ease(69,118,x));
      const upper=gate*mix(treeline,peak,ease(56-12*spur,104-13*spur,x));
      y=mix(y,shelf*ease(0,39,edge),ease(max(25,lip-9),lip+1.54,x));
      y=mix(y,upper,ease(lip+4.7-3*spur,lip+14+3*frost,x));
      // Stitch the join to the surrounding snow beneath its undisturbed edge.
      if(edge<0)y-=.17*(1-gate);
    }
    // Reserve a plunge pool below each lit cascade and a hard lip at its head.
    const fall=sign>0?falls[0]:falls[1];
    const off=s-fall.s;
    if(abs(off)<22 && x<68){
      const a=x+.38*off;
      const lip=mix(-76,fall.h,ease(29.3,36.6,a))+max(0,a-39)*.65+
        (.46*gravel+.86*frost+1.25*drift)*ease(34,54,a);
      const fade=(1-ease(8.7,21.8,abs(off)))*(1-ease(47,66,x))*ease(5,14,x);
      y=mix(y,lip,fade);
    }
    // Junction with the floor on the approach and exit. Exactly y=0 within
    // the navigable width at either rim, then an immediate glacial drop.
    if(x<=25)y=min(0,y);
    return y;
  }
  function lake(X,s){
    const x=abs(X),side=X<0?-1:1;
    const start=min(s-1800,2330-s);
    const edge=ease(-51,31,start);
    const shore=80+4.15*sin(s*.034+side)+2.1*noise(s*.04,X*.054);
    const bank=ease(shore,shore+15,x);
    const rock=massif(x,s,side,true);
    const hill=4.8+3.79*noise(s*.029,X*.03)+2.5*noise(X*.106,s*.073);
    return -.31+edge*bank*max(.35,hill+.82*rock*ease(shore+9,shore+61,x));
  }
  const field=new T.DataTexture(bytes,256,256,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.magFilter=T.LinearFilter;
  field.minFilter=T.LinearMipmapLinearFilter;field.generateMipmaps=true;
  field.needsUpdate=true;
  return {valley,lake,field,river};
}
function grid(cols,rows,sample){
  const pos=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    const [x,y,z]=sample(u,v,i,j);
    pos.push(x,y,z);uv.push(u,v);
    if(i===cols||j===rows)continue;
    const k=j*(cols+1)+i,l=k+cols+1;
    if((i+j)%2===0)indices.push(k,k+1,l,l,k+1,l+1);
    else indices.push(k,k+1,l+1,k,l+1,l);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}
function mesh(parent,name,geo,mat){
  const o=new T.Mesh(geo,mat);o.name=name;parent.add(o);return o;
}
function terrain(root,altitude,m,lake){
  // Finer tessellation at the river and canyon lip. Beyond the tree line the
  // rock shader supplies the fine grain without a large distant mesh.
  const half=[];
  if(!lake){
    for(let i=0;i<=48;i++)half.push(i*1.25);
    for(let i=63;i<=120;i+=3)half.push(i);
  }else for(let i=72;i<=120;i+=2)half.push(i);
  for(let i=124;i<=200;i+=4)half.push(i);
  for(let i=206;i<=326;i+=6)half.push(i);
  const sides=lake?[half.map(x=>-x).reverse(),half]:[[...half.slice(1).reverse().map(x=>-x),...half]];
  const start=lake?1740:840,end=lake?2390:1580;
  const rows=lake?200:370;
  const maps=[];
  for(const coords of sides){
    const g=grid(coords.length-1,rows,(u,v,i)=>{
      const x=coords[i],s=mix(start,end,v);
      return [x,altitude(x,s),-s];
    });
    mesh(root,lake?'Lake • alpine ridge':'Fjäll • ice valley',g,m);
    maps.push(sampler(g,coords,start,end,rows));
  }
  return maps;
}

const vertex=`
  #include <fog_pars_vertex>
  varying vec2 coord;
  varying vec3 world,norm;
  #ifdef TERRAIN
    attribute float shelter;
    varying float shade;
  #endif
  void main(){
    #ifdef TERRAIN
      shade=shelter;
    #endif
    world=position;norm=normal;coord=uv;
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const common=`
  #include <fog_pars_fragment>
  varying vec2 coord;
  varying vec3 world,norm;
  uniform sampler2D field;
  uniform float t,dawn,storm;
  float noise2d(vec2 p){return texture2D(field,p/256.).r;}
  // Atmospheric perspective at the limit of visibility. Dither the silhouette
  // into the existing, camera-centred distant mountain range.
  void distant(){
    #ifdef USE_FOG
      #ifndef FOG_EXP2
        float f=smoothstep(fogFar*.81,fogFar,vFogDepth);
        if(f>0. && f>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))) discard;
      #endif
    #endif
  }
`;
const output=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;
function rockMaterial(u){
  return new T.ShaderMaterial({uniforms:u,defines:{TERRAIN:1},fog:true,side:T.DoubleSide,vertexShader:vertex,fragmentShader:common+`
    varying float shade;
    void main(){
      distant();
      vec3 plane=normalize(cross(dFdx(world),dFdy(world)));
      vec3 n=normalize(mix(normalize(norm),plane,.45));
      vec2 p=world.xz+world.y*vec2(.47,.19);
      float ledge=noise2d(p*.21);
      float striation=noise2d(vec2(.7*world.y+.23*p.x,.32*p.y));
      float gravel=noise2d(p*1.36);
      float flake=noise2d(p*6.9);
      float cracked=abs(striation-.47)*2.;
      float rockRidge=.33*ledge+.27*cracked+.25*gravel+.15*flake;
      float sun=max(0.,dot(n,normalize(vec3(.64,1.,-.72))));
      float bounce=max(0.,dot(n,normalize(vec3(-.84,.39,.61))));
      float ice=smoothstep(-38.,115.,world.y);
      float up=clamp(n.y,0.,1.);
      float frost=smoothstep(.57,.87,up+.27*ice+.51*(rockRidge-.49));
      float ao=.53+.47*smoothstep(-71.,3.,world.y);
      float textureScale=.59+.84*rockRidge;
      vec3 sky=mix(vec3(.19,.39,.62),vec3(.39,.55,.72),dawn);
      vec3 light=mix(vec3(.44,.67,.95),vec3(1.,.64,.261),dawn);
      vec3 granite=mix(vec3(.017,.041,.077),vec3(.119,.218,.323),sun);
      granite+=.057*bounce*sky+.087*light*sun;
      vec3 snow=sky*(.52+.22*up)+light*(.74*sun+.091*ice);
      vec3 col=mix(granite*textureScale,snow*(.84+.24*rockRidge),frost)*ao;
      col+=vec3(.02,.13,.17)*(1.-smoothstep(-71.,-49.,world.y));
      col+=vec3(.37,.69,.79)*pow(max(.0,flake),12.)*frost*sun;
      col*=(1.-.19*storm)*(1.-.46*shade);
      gl_FragColor=vec4(col,1.);
      ${output}
    }
  `});
}
function riverMaterial(u){
  return new T.ShaderMaterial({uniforms:u,fog:true,vertexShader:vertex,fragmentShader:common+`
    void main(){
      distant();
      vec2 p=world.xz;
      float valley=sin(-p.y*.025+4.16)*7.3+2.84*sin(-p.y*.053+.434);
      float edge=smoothstep(3.,16.,abs(p.x-valley));
      float fissure=noise2d(p*.16+noise2d(p*.41)*.37);
      float crack=1.-smoothstep(.006,.026,abs(fissure-.49));
      float frost=noise2d(p*.56);
      float haze=noise2d(vec2(p.x*.17,.73*p.y+t*.17));
      float reflection=.5+.5*cos(.94*p.x+.19*p.y+5.*fissure+.37*t);
      vec3 col=mix(vec3(.013,.113,.211),vec3(.036,.391,.537),fissure);
      col+=vec3(.069,.21,.23)*pow(reflection,6.)*haze;
      col+=vec3(.21,.41,.58)*(crack*.49+frost*.23+edge*.43);
      col+=vec3(.33,.22,.11)*haze*dawn;
      gl_FragColor=vec4(col,1.);
      ${output}
    }
  `});
}

function keeperRock(root,rock,rand){
  // The keeper's chalet sits on a finger of basalt. Its upper plateau is
  // level with the flight floor and large enough for a 14 by 14 m footprint.
  const radial=56,profile=[
    [-79,15.2],[-65,14.4],[-57,12.58],[-45,11.8],[-29,10.06],[-16,9.52],
    [-9,9.48],[-4.8,9.9],[-2.2,10.0],[-.63,10.11],[-.083,9.99],[0,9.55],[0,7.86],[0,0]
  ];
  const ribs=Array.from({length:radial},(_,i)=>(i%2?.28:-.75)+rand()*.65);
  const g=grid(radial,profile.length-1,(u,v,i,j)=>{
    const a=TAU*u,[y,w]=profile[j],m=1-ease(-14,-.2,y);
    const radius=w+(ribs[i%radial]+.42*cos(7*a+j*.41)+.4*sin(11*a))*m;
    const curve=f=>Math.sign(f)*pow(abs(f),.56+.33*m);
    return [curve(cos(a))*radius+m*(2.2*sin(v*4.64)+.9),
      y+(1.16*sin(a*7+j*.52)+1.4*cos(a*3.1))*m,
      -1200-curve(sin(a))*radius+.8*m*cos(v*5.15)];
  });
  g.setAttribute('shelter',new T.BufferAttribute(new Float32Array(g.attributes.position.count),1));
  mesh(root,'Basalt • keeper’s rock',g,rock);
  const ice=new T.InstancedMesh(new T.ConeGeometry(1,1,6),new T.MeshLambertMaterial({
    color:0xb1e9fa,emissive:0x26485a,flatShading:true
  }),67);
  const o=new T.Object3D();
  for(let i=0;i<ice.count;i++){
    const a=TAU*rand(),h=1.3+rand()**2*5.1,w=.17+rand()*.414;
    const f=x=>10*Math.sign(x)*pow(abs(x),.56);
    o.position.set(f(cos(a)),-h*.5-.51,-1200-f(sin(a)));
    o.rotation.set(PI+.047*rand(),0,.075*(rand()-.5));
    o.scale.set(w,h,w);o.updateMatrix();ice.setMatrixAt(i,o.matrix);
  }
  ice.name='Hanging ice';root.add(ice);
}
function cascades(root,u,random){
  const water=new T.ShaderMaterial({uniforms:u,fog:true,side:T.DoubleSide,vertexShader:vertex,fragmentShader:common+`
    void main(){
      distant();
      float x=coord.x,y=coord.y;
      float stream=x+.007*sin(39.*y+21.*x+t*1.7);
      float stripe=noise2d(vec2(stream*34.,.7*y-t*.14));
      float ribbon=noise2d(vec2(stream*16.,y*5.-t*1.9));
      float drop=noise2d(vec2(stream*89.,y*17.-t*5.86));
      float splash=smoothstep(.72,1.,y+.13*drop);
      float plume=smoothstep(.07,.38,stripe+.67*ribbon);
      if(plume<.18||abs(x-.5)>.411+.082*stripe+.067*splash)discard;
      vec3 deep=vec3(.039,.34,.57);
      vec3 white=mix(vec3(.74,1.05,1.17),vec3(1.,.945,.799),dawn);
      float light=.06+stripe*.45+ribbon*.28+drop*.29+splash*.48;
      vec3 col=mix(deep,white,light);
      col+=vec3(.09,.37,.45)*pow(max(.0,drop),6.);
      gl_FragColor=vec4(col,1.);
      ${output}
    }
  `});
  for(const f of falls){
    // A convex lip, an accelerating sheet, then a fan at the plunge pool.
    const g=grid(28,26,(u,v)=>{
      const ds=(u-.5)*(12.7+5.42*v*v)+.49*sin(11*v+17*u);
      const x=41-10*(1-Math.exp(-8*v))-15*v**3-.38*ds+.46*cos(16*u+1.4*v);
      const y=f.h+.8-(f.h+72)*v**1.83;
      return [(y>-.5?max(25.8,x):x)*f.side,y,-f.s-ds];
    });
    mesh(root,'Frost falls',g,water);
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const data=[];
  for(const f of falls)for(let i=0;i<60;i++){
    const ds=(random()-.5)*18;
    data.push(f.side*(16+random()*5-.32*ds),random(),-f.s+ds,random());
  }
  geo.setAttribute('spray',new T.InstancedBufferAttribute(new Float32Array(data),4));
  geo.instanceCount=data.length/4;
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:true,vertexShader:`
    #include <fog_pars_vertex>
    uniform float t;
    attribute vec4 spray;
    varying vec2 uv0;
    varying float opacity;
    void main(){
      float a=fract(spray.y+t*(.146+.135*spray.w));
      vec3 loc=vec3(spray.x*(1.-a*.43),-68.2+a*(8.+10.*spray.w),spray.z+3.*a*sin(spray.x));
      vec4 mvPosition=modelViewMatrix*vec4(loc,1.);
      mvPosition.xy+=position.xy*(3.+spray.w*5.)*(.6+a);
      gl_Position=projectionMatrix*mvPosition;
      uv0=position.xy;opacity=.265*a*(1.-a);
      #include <fog_vertex>
    }
  `,fragmentShader:`
    #include <fog_pars_fragment>
    varying vec2 uv0;varying float opacity;
    void main(){
      gl_FragColor=vec4(.46,.93,1.,opacity*exp(-3.7*dot(uv0,uv0)));
      ${output}
    }
  `});
  mesh(root,'Glacier spray',geo,mat).frustumCulled=false;
}

// Query the very same triangle as the indexed terrain, rather than evaluating
// the analytical height again. This keeps the roots snug even on steep slopes.
function sampler(geo,coords,start,end,rows){
  const pos=geo.attributes.position,cols=coords.length;
  const shade=new Float32Array(pos.count);
  geo.setAttribute('shelter',new T.BufferAttribute(shade,1));
  const dz=(end-start)/rows;
  function ground(x,s){
    let lo=0,hi=coords.length-1;
    while(hi>lo+1){
      const m=(lo+hi)>>1;
      if(coords[m]<=x)lo=m;else hi=m;
    }
    const j=min(rows-1,max(0,floor((s-start)/dz)));
    const width=coords[lo+1]-coords[lo];
    const u=(x-coords[lo])/width,v=(s-start)/dz-j;
    const k=j*cols+lo;
    const a=pos.getY(k),b=pos.getY(k+1),c=pos.getY(k+cols),d=pos.getY(k+cols+1);
    let dx,ds,y;
    if((lo+j)%2===0){
      if(u+v<=1){dx=b-a;ds=c-a;y=a+u*dx+v*ds;}
      else {dx=d-c;ds=d-b;y=d-(1-u)*dx-(1-v)*ds;}
    }else{
      if(u>=v){dx=b-a;ds=d-b;}else{dx=d-c;ds=c-a;}
      y=a+u*dx+v*ds;
    }
    return {y,slope:Math.hypot(dx/width,ds/dz),i:lo,j};
  }
  function shadeTree(x,s,i,j,r){
    for(let b=max(0,j-3);b<=min(j+4,rows);b++){
      for(let a=max(0,i-4);a<=min(cols-1,i+4);a++){
        const dx=(coords[a]-x+.19*r)/r,ds=(start+b*dz-s+.21*r)/r;
        const k=b*cols+a;
        shade[k]=max(shade[k],clamp(1.13-(dx*dx+ds*ds)));
      }
    }
  }
  return {ground,shadeTree};
}
function firShape(){
  const pos=[],rgb=[],c=new T.Color();
  function face(a,b,d,tint,k){
    c.set(tint).multiplyScalar(k);
    for(const v of [a,b,d]){pos.push(...v);rgb.push(c.r,c.g,c.b);}
  }
  for(let i=0;i<5;i++){
    const u=TAU*i/5,v=TAU*(i+1)/5;
    const pt=(a,y)=>[.023*cos(a),y,.023*sin(a)];
    face(pt(u,-.055),pt(u,.42),pt(v,.42),0x392937,1);
    face(pt(u,-.055),pt(v,.42),pt(v,-.055),0x523640,1);
  }
  for(let j=0;j<4;j++){
    const n=10,w=.254-.043*j,h=.105+.203*j;
    const point=(i,r,l)=>{
      const a=i*TAU/n+1.73*j,tip=i%2===0;
      const radius=w*r*(tip?1:.73);
      return [cos(a)*radius,h+l+(tip?0:.048),sin(a)*radius];
    };
    for(let i=0;i<n;i++){
      const k=i===n-1?0:i+1;
      const A=point(i,1,0),B=point(i,.943,.062),C=point(k,.954,.062),D=point(k,1,0);
      const top=[0,h+.432-.039*j,0],light=.9+.1*sin(i*1.43+j);
      face(A,B,C,0x0d4047,light);
      face(A,C,D,0x0b343b,light);
      face(B,top,C,j===3?0xe0f3ff:0xb9ddef,light);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();return g;
}
function firMaterial(u){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.iTime=u.t;shader.uniforms.gust=u.storm;
    shader.vertexShader='uniform float iTime,gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=iTime*1.83+.186*instanceMatrix[3].z+.067*instanceMatrix[3].x;
      transformed.x+=pow(max(.0,position.y),2.)*(.008*sin(phase)+(.024+.016*sin(phase*1.14))*gust);
    `);
  };
  return m;
}
function forest(root,maps,lake,rand,shape,material){
  const list=new Map(),tmp=new T.Object3D(),c=new T.Color();
  const first=lake?1793:879,last=lake?2337:1541;
  function plant(x,s,h,key){
    const map=maps[lake&&x>=0?1:0];
    const {y,slope,i,j}=map.ground(x,s);
    if(y< -63||y>84||slope>1.18||lake&&y<.025)return;
    const fade=1-ease(35,81,y);
    if(rand()>fade)return;
    const size=h*(.68+.39*fade);
    const width=size*(.81+rand()*.28);
    tmp.position.set(x,y-.04*size,-s);
    tmp.scale.set(width,size,width);
    tmp.rotation.set(.03*rand(),TAU*rand(),.05*rand()-.025);
    tmp.updateMatrix();
    c.set(0xf8fdff).multiplyScalar(.69+rand()*.48);
    if(!list.has(key))list.set(key,[]);
    list.get(key).push([tmp.matrix.clone(),c.clone()]);
    map.shadeTree(x,s,i,j,size*.483);
  }
  for(const side of [-1,1]){
    for(let row=0;row<20;row++)for(let d=first;d<last;d+=4.24){
      const s=d+rand()*3.97;
      const x=(lake?79:30)+row*4.15+rand()*3.82;
      if(!lake && abs(s-(side>0?1068:1372))<12.5&&x<55)continue;
      if(sin(.083*s+.13*x)+cos(.063*x-.056*s)<-1.51||rand()<.05)continue;
      const h=3.37+rand()**1.35*10.83;
      plant(x*side,s,h,floor((s-first)/166));
    }
    // Smaller firs take root on ledges down in the gorge.
    if(!lake)for(let d=918;d<1495;d+=4.1)for(let i=0;i<3;i++){
      const x=(14+4.4*i+rand()*4.1)*side,s=d+rand()*3.7;
      const sample=maps[0].ground(x,s);
      if(sample.y>-13)continue;
      plant(x,s,3.8+rand()*5.4,floor((s-first)/166));
    }
  }
  for(const [k,items] of list){
    const batch=new T.InstancedMesh(shape,material,items.length);
    batch.name='Snow firs • '+k;
    items.forEach(([matrix,col],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,col);});
    batch.computeBoundingSphere();batch.computeBoundingBox();
    batch.userData.sector=[first+k*166,min(last,first+(k+1)*166)];
    root.add(batch);
  }
}

export function makeValley(scene){
  const root=new T.Group(),gorge=new T.Group(),banks=new T.Group();
  root.name='Nordic highlands';gorge.name='Gorge';banks.name='Lake shores';
  root.add(gorge,banks);scene.add(root);
  const land=landforms(),rand=seed(73842);
  const u={...T.UniformsUtils.clone(T.UniformsLib.fog),field:{value:land.field},
    t:{value:0},storm:{value:0},dawn:{value:0}};
  const rock=rockMaterial(u),tree=firShape(),foliage=firMaterial(u);
  const canyon=terrain(gorge,land.valley,rock,false);
  const shore=terrain(banks,land.lake,rock,true);
  keeperRock(gorge,rock,rand);
  mesh(gorge,'Frozen river',grid(1,1,(u,v)=>[68*(u-.5),iceY,-890-640*v]),riverMaterial(u));
  cascades(gorge,u,rand);
  forest(gorge,canyon,false,rand,tree,foliage);
  forest(banks,shore,true,rand,tree,foliage);
  const vapour=iceFish(banks);
  const chunks=[];
  root.traverse(m=>{if(m.userData.sector)chunks.push(m);});
  function update(s,t,dt,storm=0){
    u.t.value=t;u.dawn.value=ease(1150,2210,s);u.storm.value=storm;
    const far=(scene.fog?.far||400)+48;
    gorge.visible=s>=840-far&&s<=1580+far;
    banks.visible=s>=1740-far&&s<=2390+far;
    if(banks.visible)vapour(s,t);
    for(const trees of chunks){
      const [a,b]=trees.userData.sector;
      trees.visible=s>a-far&&s<b+far;
    }
  }
  function dispose(){
    root.removeFromParent();
    const resources=new Set([land.field]);
    root.traverse(m=>{
      if(!m.isMesh)return;
      if(m.isInstancedMesh)m.dispose();
      resources.add(m.geometry);resources.add(m.material);
    });
    resources.forEach(o=>o.dispose());
  }
  update(0,0,0,0);
  // Ground is the visible mesh surface, including the surrounding flat snow.
  function groundAt(x,s){
    if(s>=840&&s<=1580&&Math.abs(x)<=326){
      const y=canyon[0].ground(x,s).y;
      return Math.abs(x)<80&&s>890&&s<1530?Math.max(y,Math.abs(x)<=34?-68:-Infinity):Math.max(0,y);
    }
    if(s>=1740&&s<=2390&&Math.abs(x)>=72&&Math.abs(x)<=326)
      return Math.max(0,shore[x<0?0:1].ground(x,s).y);
    return 0;
  }
  return {update,dispose,groundAt};
}
