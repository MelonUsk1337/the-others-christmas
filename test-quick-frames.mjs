// Exercise the actual delivery controller when frames stall, including
// the slow step limit used by game.js and a 150 ms real reaction delay.
import assert from 'node:assert/strict'
import {Run} from './src/run.js'
import {initExpress} from './src/express.js'
import {initWorkshop} from './src/garage.js'
import {initWishes} from './src/wishes.js'
import {initRival} from './src/rival.js'
import {initRevenge} from './src/revenge.js'
let total=0
for(const fps of [4,6,10,20,60]){
 for(let seed=0;seed<12;seed++){
  const r=new Run(1,()=>{})
  initWorkshop(r);initRival(r);initWishes(r);initExpress(r);initRevenge(r)
  let trigger=Infinity,pressed=false
  const destination=r.list[0]
  assert.equal(destination.s,245)
  let now=0
  for(let f=0;f<fps*35&&destination.ok===null;f++){
   const raw=(1+.09*Math.sin(f*2+seed))/fps
   now+=raw
   if(!pressed&&now>=trigger){
     r.press();pressed=true
     assert.equal(r.airmail?.to,destination)
   }
   const input={lift:0,steer:.1*Math.cos(f/fps+seed),boost:false,brake:false}
   let left=Math.min(.09,raw)
   while(left>0){
    const h=Math.min(left,1/120)
    r.update(h,input)
    left-=h
   }
   if(!pressed&&trigger===Infinity&&r.trajectory?.ready)trigger=now+.15
  }
  assert(pressed&&destination.ok,'Paris Express, '+fps+' fps, input '+seed)
  total++
 }
}
console.log('PASS Paris in-game quick throw with delayed response, 4–60 fps, '+total+' runs')
