import {earn,restore,seals,trailShop,rewardLabel,selectTrail,trailColors} from './passport.js'
const medalsEnabled=true
import {initHunt,huntShell,huntGoal} from './hunt.js'
import {huntBrief,huntResult,huntGuide} from './hunt-ui.js'
const hunts=true
let normalStage=0
import {initExpress} from './express.js'
import {tr,translateHTML,lang,locales,setLanguage} from './i18n.js'
import {initialLanguage,countryFromEdge,supportedLanguages} from './language-region.js'
import {handbook} from './how.js'
import {stockingsUI} from './stockings.js'
import {readGarage,wares,buy,initWorkshop} from './garage.js'
import {initWishes} from './wishes.js'
import {initRival,rivalStart} from './rival.js'
import {initRevenge} from './revenge.js'
import {forkHint} from './forks.js'
import {Run,stages,end,clamp,smooth} from './run.js'
import {Sound} from './audio.js'
import {gameScreen} from './fullscreen.js'
import {View} from './view.js'
import {makeMenu} from './menu.js'
import {briefing,briefDuration,briefKind,briefVoice,stopBriefVoice,parisFlashback} from './briefing.js'
import {filmPlayer,filmDuration,filmLeadIn,filmKey,reunionKey,prepareCut} from './film-player.js'
import {requestTrick,afterBreakaway} from './downhill.js'
import {languageChoices,languageMenu,controlsGuide,trickKey,briefControls} from './controls.js'
import {createController,createSelection,aimParcel} from './gamepad.js'
const controller=createController(),selection=createSelection()
const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const text=(id,v)=>{if(id!=='songtitle'&&id!=='issue')v=tr(v);if($(id).textContent!==String(v))$(id).textContent=v}
const hidden=(id,flag)=>{if($(id).hidden!==flag)$(id).hidden=flag}
const btn=(action,label,cls='')=>'<button class="'+cls+'" data-action="'+action+'">'+label+'</button>'
const fmt=n=>Math.floor(n).toLocaleString('sv-SE')
const storage={get(k,d){try{return JSON.parse(localStorage.getItem('toc4.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('toc4.'+k,JSON.stringify(v))}catch{}}}
if(medalsEnabled)restore(storage)
const best=storage.get('stages41',[]),sound=new Sound()
const keys=new Set(),pad={x:0,y:0,id:null},visual=makeMenu()
let state='menu',paused=false,selected=0,run,view,intro=0,last=0,clock=0,serial=0,muted=storage.get('mute',false),parcelFlight=null,oldPhase='',toast,modal='',grid=-1
let filmCache='',briefMode='',finale=0,finaleBurst=-1
const films=typeof __VIDEO_BANK__==='undefined'?{}:__VIDEO_BANK__
const finaleLength=films.finale?10.5:9
const showFilm=filmPlayer($('cinema-video'),films,sound)
let showMeet=null,skippedMeet=null,snapPlayed=false
let flashback=null,elfClip=null
function releaseElfClip(){
  elfClip?.dispose();elfClip=null
}
function beginFlashback(){
  // Cross the last roof first, before the next chimney can accept a swipe.
  // If the player landed, wait until the entire takeoff has finished.
  const elf=run.rival
  if(run.i!==1||run.hunt||!elf||elf.introduced||elf.started||elf.won||
     run.mode!=='fly'||run.p.s<rivalStart-20||run.p.s>=rivalStart||
     !films.hunt||!$('cinema-video').play)return false
  elf.introduced=true;oldPhase=run.mode
  flashback={from:2,elapsed:0,stall:0,done:false,src:elfClip?.src}
  if(!flashback.src)releaseElfClip()
  intro=1
  clearKeys();syncFilm()
  return true
}
function advanceFlashback(dt){
  const video=$('cinema-video'),cut=flashback
  const elapsed=Math.max(0,video.currentTime-cut.from)
  cut.stall=elapsed>cut.elapsed?0:cut.stall+dt
  cut.elapsed=elapsed
  if(cut.done||cut.stall>2.5){skipFilm();return}
  if(video.duration>cut.from)intro=Math.max(.001,1-elapsed/(video.duration-cut.from))
  syncFilm()
}
function filmSeconds(){
  return filmDuration(films,briefKind(run),run.i,briefDuration(run,lang))
}
function syncReunion(skip=false){
  if(!films.reunited)return
  const q=run?.descent
  if(skip && reunionKey(q))skippedMeet=q
  const key=state==='play'&&!intro&&!finale&&q!==skippedMeet?reunionKey(q):''
  if(!key){showMeet?.('');return}
  if(!showMeet){
    const video=document.createElement('video')
    video.hidden=true;video.preload='none';video.setAttribute('aria-hidden','true')
    $('film').append(video)
    showMeet=filmPlayer(video,films,sound)
  }
  showMeet(key,paused||!!modal||document.hidden)
}
let mean=17,samples=0,travelTime=0,flightInput=()=>({steer:0,lift:0,boost:0,brake:0})
const touch=navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches||innerWidth<700||innerHeight<510
document.body.classList.toggle('mobile',touch)
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')document.body.classList.add('mobile')},true)
const display=gameScreen(document,navigator,q=>matchMedia(q),fullHelp,refreshDisplay)
function refreshDisplay(){
  const el=$('fullscreen')
  el.hidden=!display.visible()
  el.innerHTML=icon(display.active()?'shrink':'full')
  el.setAttribute('aria-pressed',String(display.active()))
  el.setAttribute('aria-label',tr(display.active()?'Lämna helskärm':'Helskärm'))
  el.setAttribute('title',tr(display.active()?'Lämna helskärm':'Helskärm')+' (F)')
  if(display.active())hideFullHelp()
}
function hideFullHelp(){hidden('screen-tip',true)}
function fullHelp(mobile){
  if(modal&&!['paused','help'].includes(modal))return
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const tip=$('screen-tip')
  tip.textContent=tr(!mobile?'Webbläsaren tillåter inte helskärm.':ios?
    'Öppna i Safari. Välj Dela → Lägg till på hemskärmen. Aktivera Öppna som webbapp om valet visas. Starta spelet från ikonen.':
    'Öppna spelet i mobilens webbläsare. Välj helskärm eller Lägg till på startskärmen i menyn.')
  tip.hidden=false
  clearTimeout(fullHelp.timer)
  fullHelp.timer=setTimeout(hideFullHelp,14000)
}
document.addEventListener('pointerdown',hideFullHelp,true)
const originals=new Map()
function locale(code){
  setLanguage(code)
  document.body.lang=$('lang').value=locales[lang]
  $('current-flag').textContent=languageChoices.find(x=>x[0]===locales[lang])[1]
  for(const id of ['start','learn','shop','downhill','hunt','choose','travel','song','listen','fast','fire','slow','act','cam','halt','sound','fullscreen','chime','lang','health','picktitle','prev','next','jump','spin','flip','language-settings','book-meeting']){
    const el=document.body.querySelector('#'+id)
    if(!el)continue
    for(const node of el.childNodes||[])if(node.nodeType===3){
      if(!originals.has(node))originals.set(node,node.nodeValue)
      node.nodeValue=tr(originals.get(node))
    }
    for(const key of ['aria-label','title']){
      const k=id+key
      if(!originals.has(k))originals.set(k,el.getAttribute?.(key))
      if(originals.get(k))el.setAttribute(key,tr(originals.get(k)))
    }
  }
}
// The menu immediately uses English if no location information is available.
// Never change language during a game or after the player selects it manually.
const edgeCountry=document.querySelector('meta[name="visitor-country"]')?.content
let manuallySelected=supportedLanguages.includes(storage.get('lang',null))
locale(initialLanguage(storage.get('lang',null),edgeCountry))
function selectLanguage(code){
 if(!supportedLanguages.includes(code))return
 manuallySelected=true;locale(code);storage.set('lang',code)
}
$('lang').onchange=e=>selectLanguage(e.target.value)
if(!manuallySelected&&!edgeCountry){
 const ctl=new AbortController()
 const timer=setTimeout(()=>ctl.abort(),1600)
 countryFromEdge({location:window.location,fetch:window.fetch.bind(window),signal:ctl.signal}).then(country=>{
  if(country&&!manuallySelected&&state==='menu'&&!modal)locale(initialLanguage(null,country))
 }).finally(()=>clearTimeout(timer))
}
$('cam').onclick=()=>{view.chase=view.chase===1?0:1;toastText(view.chase?'Sidokamera':'Följekamera')}
$('surf').onclick=()=>run?.surfNow()
$('chime').onclick=()=>run?.ringBell()
function wipe(){
  $('wipe').animate([{opacity:.85},{opacity:0}],{duration:570,easing:'ease-out'})
}
function toastText(msg,color='#ffe6a2',time=1390){
  if(!msg||state==='practice')return
  const el=$('feedback')
  el.textContent=tr(msg);el.style.color=color
  toast?.cancel();toast=el.animate([{opacity:0,translate:'0 .7em',scale:'.84'},{opacity:1,translate:'0 0',scale:'1.03',offset:.17},{opacity:1,offset:.66},{opacity:0,translate:'0 -.74em',scale:'1'}],{duration:time,fill:'forwards'})
}
function events({name,message,color,x,y,z}){
  if(name!=='detach'||(!films.detach&&state!=='busy'))sound.fx(name==='ringMiss'?'miss':name,run?.illuminated||1)
  if(name==='ringMiss')$('timer').animate([{color:'#fff',background:'#c3203d',scale:'1.22'},{}],{duration:760})
  if(name==='detach'||name==='rejoin')wipe()
  if(name==='touchdown')$('flash').animate([{boxShadow:'inset 0 0 4em 1em #d9eaff99'},{boxShadow:'inset 0 0 0 transparent'}],{duration:380})
  if(x!=null&&state==='play')view.burst(x,y,z,name==='hit'?0xff534a:name==='land'?0x71ffdd:0xffc64a,name==='ring'?48:120)
  if(name==='splat')$('flash').animate([{boxShadow:'inset 0 0 7em 2em #e1fbff'},{boxShadow:'inset 0 0 0 transparent'}],{duration:570})
  if(name==='hit'||name==='ram')$('flash').animate([{boxShadow:'inset 0 0 8em 2em #ff192196'},{boxShadow:'inset 0 0 0 transparent'}],{duration:670})
  if(message&&name!=='correct'&&name!=='wrong')toastText(message,color,name==='ring'?700:1380)
}
function ui(){
  const m=state==='menu'||state==='practice',f=state==='play',p=state==='picker'
  document.body.dataset.mode=state
  for(const id of ['poster','flakes'])hidden(id,!m);hidden('menu',state!=='menu')
  hidden('picker',!p);hidden('stage',m);hidden('hud',!f);hidden('halt',!f||run?.mode==='end');hidden('tools',!!modal&&modal!=='help')
  refreshDisplay();hideFullHelp();hidden('modal',!modal)
  syncFilm()
}
function syncFilm(){
  const showing=state==='play'&&(intro>0||finale>0)
  const active=showing&&!paused&&!modal&&!document.hidden
  const elapsed=flashback?flashback.elapsed:showing&&intro>0?(1-intro)*filmSeconds():0
  const kind=briefKind(run)
  const key=showing?(finale?'finale':flashback?'hunt':filmKey(films,kind,run.i,elapsed)):''
  hidden('cinematic',!active)
  $('cinematic').classList.toggle('widescreen',!!key)
  const hasAudio=showFilm(key,!active,flashback)
  // Keep the entire throw in frame. Restore the mission card at the actual
  // end of playback, including the fallback when the device rejects play().
  const huntFilm=active&&key==='hunt'
  $('cinematic').classList.toggle('hunt-film',huntFilm)
  $('cinematic').classList.toggle('hunt-shot',huntFilm&&(!!flashback||elapsed<.3||$('cinema-video').classList.contains('visible')))
  syncReunion();sound.duck(active&&!muted)
  const logoProgress=active&&finale>0?Math.max(0,Math.min(1,(finaleLength-finale-6.90)/1.14)):0
  $('cinematic').style.setProperty('--victory',String(logoProgress*logoProgress*(3-2*logoProgress)))
  $('cinematic').classList.toggle('victory',!!(active&&finale>0))
  $('cinematic').classList.toggle('detaching',active&&key==='detach')
  if(key!=='detach')snapPlayed=false
  document.body.classList.toggle('cinematic',active)
  if(active&&finale>0){
    const t=1-finale/finaleLength
    $('cinema-title').textContent=['Julen är räddad!','Christmas is saved!','Weihnachten ist gerettet!','Noël est sauvé !'][lang]
    $('cinema-caption').textContent=(t<.55?['Fem länder. En magisk natt.','Five destinations. One magical night.','Fünf Ziele. Eine magische Nacht.','Cinq destinations. Une nuit magique.']:['God jul från The Others Studio!','Merry Christmas from The Others Studio!','Frohe Weihnachten von The Others Studio!','Joyeux Noël de The Others Studio !'])[lang]
    $('cinema-speaker').textContent='The Others Christmas';$('cinema-goal').textContent='✦ '+fmt(run.score)+' ✦';$('cinema-controls').innerHTML='';$('cinema-skip').textContent=tr('Hoppa över');$('cinema-progress').style.width=t*100+'%';return
  }
  if(active){
    $('cinema-skip').textContent=tr('Hoppa över')
    $('cinema-progress').style.width=(1-intro)*100+'%'
    if(flashback){
      const {title,caption,voiceOffset}=parisFlashback(elapsed,lang)
      $('cinema-title').textContent=title
      $('cinema-caption').textContent=caption
      $('cinema-goal').textContent=''
      const keycap=touch&&!controller.active?'❄':'X'
      const hint='<span><kbd>'+keycap+'</kbd>'+tr('Skjut snöbollar')+'</span>'
      if(filmCache!==hint){$('cinema-controls').innerHTML=hint;filmCache=hint}
      if(voiceOffset>=0)briefVoice(caption,locales[lang],muted,sound,voiceOffset)
      return
    }
    if(key==='detach'){
      const snap=elapsed-1.65
      $('cinema-caption').textContent=snap>=0?['Draglinan brister!','The towline snaps!','Die Zugleine reißt!','La corde casse !'][lang]:''
      $('cinematic').style.setProperty('--snap',String(snap<0?0:Math.max(0,1-snap/.38)))
      if(snap>=0&&!snapPlayed){
        snapPlayed=true
        if(!hasAudio)sound.fx('detach')
      }
      return
    }
    // The inserts can extend the visuals, but may never stretch the speech.
    const voiceTime=Math.max(0,1-(elapsed-filmLeadIn(films,kind))/briefDuration(run,lang))
    const {title,caption,goal,controls,voiceOffset}=briefing(run,voiceTime,lang,touch)
    $('cinema-title').textContent=title;$('cinema-caption').textContent=caption
    $('cinema-speaker').textContent=tr('Stortomten')
    $('cinema-goal').textContent=goal
    const rendered=translateHTML(controller.active?briefControls(run,touch,true):controls)
    if(filmCache!==rendered){$('cinema-controls').innerHTML=rendered;filmCache=rendered}
    briefVoice(caption,locales[lang],muted,sound,voiceOffset)
  }
}
function skipFilm(){
  if(finale){finale=0;syncFilm();result();return}
  if(!intro)return
  const returning=!!flashback
  intro=0;flashback=null;stopBriefVoice();clearKeys();syncFilm()
  if(returning){releaseElfClip();updateHUD()}
  else wipe()
}
$('cinema-skip').onclick=skipFilm
for(const [id,kind] of [['jump','jump'],['spin','spin'],['flip','flip']]){
  $(id).onclick=()=>{if(state==='play'&&!paused&&!modal)requestTrick(run?.descent,kind)}
}
function popup(kind,html=''){
  selection.clear()
  if(kind==='score')scoreSheet=html
  if(kind==='paused'&&display.visible())html+=btn('screen',icon('full')+' Helskärm','link')
  modal=kind;$('dialog').innerHTML=translateHTML(html);$('dialog').scrollTop=0;ui()
}
function clearKeys(){
  cancelThrow();keys.clear();pad.x=pad.y=0;pad.id=null;$('pad').firstElementChild.style.transform=''
}
function home(){
  stopBriefVoice();intro=0;finale=0;flashback=null
  if(hunts&&run?.hunt)selected=normalStage
  serial++;state='menu';paused=false;clearKeys();sound.pause(true);popup('');wipe()
  releaseElfClip()
}
function showHelp(){
  popup('help','<h2>Så spelar du</h2>'+(controller.active?controlsGuide(null,false,true):'')+handbook.map(row=>'<p>'+row[lang]+'</p>').join('')+'<p>WASD · ↑ ↓ ← → &nbsp; X · Skjut &nbsp; Z · Broms &nbsp; N · Magi &nbsp; C · Sida &nbsp; J · Bjällra &nbsp; SKIFT · Turbo &nbsp; MELLANSLAG · Snabbkast</p><div class="row">'+btn('close','Tillbaka')+(onlyRally?'':btn('practice','Öva sortering'))+btn('start','Spela','main')+'</div>')
}
const melodies=['Deck the Halls','We Wish You a Merry Christmas','Stilla natt','Jingle Bells','Joy to the World']
function musicDialog(){
  popup('music','<div class="kicker">'+stages[selected][0]+'</div><h2>Banans musik</h2><p id="songtitle"></p><p id="songnote">Välj en ljudfil från din enhet. Den spelas på den här banan tills du laddar om sidan. Vind, bjällror och paketljud hörs fortfarande.</p><div class="row">'+btn('upload','Välj ljudfil','main')+(sound.custom[selected]?btn('reset','Återställ'):'')+'</div>'+btn('close','Tillbaka','link back'))
  text('songtitle',sound.songLabel(selected)||melodies[selected])
}
$('song').onclick=musicDialog
async function changeTrack(file){
  const n=selected
  text('songnote','Läser ljudfilen…')
  try{await sound.setCustom(n,file);if(n===selected&&modal==='music')musicDialog()}
  catch(e){if(n===selected&&modal==='music')text('songnote',e.message)}
}
$('track').onchange=e=>{const f=e.target.files[0];if(f)changeTrack(f);e.target.value=''}
function selectUI(){
  text('city',stages[selected][0]);text('info',stages[selected][1])
  $('route').innerHTML=stages.map((s,i)=>'<button data-idx="'+i+'" title="'+s[0]+'" aria-label="'+s[0]+'" class="'+(i===selected?'current':'')+'">'+(i+1)+'</button>').join('')
  const b=best[selected]
  text('best',b?'Rekord  '+fmt(b.score)+'   ·   '+'★'.repeat(b.stars)+'☆'.repeat(3-b.stars)+(medalsEnabled?'  ·  '+tr('Medaljer')+' '+seals(selected)+'/5':''):stages[selected][3]+' s  ·  '+(selected===4?12:10)+'/15 · '+(selected===4?4:3)+'/5 ★')
}
const timeoutFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function load(n,play,solo=false){
  stopBriefVoice();filmCache='';intro=0;finale=0;finaleBurst=-1;skippedMeet=null;flashback=null;const job=++serial
  const hunt=hunts&&n==='hunt'
  if(hunt){if(!run?.hunt)normalStage=selected;n=1}
  selected=(n+5)%5;clearKeys();paused=false
  if(play){sound.start(selected);sound.mute(muted);display.start()}else sound.pause(true)
  state='busy';popup('busy','<div class="kicker">✦ &nbsp; The Others Christmas &nbsp; ✦</div><h2>'+(solo?'Pulkabacken':stages[selected][0])+'</h2><p>'+(solo?'Letar efter renarna…':'Spänner för renarna…')+'</p>')
  releaseElfClip()
  await timeoutFrame();await timeoutFrame()
  try{
    if(!view)view=new View($('stage'))
    if(job!==serial)return
    run=new Run(selected,events)
    if(medalsEnabled)run.dye=trailColors()
    if(!solo)initExpress(run)
    if(hunt)initHunt(run)
    else if(play&&!solo){
      initWorkshop(run);initRevenge(run);initRival(run);initWishes(run)
    }
    if(solo){run.detach(true);if(films.detach)afterBreakaway(run.descent)}
    await view.load(run)
    if(job!==serial)return
    if(hunt)huntShell(view,run)
    state=play?'play':'picker'
    intro=play?1:0;briefMode=briefKind(run);oldPhase='';travelTime=0;grid=-1;parcelFlight=null;samples=0;mean=17
    $('hud').className=hunt?'hunt':'';hidden('fire',run.road===true);doneKey=guideText='';text('guide','');text('feedback','');text('place',stages[selected][0]);text('callout','')
    $('stops').innerHTML=(run.list||run.tasks).map(a=>'<i class="'+a.type+'" style="left:'+a.s/end*100+'%"></i>').join('')
    selectUI();popup('');ui()
    view.requested=play&&run.mode==='fly'&&!intro ? keys.has('KeyR')?2:view.chase : 0
    view.draw(run,clock,0,!play,intro)
    if(play)updateHUD()
    if(solo&&!films.detach)sound.fx('detach')
    last=performance.now()
    if(!hunt||!films.hunt)wipe()
  }catch(e){console.error(e);state='menu';sound.pause(true);popup('failed','<h2>Kunde inte starta</h2><p>Öppna spelet i en webbläsare med WebGL 2 och maskinvaruacceleration.</p><p id="issue"></p>'+btn('home','Tillbaka'));text('issue',e.message)}
}
function pause(value=true){
  if(state!=='play'||run.mode==='end')return
  clearKeys();if(value)stopBriefVoice();paused=value;sound.pause(value);last=performance.now()
  if(hunts&&value&&run.hunt)return popup('paused','<div class="kicker">Nissejakten</div><h2>Paus</h2><p>'+fmt(run.score)+' · '+run.hunt.saved+' / '+huntGoal+'</p>'+controlsGuide(run,touch,controller.active)+'<div class="row">'+btn('resume','Fortsätt','main')+btn('pursue','Börja om')+'</div>'+btn('home','Huvudmeny','link back'))
  if(value&&run.solo)popup('paused','<div class="kicker">Pulkabacken</div><h2>Paus</h2><p>'+fmt(run.descent.score)+' poäng</p>'+controlsGuide(run,touch,controller.active)+'<div class="row">'+btn('resume',icon('play')+' Fortsätt','main')+btn('slope','Börja om')+'</div>'+btn('home','Huvudmeny','link back'))
  else if(value)popup('paused','<div class="kicker">'+stages[selected][0]+'</div><h2>Paus</h2><p>'+fmt(run.score)+' poäng &nbsp; · &nbsp; '+(run.delivered+run.extraHits)+' / 15 · '+run.delivered+' / 5 ★</p>'+controlsGuide(run,touch,controller.active)+'<div class="row">'+btn('resume',icon('play')+' Fortsätt','main')+btn('start','Börja om')+'</div>'+btn('home','Huvudmeny','link back'))
  else{popup('');grid=-1;if(run.mode==='sort')sortUI()}
}
function practice(index=0){
  clearKeys();state='practice';paused=false;grid=-1;parcelFlight=null
  selected=index
  run=new Run(index,events);run.cur=1;run.clock=performance.now()/1000
  run.buildPost()
  sound.start(index);sound.mute(muted);display.start()
  sortUI()
}
function exercise(dt){
  if(run.mode!=='sort')return
  sound.update(0,1,0,0)
  processParcel(dt)
  if(!parcelFlight)run.update(dt,{})
  if(run.mode==='sort'){sortUI();return}
  sound.pause(true)
  popup('tryagain','<div class="kicker">Julposten &nbsp; · &nbsp; '+stages[selected][0]+'</div><h2>'+run.correct+' av 3 rätt</h2><p>'+fmt(run.score)+' poäng &nbsp; · &nbsp; '+(run.correct>=2?'Taket är klart!':'Du behöver två rätt för att klara ett tak.')+'</p><div class="row">'+btn('repeat','Öva igen')+(selected<4?btn('harder','Svårare'):'')+btn('start','Spela banan','main')+'</div>'+btn('home','Huvudmeny','link back'))
}
function processParcel(dt){
  if(!parcelFlight)return
  parcelFlight.left-=dt
  if(parcelFlight.left<=0){
    const {slot}=parcelFlight;parcelFlight=null;run.choose(slot)
  }
}
function sortUI(){
  if(run.mode!=='sort')return
  if(grid!==run.sorted){
    grid=run.sorted
    popup('sort',stockingsUI(run.post,run.sorted,{remaining:run.sortTime,total:run.sortBudget,practice:state==='practice',receipts:run.receipts,feedback:parcelFlight?.slot??null,hint:run.hintUsed&&hintRound===grid,canHint:!run.hintUsed}))
  }
  $('sorttime').firstElementChild.style.width=clamp(run.sortTime/run.sortBudget)*100+'%'
  text('remain',run.sortTime.toFixed(1).replace('.',',')+' s')
  $('remain').classList.toggle('urgent',run.sortTime<=4)
}
let hintRound=-1
function hint(){
  if(parcelFlight||modal!=='sort'||paused||!run.hint())return
  hintRound=grid;grid=-1;sortUI()
}
function sendParcel(slot){
  if(parcelFlight||modal!=='sort'||paused||run.mode!=='sort'||!Number.isInteger(slot)||slot<0||slot>=run.puzzle.choices.length)return
  parcelFlight={slot,left:.46}
  grid=-1;sortUI()
}
const hearts=g=>'♥'.repeat(g.hp)+'♡'.repeat(g.max-g.hp)
function garage(note=''){
  const g=readGarage(),end=state==='play'
  const cards=wares.filter(([k])=>k!=='post'||!onlyRally).map(([k,name,price,hint])=>{
    const owned=k==='repair'?g.hp===g.max:g.gear[k]
    const lock=owned||price>g.coins
    return '<button data-action="buy-'+k+'" '+(lock?'disabled':'')+'><strong>'+name+'</strong><span>'+hint+'</span><b>'+(owned?(k==='repair'?'Fullt lagad':'✓ Monterad'):'✦ '+price)+'</b></button>'
  }).join('')
  popup('garage','<div class="kicker">'+hearts(g)+' &nbsp; · &nbsp; ✦ '+g.coins+' mynt</div><h2>Tomtens verkstad</h2><p aria-live="polite">'+(note||'Varje leverans ger två mynt. En seger ger fem till.')+'</p><div class="workbench">'+cards+'</div>'+(medalsEnabled?trailShop(lang):'')+'<div class="row">'+btn('return',end?'Resultat':'Tillbaka')+(end?run.won&&!onlyRally&&selected<4?btn('advance','Nästa bana','main'):btn('start','Spela igen','main'):'')+'</div>')
}
const onlyRally=false
function returnFromShop(){
  if(state==='play'){const g=readGarage();popup('score',scoreSheet.replace(/([♥♡]+) &nbsp; Verkstad &nbsp; ✦ [0-9]+/,hearts(g)+' &nbsp; Verkstad &nbsp; ✦ '+g.coins))}
  else popup('')
}
let scoreSheet=''
function replay(){
  const g=readGarage()
  const miss=run.list.some(o=>o.ok===false),gold=run.won&&run.delivered+run.extraHits===15
  const previous=run.previousBest
  const bestDelta=previous!=null?' · '+(run.score>previous?'+':'')+fmt(run.score-previous):''
  const clean=run.lastHit<0
  const awards=[gold,run.ringsHit===run.rings.length,run.reached&&clean,run.rival.won,run.letters===5]
  const labels=['15/15','Alla ringar','Ingen skada','Fånga nissen','Alla brev']
  const card=medalsEnabled?earn(storage,selected,awards):null
  const next=labels[card?card.next:awards.indexOf(false)]||'Rekord'
  const unlock=medalsEnabled?rewardLabel(card,lang):''
  const extra='<p>'+tr('Rekord')+' '+fmt(Math.max(previous??run.score,run.score))+bestDelta+' · '+tr('Medaljer')+' '+awards.map(x=>x?'★':'☆').join('')+(unlock?'<br><strong>'+unlock+'</strong>':'')+'<br>'+tr('Nytt mål')+' · '+tr(next)+'</p>'
  const bank=extra+'<p>✉ '+run.letters+'/5 brev · '+run.illuminated+'/5 kvarter · ✦ +'+run.earned+' mynt'+(run.freeRepair?'<br>Nödlagning till två liv utan kostnad':'')+'</p>'+btn('shop',hearts(g)+' &nbsp; Verkstad &nbsp; ✦ '+g.coins)

  const hint=miss?'Fånga missade klappar på nästa försök. Varje klapp ger 3 s.':gold?'Fånga en guldklapp nästa gång för 3 s extra!':''
  return bank+(hint?'<p>'+hint+'</p>':'')+'<div class="row">'+btn('start',miss?'Rädda klapparna':'Spela igen',run.won&&!run.road?'':'main')
}
function result(){
  releaseElfClip()
  sound.pause(true);clearKeys()
  if(hunts&&run.hunt)return popup('score',huntResult(run,storage,btn,fmt))
  if(run.solo){
    const r=run.slopeResult,record=storage.get('hillBest',-1)
    if(r.points>record)storage.set('hillBest',r.points)
    return popup('score','<div class="kicker">Pulkabacken &nbsp; · &nbsp; '+r.time.toFixed(1).replace('.',',')+' s</div><h2>'+fmt(r.points)+' poäng</h2><div class="tally"><div>Stjärnor<b>'+r.stars+'/10</b></div><div>Landningar<b>'+r.clean+'/'+r.jumps+'</b></div><div>Krockar<b>'+r.hits+'</b></div><div>Trick<b>'+r.tricks+' · +'+fmt(r.trickPoints)+'</b></div></div><p>'+(r.points===1200?'Full pott!':r.points>record?'Nytt rekord!':'Rekord '+fmt(record)+' poäng')+'</p><div class="row">'+btn('slope','Åk igen','main')+btn('start','Flyg i Norden')+'</div>'+btn('home','Huvudmeny','link back'))
  }
  const b=best[selected],better=!b||run.score>b.score
  run.previousBest=b?.score
  if(better||run.stars>(b?.stars??0)){
    best[selected]={score:Math.max(run.score,b?.score??-Infinity),stars:Math.max(run.stars,b?.stars??0)};storage.set('stages41',best)
  }
  let title=run.broken?'Släden gick sönder':run.won?'God jul!':run.reached?'För få leveranser':'Tiden är ute'
  if(run.won&&best.filter(b=>b?.stars).length===5)title='Julen är räddad!'
  const line=run.won?'Tidsbonus +'+run.timeBonus+' poäng'+(better?' · Nytt rekord!':''):'Klappar '+(run.delivered+run.extraHits)+'/'+run.quota+' · Huvudstopp '+run.delivered+'/'+run.required
  const stats=(label,x)=>'<div>'+label+'<b>'+x+'</b></div>'
  popup('score','<div class="kicker">'+stages[selected][0]+' &nbsp; · &nbsp; Bana '+(selected+1)+'</div><h2>'+title+'</h2><div id="sparkstars">'+[1,2,3].map(i=>'<span style="opacity:'+(run.stars>=i?1:.18)+'">'+icon('star')+'</span>').join('')+'</div><div class="tally">'+stats('Poäng',fmt(run.score))+stats('Klappar',(run.delivered+run.extraHits)+'/15')+stats('Huvudstopp',run.delivered+'/5')+(run.road?stats('Krockar',run.avenue.crashes):stats('Träffar',run.combat.hits))+stats('Genvägar',run.forks.filter(f=>f.good).length+'/3')+(selected===0?stats('Troll',run.pins+'/12'):'')+'</div><p>'+line+'<br>Missade ringar '+run.ringsMissed+' · Tidsavdrag '+2*run.ringsMissed+' s</p>'+replay()+(run.won?btn('advance',(selected===4?'Välj bana':'Nästa bana')+icon('forward'),'main'):btn('choose','Välj bana'))+'</div>'+btn('home','Huvudmeny','link back'))
}
function mute(change=true){
  if(change)muted=!muted
  storage.set('mute',muted);sound.mute(muted);if(muted)stopBriefVoice();else if(change&&sound.ctx&&!sound.paused)sound.fx('chime')
  $('sound').innerHTML=icon(muted?'silent':'vol');$('sound').setAttribute('aria-pressed',String(muted))
}
function full(){return display.toggle()}
$('sound').onclick=()=>mute();$('fullscreen').onclick=full;$('halt').onclick=()=>pause()
$('downhill').onclick=()=>load(0,true,true)
$('start').onclick=()=>load(selected,true);$('choose').onclick=()=>load(selected,false);$('travel').onclick=()=>load(selected,true)
$('learn').onclick=showHelp;$('prev').onclick=()=>load(selected-1,false);$('next').onclick=()=>load(selected+1,false)
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  b.blur()
  if(b.hasAttribute('data-menu'))return home()
  if(b.dataset.idx)return load(+b.dataset.idx,false)
  const act=b.dataset.action
  if(!act)return
  if(act==='screen')return full()
  if(act==='language')return popup('language',languageMenu(locales[lang],btn))
  if(act.startsWith('language-')&&modal==='language'){
    const code=act.slice(9)
    if(locales.includes(code)){selectLanguage(code);popup('language',languageMenu(code,btn))}
    return
  }
  if(hunts&&act==='hunt')return popup('hunt',huntBrief(fmt(storage.get('elfBest',0)),btn,touch))
  if(hunts&&act==='pursue')return load('hunt',true)
  if(medalsEnabled&&act.startsWith('trail-')&&modal==='garage'){
    if(selectTrail(storage,Number(act.slice(6)))){
      const top=$('dialog').scrollTop
      sound.fx('chime')
      garage();$('dialog').scrollTop=top
    }
    return
  }
  if(act==='shop')return garage()
  if(act==='return')return returnFromShop()
  if(act.startsWith('buy-')&&modal==='garage'){
    const k=act.slice(4)
    if(buy(k)){
      sound.fx('repair')
      const w=wares.find(o=>o[0]===k)
      garage(k==='repair'?'Släden har fått ett liv till.':w[1]+' monterad!')
    }
    return
  }
  if(act.startsWith('pick')){sendParcel(+act.slice(-1));return}
  const actions={slope:()=>load(0,true,true),practice:()=>practice(selected),repeat:()=>practice(selected),harder:()=>practice(selected+1),hint,upload:()=>$('track').click(),reset:()=>changeTrack(null),resume:()=>pause(false),home,start:()=>load(selected,true),close:()=>popup(''),choose:()=>load(selected,false),advance:()=>selected<4?load(selected+1,true):load(0,false)}
  actions[act]?.()
})
function steer(e){
  const el=$('pad'),rect=el.getBoundingClientRect()
  let x=2*(e.clientX-rect.x)/rect.width-1,y=2*(e.clientY-rect.y)/rect.height-1
  const len=Math.max(1,Math.hypot(x,y));x/=len;y/=len
  const dead=a=>Math.sign(a)*clamp((Math.abs(a)-.13)/.72)
  pad.x=dead(x);pad.y=dead(-y)
  el.firstElementChild.style.transform='translate('+x*80+'%,'+y*80+'%)'
}
function hold(el,start,end){
  let active=null
  el.onpointerdown=e=>{
    if(active!==null||paused||modal)return
    active=e.pointerId
    try{el.setPointerCapture(active)}catch{}
    start(e)
  }
  const release=e=>{if(active!==null&&(e.type==='blur'||e.pointerId===active)){active=null;end()}}
  for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,release,true)
  el.onlostpointercapture=release
}
hold($('pad'),e=>{pad.id=e.pointerId;steer(e)},()=>{pad.id=null;pad.x=pad.y=0;$('pad').firstElementChild.style.transform=''})
window.addEventListener('pointermove',e=>{if(pad.id===e.pointerId)steer(e)})
for(const [id,code] of [['fire','KeyX'],['slow','KeyB'],['fast','ShiftLeft']]){
  hold($(id),()=>keys.add(code),()=>keys.delete(code))
}
function cancelThrow(){
  if(run)run.drag=null
  hidden('string',true)
}
function aimThrow(e){
  const m=run?.drag
  if(!m||m.id!==e.pointerId)return
  const dx=e.clientX-m.x,dy=e.clientY-m.y
  m.side=clamp(dx/m.k,-1,1);m.power=clamp(-dy/m.k)
  m.dist=Math.hypot(dx,dy)
  if(m.dist>6)m.manual=true
  if(!m.manual)return
  const l=$('string'),r=$('stage').getBoundingClientRect()
  hidden('string',false)
  l.style.left=m.x-r.left+'px';l.style.top=m.y-r.top+'px'
  l.style.width=m.dist+'px';l.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
}
for(const el of [$('stage'),$('act')]){
  el.onpointerdown=e=>{
    if(state!=='play'||paused||modal||run.drag||e.button>0)return
    if(intro){skipFilm();return}
    if(reunionKey(run.descent)){syncReunion(true);return}
    if(!run.chimney){if(el===$('act'))run.press();return}
    const k=Math.max(94,Math.min(innerHeight*.28,innerWidth*.31,200))
    run.drag={id:e.pointerId,x:e.clientX,y:e.clientY,k,held:0,side:0,power:0}
    try{el.setPointerCapture(e.pointerId)}catch{}
  }
  el.onlostpointercapture=e=>{if(run?.drag?.id===e.pointerId)cancelThrow()}
}
window.addEventListener('pointermove',aimThrow)
window.addEventListener('pointerup',e=>{
  const m=run?.drag
  if(!m||m.id!==e.pointerId)return
  aimThrow(e);cancelThrow()
  if(!paused&&!modal&&run.chimney){
    if(m.manual)run.bank?.throw(m)||run.throwParcel(m.side,m.power)
    else run.press()
  }
},true)
window.addEventListener('pointercancel',e=>{if(run?.drag?.id===e.pointerId)cancelThrow()},true)
const down=(...codes)=>Number(codes.some(c=>keys.has(c)))
flightInput=()=>({steer:pad.x||controller.steer||down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),lift:pad.y||controller.lift||down('ArrowUp','KeyW')-down('ArrowDown','KeyS'),shoot:controller.shoot||down('KeyX'),boost:controller.boost||down('ShiftLeft','ShiftRight'),brake:controller.brake||down('KeyZ','KeyB','ControlLeft','ControlRight')})
function back(){
  if(modal==='garage')return returnFromShop()
  if(state==='practice')return home()
  if(['help','music','hunt','language','failed'].includes(modal))popup('')
  else if(state==='picker'||modal==='score')home()
  else if(state==='play')pause(!paused)
}
function releaseController(){
  if(run?.drag?.id==='gamepad')cancelThrow()
  controller.reset();selection.clear()
}
window.addEventListener('pointerdown',releaseController,true)
function pollController(now){
  if(document.hidden||document.hasFocus?.()===false)return
  const c=controller
  if(c.poll(now,navigator)==='lost'){
    releaseController()
    if(state==='play'&&!paused&&!finale)pause()
    return
  }
  if(!c.active||state==='busy')return
  if(c.hit(8))mute()
  const confirm=c.hit(0),start=c.hit(9)
  if(finale){if(confirm||start)skipFilm();return}
  if(start&&state==='play'&&(!modal||paused||modal==='sort'))return pause(!paused)
  if(c.hit(1)&&(modal||state==='picker'))return back()
  if(modal||state==='menu'){
    if(modal==='sort'&&c.hit(3))return hint()
    const selector=modal==='sort'?'#dialog button[data-action^="pick"]':modal?'#dialog button':'#menu button,#shop,#sound'
    const options=Array.from(document.querySelectorAll(selector)).filter(b=>!b.disabled&&b.getClientRects().length)
    selection.choose(options,c.nav,confirm||start)
    return
  }
  if(state==='picker'){
    if(confirm||start)return load(selected,true)
    if(c.nav)load(selected+c.nav,false)
    return
  }
  if(state!=='play'||paused||!run)return
  if(intro){if(confirm)skipFilm();return}
  if(reunionKey(run.descent)){if(confirm)syncReunion(true);return}
  if(run.descent){
    if(confirm)requestTrick(run.descent,'jump')
    if(c.hit(2))requestTrick(run.descent,'spin')
    if(c.hit(3))requestTrick(run.descent,'flip')
    return
  }
  if(c.hit(4))$('cam').onclick()
  if(c.hit(11))run.ringBell()
  if(c.hit(3))run.surfNow()
  aimParcel(run,c)
  if(confirm&&!run.drag)run.press()
}
window.addEventListener('keydown',e=>{
  const c=e.code
  if(e.metaKey||e.altKey||e.ctrlKey&&!c.startsWith('Control'))return
  releaseController()
  if(e.target.closest?.('button')&&(c==='Enter'||c==='Space')&&(state!=='play'||modal||paused))return
  if(c.startsWith('Arrow')||c==='Space')e.preventDefault()
  if(e.repeat)return
  if(modal==='garage'){if(c==='Escape')returnFromShop();return}
  if(c==='KeyM')return mute()
  if(c==='KeyF'&&display.visible())return full()
  if(finale){if(['Escape','Space','Enter'].includes(c))skipFilm();return}
  if(c==='Escape'||c==='KeyP')return back()
  if(modal==='music'||modal==='busy')return
  if(modal==='sort'&&!paused){if(c==='KeyH')hint();else if(/^(Digit|Numpad)[1-4]$/.test(c))sendParcel(+c.at(-1)-1);return}
  if(c==='Enter'){
    if(hunts&&(modal==='hunt'||modal==='score'&&run.hunt))return load('hunt',true)
    if(state==='practice')return practice(selected)
    if(paused)return pause(false)
    if(modal==='score'&&run.solo)return load(0,true,true)
    if(modal==='score'&&run.won)return selected<4?load(selected+1,true):load(0,false)
    if(state==='menu'||state==='picker'||modal==='score')return load(selected,true)
  }
  if(state==='picker'&&c.startsWith('Arrow'))return load(selected+(['ArrowLeft','ArrowUp'].includes(c)?-1:1),false)
  if(state!=='play'||paused||modal)return
  if(intro){if(c==='Space'||c==='Enter')skipFilm();return}
  if(reunionKey(run.descent)){if(c==='Space'||c==='Enter')syncReunion(true);return}
  const trick=trickKey(run?.descent,c)
  if(trick){requestTrick(run.descent,trick);return}
  if(c==='KeyN'){run.surfNow();return}
  if(c==='KeyJ'){run.ringBell();return}
  if(c==='KeyC')return $('cam').onclick()
  keys.add(c)
  if(c==='Space'&&!run.drag)run.press()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function resizeGame(){visual.resize();view?.resize()}
window.addEventListener('resize',resizeGame)
window.visualViewport?.addEventListener('resize',resizeGame)
window.addEventListener('blur',()=>{releaseController();clearKeys();if(state==='play'&&!paused)pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&state==='play')pause()
  if(finale>0)syncFilm()
  if(state==='practice'&&run.mode==='sort')sound.pause(document.hidden)
})
let doneKey='',guideText=''
function setGuide(guide,help){
  const key=guide+'\0'+help
  if(guideText===key)return
  guideText=key
  const el=$('guide')
  el.textContent=tr(guide)
  if(help){
    const sub=document.createElement('small')
    sub.textContent=tr(help);el.append(sub)
  }
}
function rideHUD(q){
  const scene=q.phase==='meet'||q.phase==='done'
  const first=q.phase==='fall'||q.phase==='push'
  const hud=$('hud')
  const classes='riding'+(scene?' meeting':first?' falling':q.stop?' stopping':'')
  if(hud.className!==classes)hud.className=classes
  text('slow','Broms');text('place','Pulkabacken');text('score',fmt(q.score))
  text('speed',Math.round(q.speed*3.6));text('alt',Math.max(0,Math.ceil(640-q.s)))
  text('starCount','★  '+q.gates.filter(g=>g.taken).length+' / '+q.gates.length)
  text('seconds',q.time.toFixed(1).replace('.',',')+' s')
  $('timer').classList.remove('urgent')
  const pct=(q.s/640*100)+'%';$('pilot').style.left=pct;$('bar').style.width=pct
  const next=q.gates.find(g=>!g.taken&&!g.missed)
  let guide='',help=''
  if(q.phase==='push'){guide=['Ta fart!','Push off!','Abstoßen!','Prends ton élan !'][lang];help='Hitta renarna i dalen'}
  else if(first){guide=run.solo?'Fritt fall!':'Släden har lossnat!';help=run.solo?'Samla stjärnorna på väg ner':'Hitta renarna i dalen'}
  else if(q.stop){guide='Där är renarna!'}
  else if(next){
    const side=next.x-q.x
    guide=(side< -2?'‹‹  ':'')+'★  '+Math.ceil(next.s-q.s)+' m'+(side>2?'  ››':'')
    if(q.s<92)help=controller.active?'L · RT Turbo · LT Broms':touch?'Dra åt sidan för att svänga':'A D Styr   ·   Z Broms   ·   SHIFT Turbo'
    else if(q.air)help='Följ lutningen när du landar'
  }
  if(q.surge>0&&!q.stop)help='✦ +22 km/h · '+q.surge.toFixed(1)+' s'
  if(q.phase==='ride'&&!q.stop){
    if(q.trick)guide=q.trick.kind==='flip'?'Backflip':q.trick.turns===2?'720°':'360°'
    if(q.air||q.s<140)help=controller.active?'A Hopp · X ↻ 360° · X X ↻ 720° · Y ⤾ Backflip':touch?'Hopp · Snurr ×2 · Backflip':'SPACE Hopp · A ↻ 360° · A A ↻ 720° · S ⤾ Backflip'
  }
  setGuide(guide,help)
  hidden('marker',true);hidden('surf',true);hidden('lock',true);hidden('rush',true);hidden('weapon',true)
}
function updateHUD(){
  hidden('cam',!!run.descent||intro>0)
  text('cam',view.chase?'Bakom':'Sida')
  if(run.descent)return rideHUD(run.descent)
  if($('hud').classList.contains('riding'))$('hud').className=''
  const p=run.p,a=run.task,aim=run.aim
  text('score',fmt(run.score));text('speed',Math.round(p.speed*3.6));text('alt',Math.round(p.y))
  text('health',hearts(run))
  $('health').classList.toggle('low',run.hp<=1)
  const sec=Math.ceil(run.time)
  text('seconds',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'))
  $('timer').classList.toggle('urgent',sec<16)
  const key=run.list.map(o=>o.ok===null?'_':+o.ok).join('')
  if(hunts&&run.hunt){
    const {saved,combo}=run.hunt
    if(doneKey!==saved+'-'+combo){
      doneKey=saved+'-'+combo
      $('done').innerHTML=icon('gift')+' '+saved+'/'+huntGoal+' · ◎ '+combo
    }
  }else if(doneKey!==key){doneKey=key;$('done').innerHTML=icon('gift')+' '+(run.delivered+run.extraHits)+'/15 · ★ '+run.delivered+'/5'}
  const percent=clamp(p.s/end)*100+'%'
  $('pilot').style.left=percent;$('bar').style.width=percent;$('charge').style.width=run.energy*100+'%'
  const d=a?a.s-p.s:end-p.s
  let guide='',help='',call='',lit=false
  const act=controller.active?'A':touch?'Tryck':'Mellanslag'
  const ground=!selected&&p.s<135,land=a?.type==='land'
  const region=run.road?'Manhattan':!selected?(p.s<890?'Rovaniemi':p.s<1540?'Norska fjällen':'Svenska Lappland'):stages[selected][0]
  const rallyStreet=!!run.road&&p.s<1200
  hidden('fire',rallyStreet);text('place',region);$('hud').classList.toggle('road',rallyStreet)
  if(intro>0){guide=stages[selected][0];help=controller.active?'A · Hoppa över':touch?'Tryck på hoppa över':'Mellanslag för att hoppa över'}
  else if(run.mode==='crash'){
    guide=p.s<34?'Isras!':p.s<110?'Lyftbjällran är trasig!':'Kraschlandning'
    help=p.s<110?'Håll i dig!':'Gör dig redo att styra'
  }
  else if(run.road&&run.mode==='fly'){
    guide=(a?'Julport':'Mål')+'  ·  '+Math.ceil(d)+' m'
    help=rallyStreet?run.avenue.warning||'Bromsa i svängen för att sladda':'Styr höjden och sikta genom ringen'
    if(p.s>=1200&&p.s<1300)guide='Vi lyfter!'
    if(aim&&d<125){lit=aim.ready;call=lit?(controller.active?'A · Kasta nu!':touch?'Kasta nu!':'Kasta  ·  Mellanslag'):Math.abs(aim.dy)>=5?(aim.dy>0?'↑ Stig':'↓ Dyk'):Math.abs(aim.dx)>=4?(aim.dx<0?'← Vänster':'Höger →'):'Gör dig redo'}
  }
  else if(run.mode==='land'){guide='Landar på taket';help='Sortera tre paket på '+run.sortBudget.toLocaleString('sv-SE')+' sekunder'}
  else if(run.mode==='lift')guide='Mot nästa stopp'
  else if(run.shot)guide='Paket på väg'
  else if(ground&&run.trolls.some(o=>o.thrower&&!o.thrown&&o.windup>0||o.ball)){guide='Snöboll!';help='Väj åt sidan och sväng tillbaka'}
  else if(ground&&p.s<106){guide='Trollbowling  ·  '+run.pins+'/12';help='Kör på trollen och skapa kedjeträffar'}
  else if(ground){guide='Följ norrskenspilarna';help=controller.active?'L · RT Turbo · LT Broms':touch?'Styr med tummen och samla guldringar':'A D Styr   ·   SHIFT Turbo   ·   Släden lyfter automatiskt'}
  else if(!a){guide='Mot mål  ·  '+Math.ceil(d)+' m';help='Flyg så fort du kan!'}
  else if(run.mode==='fly'){
    guide=(land?'Landa på taket':'Pricka skorstenen')+'  ·  '+Math.ceil(d)+' m'
    if(d>130)help=p.s<270&&controller.active?'L ↕ · LT Broms':p.s<270&&!touch?'W S Stig och dyk   ·   Z Broms':run.storm>.46?'Håll kursen i sidvinden':land?'Flyg lågt över den turkosa cirkeln':'Släpp i farten när siktet blir grönt'
    else if(aim){
      const offset=land?aim.dx:a.x-p.x
      if(aim.ready){const what=land?'Landa':'Släpp';call=touch&&!controller.active?what+' nu!':what+'  ·  '+act;lit=true}
      else if(land&&aim.high<.25)call='↑  Stig till takhöjd'
      else if(land&&aim.high>11.7)call='↓  Flyg lägre'
      else if(land&&d<15)call='För sent'
      else if(Math.abs(offset)>(land?6:4.5))call=offset<0?'←  Styr vänster':'Styr höger  →'
      else if(!land&&aim.lag<-(selected===0?.39:selected===1?.35:.31))call='För sent'
      else if(!land&&Math.abs(aim.dx)>4.5)call='Räta upp släden'
      else call=land?'Förbered landning':'Gör dig redo'
      help=land?'Två av tre paket krävs på taket':'Sikta med den streckade linjen'
    }
  }
  hidden('surf',intro>0)
  $('surf').disabled=!run.ticket
  text('surf',run.shield?'✦ '+Math.ceil(run.shield)+' s':run.ticket?run.canSurf?'✦ Surfa':'✦ Sköld':'Magi '+run.chain+'/3')
  const c=run.combat, flying=!intro&&run.mode==='fly'
  const canAdjust=flying&&!run.surf&&!run.shot&&p.air>0&&(run.road?p.s>1320:selected!==0||p.s>175)
  const coconut=run.monkeys.some(m=>m.nut||m.windup&&!m.done)&&d>140
  if(run.surf){guide='Norrskenssurf';help='Väj för hindren  ·  Bromsa för att lämna'}
  else if(coconut)help='Kokosnöt på väg! Byt höjd eller sväng'
  else{
    if(run.ticket&&d>145&&flying&&!run.canSurf)help='Norrskenssurf efter nästa stopp'
    // Match Run.crossRings at the reindeer's chest, before the next delivery.
    if(canAdjust&&!call){
      const ring=run.rings.find(o=>!o.checked&&o.s>p.s+4)
      if(ring&&ring.s-p.s<Math.min(d,150)){
        const dy=ring.y-(p.y+1.55)
        if(Math.abs(dy)>2.5)help=(dy>0?'↑ Stig ':'↓ Dyk ')+Math.round(Math.abs(dy))+' m  ·  Guldring'
      }
    }
  }
  let parcel
  const f=flying&&forkHint(run)
  if(run.predator&&run.predator.d>1&&run.predator.d<80&&flying){guide='Piraya!';help=run.predator.lock?'Väj nu!':'Se skuggan i vattnet'}
  else if(f){guide=f.guide;help=f.help}
  else if(flying&&run.traffic.warning){help=run.traffic.warning;guide='Väj!'}
  else if(flying&&run.rival?.hint)help=run.rival.hint
  else if(flying&&d>110&&c.threat)help=c.jam?'Väj! Snöbollskastaren kyls':touch?'Skjut eller väj!':'X  ·  Skjut eller väj!'
  else if(flying&&d>130&&c.lock)help=touch?'Snöboll  ·  Kort salva':'X  ·  Skjut en kort salva'
  else if(flying&&!call&&!coconut&&!run.surf&&!run.shot&&!run.avenue?.warning&&run.revenge?.hint){
    parcel=run.revenge.target
    help=run.revenge.hint
  }
  if(flying&&a&&!run.shot&&d>6&&!run.predator&&!f&&!run.traffic.warning&&!run.rival?.hint&&!ground){
    // Leave the steering hint visible while introducing each letter.
    if(d>235&&d<349)guide='✉ '+a.wish
    else if(d<145&&!run.avenue?.warning)help='✉ '+a.wish
  }
  if(flying&&!a&&p.s>2020&&!f&&!run.traffic.warning)guide='✦ '+run.illuminated+'/5 kvarter  ·  '+Math.max(0,Math.ceil(d))+' m'
  hidden('lock',true)
  if(flying&&!run.traffic.warning&&c.lock&&!(view.orbit&&view.blend>.35)){
    const o=c.lock,q=view.project(o.x,o.y,o.s),lock=$('lock')
    if(q.visible){hidden('lock',false);lock.style.left=q.x*100+'%';lock.style.top=q.y*100+'%';lock.style.color=c.jam?'#ff8b76':o.hard?'#ffda5e':'#8cffe8'}
  }
  hidden('rush',!flying||run.boost<.12)
  $('rush').style.opacity=run.boost*.76
  const power=Math.max(c.rush,run.kick)
  text('slow',run.slide>=.68?'Släpp!':run.slide>0?'Sladd':'Broms')
  text('power',power>0?'TURBO '+power.toFixed(1)+' s':(controller.active?'RT · ':touch?'':'SKIFT · ')+'TURBO')
  hidden('weapon',!flying||ground||rallyStreet)
  text('weapon',c.jam?'Kyls  '+c.jam.toFixed(1)+' s':touch?'':run.gear?.cannon?'X · SNÖKANON':'X · SNÖBOLL')
  if(rallyStreet)text('slow',run.slide>=.68?'Släpp!':'Sladda')
  text('ammo',c.jam?'Kyls':run.gear?.cannon?'Kanon':'Skjut')
  $('fire').classList.toggle('locked',!!c.lock&&!c.jam)
  $('heat').style.width=c.heat*100+'%'
  const dest=run.target,roof=dest?.type==='land',target=dest?.mail||dest
  const distance=target?.s-p.s,box=run.chimney,m=run.drag
  if(!m)hidden('string',true)
  if(!roof){call='';lit=false}
  if(flying&&run.airmail){guide='Paket på väg';call='';lit=false}
  else if(flying&&box){
    const q=run.trajectory
    lit=q.ready
    if(!f&&!run.traffic.warning&&!run.predator&&!run.avenue?.warning) {
      guide=(dest.sideHouse?'':'★ ')+tr('Pricka skorstenen')+' · '+Math.ceil(distance)+' m'
      help=controller.active?'RB + höger spak · Släpp RB':touch?'Dra uppåt och åt sidan':'Klicka och dra uppåt'
    }
    if(m?.manual){
      $('string').style.color=q.bank?'#ffdb62':lit?'#79ffdf':'#ffce65'
      call=q.bank?'Takstuds! Släpp nu!':lit?'Släpp nu!':Math.abs(q.hit.s-box.s)>7?q.hit.s<box.s?'Dra längre':'Dra kortare':q.hit.x<box.x?'Höger →':'← Vänster'
    }else call=lit?(controller.active?'A · Kasta nu!':touch?'Kasta nu!':'Kasta  ·  Mellanslag'):touch?'Svep ↗':'Kasta på grönt'
  }
  if(hunts&&run.hunt){
    if(c.lock&&c.lock.obj!==run.rival){
      $('lock').style.color='#ffe296'
      $('fire').classList.remove('locked')
    }
    text('place','Nissejakten')
    setGuide(...huntGuide(run,touch))
    return
  }
  setGuide(guide,help)
  text('callout',call);$('callout').classList.toggle('on',lit)
  $('act').classList.toggle('ready',lit)
  text('act',intro?'Hoppa över':roof?'Landa':'Kasta')
  hidden('marker',true)
  if(!(view.orbit===2&&view.blend>.35)&&flying&&!run.shot&&!run.airmail&&(parcel||target&&distance<=225&&distance>8)){
    if(box)parcel=null
    const q=parcel?view.project(parcel.x,parcel.y,parcel.s):view.project(target.x,target.h+(roof?3.7:5.2),target.s)
    if(q.visible){
      hidden('marker',false);const marker=$('marker');marker.style.left=q.x*100+'%';marker.style.top=q.y*100+'%'
      marker.style.color=!parcel&&(lit||roof)?'#70ffdc':'#ffe284'
      marker.firstElementChild.textContent=parcel?tr('FÅNGA'):(dest.sideHouse?'':'★ ')+tr(roof?'TAK':'SKORSTEN')
    }
  }
}
function step(now){
  pollController(now)
  const raw=Math.max(0,(now-last)/1000);last=now
  const dt=Math.min(.09,raw)
  if(state==='menu'){visual.update(now,dt);return}
  if(state==='practice'){visual.update(now,dt);if(!document.hidden)exercise(dt);return}
  if(state==='busy'||paused||!run)return
  if(finale>0){
    if(document.hidden)return
    finale=Math.max(0,finale-dt);clock+=dt
    const t=1-finale/finaleLength,beat=Math.floor(t*13)
    if(beat!==finaleBurst){finaleBurst=beat;const a=beat*2.39996;view.burst(run.p.x+Math.sin(a)*16,run.p.y+7+beat%3*3,-run.p.s-10-Math.cos(a)*14,[0xffd350,0x71ffdd,0xff658c,0x91c5ff][beat%4],110);if(beat%3===0)sound.fx('chime')}
    if(finale>0){view.draw(run,clock,dt,false,0,t);syncFilm()}else{syncFilm();result()}return
  }
  if(run.mode==='end')return
  // The cut uses the media clock. Freeze the race, including its chase camera.
  if(flashback){advanceFlashback(raw);return}
  clock+=dt
  const play=state==='play'
  if(play){
    if(intro>0){intro=Math.max(0,intro-dt/filmSeconds());syncFilm();if(!intro)stopBriefVoice()}
    else{
      const input=flightInput();travelTime+=dt
      let left=dt*(run.drag&&(run.drag.held+=dt)<1.6?.34:1)
      if(parcelFlight){
        left=0;processParcel(dt)
      }
      while(left>0){
        const h=Math.min(left,1/120),before=run.p.s;run.update(h,input);left-=h
        if(run.mode==='end'||(run.descent&&briefMode!=='slope'))break
        if(run.i===1&&!run.hunt&&before<900&&run.p.s>=900)elfClip=prepareCut(films.hunt)
        if(beginFlashback())return
      }
      if(run.mode==='sort'){sortUI()}else if(modal==='sort'){popup('');grid=-1;parcelFlight=null}
      if(oldPhase!==run.mode){if(oldPhase)clearKeys();oldPhase=run.mode}
      const kind=briefKind(run)
      if(kind!==briefMode){briefMode=kind;clearKeys();if(kind==='slope'){if(films.detach)afterBreakaway(run.descent);intro=1;syncFilm()}}
      if(run.descent||showMeet)syncReunion()
    }
    if(run.descent){
      const q=run.descent
      sound.update(q.speed,q.air,.13,q.boost,q)
    }else sound.update(run.mode==='sort'?0:run.p.speed,run.p.air,run.storm,run.boost,run.p)
  }
  view.requested=play&&run.mode==='fly'&&!intro ? keys.has('KeyR')?2:view.chase : 0
  view.draw(run,clock,dt,!play,intro)
  if(play){
    updateHUD()
    if(run.mode==='end'){
      if(run.won&&!run.hunt&&!run.solo&&stages.every((_,i)=>i===selected||best[i]?.stars)){finale=finaleLength;finaleBurst=-1;clearKeys();stopBriefVoice();syncFilm();return}
      result();return
    }
  }
  if(raw<.6)mean=mean*.94+raw*60
  if(++samples>(touch?45:125)){
    samples=0
    if(mean>28&&view.quality>.62){view.quality*=.83;view.resize()}
  }
}
function animate(now){step(now);requestAnimationFrame(animate)}
mute(false);ui();requestAnimationFrame(animate)
