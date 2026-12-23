import assert from 'node:assert/strict'
import * as T from 'three'
import {Run,clamp} from './src/run.js'
import {initHunt,huntShell,huntGoal} from './src/hunt.js'
import {huntBrief,huntGuide,huntResult} from './src/hunt-ui.js'
import {makeRival} from './src/rival.js'
import {readGarage} from './src/garage.js'
import {setLanguage,translateHTML,locales} from './src/i18n.js'

const garage=readGarage(),limit=x=>clamp(x,-1,1)
function pursuit(fps,play=true,turbo=false){
 const r=new Run(1)
 initHunt(r)
 const p=r.p,h=r.hunt
 const scene=new T.Scene(),rival=makeRival(scene,r)
 huntShell({rival},r)
 assert.equal(r.time,60)
 assert(!r.target&&!r.chimney)
 h.hit();assert.equal(h.saved,0)

 while(r.mode!=='end'&&r.clock<=61){
   const g=r.rings.find(o=>!o.checked)||r.rings.at(-1),a=r.rival
   const aim=h.open&&a.active&&g.s-p.s>46
   const target=aim?a:g
   const u=play?{
     steer:limit(.34*(target.x-p.x-.36*p.vx)),
     lift:limit(.41*(target.y-1.6-p.y-.17*p.vy)),
     boost:turbo,
     shoot:r.combat.lock?.obj===a&&r.combat.heat<.72
   }:{steer:0,lift:0,boost:false,shoot:false}
   r.update(1/fps,u)

   assert.equal(huntGuide(r,true).length,2)
   rival.update(r,r.clock,1/fps,false)
   if(a.active)assert(rival.root.visible&&rival.root.scale.x>0)
   assert(Number.isFinite(r.score+r.time+p.s+a.x+a.y+a.s))
   assert.deepEqual(readGarage(),garage)
   assert(!r.earned&&!r.revenge)
 }
 rival.dispose()
 assert.equal(r.won,play)
 assert.equal(r.mode,'end')
 assert.equal(r.stars,play?3:0)
 assert.equal(h.saved,play?huntGoal:0)
 if(play){
   assert(r.timeBonus>0&&h.longest===huntGoal&&r.score>7000)
   assert(r.combat.shots>=16)
 }else assert(r.ringsMissed>0&&(r.time===0||r.broken))
 return r
}
const btn=(a,t)=>'<button data-action="'+a+'">'+t+'</button>'
const scores=new Map(),storage={get:(k,d)=>scores.get(k)??d,set:(k,v)=>scores.set(k,v)}
for(const [i,fps] of [20,30,60,120].entries()){
 const a=pursuit(fps),b=pursuit(fps,true,true),c=pursuit(fps,false)
 assert(b.clock<a.clock&&b.score>a.score)
 setLanguage(locales[i])
 const brief=translateHTML(huntBrief(0,btn,true))
 const result=translateHTML(huntResult(b,storage,btn,String))
 assert(brief.includes('data-action="pursue"')&&brief.includes('◆')&&!brief.includes('X · '))
 assert(result.includes('8/8')&&result.includes('★★★'))
 if(i)assert(!/Nissen|antal träffar|Skjut|Längsta svit|Åtta|klappar/.test(brief+result))
 const before=storage.get('elfBest')
 huntResult(c,storage,btn,String)
 assert.equal(storage.get('elfBest'),before)
 assert.equal(scores.size,1)
}
console.log('PASS elf chase with and without boost, shield, 8 rescues, misses and independent best at 20/30/60/120 fps, 4 languages')
