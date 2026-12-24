import {locales} from './i18n.js'
import {clipFor,playDialogue,stopDialogue,syncDialogue} from './dialogue.js'
import {films} from './cinematics.js'
import {briefControls} from './controls.js'
import {huntGoal} from './hunt.js'
export function briefKind(run){return run?.descent?'slope':run?.hunt?'hunt':'route'}
const slope={duration:9,title:['Pulkabacken','Sled run','Rodelpiste','Descente en luge'],beats:[
 [0,['Hör upp! Släden har lossnat. Samla stjärnor och hitta renarna i dalen.','Listen up! The sleigh is loose. Collect stars and find the reindeer in the valley.','Aufgepasst! Der Schlitten ist los. Sammle Sterne und finde die Rentiere im Tal.','Écoute ! Le traîneau est détaché. Ramasse les étoiles et retrouve les rennes dans la vallée.']],
 [4,['Hoppa över guppen och gör trick i luften. Landa rakt!','Jump over the bumps and perform tricks in the air. Land straight!','Spring über die Buckel und mache Tricks in der Luft. Lande gerade!','Saute par-dessus les bosses, fais des figures en l’air et atterris droit !']]]}
const hunt={duration:9,title:['Nissejakten','Elf hunt','Wichteljagd','Chasse au lutin'],beats:[
 [0,['Den elaka nissen har stulit klapparna! Rädda åtta paket.','The naughty elf stole the presents! Rescue eight gifts.','Der freche Wichtel hat die Geschenke gestohlen! Rette acht Pakete.','Le vilain lutin a volé les cadeaux ! Récupère huit cadeaux.']],
 [4,['Flyg genom ringarna, skjut och väj för hans snöbollar.','Fly through the rings, fire and dodge his snowballs.','Fliege durch die Ringe, schieße und weiche seinen Schneebällen aus.','Traverse les anneaux, tire et esquive ses boules de neige.']]]}
// The campaign shares only the warning, never the standalone eight-gift mission.
export function parisFlashback(seconds,lang){
 const title=['Nissen slår till igen','The elf strikes again','Der Wichtel schlägt wieder zu','Le lutin récidive'][lang]
 const earlier=['Tidigare i Lappland…','Earlier in Lapland…','Zuvor in Lappland…','Plus tôt en Laponie…'][lang]
 const voiceOffset=seconds-1.6
 return {title,caption:voiceOffset<0?earlier:hunt.beats[1][1][lang],voiceOffset}
}
const schedules=new Map()
function schedule(run,lang){
 const kind=briefKind(run),key=kind+':'+run.i+':'+lang
 if(schedules.has(key))return schedules.get(key)
 const f=({slope,hunt})[kind]??films[run.i]
 const clips=f.beats.map(b=>clipFor(b[1][lang],locales[lang]))
 let time=0
 const beats=clips.every(c=>c?.duration)?f.beats.map((b,i)=>{
  const t=time;time+=clips[i].duration+.55;return [t,b[1]]
 }):f.beats
 const result={title:f.title,beats,duration:Math.max(f.duration,time)}
 schedules.set(key,result);return result
}
export function briefDuration(run,lang=1){return schedule(run,lang).duration}
export function briefing(run,remaining,lang,touch){
 const f=schedule(run,lang),t=Math.max(0,(1-remaining)*f.duration)
 const [start,lines]=f.beats.filter(x=>x[0]<=t).at(-1)
 const title=f.title[lang],caption=lines[lang],voiceOffset=t-start
 const goal=run.descent?['Samla 10 stjärnor','Collect 10 stars','Sammle 10 Sterne','Ramasse 10 étoiles'][lang]:run.hunt?['Rädda','Rescue','Rette','Récupère'][lang]+' '+huntGoal+' 🎁':[
  'Leverera minst '+run.quota+' av 15 klappar · '+run.required+' huvudstopp',
  'Deliver at least '+run.quota+' of 15 gifts · '+run.required+' main stops',
  'Liefere mindestens '+run.quota+' von 15 Geschenken · '+run.required+' Hauptstopps',
  'Livre au moins '+run.quota+' cadeaux sur 15 · '+run.required+' arrêts principaux'][lang]
 return {title,caption,voiceOffset,goal,controls:briefControls(run,touch)}
}
let last='',speaker=null
export function stopBriefVoice(){last='';stopDialogue();speaker?.cancel();speaker=null}
export function briefVoice(caption,locale,muted,sound,offset=0){
 if(muted){if(last)stopBriefVoice();return}
 if(caption===last){syncDialogue(offset);return}
 stopBriefVoice()
 last=caption
 const clip=clipFor(caption,locale)
 if(clip){playDialogue(clip,sound,offset,()=>speakLocal(caption,locale));return}
 speakLocal(caption,locale)
}
function speakLocal(caption,locale){
 // Never use a cloud voice: the offline game should remain entirely private.
 const synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance
 if(!synth||!Utterance)return
 const voices=synth.getVoices().filter(v=>v.localService&&v.lang.toLowerCase().startsWith(locale))
 const voice=voices.find(v=>/\bmale\b|daniel|fredrik|oskar|markus|thomas|hans|paul|nicolas|henri|arthur|alex|jorge|guy/i.test(v.name))
 if(!voice)return
 const u=new Utterance(caption);u.voice=voice;u.lang=voice.lang;u.rate=1.03;u.pitch=1.04;u.volume=.85
 synth.cancel();synth.speak(u);speaker=synth
}
