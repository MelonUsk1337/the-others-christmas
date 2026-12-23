/* Run from the project directory using node models/team-test.mjs. */
import assert from 'node:assert/strict';
import {Vector3,PerspectiveCamera} from 'three';
import {makeTeam} from '../src/team.js';
const {root,update,nose}=makeTeam();
const hooves=[],meshes=[];
root.traverse(m=>{
  if(m.isMesh)meshes.push(m);
  if(m.name==='Cloven hoof')hooves.push(m);
});
assert.equal(hooves.length,20);
assert.equal(nose.parent.parent.name,'Rudolf');
assert.ok(meshes.length<140);
const triangles=meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
console.log(meshes.length,'meshes,',triangles,'triangles');
for(const mesh of meshes){
  const g=mesh.geometry;
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  for (const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
}
// For constant speed on level snow, a planted hoof must move backwards in
// local coordinates by the same distance the sleigh moves forwards.
const dt=1/120;
for(const speed of [0,2,7,13,22,36]){
  const prev=[];
  let contacts=0,highest=0,maxSlip=0;
  for(let i=0;i<240;i++){
    update(i*dt,dt,{speed,air:0});
    hooves.forEach((foot,j)=>{
      const p=new Vector3(0,-.112,0).applyMatrix4(foot.matrixWorld);
      assert.ok(p.y>=-1e-7);
      highest=Math.max(highest,p.y);
      if(Math.abs(p.y)<1e-10 && Math.abs(prev[j]?.y)<1e-10){
        contacts++;
        maxSlip=Math.max(maxSlip,Math.abs((p.z-prev[j].z)-speed*dt));
      }
      prev[j]=p;
    });
  }
  assert.ok(contacts>100);
  if(speed>0)assert.ok(highest>.08);
  assert.ok(maxSlip<1e-6,'snow contact drift');
  console.log(speed,'m/s,',contacts,'stance intervals, max residual',maxSlip,'m');
}
// Inspect a full gallop cycle at each of three speeds. Front and hind
// contacts must be grouped into two pairs with a suspension after each.
const lead=[];
root.getObjectByName('Rudolf').traverse(m=>{if(m.name==='Cloven hoof')lead.push(m);});
for(const speed of [7,13,36]){
  const h=1/(400*(.24+1.05+speed*.031));
  const contact=[];
  for(let i=0;i<400;i++){
    update(i*h,h,{speed,air:0});
    contact.push(lead.some(m=>new Vector3(0,-.112,0).applyMatrix4(m.matrixWorld).y<1e-10));
  }
  assert.equal(contact.filter((ground,i)=>ground&&!contact[(i+1)%400]).length,2);
}
for(let i=0;i<360;i++){
  const t=i/60;
  const air=Math.min(1,t/1.5);
  update(t,1/60,{air,speed:30+13*Math.cos(t),turn:Math.sin(t),pitch:.36*Math.sin(5*t),bank:.6*Math.cos(t),boost:1});
  assert.ok(meshes.every(m=>m.matrixWorld.elements.every(Number.isFinite)));
}
assert.ok(root.getObjectByName('Traces & reins').geometry.attributes.normal.array.every(Number.isFinite));
// Growth is measured along the actual ring centres, not the straight
// distance between a moving head and the tip of a curling garment.
const cloth=root.getObjectByName('Snaking velvet').geometry;
const wool=root.getObjectByName('Pompom');
function arc(){
  const ring=new Vector3(),prev=new Vector3(),pt=new Vector3();
  const p=cloth.attributes.position;
  let length=0;
  for(let i=0;i<p.count;i+=32){
    ring.set(0,0,0);
    for(let j=0;j<32;j++)ring.add(pt.fromBufferAttribute(p,i+j));
    ring.multiplyScalar(1/32);
    if(i>0)length+=ring.distanceTo(prev);
    prev.copy(ring);
  }
  assert.ok(ring.distanceTo(wool.position)<.001);
  return length;
}
let lastLength=0;
for(let i=0;i<=120;i++){
  update(i/60,1/60,{air:1,speed:30,turn:Math.sin(i*.113),wind:9*Math.sin(i*.09),progress:i/120});
  const current=arc();
  assert.ok(current>lastLength);
  lastLength=current;
}
assert.ok(lastLength>5.5 && lastLength<5.55);
const camera=new PerspectiveCamera(55,16/9,.24,1400);
for(const pitch of [0,.31,-.31]){
  root.rotation.set(pitch,0,0,'YXZ');
  camera.position.set(0,6.95,9.8);camera.lookAt(0,2.7+.24*30*Math.tan(pitch),-19);
  camera.updateMatrixWorld();
  for(let i=0;i<120;i++){
    update(i/60,1/60,{speed:30,air:1,progress:1,pitch});
    const projected=new Vector3().setFromMatrixPosition(wool.matrixWorld).project(camera);
    assert.ok(Math.abs(projected.x)<.92 && Math.abs(projected.y)<.92);
  }
}
update(0,0,{progress:0});
assert.ok(arc()<1.2);
console.log('Hat tests passed, including full-growth visibility and level reset.');
console.log('Team checks passed.');
