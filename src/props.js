// Local coordinates are metres. Every static prop is batched by finish, so
// hundreds of individual windows, bricks or ornaments need only a few draws.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const amber=0xffba39, warm=0xffecad, white=0xfff8de, mint=0x44ffbe;
const gold=0xf5a631, brass=0xcb8134, wine=0x85182d, crimson=0xe62a38;
const pine=0x135e51, ink=0x182439, slate=0x334066, ice=0xe5f5ff;
const M='paint',G='alloy',L='light',R='warning',V='glow';
const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,12,8);
const bulb=new T.SphereGeometry(1,7,5), jewel=new T.OctahedronGeometry();
const peg=new T.CylinderGeometry(1,1,1,8), disc=new T.CylinderGeometry(1,1,1,32);
const yAxis=new T.Vector3(0,1,0), vec=(x,y,z)=>new T.Vector3(x,y,z);
const p=vec(),q=vec(),scale=vec(),quat=new T.Quaternion(),euler=new T.Euler();
const transform=new T.Matrix4(),normal=new T.Matrix3(),color=new T.Color();
const front=[PI/2,0,0],flat=[-PI/2,0,0];

function finish(key) {
  const vc={vertexColors:true};
  if(key===M)return new T.MeshStandardMaterial({...vc,roughness:.71,metalness:.055});
  if(key===G)return new T.MeshStandardMaterial({...vc,roughness:.27,metalness:.48,side:T.DoubleSide});
  if(key===V)return new T.MeshBasicMaterial({...vc,transparent:true,opacity:.32,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
  return new T.MeshBasicMaterial({...vc,toneMapped:false,side:T.DoubleSide});
}
function grid(rows,cols,point,reverse=false) {
  const xyz=[],idx=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    xyz.push(...point(i/cols,j/rows));
    if(i===cols||j===rows)continue;
    const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;
    if(reverse)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}
function starShape(count,inner) {
  const shape=new T.Shape();
  for(let i=0;i<=count*2;i++) {
    const a=PI*i/count,r=i%2?inner:1;
    if(i===0)shape.moveTo(0,r);else shape.lineTo(sin(a)*r,cos(a)*r);
  }
  return new T.ShapeGeometry(shape);
}
const star=starShape(5,.46),glint=starShape(4,.25),snow=starShape(8,.37);

class Batch {
  constructor(name){this.name=name;this.parts=new Map()}
  add(geo,c,x=0,y=0,z=0,w=1,h=1,d=1,k=M,rot=null) {
    if(!this.parts.has(k))this.parts.set(k,{xyz:[],norm:[],rgb:[],idx:[]});
    const {xyz,norm,rgb,idx}=this.parts.get(k);
    if(rot?.isQuaternion)quat.copy(rot);
    else if(rot)quat.setFromEuler(euler.set(...rot));else quat.identity();
    transform.compose(p.set(x,y,z),quat,scale.set(w,h,d));
    normal.getNormalMatrix(transform);
    const pos=geo.attributes.position,n=geo.attributes.normal,offset=xyz.length/3;
    color.set(c);
    for(let i=0;i<pos.count;i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(transform);
      q.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      xyz.push(p.x,p.y,p.z);norm.push(q.x,q.y,q.z);rgb.push(color.r,color.g,color.b);
    }
    if(geo.index)for(const id of geo.index.array)idx.push(offset+id);
    else for(let i=0;i<pos.count;i++)idx.push(offset+i);
  }
  box(c,x,y,z,w,h,d,k=M,rot){this.add(box,c,x,y,z,w,h,d,k,rot)}
  bead(c,x,y,z,r,k=L){this.add(bulb,c,x,y,z,r,r,r,k)}
  line(c,a,b,r,k=M,beam=false) {
    const dir=vec(b[0]-a[0],b[1]-a[1],b[2]-a[2]),length=dir.length();
    const rot=new T.Quaternion().setFromUnitVectors(yAxis,dir.normalize());
    this.add(beam?box:peg,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,r,k,rot);
  }
  loop(c,x,y,z,r,width,k=G,rot=null,segments=40,thickness=1) {
    this.add(new T.TorusGeometry(r,width,6,segments),c,x,y,z,1,1,thickness,k,rot);
  }
  build() {
    const group=new T.Group();
    group.name=this.name;
    for(const [key,{xyz,norm,rgb,idx}] of this.parts) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(idx);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,finish(key));mesh.name=key;
      mesh.castShadow=key===M||key===G;mesh.receiveShadow=key===M||key===G;
      group.add(mesh);
    }
    return group;
  }
}

// The same chevron can point down a chimney in the vertical plane, or down
// the runway in the horizontal plane. A dark keyline keeps it legible in snow.
function chevron(b,c,x,y,z,size,floor=false) {
  const outline=new T.Shape();
  outline.moveTo(-1,.29);outline.lineTo(0,-.24);outline.lineTo(1,.29);
  outline.lineTo(1,-.04);outline.lineTo(0,-.61);outline.lineTo(-1,-.04);
  const mark=new T.ShapeGeometry(outline);
  for(const border of [true,false]){
    const a=border?1.12*size:size;
    b.add(mark,border?0x152939:c,x,y-(border?.045:0),z-(border&&!floor?.025:0),a,a,1,L,
      floor?[PI/2,0,0]:null);
  }
}

const styles=[
  {wall:0xab3230,trim:0xf7eccf,shade:0x5e2027,roof:ice,frame:pine,glass:[0xffcd6e,0xffe6a3,0xffae53]},
  {wall:0xe6c6a9,trim:0xffe5bf,shade:0x7d6170,roof:ice,frame:ink,glass:[0xffd690,0xffb965,0xffebbd]},
  {wall:0x263967,trim:0x415888,shade:0x121b36,roof:0x284569,frame:ink,glass:[0x47dafa,0xff67ba,0xb88cff]},
  {wall:0x984446,trim:0xeaca9d,shade:0x512638,roof:ice,frame:0x1d394d,glass:[0xffb960,0xffdc98,0xfff2bf]},
  {wall:0x3da79e,trim:0xf8e3b4,shade:0x674338,roof:0xdd8a52,frame:0x34565d,glass:[0xffbd55,0xffe090,0xffa767]}
];

function facade(b,index,h,w,d,style,face,land) {
  const {trim,shade,frame,glass}=style;
  const front=face===0,side=face%2===1,sign=face<2?1:-1;
  const width=side?d:w,out=(side?w:d)/2-.32;
  // u travels along the wall and l is the relief above the plaster.
  const at=(u,y,l)=>side?[sign*(out+l),y,-sign*u]:[sign*u,y,sign*(out+l)];
  const panel=(c,u,y,l,a,height,depth,k=M)=>
    b.box(c,...at(u,y,l),side?depth:a,height,side?a:depth,k);
  const floors=Math.max(2,Math.round((h-.7)/3.08));
  const bottom=index===4?.72:.12;
  const step=(h-.83-bottom)/floors;
  let columns=Math.max(3,Math.floor(width/(index===2?2.36:2.79)));
  if(!side&&columns%2===0)columns--;
  const pitch=(width-1.6)/columns;
  for(const z of [-1,1]){
    panel(trim,z*(width/2-.6),h/2,.016,.32,h-.22,.19);
    if(index===2)panel(z>0?0x8feaff:0xff60c2,z*(width/2-.6),h/2,.123,.082,h-.75,.044,L);
  }
  for(let j=0;j<floors;j++){
    const y=bottom+step*j;
    panel(index===0?shade:trim,0,y+.045,.077,width-.62,.13,.16);
    if(index===0)for(let k=1;k<5;k++)panel(shade,0,y+step*k/5,.011,width-.87,.031,.023);
    if(index===2)panel(j%2?0x34eefb:0xfe4cae,0,y+.17,.074,width-1.3,.069,.075,L);
    for(let i=0;i<columns;i++) {
      const u=(i-(columns-1)/2)*pitch;
      const center=y+.548*step;
      const span=pitch*(index===2?.835:index===4?.54:.58),tall=step*(index===1?.71:.6);
      if(front&&j===0&&i===(columns-1)/2) {
        const height=step*.92;
        panel(trim,0,y+.5*height,.07,2.25,height,.22);
        panel(frame,0,y+.49*height,.175,2.01,height-.11,.113);
        for(const s of [-1,1]){
          panel(warm,.47*s,y+.67*height,.236,.74,height*.41,.04,L);
          panel(brass,s*.132,y+.39*height,.26,.042,.32,.073,G);
          b.bead(amber,...at(1.32*s,y+height*.81,.24),.135);
        }
        panel(shade,0,y+.1,.305,2.5,.18,.59);
        continue;
      }
      const lit=((i*3+j*5+face*2)%7)>0;
      const glaze=lit?glass[(i+2*j+face)%3]:frame;
      panel(frame,u,center,.056,span+.16,tall+.18,.155);
      panel(glaze,u,center,.146,span,tall,.036,lit?L:M);
      panel(trim,u,center-tall*.5-.105,.109,span+.37,.137,.325);
      panel(frame,u,center,.175,.064,tall,.047);
      if(index!==2)panel(frame,u,center+tall*.182,.175,span,.058,.044);
      if(index===4) {
        for(const s of [-1,1])panel(0xf37954,u+s*(span*.5+.197),center,.142,.28,tall+.03,.105);
      }
      if(index===1||index===3) {
        panel(trim,u,center+tall*.5+.118,.121,span+.38,.138,.255);
        panel(trim,u,center+tall*.5+.204,.129,.32,.15,.221);
        if(j>0&&(index===1||j===floors-1)) {
          panel(frame,u,center-tall*.5+.46,.309,span+.23,.065,.091);
          for(let n=-2;n<=2;n++)panel(frame,u+n*span*.223,center-tall*.5+.209,.31,.033,.512,.04);
        }
      }
    }
  }
  if(index===4) {
    const count=Math.floor(width/.53);
    for(let k=0;k<count;k++) {
      const x=(k-(count-1)/2)*.516;
      b.line(k%2?0xd25835:0xef7849,at(x,h-.63,.055),at(x,h-.85,.324),.194);
    }
  }
  const horizon=h-.68;
  panel(shade,0,horizon,.11,width-.56,.57,.221);
  panel(land?mint:amber,0,horizon+.14,.244,width-.68,.105,.05,L);
  // Scalloped evergreen garland with an illuminated bulb at every joint.
  const count=4*Math.round(width/3.2);
  let prev;
  for(let i=0;i<=count;i++) {
    const u=(i/count-.5)*(width-1.01);
    const a=at(u,horizon-.06-.27*Math.abs(sin(i*PI/4)),.262);
    if(i)b.line(index===2?ink:pine,prev,a,.076);
    b.bead(i%4===0?(land?mint:amber):i%2?warm:white,...a,i%4===0?.139:.101);
    prev=a;
  }
  if(front) {
    // The marker on the eaves remains visible from below the roof plane.
    const z=out+.432;
    b.box(ink,0,h-1.06,z,2.38,1.49,.18);
    b.box(gold,0,h-1.74,z+.03,2.48,.078,.22,G);
    if(land) {
      b.loop(mint,0,h-1.06,z+.128,.544,.09,L,null,24);
      b.add(glint,white,0,h-1.06,z+.13,.34,.39,1,L);
    }else{
      chevron(b,amber,0,h-.783,z+.12,.78);
      chevron(b,warm,0,h-1.219,z+.12,.68);
    }
  }
}

function runway(b,h) {
  // A low-profile inset. All of the flat paint and lights stay clear of runners.
  b.box(0x175b62,0,h+.011,0,9.87,.022,20.78);
  b.add(disc,0x114456,0,h+.032,0,4.7,.015,4.7);
  b.loop(mint,0,h+.061,0,4.28,.197,L,flat,64,.061);
  b.loop(white,0,h+.065,0,3.98,.058,L,flat,64,.137);
  b.loop(mint,0,h+.075,0,4.41,.4,V,flat,64,.036);
  for(const s of [-1,1]) {
    b.box(mint,s*4.74,h+.046,0,.112,.022,20.42,L);
    for(let i=0;i<8;i++)b.box(white,s*4.39,h+.043,2.64*i-9.24,.23,.015,1.3,L);
  }
  for(let n=0;n<12;n++){
    const a=TAU*n/12;
    b.box(n%3?mint:white,3.52*sin(a),h+.062,3.52*cos(a),
      n%3?.105:.29,.02,n%3?.29:.577,L,[0,a,0]);
  }
  b.add(snow,mint,0,h+.065,0,2.385,2.385,1,L,flat);
  b.add(star,white,0,h+.074,0,1.08,1.08,1,L,flat);
  for(const z of [-8.45,-6.47,6.58,8.52])chevron(b,z>0?mint:white,0,h+.091,z,1.93,true);
}
function fireplace(b,h) {
  b.add(disc,0x592f3a,0,h+.016,0,4.44,.032,4.44);
  b.loop(amber,0,h+.092,0,4.21,.163,L,flat,48);
  b.loop(warm,0,h+.094,0,3.9,.05,L,flat,48);
  b.loop(amber,0,h+.088,0,4.1,.38,V,flat,48);
  // The throat is open, with a black lining and embers at the bottom.
  b.box(0x2a1322,0,h+.05,0,3.53,.094,3.53,L);
  b.box(0x080a16,0,h+.13,0,2.72,.05,2.72,L);
  b.loop(0xf3552d,0,h+.164,0,.926,.048,L,flat,24);
  for(let i=0;i<4;i++) {
    function beam(c,y,r,len,tall,depth,k=M,offset=0) {
      const x=[offset,r,-offset,-r][i],z=[r,-offset,-r,offset][i];
      b.box(c,x,h+y,z,i%2?depth:len,tall,i%2?len:depth,k);
    }
    beam(ink,.281,1.473,3.51,.354,.482);
    beam(0x482432,1.314,1.377,2.85,2.24,.279);
    for(let row=0;row<5;row++){
      const n=3+row%2,step=3.12/n;
      for(let j=0;j<n;j++)
        beam([0xc44933,0x9f3035,0xd9563d][(i+j+row)%3],
          .59+.354*row,1.522,step-.034,.324,.133,M,(j-(n-1)/2)*step);
    }
    beam(wine,2.192,1.476,3.416,.255,.449);
    beam(gold,2.336,1.485,3.57,.156,.582,G);
    beam(amber,2.468,1.492,3.658,.161,.649,L);
    beam(white,2.566,1.49,3.62,.068,.625,L);
    beam(amber,2.53,1.515,3.78,.41,.81,V);
    beam(amber,.445,1.58,3.295,.067,.14,L);
  }
  for(const s of [-1,1]){
    b.box(amber,.0,h+.068,3.124*s,1.45,.051,.172,L);
    b.box(amber,3.124*s,h+.068,.0,.172,.051,1.45,L);
  }
  chevron(b,warm,0,h+3.696,-1.129,1.505);
  chevron(b,amber,0,h+4.923,-1.129,1.772);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,r=.79+.319*(i%3);
    b.add(glint,i%2?warm:white,r*sin(a),h+2.86+(i%3)*.569,r*cos(a),.108,.239,1,L);
  }
}
export function house(index=0,type='land',h=10) {
  const b=new Batch(type==='land'?'Rooftop runway':'Chimney drop');
  const land=type==='land',w=land?13:11,d=land?22:12;
  const style=styles[index]||styles[0],base=index===4?.66:0;
  b.box(style.wall,0,(base+h-.61)*.5,0,w-.64,h-base-.61,d-.64);
  b.box(style.shade,0,base+.14,0,w-.31,.28,d-.31);
  if(index===4) {
    for(const s of [-1,1])for(let i=-2;i<=2;i++)
      b.add(peg,style.shade,s*(w*.5-.763),.39,i*(d-2)/4,.285,.78,.285);
  }
  for(let face=0;face<4;face++)facade(b,index,h,w,d,style,face,land);
  b.box(style.trim,0,h-.406,0,w-.13,.208,d-.13);
  b.box(style.roof,0,h-.157,0,w,.314,d);
  for(const side of [-1,1]) {
    for(let i=-1;i<=1;i++) {
      b.box(land?mint:amber,side*(w*.5-.247),h+.054,d*.318*i,.244,.145,d*.246,L);
    }
    for(let i=-3;i<=3;i++)
      b.bead(i%2?white:land?mint:amber,i*w*.15,h+.131,side*(d/2-.28),.129);
    for(let j=0;j<4;j++) {
      const x=side*(w/2-.29),z=(j-1.5)*(d-1.3)/3;
      b.add(peg,brass,x,h+.19,z,.159,.38,.159,G);
      b.bead(land?mint:amber,x,h+.436,z,.207);
      b.bead(land?mint:amber,x,h+.436,z,.328,V);
    }
  }
  // Three scallops of fir, enamel bows and warm fairy lights along the eaves.
  for(const side of [-1,1]){
    const z=side*(d*.5+.09)
    let prev
    for(let i=0;i<=36;i++){
      const x=w*(i/36-.5),y=h-.68-.56*Math.sin(PI*(i%12)/12)
      if(prev)b.line(pine,prev,[x,y,z],.145)
      prev=[x,y,z]
      b.bead(i%3===0?crimson:warm,x,y-.14,z+.12*side,.093,i%3===0?G:L)
      if(i%12===0){
        for(const sign of [-1,1]){
          b.add(ball,crimson,x+.28*sign,y,z+side*.17,.3,.2,.13,M,[0,0,.4*sign])
          b.box(wine,x+.14*sign,y-.23,z+side*.18,.17,.51,.074,M,[0,0,.4*sign])
        }
        b.bead(gold,x,y,z+side*.31,.144,G)
      }
    }
  }
  if(land)runway(b,h);else fireplace(b,h);
  return b.build();
}

// A panelled pear-shaped envelope with a small bulge in each fabric gore.
// Thin ropes trace the arc from the gold band to the woven lower gondola.
function balloon(index,n) {
  const b=new Batch('Yule balloon');
  const equator=index===1?0x282e53:index===4?0x166352:wine;
  const red=index===4?0xf54025:index===1?0xd21138:crimson;
  const count=index===1?16:12;
  const spiral=index===4?.87:index===1?-.22:0;
  const skin=(i,u,v)=>{
    const a=(i+u)*TAU/count+(v-.5)*spiral+(n%2)*.08;
    // Keep a small aperture underneath the top cap to avoid singular poles.
    const theta=.026+(.901*PI-.026)*v,m=cos(theta);
    const r=2.16*sin(theta)*(1+.193*m)*(1+.032*sin(PI*u));
    return [sin(a)*r,.92+2.1*m-.58*Math.min(m,0)**2,cos(a)*r];
  };
  for(let i=0;i<count;i++) {
    const stripe=i%2?red:(n%3===2?0xffdda8:white);
    b.add(grid(16,5,(u,v)=>skin(i,u,v),true),stripe);
    b.add(grid(3,5,(u,v)=>skin(i,u,.492+.079*v),true),equator,0,0,0,1.007,1,1.007);
    for(const start of [.489,.567]){
      b.add(grid(1,5,(u,v)=>skin(i,u,start+.009*v),true),gold,0,0,0,1.019,1,1.019,G);
    }
    const a=skin(i,.5,.534);
    b.add(jewel,i%2?amber:0xff3146,a[0]*1.029,a[1],a[2]*1.029,.146,.167,.146,i%2?L:R);
    // Tangent cords and miniature studded clasps.
    if(i%2===0) {
      let last;
      for(let j=0;j<=8;j++) {
        const u=(j%4)/4;
        const c=skin(i+Math.floor(j/4),u,.575+.082*sin(PI*j/8));
        c[0]*=1.026;c[2]*=1.026;
        if(j)b.line(gold,last,c,.022,G);
        if(j===4)b.bead(warm,...c,.066);
        last=c;
      }
    }
  }
  b.add(peg,equator,0,3.004,0,.33,.109,.33);
  b.bead(0xff1739,0,3.086,0,.123,R);
  b.loop(gold,0,-1.592,0,.576,.068,G,flat,32);
  b.add(peg,brass,0,-1.641,0,.573,.097,.573,G);
  b.add(ball,0xff7834,0,-1.858,0,.229,.306,.229,L);
  b.add(ball,amber,0,-1.873,0,.412,.397,.412,V);
  const weave=new T.CylinderGeometry(.754,.612,.773,10);
  b.add(weave,0xb86630,0,-2.588,0);
  for(let i=0;i<=6;i++)
    b.loop(i===6?gold:0xe69747,0,-2.946+i*.118,0,.613+.024*i,.041,i===6?G:M,flat,10);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,x=sin(a),z=cos(a);
    b.line(0x65301d,[.632*x,-2.94,.632*z],[.792*x,-2.197,.792*z],.052);
    b.line(0xf3cb8b,[.751*x,-2.204,.751*z],[1.274*x,-1.091,1.274*z],.027);
    b.bead(j%2?0xff1437:amber,.778*x,-2.235,.778*z,.091,j%2?R:L);
  }
  // An octagonal scarlet warning badge against an unlit dark ground.
  b.add(peg,0xff173c,0,.99,2.274,.815,.156,.815,R,front);
  b.add(peg,0x27142d,0,.99,2.375,.688,.064,.688,L,front);
  b.box(white,0,1.132,2.424,.164,.587,.041,L);
  b.bead(white,0,.618,2.433,.103);
  b.loop(0xff0933,0,.99,2.3,.809,.115,V,null,8);
  return b.build();
}

const soft=new RoundedBoxGeometry(1,1,1,2,.176);
function drone(index,n) {
  const b=new Batch('Storm patrol');
  const tokyo=index===2,accent=tokyo?(n%2?0x55edff:0xff59dc):0xffad27;
  const armor=tokyo?0x38456f:0x374555,cowl=tokyo?0xcbc8e8:0xffa53e;
  const red=0xff1436;
  b.add(soft,armor,0,.022,0,2.184,1.255,2.137,G);
  b.add(soft,cowl,0,.504,-.057,2.117,.653,2.118,G);
  b.add(soft,ink,0,.065,.709,2.086,.837,1.033,G);
  b.add(soft,0x15132a,0,.063,1.153,1.778,.62,.207,L);
  b.box(accent,0,.741,0,.27,.189,1.731,L);
  for(const s of [-1,1]) {
    const x=1.914*s;
    // Twin carbon-fibre booms with four fan ducts. The rotor blades are
    // exposed from above and the warning strip stays visible on approach.
    for(const f of [-1,1]) {
      const z=1.065*f,y=f>0?.168:.435;
      b.line(ink,[.689*s,0,.413*f],[x,y,z],.361,G,true);
      b.line(armor,[.705*s,.107,.301*f],[x,y+.097,z],.257,G,true);
      b.line(accent,[.855*s,.198,.408*f],[x,y+.14,z],.041,L);
      b.loop(ink,x,y,z,.831,.159,G,flat,30);
      b.loop(accent,x,y+.127,z,.839,.047,L,flat,30);
      b.loop(red,x,y-.065,z,.958,.052,R,flat,30);
      b.loop(red,x,y-.066,z,.958,.1,V,flat,30);
      b.add(disc,tokyo?0x5daaff:0xffad27,x,y+.009,z,.718,.015,.718,V);
      b.add(peg,slate,x,y,z,.224,.364,.224,G);
      b.add(peg,accent,x,y+.217,z,.122,.079,.122,L);
      b.box(armor,x,y+.023,z,.141,.064,1.389,G,[0,s*f*.507,0]);
      b.box(armor,x,y+.023,z,.141,.064,1.389,G,[0,PI/2+s*f*.507,0]);
      b.bead(red,x,y,z+f*.947,.098,R);
    }
    b.box(red,.482*s,.053,1.265,.635,.157,.037,R,[0,0,.203*s]);
    b.box(0xff372a,.479*s,.053,1.271,.854,.324,.039,V,[0,0,.203*s]);
    b.box(cowl,.561*s,.333,1.222,.878,.098,.178,G,[0,0,.215*s]);
    b.line(armor,[s*.528,.742,-.238],[s*.843,1.29,-.514],.059,G);
    b.bead(red,s*.843,1.29,-.514,.116,R);
    b.line(ink,[.632*s,-.446,.264],[1.183*s,-.997,.225],.182,G,true);
    b.box(cowl,1.174*s,-1.052,.057,.257,.152,1.19,G);
    b.box(red,1.174*s,-1.06,.689,.208,.111,.063,R);
    for(let i=0;i<3;i++)
      b.box(accent,s*1.042,.388,.284-i*.269,.065,.297,.09,L,[.291,0,0]);
  }
  b.add(soft,ink,0,-.771,.187,1.245,.597,1.252,G);
  b.add(peg,0x160f23,0,-.676,.834,.445,.13,.445,L,front);
  b.loop(red,0,-.676,.907,.364,.062,R,null,22);
  for(const s of [-1,1])
    b.box(white,0,-.676,.921,.438,.064,.043,L,[0,0,s*PI/4]);
  b.bead(red,0,-1.131,.267,.143,R);
  b.bead(red,0,-1.131,.267,.28,V);
  return b.build();
}
export function hazard(index=0,n=0,kind) {
  if(kind==='globe'){
    const b=new Batch('Snowglobe express')
    b.add(disc,wine,0,-1.27,0,1.81,.46,1.81,M)
    b.add(disc,white,0,-1.02,0,1.85,.13,1.85,M)
    for(const y of [-1.47,-1.13])b.loop(gold,0,y,0,1.8,.076,G,[PI/2,0,0])
    for(let i=0;i<24;i++){
      const a=i*TAU/24
      b.bead(crimson,1.81*cos(a),-1.29,1.81*sin(a),.092,R)
      b.add(snow,warm,1.75*cos(a),.35+.59*sin(a*7),1.75*sin(a),.067,.067,.067,L)
    }
    const root=b.build()
    const shell=new T.Mesh(new T.SphereGeometry(2.16,28,18),new T.MeshPhongMaterial({transparent:true,opacity:.155,depthWrite:false,color:0x9befff,specular:0xffffff,shininess:30}))
    shell.position.y=.12;root.add(shell)
    for(const a of [-1,1]){
      const arc=new T.Mesh(new T.TorusGeometry(2.093,.037,5,14,.86),new T.MeshBasicMaterial({color:0xb8faff}))
      arc.rotation.z=a<0?2.12:.17;arc.position.set(0,.12,.43);root.add(arc)
    }
    return root
  }
  if(kind==='bauble'){
    const b=new Batch('Midnight ornament')
    b.add(ball,0xb30726,0,0,0,2.1,2.1,2.1,G)
    b.add(peg,gold,0,2.08,0,.49,.25,.49,G)
    b.loop(gold,0,2.62,0,.36,.078,G)
    for(let i=0;i<24;i++){
      const a=i*TAU/24,f=a+TAU/24,h=i%2?.38:-.38
      b.line(warm,[2.07*cos(a),h,2.07*sin(a)],[2.07*cos(f),-h,2.07*sin(f)],.091,L)
      for(const d of [-1,1])b.bead(0xff3516,1.88*cos(a),d*.9,1.88*sin(a),.136,R)
    }
    return b.build()
  }
  return index===2||index===3?drone(index,n):balloon(index,n);
}

export function ring() {
  const b=new Batch('Starlight gate');
  b.loop(gold,0,0,0,4.2,.164,G,null,64);
  b.loop(0xffb328,0,0,.04,4.207,.156,L,null,64);
  b.loop(0xfff6b2,0,0,.158,4.166,.057,L,null,64);
  b.loop(0xffc42f,0,0,.015,4.2,.293,V,null,64);
  b.loop(0xff7319,0,0,0,4.2,.439,V,null,64);
  for(let i=0;i<12;i++){
    const a=TAU*i/12,x=sin(a),y=cos(a),isMajor=i%3===0;
    const r=i===0?.524:isMajor?.369:.182;
    b.add(jewel,gold,x*4.2,y*4.2,.114,r*.97,r,.213,G,[0,0,-a]);
    b.add(isMajor?star:glint,amber,x*4.2,y*4.2,.341,r*1.19,r*1.19,1,L,[0,0,-a]);
    b.add(isMajor?star:glint,white,x*4.2,y*4.2,.343,r*.82,r*.879,1,L,[0,0,-a]);
    const d=4.495+.242*(i%3);
    b.add(glint,i%2?white:warm,sin(a+.21)*d,cos(a+.21)*d,.043,.1,.186,1,L);
    b.bead(warm,sin(a+.104)*4.651,cos(a+.104)*4.651,.138,.059);
  }
  return b.build();
}

// The two loops and their rolled tails are actual ruled surfaces. A separate
// gold selvedge follows each edge so the bow catches light as the box tumbles.
export function gift() {
  const b=new Batch('Christmas present');
  const parcel=new RoundedBoxGeometry(1,1,1,1,.038);
  b.add(parcel,0xdd1336,0,-.119,0,.938,.762,.938);
  b.add(parcel,wine,0,.182,0,.956,.071,.956);
  b.add(parcel,0xf4273e,0,.277,0,1,.164,1);
  b.box(gold,0,.208,0,1.006,.032,1.006,G);
  for(const s of [-1,1]) {
    b.box(gold,s*.471,-.137,0,.021,.735,.173,G);
    b.box(gold,0,-.137,s*.471,.173,.735,.021,G);
    b.box(gold,s*.5,.277,0,.012,.175,.184,G);
    b.box(gold,0,.277,s*.5,.184,.175,.012,G);
    for(const i of [-1,1]) {
      b.add(star,0xffd998,i*.271,-.074,s*.472,.058,.058,1,G);
      b.add(glint,0xffe6aa,i*.385,-.312,s*.472,.033,.059,1,G);
      b.add(star,0xffd998,s*.472,-.074,i*.271,.058,.058,1,G,[0,PI/2,0]);
    }
    const loop=(u,v)=>{
      const x=.023+.31*sin(PI*u);
      const y=.411+.067*sin(PI*u)+.082*sin(TAU*u);
      return [s*x,y+.023*(v-.5),s*(.12*(v-.5)+.043*sin(PI*u))];
    };
    const tail=(u,v)=>[s*(.037+.333*u),.402+.056*sin(PI*u)-.015*u,
      s*(.046+.263*u+.125*(v-.5))];
    for(const path of [loop,tail]) {
      b.add(grid(1,19,path),0xffbd3d,0,0,0,1,1,1,G);
      for(const edge of [0,1]) {
        let start=path(0,edge);
        for(let i=1;i<=16;i++) {
          const end=path(i/16,edge);
          b.line(0xffea95,start,end,.0058,G);
          start=end;
        }
      }
    }
  }
  b.box(gold,0,.365,0,1.003,.018,.18,G);
  b.box(gold,0,.367,0,.18,.018,1.003,G);
  b.box(gold,0,-.498,0,.941,.016,.172,G);
  b.box(gold,0,-.498,0,.172,.016,.941,G);
  b.add(ball,0xffcf65,0,.445,0,.095,.089,.092,G);
  return b.build();
}

export function makeTroll(i){
 const skin=[0xa6c752,0x83a748,0x81b77d][i%3],coat=[crimson,0x66359d,0x156c87][i%3]
 const b=new Batch('Fjälltroll')
 const oval=(c,x,y,z,w,h,d,r=0)=>b.add(ball,c,x,y,z,w,h,d,M,[0,0,r])
 oval(coat,0,-.12,0,.61,.62,.48)
 oval(skin,0,.55,0,.72,.57,.54)
 oval(ink,0,.3,.49,.33,.13,.06,-.12)
 for(const j of [-1,1]){
   oval(skin,.78*j,.61,0,.39,.16,.17,.48*j)
   oval(0xef9078,.8*j,.63,.1,.25,.085,.1,.48*j)
   oval(0x50342e,j*.31,-.68,.12,.29,.19,.41)
   oval(white,j*.26,.69,.445,.18,.2,.125)
   oval(ink,j*.225,.69,.56,.078,.092,.057)
   oval(0x472934,j*.28,.86,.54,.24,.062,.075,j*.34)
   b.add(jewel,white,j*.19,.28,.565,.064,.125,.065)
   oval(coat,.6*j,-.015,0,.22,.38,.21,j*.82)
   oval(skin,.84*j,-.21,.04,.2,.21,.23)
 }
 oval(0xf18165,0,.503,.596,.244,.191,.276)
 oval(0xae4542,.11,.45,.82,.044,.036,.036)
 oval(crimson,0,1.08,-.05,.59,.32,.49)
 oval(crimson,.29,1.29,-.05,.32,.19,.21,-.57)
 oval(white,.582,1.21,0,.158,.158,.158)
 for(let k=0;k<14;k++)oval(white,.555*cos(TAU*k/14),.98,.43*sin(TAU*k/14),.155,.102,.136)
 for(let k=0;k<3;k++)oval(gold,0,-.03-.19*k,.469,.056,.055,.048)
 const root=b.build()
 const shot=new Batch('Snöboll')
 shot.add(ball,0xd7faff,0,0,0,.43,.43,.43,L)
 shot.loop(0x89eaff,0,0,0,.46,.046,L)
 shot.loop(0xbdefff,0,0,0,.55,.09,V)
 return [root,shot.build()]
}

export function monkey(){
 const fur=0x613326,cream=0xffcb87
 const b=new Batch('Capuchin')
 const part=(c,x,y,z,w,h,d)=>b.add(ball,c,x,y,z,w,h,d)
 part(fur,0,-.2,0,.62,.86,.54);part(cream,0,-.18,.34,.5,.65,.27)
 part(fur,0,.78,0,.89,.82,.72)
 for(const j of [-1,1]){
   part(fur,j*.87,.74,0,.36,.37,.19);part(cream,j*.88,.74,.15,.23,.22,.11)
   part(cream,j*.28,.83,.5,.43,.48,.26)
   part(ink,j*.27,.91,.74,.14,.18,.09);part(white,j*.23,.99,.818,.046,.048,.03)
   part(fur,j*.54,-.84,.23,.31,.33,.44);part(cream,j*.59,-.84,.54,.24,.21,.23)
 }
 part(cream,0,.49,.7,.49,.33,.22);part(ink,0,.62,.917,.145,.081,.054)
 part(ink,0,.388,.914,.21,.085,.044);part(crimson,0,.36,.94,.13,.052,.023)
 part(crimson,0,.1,0,.74,.18,.68);part(crimson,-.61,-.3,0,.14,.53,.19)
 part(crimson,0,1.56,0,.68,.43,.58);part(white,0,1.37,0,.79,.142,.69);part(white,-.4,1.93,0,.22,.22,.22)
 b.line(fur,[-.49,0,0],[-1.02,-.41,.4],.207)
 part(cream,-1.02,-.41,.4,.21,.2,.22)
 let prev=[0,-.63,-.44]
 for(let j=0;j<20;j++){
   const k=j*.277,r=1.09-.032*j,pt=[-1.11+r*cos(k),-.53-r*sin(k),-.55]
   b.line(fur,prev,pt,.117);prev=pt
 }
 const root=b.build(),arm=new Batch('Throw')
 arm.line(fur,[0,0,0],[.87,.18,0],.21)
 arm.bead(cream,.9,.18,0,.27,M)
 const hand=arm.build();hand.position.set(.47,.043,.19);root.add(hand)
 const nut=new Batch('Coconut')
 nut.add(ball,0x985028,0,0,0,.58,.66,.58)
 for(let j=0;j<3;j++)nut.bead(ink,.169*cos(j*2.094),.169*sin(j*2.094),.544,.086,M)
 nut.loop(0xffbf55,0,0,0,.68,.033,L)
 nut.loop(0xffb521,0,0,0,.735,.105,V)
 return {root,hand,nut:nut.build()}
}
