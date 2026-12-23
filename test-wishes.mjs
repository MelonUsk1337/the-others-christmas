import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initWishes,finishWish,stepWishes,makeWishes} from './src/wishes.js'

// Exercise all possible delivery records. Wishes are optional. A successful
// delivery still lights up its district even if none of its wishes were met.
for(let level=0;level<5;level++){
 const scene=new T.Scene(),v=makeWishes(scene)
 for(let bits=0;bits<32;bits++)for(const meet of [true,false]){
   const log=[],r=new Run(level,e=>log.push(e))
   initWishes(r)
   r.mode='fly'
   assert.equal(new Set(r.tasks.map(g=>g.wish)).size,5)
   let count=0
   for(const a of r.tasks){
     count+=+(a.ok=!!(bits&(1<<a.n)))
     a.perfect=meet
     r.correct=meet?3:2
     if(r.road)r.avenue.crashes+=+!meet
     r.ringsHit+=meet?2:1
     r.hintUsed=!meet;r.combat.hits+=+meet
     r.energy=meet?.64:.6399
     finishWish(r,a)
     finishWish(r,a)
     assert.equal(a.fulfilled,a.ok&&meet)
   }
   assert.equal(r.letters,meet?count:0)
   assert.equal(r.score,200*r.letters)
   assert.equal(log.filter(e=>e.name==='wish').length,r.letters)
   r.p.s=2040
   v.update(r,r.p,0,1/60,true)
   assert(!v.root.visible)
   let lit=0
   for(const a of r.tasks){
     r.p.s=2039+75*a.n
     stepWishes(r,1/60)
     assert.equal(r.illuminated,lit)
     r.p.s++
     stepWishes(r,1/60)
     stepWishes(r,1/60)
     assert.equal(r.illuminated,lit+=+a.ok)
     r.p.s+=18;v.update(r,r.p,1,1/60,false)
     const b=v.root.children[a.n]
     assert(b.visible&&b.count<=b.instanceMatrix.count)
     assert.equal(b.material.color.r>1,a.ok)
   }
   assert.equal(r.illuminated,count)
   assert.equal(log.filter(e=>e.name==='chime').length,count)
   r.p.s=2400
   stepWishes(r,1/60)
   assert.equal(r.illuminated,count)
 }
 assert.equal(v.root.children.length,5)
 for(const b of v.root.children){
   assert(b.instanceMatrix.array.every(Number.isFinite))
   assert(b.instanceColor.array.every(Number.isFinite))
 }
 v.dispose()
 assert(!scene.children.length)
}
console.log('PASS 5 stages × 32 delivery records × 2 wish outcomes, optional bonuses, light events, render batches')
