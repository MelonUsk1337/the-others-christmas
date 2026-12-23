import assert from 'node:assert/strict'
import {shapes,paperTile} from './src/stockings.js'
import {ShapePath} from 'three'
assert.equal(shapes.length,50)
for(const field of ['name','path'])assert.equal(new Set(shapes.map(x=>x[field])).size,50)
assert.equal(new Set(shapes.map((_,i)=>paperTile(i))).size,50)
assert.equal(new Set(shapes.map((_,i)=>paperTile(i).replace(/#[\da-f]{6}/ig,'#'))).size,50)
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
for(const {path,name} of shapes){
 const s=new ShapePath()
 for(const c of path.match(/[A-Z][^A-Z]*/g)){
  if(c==='Z')continue
  s[{M:'moveTo',L:'lineTo',Q:'quadraticCurveTo',C:'bezierCurveTo'}[c[0]]](...c.slice(1).trim().split(/ +/).map(Number))
 }
 const p=s.subPaths[0].getPoints(32)
 if(p[0].equals(p.at(-1)))p.pop()
 assert(p.every(q=>q.x>=0&&q.y>=0&&q.x<=100&&q.y<=100),name)
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  for(let j=i+2;j<p.length;j++){
   const c=p[j],d=p[(j+1)%p.length]
   assert(!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),name+' crosses itself')
  }
 }
}
console.log('50 unique closed outlines and wrapping tiles verified')
import {makeStockings,stockingsUI} from './src/stockings.js'
for(let l=0;l<=4;l++){
 const width=l<2?3:4,seen=new Set(),freq=Array(width).fill(0)
 for(let seed=0;seed<1000;seed++){
  const p=makeStockings(l,seed)
  assert.deepEqual(p,makeStockings(l,seed))
  assert.equal(p.rounds.length,3)
  assert.equal(new Set(p.rounds.map(t=>t.gift)).size,3)
  assert(new Set(p.rounds.map(t=>t.answer)).size>=2)
  p.rounds.forEach(({gift,choices,answer},round)=>{
   assert.equal(choices.length,width)
   assert.equal(new Set(choices).size,width)
   assert(choices.every(i=>shapes[i]))
   assert.equal(choices[answer],gift)
   seen.add(gift)
   freq[answer]++
   if(seed<50){
    const base=stockingsUI(p,round,{practice:true})
    assert(base.includes('--gx:'+100*(gift%10)/9+'%;--gy:'+25*Math.floor(gift/10)+'%'))
    assert.equal(base.match(/data-action="pick/g).length,width)
    assert(base.includes('data-action="home"'))
    assert(!base.includes('class="lit"'))
    assert.equal(base.split(shapes[gift].path).length,3)
    const good=stockingsUI(p,round,{feedback:answer})
    assert(good.includes('+150'))
    assert(!good.includes('data-action="home"'))
    assert(good.includes('data-action="pick'+answer+'" aria-label="Strumpa '+(answer+1)+', '+shapes[gift].name+'" class="lit" disabled'))
    const bad=stockingsUI(p,round,{feedback:(answer+1)%width})
    assert(bad.includes('−75'))
    assert(bad.includes('class="miss" disabled'))
    assert(stockingsUI(p,round,{hint:true}).includes('class="lit"'))
   }
  })
 }
 assert.equal(seen.size,50)
 assert(freq.every(f=>Math.abs(f*width/3000-1)<.1))
}
console.log('5,000 sets checked for varied answers, valid matches, feedback and hint state')
