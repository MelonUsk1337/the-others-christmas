import {initDamage} from './damage.js'

export const wares=[
  ['repair','Laga släden',2,'+1 liv'],
  ['runners','Stålmedar',14,'+1 liv nu och max 4'],
  ['turbo','Stjärnturbo',12,'25 % längre turbo'],
  ['grip','Isgrepp',8,'Snabbare motstyrning'],
  ['cannon','Snökanon',15,'Tätare och bredare salvor'],
  ['magnet','Klappmagnet',7,'Drar in revanschklappar'],
  ['time','Timglas',10,'+4 s per bana'],
  ['post','Julpost',9,'+3 s för sortering']
]
const key='toc4.garage',g={coins:0,hp:3,max:3,gear:{}}
try{
  const v=JSON.parse(localStorage.getItem(key))
  if(Number.isSafeInteger(v?.coins)&&v.coins>=0){
    for(const [k] of wares)if(k!=='repair'&&v.gear?.[k]===true)g.gear[k]=true
    if(g.gear.runners)g.max=4
    g.coins=v.coins
    g.hp=Number.isInteger(v.hp)?Math.max(2,Math.min(v.hp,g.max)):g.max
  }
}catch{}

// Sandboxed previews keep the same garage in memory for the session.
function save(){
  try{localStorage.setItem(key,JSON.stringify(g))}catch{}
}
export function readGarage(){return {...g,gear:{...g.gear}}}

export function buy(k){
  const price=wares.find(w=>w[0]===k)?.[2]
  if(!price||g.coins<price||g.gear[k])return false
  if(k==='repair'){
    if(g.hp>=g.max)return false
    g.hp++
  }else{
    g.gear[k]=true
    if(k==='runners'){g.max++;g.hp++}
  }
  g.coins-=price
  save()
  return true
}
export function initWorkshop(r){
  initDamage(r)
  r.max=g.max;r.hp=g.hp;r.gear={...g.gear};if(r.p)r.p.quickGrip=!!r.gear.grip
  if(r.gear.time)r.time+=4
}
export function finishWorkshop(r){
  if(!r.gear||r.solo||r.earned!=null)return
  const total=r.delivered+(r.extraHits||0)
  r.earned=total?2*total+Math.max(0,Math.floor(r.score/1000))+(r.won?5:0):0
  r.freeRepair=Math.max(0,2-r.hp)
  g.hp=r.hp+r.freeRepair
  g.coins+=r.earned
  save()
}
