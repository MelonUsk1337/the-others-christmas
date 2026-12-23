import {restore,earn,total,seals,selectTrail,trailColors,trailShop,rewardLabel} from './src/passport.js'
import assert from 'node:assert/strict'
let saved
const storage={get:()=>saved,set:(key,v)=>{saved=v}}
restore(storage)
assert.equal(total(),0)
assert(!selectTrail(storage,1))
let earned=earn(storage,0,[true,true,false,false,false])
assert.equal(earned.next,2)
assert.equal(earned.gain,2)
assert.equal(earn(storage,0,[true,true]).gain,0)
earned=earn(storage,0,[false,false,true])
assert.equal(earned.unlocked,1)
assert(selectTrail(storage,1))
restore(storage);assert.equal(seals(0),3)
assert.equal(trailColors()[0],0xff2133)
for(let i=0;i<5;i++)earn(storage,i,Array(5).fill(true))
assert.equal(total(),25)
assert(selectTrail(storage,5))
for(let l=0;l<4;l++){
 const panel=trailShop(l)
 assert(!panel.includes('disabled')&&!panel.includes('undefined'))
 assert.equal(panel.match(/aria-pressed="true"/g).length,1)
 assert(rewardLabel(earned,l))
}
saved={trail:5,masks:[999,-1,3.8,NaN,null]};restore(storage)
assert.equal(total(),0);assert.equal(trailColors().length,0)
console.log('PASS 25 persistent medals, 6 trails, four languages, corrupt saves and repeat attempts')
