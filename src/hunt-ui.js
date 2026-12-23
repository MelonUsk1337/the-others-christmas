import {huntGoal} from './hunt.js'
import {elfWarning} from './elf-snowballs.js'

const heading='<div class="kicker">✦ &nbsp; Paris &nbsp; · &nbsp; 60 s &nbsp; ✦</div>'
export function huntBrief(best,btn,touch){
  return heading+'<h2>Nissejakten</h2><p>Nissen har stulit åtta klappar. Flyg genom en guldring för att spräcka hans issköld.</p><p><strong>'+(touch?'':'X · ')+'Skjut när siktet blir grönt.</strong><br>◆ = antal träffar kvar.<br>Varje missad ring kostar två sekunder. Håll sviten för fler poäng.</p><p>Nissen kastar snöbollar. Väj när du får varningen!</p><p class="kicker">Rekord &nbsp; '+best+'</p><div class="row">'+btn('close','Tillbaka')+btn('pursue','Starta','main')+'</div>'
}
export function huntResult(r,storage,btn,fmt){
  const h=r.hunt,record=storage.get('elfBest',-1),score=Math.max(0,r.score)
  if(score>record)storage.set('elfBest',score)
  const title=r.won?'Alla klappar räddade!':r.broken?'Släden gick sönder':r.reached?'Nissen smet!':'Tiden är ute'
  const tally=(key,n)=>'<div>'+key+'<b>'+n+'</b></div>'
  return heading+'<h2>'+title+'</h2><div class="kicker">'+'★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+'</div><div class="tally">'+tally('Klappar',h.saved+'/'+huntGoal)+tally('Längsta svit',h.longest)+tally('Poäng',fmt(r.score))+'</div><p>'+(r.won?'Tidsbonus +'+r.timeBonus+' · ':'')+(score>record&&score>0?'Nytt rekord! ':'Rekord ')+fmt(Math.max(score,record))+'</p><div class="row">'+btn('home','Huvudmeny')+btn('pursue','Spela igen','main')+'</div>'
}
export function huntGuide(r,touch){
  const h=r.hunt,c=r.combat,p=r.p
  const g=r.rings.find(o=>!o.checked)
  const hit=c.lock?.obj===r.rival
  const dy=(h.open?r.rival.y:g?.y)-p.y-1.6
  const dx=(h.open?r.rival.x:g?.x)-p.x
  const aim=Math.abs(dy)>4?(dy>0?'↑ Stig':'↓ Dyk'):Math.abs(dx)>4?(dx<0?'← Vänster':'Höger →'):''
  if(r.traffic.warning)return ['Väj!',r.traffic.warning]
  if(elfWarning(r))return ['Väj!',elfWarning(r)]
  if(!r.rival.active)return ['✦ '+h.saved+' / '+huntGoal,g?'Guldring · '+Math.max(0,Math.ceil(g.s-p.s-4))+' m':'']
  if(h.open){
    const cue=c.jam?'Kyls':hit?(touch?'Skjut!':'X · Skjut!'):aim||'Sikta på nissen'
    return [cue,'◆'.repeat(h.remaining)+' · '+h.open.toFixed(1)+' s']
  }
  return !g?['Nissen smet!','']:['Guldring · '+Math.max(0,Math.ceil(g.s-p.s-4))+' m',aim||'Spräck isskölden']
}
