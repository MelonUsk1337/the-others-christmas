import assert from 'node:assert/strict'
import * as T from 'three'
import {Run} from './src/run.js'
import {initExpress} from './src/express.js'
import {makeCitylife} from './src/citylife.js'
import {makeBends} from './src/route-curve.js'

for(const city of [1,2,3]){
  const scene=new T.Scene(),v=makeCitylife(scene,city),r=new Run(city)
  makeBends().add(v.root)
  r.road=city===3
  initExpress(r)
  const [box,orb,lamps,beams]=v.root.children
  const peak=[0,0,0,0]
  let walkers=0,cars=0,bikes=0,planes=0
  for(let s=0;s<=2400;s+=3){
    r.p.s=s
    v.update(r,r.p,11.154+s/31,1/60,s===0)
    for(const [i,b] of v.root.children.entries()){
      assert(b.count<=b.instanceMatrix.count)
      peak[i]=Math.max(peak[i],b.count)
      if(s%81===0){
        assert(b.instanceMatrix.array.every(Number.isFinite))
        assert(b.instanceColor.array.every(Number.isFinite))
      }
    }
    const a=box.instanceMatrix.array
    for(let i=0;i<box.count*16;i+=16){
      const x=a[i+12],y=a[i+13],z=-a[i+14],w=a[i],h=a[i+5]
      if(y>42){
        if(w>12)planes++
        continue
      }
      if(Math.abs(x)>14){
        if(w>.45&&y<1.4)walkers++
        continue
      }
      assert.notEqual(city,3,'Citylife must leave Manhattan traffic to makeAvenue')
      if(w>1.8&&h>.7)cars++
      if(w>.5&&w<.56&&y>1)bikes++
      for(const house of r.list){
        const land=house.type==='land'
        if(Math.abs(house.s-z)<(land?11:6)+.5*Math.abs(a[i+10]))
          assert(Math.abs(house.x-x)>(land?6.5:5.5)+w/2,'vehicle intersects a house')
      }
    }
  }
  assert(walkers>0&&planes>0)
  if(city===3)assert.equal(beams.count,0)
  else assert(cars>0&&bikes>0&&beams.count>0)
  v.update(r,r.p,12,1/60,false)
  const matrix=orb.instanceMatrix.array.slice(),colors=lamps.instanceColor.array.slice()
  v.update(r,r.p,12.1,.1,false)
  assert.notDeepEqual(matrix,orb.instanceMatrix.array)
  assert.notDeepEqual(colors,lamps.instanceColor.array)
  v.dispose()
  assert.equal(scene.children.length,0)
  console.log('City',city,'peak instance counts',peak)
}
