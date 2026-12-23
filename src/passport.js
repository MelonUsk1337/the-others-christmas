// Earn each seal once per route, across multiple flights. Never store a
// person, a timestamp or a flight path. Only five small integers and a dye.
const masks=[0,0,0,0,0]
let trail=0
const milestones=[0,3,7,12,18,25]
const names=[
 ['Julglitter','Christmas lights','Weihnachtsglanz','Lueurs de Noël'],
 ['Polkagris','Candy cane','Zuckerstange','Sucre d’orge'],
 ['Norrsken','Northern lights','Nordlicht','Aurore boréale'],
 ['Neonregn','Neon rain','Neonregen','Pluie de néons'],
 ['Soluppgång','Sunrise','Sonnenaufgang','Lever de soleil'],
 ['Stjärnfall','Shooting stars','Sternschnuppen','Étoiles filantes']
]
const dyes=[
 [],[0xff2133,0xfffcf5,0xff3845,0xffffff,0x04ce67],
 [0x22ffe0,0x71ff83,0x00ffca,0x17aaff,0xbf66ff],
 [0xff259d,0x50eaff,0x537aff,0xc558ff,0xff3184],
 [0xff704a,0xffd457,0xff7f64,0xd66aff,0xffd987],
 [0xffb519,0xfffac3,0xffe26b,0xffc225,0xffffff]
]
const count=n=>n.toString(2).split('1').length-1
export const seals=i=>count(masks[i]||0)
export const total=()=>masks.reduce((sum,n)=>sum+count(n),0)
export function restore(storage){
 const saved=storage.get('seals',null)
 for(let i=0;i<5;i++){
   const n=saved?.masks?.[i]
   masks[i]=Number.isInteger(n)&&n>=0&&n<=31?n:0
 }
 const idx=saved?.trail
 trail=Number.isInteger(idx)&&total()>=milestones[idx]?idx:0
}
function persist(storage){storage.set('seals',{masks:[...masks],trail})}
export function earn(storage,i,awards){
 const prev=total()
 for(let j=0;j<5;j++)if(awards[j])masks[i]|=1<<j
 const current=total()
 if(current>prev)persist(storage)
 return {next:[0,1,2,3,4].find(j=>!(masks[i]&1<<j)),current,gain:current-prev,
   unlocked:milestones.findIndex(x=>prev<x&&current>=x)}
}
export function selectTrail(storage,index){
 if(!Number.isInteger(index)||!(total()>=milestones[index]))return false
 trail=index;persist(storage)
 return true
}
export function trailColors(){return dyes[trail]}
export function rewardLabel(r,lang){
 if(r.unlocked>=0)return ['Nytt spår','New trail','Neue Spur','Nouvelle traînée'][lang]+' · '+names[r.unlocked][lang]
 if(r.gain>0)return '★ +'+r.gain+' · '+r.current+'/25'
 return ''
}
export function trailShop(lang){
 const caption=['Magiska spår','Magic trails','Magische Spuren','Traînées magiques'][lang]
 const message=['Samla medaljer på alla fem banor för att låsa upp spår.','Earn medals across all five routes to unlock trails.','Sammle auf allen fünf Strecken Medaillen und schalte Spuren frei.','Gagne des médailles sur les cinq parcours pour débloquer des traînées.'][lang]
 const n=total()
 return '<section class="trail-shop"><strong>'+caption+' · ★ '+n+'/25</strong><p>'+message+'</p><div>'+names.map((row,i)=>{
  const palette=dyes[i].length?dyes[i]:[0xffd243,0x9dffff,0xff2856,0xc47aff]
  const colors=palette.map(c=>'#'+c.toString(16).padStart(6,'0')).join(',')
  return '<button data-action="trail-'+i+'" aria-pressed="'+(trail===i)+'" '+(n<milestones[i]?'disabled':'')+'><i style="background:linear-gradient(95deg,'+colors+')"></i>'+row[lang]+'<b>'+(i===trail?'✓':n>=milestones[i]?'':'★ '+milestones[i])+'</b></button>'
 }).join('')+'</div></section>'
}
