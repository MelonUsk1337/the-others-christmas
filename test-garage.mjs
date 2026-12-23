import assert from 'node:assert/strict'
import {damageEvent} from './src/damage.js'
const store=new Map()
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
const {wares,readGarage,buy,initWorkshop,finishWorkshop}=await import('./src/garage.js')
const start=()=>{const r={time:30,score:0,delivered:0,ringsHit:0,inform(){}};initWorkshop(r);return r}
const settle=(r,hp=3,delivered=5,won=true,score=5000)=>{
  Object.assign(r,{hp,delivered,won,score,mode:'end'})
  finishWorkshop(r)
  return r
}
assert.deepEqual(readGarage(),{coins:0,hp:3,max:3,gear:{}})
assert(!buy('repair')&&!buy('time')&&!buy('__proto__'))
const loss=settle(start(),0,0,false,6000)
assert.equal(loss.freeRepair,2)
assert.equal(readGarage().hp,2)
assert.equal(readGarage().coins,0)
const partial=settle(start(),1,1,false,1100)
assert.equal(partial.earned,3)
assert.equal(partial.freeRepair,1)
finishWorkshop(partial)
assert.equal(readGarage().coins,3)
assert(buy('repair'))
assert.equal(readGarage().hp,3)
assert.equal(readGarage().coins,1)
const win=settle(start())
assert.equal(win.earned,20)
assert(!buy('repair'))
assert(buy('runners'))
assert(!buy('runners'))
assert.equal(readGarage().max,4)
assert.equal(readGarage().hp,4)
assert.equal(readGarage().coins,7)
const full=start()
assert.equal(full.max,4)
full.hp=3
for(let i=0;i<3;i++){full.ringsHit++;damageEvent(full,'ring')}
assert.equal(full.hp,4)
for(let i=0;i<3;i++)settle(start(),4)
for(const [k] of wares.slice(2)){
  assert(buy(k),k);assert(!buy(k),k)
}
const updated=start()
assert.equal(updated.time,34)
assert.equal(updated.hp,4)
assert.equal(Object.keys(updated.gear).length,7)
const saved={...readGarage()}
updated.gear.time=false
readGarage().gear.grip=false
assert.deepEqual(saved,readGarage())
const reload=await import('./src/garage.js?reload')
assert.deepEqual(reload.readGarage(),readGarage())
store.set('toc4.garage','{')
const malformed=await import('./src/garage.js?malformed')
assert.equal(malformed.readGarage().hp,3)
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('denied')}})
const memory=await import('./src/garage.js?sandbox')
const r={time:10,score:5115,delivered:5,won:true}
memory.initWorkshop(r);memory.finishWorkshop(r)
assert(memory.buy('turbo'))
assert.equal(memory.readGarage().coins,8)
console.log('PASS garage, 8 items, persistence and sandbox, rewards, fourth life and free recovery')
