import * as T from 'three';
import {hitchPose} from './traces.js'
import patterns from '../assets/teamCloth.js';

/* A metre-scale, forward -Z rig. Statically batch the pieces fixed to each
 * joint. The only geometry rebuilt in motion is the tensioned harness. */
const {sin,cos,PI,max,min,abs}=Math, TAU=2*PI;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), sides=[-1,1];
const scarlet=0xe92028, ruby=0xb30718, crimson=0x8e0b22, wine=0x5d0e18, gold=0xffbb39, gilt=0xffde7c,
  brass=0xb05d17, snow=0xfff6dc, cream=0xffe6be, black=0x271724, leather=0x51221d, pine=0x067567,
  skin=0xffac7b, blush=0xff745e;
const spheres = [new T.SphereGeometry(1,7,5),new T.SphereGeometry(1,12,8),new T.SphereGeometry(1,20,13)];
const cube=new T.BoxGeometry();
const pointColor=new T.Color(), eul=new T.Euler();
const soft = new T.MeshPhongMaterial({vertexColors:true,specular:0x282024,shininess:15});
const lacquer = new T.MeshPhongMaterial({vertexColors:true,specular:0x99805b,shininess:39});
const light = new T.MeshBasicMaterial({vertexColors:true, toneMapped:false});

function child(p,x,y,z,name){
  const g=new T.Group(); g.position.set(x,y,z);g.name=name||'';p.add(g);return g;
}
function batch(){
  const pos=[],rgb=[],idx=[];
  function vertex(x,y,z,c,q=1){
    const color=pointColor.set(c); pos.push(x,y,z);rgb.push(color.r*q,color.g*q,color.b*q);
  }
  function put(g,c,x,y,z,a=1,b=1,d=1,rx=0,ry=0,rz=0){
    const start=pos.length/3, p=g.attributes.position.array, n=g.index.array;
    const P=v(),R=new T.Matrix4().makeRotationFromEuler(eul.set(rx,ry,rz));
    for(let i=0;i<p.length;i+=3){
      P.set(p[i]*a,p[i+1]*b,p[i+2]*d).applyMatrix4(R);
      vertex(x+P.x,y+P.y,z+P.z,c,Math.min(1.15,.88+.19*P.y/(b||1)));
    }
    for (let i=0;i<n.length;i++) idx.push(start+n[i]);
  }
  function cloth(name,c,x,y,z,ry=0){
    const decode = (str,type)=>new type(Uint8Array.from(atob(str),ch=>ch.charCodeAt(0)).buffer);
    const [p,i]=patterns[name],P=decode(p,Int16Array), I=decode(i,Uint16Array), start=pos.length/3;
    for(let j=0;j<P.length;j+=3){
      const X=P[j]/1e4,Y=P[j+1]/1e4,Z=P[j+2]/1e4;
      vertex(x+X*cos(ry)+Z*sin(ry),y+Y,z-X*sin(ry)+Z*cos(ry),c,.92+.15*Y);
    }
    for(let j=0;j<I.length;j++)idx.push(start+I[j]);
  }
  function ball(c,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,q=0){
    put(spheres[q],c,x,y,z,w,h,d,rx,ry,rz);
  }
  function box(c,x,y,z,w,h,d,rx,ry,rz){put(cube,c,x,y,z,w,h,d,rx,ry,rz)}
  // Variable cross-section sweeps using parallel transport, with a continuous
  // seam so that lit surfaces remain smooth around tight gold scrolls.
  function pipe(c,points,r=.025,n=7,smooth=0,ref){
    let centers=points.map(p=>v(p[0],p[1],p[2])), N=centers.length;
    if(smooth)centers=new T.CatmullRomCurve3(centers).getPoints(smooth*(N-1));
    const a=pos.length/3, tangent=v(),R=v(),S=v(),P=v();
    for(let i=0;i<centers.length;i++){
      tangent.subVectors(centers[min(i+1,centers.length-1)],centers[max(0,i-1)]).normalize();
      if(!i)R.copy(ref||(abs(tangent.x)>.84?v(0,0,1):v(1,0,0)));
      S.crossVectors(tangent,R).normalize();R.crossVectors(S,tangent).normalize();
      const f=i/(smooth||1), u=Math.floor(f),p=points[u],p2=points[min(u+1,N-1)],t=f-u;
      const w=(p[3]??r)*(1-t)+(p2[3]??r)*t, h=(p[4]??p[3]??r)*(1-t)+(p2[4]??p2[3]??r)*t;
      for(let j=0;j<n;j++){
        const angle=TAU*j/n;
        P.copy(centers[i]).addScaledVector(R,w*cos(angle)).addScaledVector(S,h*sin(angle));
        vertex(P.x,P.y,P.z,c,.94+.15*(R.y*cos(angle)+S.y*sin(angle)));
        if(i){
          const k=a+(i-1)*n,b=k+j,d=k+(j+1)%n;
          idx.push(b,d,b+n,b+n,d,d+n);
        }
      }
    }
    const e=pos.length/3-n;
    for(let j=1;j<n-1;j++)idx.push(a,a+j+1,a+j,e,e+j,e+j+1);
  }
  function ring(c,x,y,z,rx,rz,r,n=20,f=0){
    pipe(c,Array.from({length:n+1},(_,i)=>[x+rx*cos(TAU*i/n),y+f*sin(TAU*i/n),z+rz*sin(TAU*i/n)]),r,6);
  }
  function finish(parent,material=soft,label=''){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);g.computeVertexNormals();
    const m=new T.Mesh(g,material);
    m.name=label;m.castShadow=material!==light;m.receiveShadow=true;parent.add(m);return m;
  }
  return {ball,box,cloth,pipe,ring,finish};
}
function tuft(B,c,x,y,z,w,h,d,r,n=18){
  for(let i=0;i<n;i++){
    const a=TAU*i/n,k=r*(1+.1*sin(i*7.5));
    B.ball(c,x+w*cos(a),y+h*sin(a),z+d*sin(a),k,k*.92,k);
  }
}
function gift(B,x,y,z,w,h,d,c,r){
  B.box(c,x,y+h*.48,z,w,h*.96,d);
  B.box(c,x,y+h*.92,z,w+.025,h*.16,d+.025);
  B.box(r,x,y+h*.51,z,w+.034,h+.015,d*.165);
  B.box(r,x,y+h*.51,z,w*.17,h+.018,d+.034);
  for(const s of sides)B.pipe(r,[[x,y+h,z],[x+s*w*.21,y+h+.09,z-.035],[x+s*w*.28,y+h+.055,z+.02],[x,y+h+.015,z]],.022,5,3);
  B.ball(gilt,x,y+h+.03,z,.04);
}
function star(B,c,x,y,z,r){
  for(let a=0;a<4;a++){
    const t=PI*a/4;
    B.box(c,x,y,z,.025,r*2*(a%2?.62:1),.023,0,0,t);
  }
  B.ball(gilt,x,y,z,r*.26);
}
function haloTexture(){
  const data=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const q=Math.hypot((x-31.5)/32,(y-31.5)/32);
    const i=4*(64*y+x);
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=255*max(0,(1-q)**3);
  }
  const m=new T.DataTexture(data,64,64);m.magFilter=T.LinearFilter;m.needsUpdate=true;return m;
}
function sprite(parent,map,c,x,y,z,w,alpha){
  const obj=new T.Sprite(new T.SpriteMaterial({map,color:c,transparent:true,opacity:alpha,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false}));
  obj.position.set(x,y,z);obj.scale.setScalar(w);parent.add(obj);return obj;
}

function sleigh(p,texture){
  const b=batch(),shine=batch();
  b.box(wine,0,.61,.03,1.81,.31,2.52);
  b.box(leather,0,.815,.26,1.65,.17,1.65);
  b.box(ruby,0,.945,1.34,1.96,.68,.155);
  b.box(crimson,0,.954,1.421,1.76,.50,.02);
  b.box(ruby,0,.91,-1.34,1.96,.61,.155);
  b.box(crimson,0,.885,-1.421,1.78,.417,.027);
  b.ball(gold,0,.886,-1.438,.226,.208,.034,0,0,0,1);
  b.ball(wine,0,.886,-1.46,.187,.178,.028,0,0,0,1);
  star(shine,0xffdb72,0,.886,-1.49,.148);
  for(const s of sides){
    // Gilt runners with rolled tips, bevelled braces and filigree side rails.
    const x=s*.86;
    const rail = [[x,.42,1.94,.035],[x,.32,1.85,.074],[x,.10,1.50,.09],
      [x,.067,1.13,.09],[x,.069,-1.25,.09],[x,.143,-1.65,.088],[x,.38,-1.98,.08],
      [x,.65,-2.02,.067],[x,.79,-1.84,.058],[x,.69,-1.70,.043],[x,.59,-1.80,.025]];
    b.pipe(gold,rail,.06,9,3);
    b.ball(gilt,x,.59,-1.8,.058);
    for(const z of [-1,.89]){
      b.pipe(brass,[[x,.12,z+.14],[x,.27,z],[x,.46,z-.13],[x,.54,z-.39]],.085,8,2);
      b.pipe(gold,[[x,.12,z-.3],[x,.27,z-.29],[x,.47,z+.12],[x,.5,z+.4]],.058,7,3);
    }
    // A flat inset panel is bounded by the gradually rising scrollwork.
    const xx=s*.955, side = [[xx,1.45,1.75],[xx,1.54,1.63],[xx,1.35,1.42],[xx,1.04,.98],
      [xx,.85,.59],[xx,.81,-.19],[xx,.92,-.88],[xx,1.21,-1.33],[xx,1.40,-1.52],
      [xx,1.31,-1.69],[xx,1.17,-1.62],[xx,1.19,-1.54]];
    b.pipe(brass,side,.089,8,3);
    b.pipe(gilt,side.map(([X,Y,Z])=>[X+s*.055,Y+.028,Z]),.041,7,4);
    b.pipe(gold,[[xx,.51,1.53],[xx,.46,.54],[xx,.46,-.85],[xx,.54,-1.5]],.066,8,3);
    b.box(ruby,xx,.664,0,.14,.351,2.94);
    b.pipe(scarlet,side.slice(1,9).map(([X,Y,Z])=>[X,Y-.146,Z,.066,.15]),.14,8,3);
    for(const q of [-1,1]){
      const z=1.28*q;
      b.pipe(ruby,[[xx,.67,z-q*.36,.066,.14],[xx,.726,z,.064,.21],[xx,1.16,z+q*.17,.063,.17]],.2,8,3);
      b.pipe(gold,[[s*1.03,.82,z+q*.18],[s*1.03,.92,z],[s*1.03,.704,z-q*.14],
        [s*1.03,.59,q*.67],[s*1.03,.69,q*.40],[s*1.03,.731,q*.59],[s*1.03,.676,q*.64]],.025,6,3);
    }
    for(let k=-4;k<=4;k++)b.ball(gilt,s*1.026,.536,.295*k,.031);
    for(const z of [1.32,-1.34]){
      b.pipe(gold,[[xx,.58,z],[xx,1.22,z]],.056);
      b.ball(gold,xx,1.256,z,.107);
    }
    // Raised rear lamps are always visible in chase view.
    const L=s*.80,Z=1.405;
    b.box(brass,L,1.29,Z,.195,.09,.19);
    shine.box(0xffdb77,L,1.437,Z,.156,.23,.145);
    for(const j of sides)for(const k of sides)b.box(black,L+j*.079,1.437,Z+k*.074,.02,.23,.02);
    b.pipe(gold,[[L,1.54,Z,.16],[L,1.636,Z,.055]],.13,8);
    b.ball(gilt,L,1.665,Z,.048);
    sprite(p,texture,0xff9834,L,1.46,Z+.075,1.12,.91);
    b.pipe(gold,[[s*.768,.794,-1.444],[s*.615,.921,-1.446],[s*.442,.836,-1.444],
      [s*.321,.907,-1.444],[s*.405,.974,-1.444],[s*.436,.92,-1.444]],.019,6,3);
    b.pipe(gold,[[0,.945,1.465],[s*.30,1.103,1.47],[s*.54,.975,1.47],
      [s*.38,.87,1.47],[s*.32,.94,1.47],[s*.4,.978,1.47]],.023,6,3);
    b.pipe(gold,[[0,.872,1.46],[s*.28,.763,1.47],[s*.60,.835,1.47],[s*.8,1.10,1.47]],.018,6,3);
    b.ball(gold,s*.685,1.1,1.46,.051);
  }
  for(const z of [1.423,-1.423])for(const y of [.586,z>0?1.269:1.174]){
    b.pipe(gold,[[-.99,y,z],[-.50,y-.033,z],[0,y-.045,z],[.50,y-.033,z],[.99,y,z]],.056,8,3);
  }
  b.ball(gold,0,.943,1.486,.262,.245,.047,0,0,0,1);
  b.ball(wine,0,.944,1.516,.215,.206,.041,0,0,0,1);
  star(shine,0xffde8a,0,.94,1.561,.173);
  b.finish(p,lacquer,'Crimson lacquer & gilt');shine.finish(p,light,'Lantern glass');

  const cargo=batch();
  cargo.cloth('sack',0xbc5224,-.329,.84,.729,.4);
  cargo.ring(gold,-.365,1.823,.657,.155,.14,.034);
  cargo.ring(gilt,-.365,1.78,.659,.18,.16,.022);
  // Gold clasp at the gathered mouth of the sack.
  cargo.ball(brass,-.39,1.813,.833,.075);
  cargo.ball(gold,-.39,1.81,.851,.065);
  cargo.pipe(gold,[[-.39,1.796,.838],[-.436,1.715,.956],[-.481,1.62,1.02]],.018,5,3);
  cargo.ball(gilt,-.481,1.62,1.02,.045);
  gift(cargo,.50,.877,.681,.66,.558,.586,pine,gilt);
  gift(cargo,.425,1.445,.647,.445,.383,.498,scarlet,gilt);
  gift(cargo,.186,.825,1.078,.450,.486,.265,0x166089,0xffedb5);
  gift(cargo,.67,.824,1.092,.361,.427,.272,gold,scarlet);
  gift(cargo,-.673,.864,1.103,.321,.523,.277,pine,gold);
  cargo.box(wine,0,.817,1.025,1.71,.105,.501);
  cargo.finish(p,soft,'Christmas parcels');
}

function makeSanta(p){
  const coat=child(p,0,1.368,-.375,'Santa'), b=batch(),h=batch(),reins=[],boots=[];
  b.cloth('coat',scarlet,0,0,0);
  tuft(b,snow,0,.4,0,.389,.072,.325,.104,23);
  b.pipe(black,[[0,-.196,-.016,.512,.48],[0,-.067,-.023,.515,.479]],.46,30);
  b.ring(leather,0,-.073,-.02,.512,.483,.015);
  b.box(gold,0,-.132,-.506,.269,.166,.05);
  b.box(black,0,-.132,-.54,.195,.089,.025);
  b.box(gilt,.051,-.132,-.554,.121,.023,.011);
  for(let i=0;i<5;i++)b.ball(snow,0,.365-i*.096,-.414-.079*sin(i*PI/6),.084);
  for(let i=0;i<2;i++)b.ball(gold,0,.233-i*.168,-.547,.035);
  const arm=child(coat,.365,.275,0,'Bell shoulder')
  const left=child(coat,-.365,.275,0,'Rein shoulder')
  const hand=child(arm,.676,.104,-.098,'Bell grip')
  const sleeve=batch(),bell=batch(),tongue=batch()
  sleeve.pipe(ruby,[[0,0,0,.191],[.22,-.086,.026,.153],[.36,-.09,.014,.15],[.525,.039,-.063,.152]],.16,16,5)
  sleeve.ball(scarlet,.037,.005,0,.19,.192,.192,0,0,0,1)
  for(let i=0;i<14;i++){
    const a=TAU*i/14
    sleeve.ball(snow,.516-.043*sin(a),.024+.119*sin(a),-.063+.13*cos(a),.068)
  }
  sleeve.ball(leather,.67,.103,-.098,.161,.132,.137,0,0,0,1)
  sleeve.ball(black,.608,.16,-.198,.091)
  sleeve.finish(arm,soft,'Velvet sleeve and mitten')
  bell.pipe(leather,[[0,.221,0,.064],[0,-.196,0,.047]],.05,16)
  bell.ball(gilt,0,.224,0,.084,.085,.084,0,0,0,1)
  bell.pipe(gold,[[0,-.154,0,.065],[0,-.212,0,.158],[0,-.273,0,.206],[0,-.408,0,.239],[0,-.526,0,.323],[0,-.56,0,.34]],.1,36,3)
  bell.ball(brass,0,-.56,0,.322,.016,.322,0,0,0,2)
  bell.ring(gilt,0,-.557,0,.333,.333,.027,36)
  bell.ring(crimson,0,-.397,0,.24,.24,.035,32)
  bell.ring(gilt,0,-.451,0,.272,.272,.012,32)
  for(let i=0;i<12;i++){
    const q=i*TAU/12
    bell.ball(gilt,.265*cos(q),-.394,.265*sin(q),.028)
  }
  for(const j of sides)bell.ball(pine,j*.078,-.197,.115,.107,.041,.046,0,0,j*.35,1)
  bell.ball(scarlet,0,-.205,.161,.062)
  bell.finish(hand,lacquer,'Solstice handbell')
  const pivot=child(hand,0,-.375,0,'Clapper pivot')
  tongue.pipe(brass,[[0,0,0],[0,-.24,0]],.027)
  tongue.ball(gilt,0,-.25,0,.078,.078,.078,0,0,0,1)
  tongue.finish(pivot,lacquer,'Clapper')
  // This mitten alternates between the bell and the parcel. The bell hangs
  // on the side hook while Santa winds up, then he picks it up again.
  const box=batch(),grip=hand.position.clone(),hook=v(.678,-.094,-.017),offset=v(),inverse=new T.Quaternion()
  gift(box,0,-.224,0,.59,.483,.59,scarlet,gold)
  const parcel=child(coat,0,0,0,'Wrapped gift')
  box.finish(parcel,lacquer,'Ribboned parcel')
  function toss(near,age,aim){
    const released=age>=0&&age<.55
    const u=released?1-ease(.23,.55,age):ease(0,.3,near)
    parcel.visible=!released&&near>.21
    parcel.scale.setScalar(parcel.visible?ease(.21,.36,near):0)
    if(!u)return
    const lift=released?1:ease(.3,.96,near),pass=released?ease(0,.21,age):0
    arm.rotation.z+=u*(-.49+lift-.84*pass-arm.rotation.z)
    arm.rotation.y+=u*(-1.44+.29*lift+2.18*pass+.18*aim-arm.rotation.y)
    head.rotation.y-=u*(.29*aim-.32*(1-lift))
    coat.rotation.x-=.21*u*pass
    if(parcel.visible){
      parcel.position.copy(grip).applyQuaternion(arm.quaternion).add(arm.position)
      parcel.position.y+=.31
      parcel.rotation.set(-.12*lift,.4*aim,.14*aim)
    }
    inverse.copy(arm.quaternion).invert()
    const hang=ease(0,.35,u)
    hand.position.lerp(offset.copy(hook).applyQuaternion(inverse),hang)
    hand.quaternion.slerp(inverse,hang)
  }
  function ringBell(age,bank,turn){
    hand.position.copy(grip)
    hand.rotation.y=0
    const u=min(1,max(0,age/1.26)),rise=sin(PI*u)**2
    const swing=rise*sin((age-.37)*10.8)
    arm.rotation.z=-.29+rise*1.14+.145*swing
    arm.rotation.y=-.12+rise*.42
    hand.rotation.z=-arm.rotation.z+.31*bank-.12*turn+.83*swing
    hand.rotation.x=-.19+.44*rise
    pivot.rotation.z=-1.05*rise*cos((age-.37)*10.8)
  }
  for(const s of sides){
    // At rest his knees are folded into the footwell. The same articulated
    // legs carry him out to the traces when the runners come to a stop.
    const hip=child(coat,s*.232,-.324,-.046,'Velvet breeches')
    const knee=child(hip,0,-.254,0,'Boot cuff'),ankle=child(knee,0,-.278,0,'Boot')
    const leg=batch(),shaft=batch(),shoe=batch()
    leg.ball(crimson,0,-.108,0,.148,.207,.158)
    leg.finish(hip,soft,'Breeches')
    shaft.pipe(black,[[0,.054,0,.139],[0,-.16,0,.122],[0,-.288,0,.118]],.13,12)
    shaft.ring(leather,0,-.035,0,.129,.133,.035)
    shaft.box(gold,0,-.057,-.137,.085,.062,.015)
    shaft.box(black,0,-.057,-.147,.052,.034,.01)
    shaft.finish(knee,soft,'Turned cuff')
    shoe.ball(black,0,-.007,-.07,.15,.13,.222,0,0,0,1)
    shoe.ball(leather,0,-.1,-.078,.153,.045,.219)
    shoe.finish(ankle,soft,'Leather shoe')
    boots.push({hip,knee,ankle,s})
    if(s>0){
      reins.push(child(coat,-.45,.158,-.81,'Second rein'))
      continue
    }
    // Split the left sleeve at its shoulder without changing its resting pose.
    const b=batch()
    // Coatsleeves bend around the elbow and wrinkle at the cuff.
    b.pipe(ruby,[[s*.34,.29,0,.183],[s*.482,.226,.003,.191],[s*.581,.02,-.099,.14],
      [s*.607,-.008,-.25,.148],[s*.599,.019,-.346,.132],[s*.536,.128,-.623,.149]],.15,13,3);
    b.ball(scarlet,s*.397,.27,.005,.192,.189,.19,0,0,0,1);
    for(let i=0;i<12;i++){
      const t=TAU*i/12;
      b.ball(snow,s*.544+cos(t)*.132,.132+sin(t)*.125,-.592+.036*sin(t),.072);
    }
    b.ball(leather,s*.523,.16,-.732,.124,.135,.153,0,0,0,1);
    b.ball(black,s*.449,.208,-.787,.077,.064,.101);
    b.ball(brass,s*.519,.246,-.758,.049);
    b.ball(gold,s*.521,.27,-.78,.036);
    const sleeveLeft=b.finish(left,soft,'Left velvet sleeve and mitten')
    sleeveLeft.position.copy(left.position).negate()
    reins.push(child(left,s*.52+.365,.158-.275,-.81,'Rein grip'));
  }
  b.finish(coat,soft,'Red velvet coat');
  const head=child(coat,0,.717,-.078,'Santa • head');
  const eyes=child(head,0,.027,0,'Santa • eyes'),eyesBatch=batch();
  h.ball(skin,0,0,0,.353,.36,.364,0,0,0,2);
  h.ball(cream,0,-.065,.099,.375,.327,.331,0,0,0,1);
  // Individual ringlets, from the nape into the beard.
  for(let i=-9;i<=9;i++){
    const t=i*.217;
    h.ball(snow,.298*sin(t),-.158+.031*cos(i*4),.088+.282*cos(t),.103,.144+.03*cos(i),.091,0,0,.256*sin(i),1);
  }
  h.ball(cream,0,-.269,-.241,.346,.34,.192,-.37,0,0,2);
  for(let i=-4;i<=4;i++){
    const k=abs(i)/4;
    h.ball(snow,i*.066,-.423+.231*k*k,-.376+.11*k*k,.086,.222-.04*k,.094,.185,0,-.212*i,1);
    h.ball(0xfffbea,i*.054,-.402+.177*k*k,-.428+.089*k*k,.067,.135,.067,.225,0,-.104*i);
  }
  h.ball(wine,0,-.223,-.449,.102,.069,.048,0,0,0,1);
  h.ball(blush,0,-.245,-.489,.05,.024,.016);
  for(const s of sides){
    h.ball(skin,s*.344,-.025,-.03,.076,.102,.086);
    h.ball(blush,s*.206,-.078,-.265,.121,.096,.071,0,-s*.55,0,1);
    eyesBatch.ball(snow,s*.115,0,-.337,.068,.061,.041,0,0,0,1);
    eyesBatch.ball(0x263346,s*.114,-.002,-.369,.038,.045,.02,0,0,0,1);
    eyesBatch.ball(0xffffff,s*.102,.014,-.389,.011);
    h.pipe(snow,[[s*.048,.084,-.346,.023],[s*.121,.123,-.323,.043],[s*.212,.104,-.282,.019]],.03,8,4);
    h.pipe(gold,Array.from({length:21},(_,i)=>[s*(.146+.091*cos(TAU*i/20)),-.045+.076*sin(TAU*i/20),-.391+.025*cos(TAU*i/20)]),.009,5);
    h.pipe(brass,[[s*.233,-.03,-.368],[s*.281,-.045,-.30],[s*.373,.005,-.05]],.011,5,3);
    // Moustache sweeping up to a curl over each cheek.
    h.pipe(0xfff9eb,[[s*.006,-.122,-.428,.052],[s*.085,-.157,-.443,.075],
      [s*.201,-.172,-.397,.062],[s*.283,-.14,-.342,.04],[s*.298,-.09,-.348,.008]],.072,12,4);
  }
  h.ball(0xff845e,0,-.083,-.392,.103,.08,.096,0,0,0,2);
  h.finish(head,soft,'Beard & spectacles');
  eyesBatch.finish(eyes,soft,'Santa • eyes');
  const normal=[v(-.158,-.115,-.732).normalize(),v(.67,.103,-.098).normalize()]
  const target=v(),rest=new T.Quaternion(),strokePose=new T.Quaternion()
  function pushOff(q,sled){
    const moving=q?.phase==='push'
    hand.visible=!moving
    arm.scale.setScalar(1)
    left.scale.setScalar(1)
    if(!moving)return
    const t=q.phaseTime,weight=1-ease(1.28,1.76,t)
    sled.position.y-=q.depth
    const f=q.stroke%1,plant=ease(.13,.75,f)-ease(.77,1,f)
    coat.position.y-=weight*(.14+.15*q.drive)
    coat.rotation.x-=weight*(.33-.31*plant)
    coat.rotation.z+=.05*weight*sin(TAU*q.stroke)
    head.rotation.x+=weight*(.12-.22*q.drive)
    for(let i=0;i<2;i++){
      const part=i?arm:left,side=i?1:-1
      const reach=ease(.04,.31,f)-ease(.62,.95,f)
      // The mitten holding the bell sits closer to its shoulder.
      target.set(side*.76,-.10-(i?.64:.39)*reach,-.44+.86*plant).normalize()
      part.scale.setScalar(1+.25*reach*weight)
      rest.copy(part.quaternion)
      strokePose.setFromUnitVectors(normal[i],target)
      part.quaternion.slerpQuaternions(rest,strokePose,weight)
    }
  }
  return {coat,head,reins,eyes,toss,ringBell,hand,arm,left,boots,pushOff,...makeWinterHat(head)};
}
// Sweep a creased velvet surface along an inextensible centreline. Each
// segment has a fixed share of the current level's hat length. Wave phase
// propagates out from the brim, with a delayed response at the heavy tassel.
function makeWinterHat(head){
  const cap=child(head,0,.161,0,'Velvet hat'),trim=batch();
  trim.ring(snow,0,.017,0,.334,.347,.082,28);
  tuft(trim,0xfffcf1,0,.02,0,.333,0,.342,.085,25);
  trim.finish(cap,soft,'Fleece brim');
  const pom=child(cap,.286,.245,.455,'Pompom');
  const puff=batch();
  puff.ball(0xfffdf5,0,0,0,.159,.165,.161,0,0,0,2);
  // Clumps of underfur with fine, individually tapered white guard hairs.
  for(let i=0;i<356;i++){
    const a=2.39996323*i,y=1-2*(i+.5)/356,r=Math.sqrt(max(0,1-y*y));
    const x=r*cos(a),z=r*sin(a),d=.181+.027*(.5+.5*cos(i*83.717));
    if(i%5===0)puff.ball(i%3?0xfffefa:0xeff4ff,.141*x,.141*y,.141*z,.046+.009*sin(i*7.8));
    puff.pipe(i%4?0xfffffa:0xe9f2ff,[[x*.142,y*.142,z*.142,.015],
      [x*d+.011*cos(2*a),y*d-.008,z*d+.011*sin(2*a),.0014]],.013,3);
  }
  const fur=new T.MeshPhongMaterial({vertexColors:true,specular:0xaba9b1,emissive:0x41404a,shininess:11});
  puff.finish(pom,fur,'White wool');
  const rings=52,n=32,base=7,total=(rings+1)*n;
  const g=new T.BufferGeometry(),indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
  const c=new T.Color(),rgb=new T.BufferAttribute(new Float32Array(total*3),3);
  const path=Array.from({length:rings+1},()=>v());
  const R=v(),S=v(),T0=v(),P=v(),rest=v(),airflow=v(),inverse=new T.Quaternion();
  const C=[],D=[],seam=[];
  for(let j=0;j<n;j++){
    const a=TAU*j/n;C.push(cos(a));D.push(sin(a));seam.push(.49*sin(7*a)+.34*sin(9*a)+.17*cos(3*a));
  }
  for(let i=0;i<=rings;i++)for(let j=0;j<n;j++){
    const k=i*n+j,l=i*n+(j+1)%n;
    if(i<rings)indices.push(k,l,k+n,k+n,l,l+n);
    c.set(0xf31724).multiplyScalar(.884+.117*seam[j]+.051*cos(i*.84-j*.21));
    rgb.setXYZ(k,c.r,c.g,c.b);
  }
  g.setIndex(indices);g.setAttribute('position',xyz);g.setAttribute('color',rgb);
  const velvet=new T.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x472024,emissive:0x430407});
  const cloth=new T.Mesh(g,velvet);cloth.name='Snaking velvet';cloth.frustumCulled=false;
  cloth.castShadow=cloth.receiveShadow=true;cap.add(cloth);
  let phase=0,drift=0,previousLength=0;
  function billow(t,dt,progress,speed,turn,boost,wind,bank,pitch){
    const progress01=max(0,min(1,progress));
    if(progress01<previousLength-.15||progress01===0){phase=0;drift=0;}
    previousLength=progress01;
    phase+=dt*(2.45+min(3.76,speed*.095)+boost*.46);
    const tension=min(1,progress01/.18);
    const stretch=tension*tension*(3-2*tension);
    const L=.85+4.365*progress01;
    // The longer the tail, the more it catches the updraft. A climbing
    // sleigh lifts the trailing wool above the camera's lower edge.
    const lift=.162*progress01+.031+(.96-.26*progress01)*max(0,pitch)+.075*abs(bank);
    const target=max(-.41,min(.41,-turn*.29+.017*wind+.15*bank));
    drift+=(target-drift)*(1-Math.exp(-4.2*dt));
    cap.getWorldQuaternion(inverse).invert();
    for(let i=0;i<=base;i++){
      const q=i/base;
      path[i].set(.018*q*q,-.025+.313*q,.048*q*q);
    }
    const step=L/(rings-base);
    for(let i=base+1;i<=rings;i++){
      const q=(i-base-.5)/(rings-base),s=L*q;
      const bend=.35+2.785*q+.072*sin(3.1*t)*q;
      rest.set(.526*sin(bend),cos(bend),.8505*sin(bend));
      const pull=1-Math.exp(-s/.284);
      const wave=2.19*s-phase;
      const yaw=drift+.892*sin(wave)+.092*sin(1.41*wave-.6);
      const elevation=lift+.32*sin(wave-1.42)+.074*sin(4.62*s-phase*1.25)-.323*q**7;
      airflow.set(sin(yaw)*cos(elevation),sin(elevation),cos(yaw)*cos(elevation)).applyQuaternion(inverse);
      T0.set(.112,.945,.311).lerp(airflow,pull).normalize();
      T0.lerp(rest,1-stretch).normalize();
      path[i].copy(path[i-1]).addScaledVector(T0,step);
    }
    R.set(1,0,0);
    for(let i=0;i<=rings;i++){
      T0.subVectors(path[min(rings,i+1)],path[max(0,i-1)]).normalize();
      S.crossVectors(T0,R).normalize();R.crossVectors(S,T0).normalize();
      const f=max(0,(i-base)/(rings-base));
      const r=i<=base?.341-.069*(i/base)**1.4:
        (.272-.232*f)*(1-stretch)+(.039+.138*(1-f)**.66+.095*Math.exp(-f*L*2.7))*stretch;
      for(let j=0;j<n;j++){
        const fold=1+.07*seam[j]+.026*cos(i*.9+TAU*j*4/n-.7*phase)+.014*sin(i*.431-4*j);
        P.copy(path[i]).addScaledVector(R,r*C[j]*fold).addScaledVector(S,r*D[j]*fold);
        xyz.setXYZ(i*n+j,P.x,P.y,P.z);
      }
    }
    xyz.needsUpdate=true;g.computeVertexNormals();
    pom.position.copy(path[rings]);
    pom.scale.setScalar(.977+.27*progress01);
    pom.rotation.set(.135*sin(phase),.225*cos(phase*.71),-.33*drift+.21*sin(phase+.54));
  }
  return {cap,pom,billow};
}
function deerBody(b,f,c,accent){
  const fur=c.body, tawny=c.neck, mane=c.mane;
  b.pipe(fur,[[0,.03,.895,.042,.09],[0,.008,.78,.203,.232],
    [0,0,.626,.272,.325],[0,.009,.343,.272,.306],[0,0,.076,.289,.302],
    [0,.004,-.29,.311,.366],[0,.054,-.559,.288,.36],[0,.101,-.785,.16,.241],[0,.11,-.86,.04,.09]],.3,17,3);
  b.ball(mane,0,-.156,-.02,.257,.156,.622,-.038,0,0,1);
  b.pipe(tawny,[[0,.084,-.44,.307,.324],[0,.222,-.633,.282,.312],
    [0,.415,-.765,.222,.252],[0,.662,-.826,.161,.168],[0,.758,-.847,.158,.138]],.275,15,3);
  // Shaggy winter bib.
  b.pipe(mane,[[0,-.248,-.68,.083,.061],[0,-.082,-.777,.204,.166],
    [0,.127,-.864,.231,.146],[0,.359,-.935,.195,.115],[0,.633,-.929,.15,.087]],.2,12,2);
  for(let j=-2;j<=2;j++){
    const k=abs(j);
    b.pipe(mane,[[j*.083,.19,-.98+.042*k,.07],[j*.079,-.027,-.93+.041*k,.059],
      [j*.078,-.195+.029*k,-.933+.036*k,.004]],.074,6);
  }
  b.ball(fur,0,.13,.822,.117,.127,.204,.55,0,0,1);
  b.ball(cream,0,.119,.907,.089,.092,.146,.65,0,0,1);
  // Broad overback cinch and breast collar with braided edges.
  for(const z of [-.453,.352]){
    const radius=z>0?.305:.359;
    b.pipe(leather,[[0,.022,z-.049,.309,radius+.013],[0,.022,z+.049,.308,radius+.013]],.3,19);
    for(const j of sides)b.pipe(gold,Array.from({length:21},(_,i)=>{
      const a=i/20*TAU;return [.31*cos(a),.019+(radius+.014)*sin(a),z+.043*j]}),.012,5);
  }
  b.pipe(accent,[[0,.315,-.732,.28,.293],[0,.415,-.787,.259,.26]],.3,20);
  for(const j of sides)b.ring(gold,0,.362+.05*j,-.764-j*.029,.278-.01*j,.233-.01*j,.017,18,.157-.01*j);
  for(const s of sides){
    f.ball(gold,s*.289,.05,-.41,.054,.084,.085);
    f.ball(gold,s*.29,0,.355,.043,.073,.071);
    for(let j=0;j<4;j++)b.ball(cream,s*(.259-.003*j),.135-.055*(j%2),.189+j*.105,.026);
    for(let j=0;j<2;j++){
      const x=s*(.096+.125*j),y=.161+j*.064,z=-1.023+j*.102;
      f.ball(gold,x,y,z,.061,.069,.062);
      f.ring(gilt,x,y-.029,z,.055,.055,.008,8);
      f.ball(leather,x,y-.056,z-.02,.02);
    }
  }
}
function antler(b,s){
  // Palmate sweeps with split tines and two forward brow guards.
  const stem=(c,xyz)=>b.pipe(c,xyz.map(([x,y,z,r])=>[x*s,y,z,r]),.027,7,3);
  stem(0xb78045,[[.114,.126,.041,.046],[.184,.293,.074,.039],[.348,.43,.156,.037],
    [.447,.59,.22,.031],[.444,.758,.154,.022],[.412,.862,.055,.006]]);
  stem(0xe4b873,[[.417,.548,.21,.03],[.378,.683,.096,.022],[.362,.748,-.018,.006]]);
  stem(0xdfad66,[[.293,.389,.136,.038],[.271,.505,.039,.023],[.238,.57,-.096,.008]]);
  stem(0xc89053,[[.179,.26,.061,.034],[.233,.316,-.073,.028],[.236,.391,-.182,.016],[.249,.476,-.221,.005]]);
  stem(0xf6d391,[[.221,.309,-.052,.024],[.137,.347,-.135,.011],[.099,.378,-.181,.004]]);
  stem(0xd99f57,[[.444,.629,.215,.024],[.542,.688,.159,.019],[.597,.782,.112,.006]]);
}
function deerHead(b,c,lead,head){
  const eyes=child(head,0,.063,0,'Eyes'),ocular=batch(),ears=[];
  b.pipe(c.neck,[[0,.019,.182,.047,.052],[0,.051,.056,.186,.205],[0,.03,-.081,.206,.212],
    [0,.013,-.179,.176,.172],[0,-.062,-.294,.126,.129],[0,-.105,-.426,.125,.11],[0,-.109,-.492,.075,.071]],.2,16,3);
  b.ball(c.mane,0,-.122,-.348,.136,.102,.166,-.25,0,0,1);
  b.ball(cream,0,-.178,-.308,.115,.074,.176,-.275,0,0,1);
  if(!lead)b.ball(0x20161a,0,-.087,-.466,.109,.081,.082,0,0,0,1);
  for(const s of sides){
    antler(b,s);
    const ear=child(head,s*.091,.052,.086,'Ear'),fur=batch();
    fur.pipe(c.body,[[0,0,0,.081],[s*.119,.067,.047,.071,.089],
      [s*.254,.134,.107,.054,.075],[s*.332,.191,.151,.004]],.08,9,2);
    fur.ball(0xf6b394,s*.193,.112,.026,.097,.046,.039,.201,-s*.42,s*.46,1);
    fur.finish(ear,soft,'Velvet ear');
    ears.push(ear);
    ocular.ball(c.mane,s*.171,.005,-.142,.052,.078,.073,.19,0,0,1);
    ocular.ball(black,s*.188,0,-.149,.048,.066,.059,.19,0,0,1);
    ocular.ball(0xffffff,s*.218,.021,-.18,.015);
    b.pipe(c.body,[[s*.207,.11,-.077,.006],[s*.188,.142,-.122,.016],
      [s*.16,.153,-.169,.012],[s*.134,.139,-.195,.006]],.008,6,3);
    b.pipe(leather,[[s*.069,.17,-.001],[s*.206,.033,-.067],[s*.146,-.116,-.323]],.016,6,3);
    b.ball(gold,s*.188,-.033,-.173,.034);
    b.pipe(black,[[s*.124,-.151,-.297],[s*.121,-.167,-.36],[s*.086,-.164,-.439]],.007,5,2);
  }
  ocular.finish(eyes,soft,'Eyes');
  return {eyes,ears};
}

function leg(body,colors,side,front){
  const z=front?-.52:.558, h=front?-.03:-.01;
  const hip=child(body,side*.174,h,z,front?'Shoulder':'Haunch');
  const upper=.528,lower=.533;
  const knee=child(hip,0,-upper,0,front?'Carpus':'Hock');
  const hoof=child(knee,0,-lower,0,'Cloven hoof');
  const a=batch(),b=batch(),c=batch();
  a.pipe(colors.body,[[0,.163,0,.079,.095],[0,.055,0,.142,.197],[0,-.106,front?.036:-.048,.116,.166],
    [0,-.219,front?.046:-.082,.084,.121],[0,-.349,front?.025:-.057,.06,.076],[0,-upper,0,.052,.056]],.07,9,2);
  a.ball(colors.body,0,-upper,0,.06,.074,.071);
  a.finish(hip,soft,'Thigh');
  b.pipe(colors.body,[[0,.018,0,.056],[0,-.107,-.015,.042],[0,-.286,-.01,.04]],.04,8,2);
  b.pipe(colors.mane,[[0,-.269,-.011,.041],[0,-.386,0,.052],[0,-.461,.019,.04],[0,-lower,0,.05]],.04,8,2);
  b.pipe(leather,[[0,-.41,.016,.051],[0,-.454,.017,.048]],.04,8);
  b.ring(gold,0,-.436,.016,.051,.052,.008,8);
  b.finish(knee,soft,'Lower leg');
  c.ball(colors.mane,0,.015,0,.054,.064,.057);
  for(const s of sides)c.ball(black,s*.028,-.057,-.027,.04,.055,.098,.26);
  c.ball(leather,0,-.029,.021,.063,.041,.05);
  c.finish(hoof,soft,'Hoof');
  return {hip,knee,hoof,side,front,h,upper,lower};
}
const coats=[
  {body:0x99502d,neck:0xcf7a37,mane:0xffe6bc},
  {body:0x74412f,neck:0x955537,mane:0xffd5a5},
  {body:0xb86c3b,neck:0xd59454,mane:0xf9dfb1},
  {body:0x915136,neck:0xb96336,mane:0xffdeac},
  {body:0x984620,neck:0xc66828,mane:0xffe9ba}
];
function reindeer(p,map,i){
  const lead=i===4, rank=i>>1,s=i%2?1:-1;
  const x=lead?0:s*(1.027-.056*rank), z=-4.08-3.54*rank;
  const body=child(p,x,1.015,z,['Rimfrost','Glöd','Vinter','Norrsken','Rudolf'][i]);
  const head=child(body,0,.751,-.832,'Head & antlers');
  const legs=[], harness=[];
  const base=batch(),trim=batch(),face=batch();
  const colors=coats[i];
  deerBody(base,trim,colors,lead?scarlet:i%2?pine:ruby);
  const {eyes,ears}=deerHead(face,colors,lead,head);
  base.finish(body,soft,'Winter coat');
  trim.finish(body,lacquer,'Brass bells');
  face.finish(head,soft,'Velvet antlers');
  for(const side of sides){
    legs.push(leg(body,colors,side,true),leg(body,colors,side,false));
    harness.push(child(body,.305*side,.044,-.40,'Breast strap'));
  }
  let nose,glow;
  if(lead){
    nose=child(head,0,-.087,-.491,'Rudolf • guiding light');
    const B=batch();
    B.ball(0xff1712,0,0,0,.168,.146,.148,0,0,0,2);
    B.ball(0xffddd8,-.064,.061,-.113,.036,.03,.021,0,0,0,1);
    B.finish(nose,light,'Red nose');
    glow=sprite(nose,map,0xff1a10,0,0,0,1.86,.94);
    nose.add(new T.PointLight(0xff3011,.34,1.56,1.65));
  }
  return {body,head,legs,nose,glow,harness,x,z,rank,lead,eyes,ears,offset:[0,.13,.076,.24,.338][i]};
}

// Connect all the joints with a single dynamic mesh of braided leather traces.
function traces(root,driver,team){
  const segments=[];
  for(const j of [0,1]){
    const s=j?1:-1;
    const anchors=[driver.reins[j],child(team[j].body,.375*s,.127,.405),team[j].harness[j],child(team[j+2].body,.375*s,.127,.405),team[j+2].harness[j],child(team[4].body,.34*s,.136,.395),team[4].harness[j]];
    for(let i=0;i<6;i++)segments.push([anchors[i],anchors[i+1],i%2?.015:.095,.018,true]);
    const load=[child(root,s*.91,1.13,-1.34),child(team[j].body,.337*s,-.043,.405),team[j].harness[j],child(team[j+2].body,.337*s,-.043,.405),team[j+2].harness[j],child(team[4].body,.34*s,-.043,.395),team[4].harness[j]];
    for(let i=0;i<6;i++)segments.push([load[i],load[i+1],i%2?.027:.204,.024]);
    for(let i=0;i<2;i++)segments.push([team[i*2+j].harness[1-j],team[i*2+j].harness[j],-.42,.015]);
  }
  const rings=12,verts=6;
  const positions=new Float32Array(segments.length*(rings+1)*verts*3), colors=[],indices=[];
  for(let s=0;s<segments.length;s++){
    for(let i=0;i<=rings;i++)for(let j=0;j<verts;j++){
      const n=(s*(rings+1)+i)*verts, a=n+j,b=n+(j+1)%verts;
      const c=pointColor.set((segments[s][4] || i===2 || i===10)?gold:(j%2?leather:crimson));
      colors.push(c.r,c.g,c.b);
      if(i<rings)indices.push(a,b,a+verts,b,b+verts,a+verts);
    }
  }
  const g=new T.BufferGeometry(), attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  g.setIndex(indices);g.setAttribute('position',attr);
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(g,lacquer);mesh.name='Traces & reins';mesh.frustumCulled=false;
  root.add(mesh);
  const a=v(),b=v(),p=v(),u=v(),d=v(),girth=v(),inverse=new T.Matrix4(),vertical=v(0,1,0);
  return function drape(t,air,speed,links,tension){
    root.updateWorldMatrix(true,true);
    inverse.copy(root.matrixWorld).invert();
    let k=0,segment=0;
    for(const [a0,b0,sag,r] of segments){
      a.setFromMatrixPosition(a0.matrixWorld).applyMatrix4(inverse);
      b.setFromMatrixPosition(b0.matrixWorld).applyMatrix4(inverse);
      // Only the four lines in the gap between the first pair and the
      // sleigh disconnect. All breast straps stay on the departing team.
      const line=segment++%14
      let slack=sag>0?sag*(1-.64*tension):sag
      if(links&&(line===0||line===6)){
        const side=segment>14?1:0
        const hook=links[side]
        if(hook<1){
          const x=side?.16:-.16
          if(line===6){
            // Pulling traces recoil into loose loops on the gilt bows.
            b.lerpVectors(b,a,1-hook)
            b.x+=x*(1-hook)
            b.y-=.53*(1-hook)
            b.z-=.21*(1-hook)
            slack+=.138*(1-hook)
          }else{
            // The silver-tipped ends are carried in the left mitten.
            b.lerpVectors(b,a,1-hook)
            b.x+=x*(1-hook)
            b.y-=.37*(1-hook)
            b.z-=.086*(1-hook)
            slack+=.24*(1-hook)
          }
        }
      }
      d.subVectors(b,a).normalize();
      u.crossVectors(d,vertical).normalize();
      girth.crossVectors(d,u).normalize();
      for(let i=0;i<=rings;i++){
        const f=i/rings,weight=sin(PI*f);
        p.lerpVectors(a,b,f);
        p.y-=weight*(slack*(1-.31*min(speed/29,1))+.023*sin(13*t-i*.4));
        p.x+=weight*.021*air*cos(t*11+p.z);
        for(let j=0;j<verts;j++){
          const alpha=r*cos(TAU*j/verts),beta=r*sin(TAU*j/verts);
          positions[k++]=p.x+alpha*u.x+beta*girth.x;
          positions[k++]=p.y+alpha*u.y+beta*girth.y;
          positions[k++]=p.z+alpha*u.z+beta*girth.z;
        }
      }
    }
    attr.needsUpdate=true;g.computeVertexNormals();
  };
}

// A swing/stance foot trajectory plus two-link inverse kinematics. The foot
// rolls off the snow, tucks under the body, reaches ahead and settles again.
function stride(j,phase,raise,air,effort,stance,strideLength,pairDelay){
  const {front,side,upper,lower,hip,knee,hoof}=j;
  // Rotary gallop. Hind and fore pairs take opposite leads. The two gaps
  // between the pairs are the extended and collected suspension phases.
  const second=front?side<0:side>0;
  const f=(phase+(front?.52:0)+(second?pairDelay:0))%1;
  const u=min(1,f/stance),q=max(0,(f-stance)/(1-stance));
  // Match touchdown and lift-off velocities at both ends of the swing.
  const airborne=sin(q*PI),rate=2*(1-stance)/stance,k=max(22,4.7*rate);
  const extension=f<stance?2*u-1:cos(q*PI)+rate*(q*Math.exp(-k*q)-(1-q)*Math.exp(-k*(1-q)));
  const z=strideLength*extension+(front?-.022:.022)+airborne**2*effort*(front?.044:-.036);
  const lift=airborne**2*(.363+.091*air)*effort*(1+.235*cos(q*PI));
  const down=raise+j.h-.112-lift,span=min(upper+lower-.0001,Math.hypot(down,z));
  const flex=(front?-1:1)*Math.acos(max(-1,min(1,(span*span-upper*upper-lower*lower)/(2*upper*lower))));
  const hipAngle=Math.atan2(-z,down)-Math.atan2(lower*sin(flex),upper+lower*cos(flex));
  hip.rotation.x=hipAngle;knee.rotation.x=flex;
  hoof.rotation.x=-hipAngle-flex+airborne*effort*(.66+.36*cos(q*PI));
}
function blink(t,phase){
  const u=(t+phase*12.7)%(3.67+.63*phase);
  return u<.163?1-.94*sin(PI*u/.163)**2:1;
}

function ease(a,b,x){
  const u=min(1,max(0,(x-a)/(b-a)))
  return u*u*(3-2*u)
}

function stepOut(santa,u){
  const {coat,arm,head}=santa
  const stand=ease(.10,.60,u)-ease(4.87,5.40,u)
  const out=ease(.31,1.08,u)-ease(4.36,5.13,u)
  const over=ease(.75,1.18,u)-ease(4.24,4.76,u)
  const walk=ease(1.05,2.52,u)-ease(3.43,4.38,u)
  const lift=sin(PI*out)
  const lean=ease(2.26,2.72,u)-ease(3.14,3.54,u)
  const steps=walk*TAU*2
  const stride=sin(walk*PI)**.65
  const reach=sin(steps)*stride
  const tuck=1-stand
  const up=.32*stand+.25*lift-.716*over
  coat.position.set(-1.854*out-.023*reach,
    1.368+up-.061*reach*reach+.011*stride+.008*lean,-.375-2.37*walk)
  coat.rotation.x-=.113*lean+.05*lift
  coat.rotation.z+=.101*reach+.12*lift-.048*lean
  coat.rotation.y+=1.38*sin(PI*out)-1.09*(ease(2.03,2.61,u)-ease(3.23,3.76,u))
  // Santa turns his head first, then leans in to fasten the clasp.
  head.rotation.x-=.32*lift+.193*lean
  head.rotation.y+=.36*lift-.33*(ease(1.8,2.22,u)-ease(3.40,3.93,u))
  arm.rotation.z+=.47*lift-.19*stride
  arm.rotation.y+=.21*reach
  for(const {hip,knee,ankle,s} of santa.boots){
    const swing=reach*s, footLift=max(0,cos(steps)*s)**2*stride
    const stepUp=lift*(.45-.30*s)
    hip.rotation.x=1.95*tuck+.5*swing+.85*stepUp+.59*footLift
    knee.rotation.x=-1.59*tuck-1.11*footLift-.94*stepUp
    ankle.rotation.x=-hip.rotation.x-knee.rotation.x+.29*footLift
    hip.rotation.z=.12*s*tuck+.23*lift*s
  }
}

// Keep the herd in a separate frame of reference. It can keep flying after
// the break, then stand still on the snow while the camera follows the sled.
function makeReunion(root,herd,team,santa,map){
  const links=[1,1]
  const ground=new T.PlaneGeometry(1,1).rotateX(-PI*.5)
  const shade=new T.MeshBasicMaterial({map,color:0x142141,depthWrite:false,transparent:true,opacity:.76})
  const shadow=(parent,x,z,w,d)=>{
    const m=new T.Mesh(ground,shade)
    m.position.set(x,-.015,z);m.scale.set(w,1,d);m.name='Powder contact'
    parent.add(m);return m
  }
  const hoofShadows=child(herd,0,0,0,'Herd contact')
  for(const d of team)shadow(hoofShadows,d.x,d.z,2.8,4.25)
  const feet=shadow(root,0,0,1.95,1.95)
  const sparks=sides.map(s=>{
    const mount=child(herd,1.402*s,1.127,-3.675,'Gold clasp')
    const rays=batch()
    star(rays,0xffedb5,0,0,0,.99)
    for(let i=0;i<11;i++){
      const a=i*TAU/11
      rays.ball(i%2?gold:snow,.54*cos(a),.54*sin(a),.22*sin(32*a),.046)
    }
    const lens=rays.finish(mount,light,'Harness glint')
    lens.rotation.x=-.96;lens.rotation.y=-.63
    sprite(mount,map,0xffb63e,0,.04,.05,4.9,.97)
    return mount
  })
  const inverse=new T.Quaternion(),level=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ')
  return function reunite(q,u){
    const falling=q?.phase==='fall',parked=!!q&&!falling
    hoofShadows.visible=parked
    feet.visible=u>.48&&u<5.13
    feet.position.x=santa.coat.position.x
    feet.position.z=santa.coat.position.z
    herd.position.set(0,0,0)
    herd.quaternion.identity()
    if(q){
      inverse.setFromEuler(angles.set(q.pitch,q.yaw,q.bank)).invert()
      if(falling){
        const k=q.phaseTime
        // The airborne herd keeps its forward momentum while Santa loses
        // altitude. The glint begins immediately before the lines recoil.
        herd.position.set(2.65*k*k,.97*k+7.86*k*k,-5.45*k-4.91*k*k).applyQuaternion(inverse)
        level.setFromEuler(angles.set(.27,-.19,-.22))
        herd.quaternion.slerp(inverse.multiply(level),ease(0,.68,k))
      }else{
        herd.position.set(-q.x,-q.y,q.s-640).applyQuaternion(inverse)
        herd.quaternion.copy(inverse)
      }
    }
    for(let i=0;i<2;i++){
      const k=falling?q.phaseTime:u
      const moment=falling?.085+i*.033:2.75+i*.38
      const delta=k-moment
      links[i]=!q?1:falling?1-ease(-.02,.16,delta):ease(-.27,.04,delta)
      const glint=sparks[i]
      glint.visible=!!q&&delta>-.09&&delta<.44
      if(glint.visible){
        glint.scale.setScalar((falling?1.32:1)*ease(-.09,.025,delta)*(1-ease(.04,.44,delta)))
        glint.children[0].rotation.z=delta*5.5
      }
    }
    return q?links:null
  }
}

export function makeTeam(){
  const root=new T.Group();root.name='Midwinter Express';
  const sled=child(root,0,0,0,'Sleigh');
  const map=haloTexture();
  sleigh(sled,map);
  const herd=child(root,0,0,0,'Harness team')
  const santa=makeSanta(sled),team=coats.map((_,i)=>reindeer(herd,map,i));
  const cables=traces(root,santa,team);
  const pose={}
  let cycle=.048,reunion
  function update(t=0,dt=0,{speed=0,bank=0,pitch=0,air=0,turn=0,boost=0,progress=0,wind=0,parcel=0,throwAge,aimSide=0,bellAge=2,sag=0,sway=0,nod=0,descent=null,yaw=0,lead=0,wheel=0,frontAngle=0,midAngle=0,rearAngle=0}={}){
    const parked=descent&&descent.phase!=='fall'
    const meet=descent?.phase==='meet'?descent.phaseTime:descent?.phase==='done'?6:0
    if(descent&&!reunion)reunion=makeReunion(root,herd,team,santa,map)
    const effort=min(1,max(0,speed/7+air*.88));
    const cadence=parked?.24:.24+effort*(1.05+min(1.43,speed*.031)+boost*.16);
    cycle=(cycle+dt*cadence)%1;
    // On the ground keep contact distance = travel speed * time on snow.
    // In flight the deer extend the swing and float through the stride.
    const distance=max(0,speed)/cadence;
    const support=min(.55,.849/max(.01,distance));
    const stance=(1-air)*support+air*.304;
    const sweep=(1-air)*support*distance*.5+air*.455;
    const pairDelay=min(.116,.87*stance);
    const phi=cycle*TAU;
    santa.left.quaternion.identity();santa.arm.rotation.x=0
    santa.ringBell(bellAge,bank,turn)
    sled.rotation.z=sway
    sled.position.y=sag+air*.046*sin(t*3.12)+effort*(1-air)*(.019+.005*cos(phi*2));
    sled.rotation.x=nod+(.003+.011*air)*effort*cos(phi)-.049*pitch;
    santa.coat.rotation.set(-.035+.034*effort*sin(phi)-.078*boost-.15*pitch,
      -.153*turn+.05*sin(1.3*t),.31*bank-.065*turn);
    santa.head.rotation.set(.078+.043*cos(3.2*t),-.21*turn+.19*sin(1.65*t),.046*sin(1.6*t));
    if(descent){
      const bounce=descent.landing||0
      const breakaway=descent.phase==='fall'?sin(PI*ease(.02,1.02,descent.phaseTime)):0
      santa.coat.rotation.x+=.28*breakaway-.19*bounce
      santa.head.rotation.y-=.53*breakaway
      santa.arm.rotation.z+=.91*breakaway
    }
    if(!descent)santa.toss(parcel,throwAge,aimSide)
    else santa.toss(0,1,0)
    stepOut(santa,meet)
    santa.pushOff(descent,sled)
    if(descent?.landing)santa.coat.position.y-=.096*descent.landing
    santa.eyes.scale.y=blink(t,.208);
    santa.cap.rotation.set(.063+.042*effort*sin(phi+.73),.035*sin(t*2.7),.038*cos(phi*.5));
    santa.billow(t,dt,progress,speed,turn,boost,wind,bank,pitch);
    const links=reunion?.(descent,meet)
    const tension=descent?0:min(1,abs(wheel)*.64+abs(lead-wheel)+boost*.6)
    // Articulated traces. Integrating the three headings keeps all
    // link lengths fixed, even when the front slews across the sled.
    const relative=descent?0:yaw
    const rear=descent?0:rearAngle+relative,mid=descent?0:midAngle+relative,front=descent?0:frontAngle+relative
    const {rx:x0,rz:z0,mx:x1,mz:z1,fx:x2,fz:z2}=hitchPose(pose,relative,descent?0:frontAngle,descent?0:midAngle,descent?0:rearAngle)
    for(const d of team){
      const phase=(cycle+d.offset)%1,a=phase*TAU;
      if(parked){
        const greet=ease(0,.95,meet)-ease(3.65,5.26,meet)
        d.body.position.set(d.x,1,d.z)
        d.body.rotation.set(0,0,0)
        d.head.rotation.set(.044*sin(t*1.94+d.offset*5)-.12*greet,.08*cos(t*1.7+d.z)+greet*(d.rank===0?.73:.38),.052*sin(t+d.z))
        d.eyes.scale.y=blink(t,d.offset)
        for(const [j,ear] of d.ears.entries()){
          ear.rotation.y=.076*cos(t+j)
          ear.rotation.z=(j?1:-1)*.23*max(0,sin(3*t+d.z+j))**10
        }
        for(const j of d.legs)stride(j,phase,1,0,0,.55,0,.116)
        if(d.glow)d.glow.scale.setScalar(1.98+.23*sin(t*5)+1.2*greet)
        continue
      }
      // Each pair compresses under load. The withers rise between impacts.
      const supportPhase=TAU*(.99+.5*(stance-pairDelay));
      const vertical=-.041*cos(2*(a-supportPhase))+.018*cos(a-.46);
      const raise=1+effort*vertical+air*(.101*sin(t*3.24+d.z*.5)+.043*d.rank);
      const angle=d.lead?front:d.rank?mid:rear
      const x=(d.lead?x2:d.rank?x1:x0)+d.x*cos(angle)
      const z=(d.lead?z2:d.rank?z1:z0)+d.x*sin(angle)
      const face=descent?0:(d.lead?frontAngle:d.rank?midAngle:rearAngle)
      const next=d.lead?lead*.75:d.rank?frontAngle:midAngle
      const bend=descent?0:max(-.88,min(.88,next-face))
      d.body.position.set(x+.045*air*sin(t*2.9+d.z),raise,z+.082*air*sin(t*2.84+d.offset*TAU))
      d.body.rotation.set(air*(.055*sin(a-.165)+.053*pitch),-angle-.13*bend+air*.026*sin(a),
        -(.08+.18*air)*face+air*(.16*bank+.025*cos(a)),'YXZ')
      d.head.rotation.set(.071*effort*sin(a+.45)+.042*sin(2*t+d.z),-.16*face-.24*bend+.048*sin(1.7*t+d.z),.036*cos(a-.4))
      d.eyes.scale.y=blink(t,d.offset);
      for(let j=0;j<2;j++){
        const ear=d.ears[j],twitch=max(0,cos(t*3.55+d.z*.481+1.6*j))**14;
        ear.rotation.z=(j?1:-1)*(.083*cos(a+.35*j)+.247*twitch);
        ear.rotation.y=(j?1:-1)*(-.134*boost+.142*twitch);
      }
      for(const j of d.legs)stride(j,phase,raise*(1-air)+air*1.003,air,effort,stance,sweep,pairDelay);
      if(d.glow)d.glow.scale.setScalar(1.918+.17*sin(5*t)+boost*.51);
    }
    cables(t,air,speed,links,tension);
  }
  update();
  return {root,update,team,bell:santa.hand,nose:team[4].nose};
}
