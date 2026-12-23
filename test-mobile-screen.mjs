import assert from 'node:assert/strict'
import {gameScreen} from './src/fullscreen.js'
import {mediaSession} from './src/mobile-audio.js'
import {tr,setLanguage} from './src/i18n.js'

function device({touch=true,old=false,blocked=false,standalone=false,deny=false,unsupported=false}={}){
  const events={},calls=[],help=[]
  const nav={userAgent:touch?'Android':'Macintosh',maxTouchPoints:touch?5:0,standalone,userActivation:{isActive:true}}
  const prefix=old?'webkit':''
  const root={},doc={documentElement:root,addEventListener:(k,fn)=>events[k]=fn}
  const change=v=>{doc[prefix+(old?'FullscreenElement':'fullscreenElement')]=v;events[prefix+'fullscreenchange']()}
  if(!unsupported){
    doc[old?'webkitFullscreenEnabled':'fullscreenEnabled']=!blocked
    root[old?'webkitRequestFullscreen':'requestFullscreen']=function(o){
      assert.equal(this,root);calls.push(o)
      if(deny)return Promise.reject(new Error('not permitted'))
      change(root)
    }
    doc[old?'webkitExitFullscreen':'exitFullscreen']=()=>change(null)
  }
  const screen=gameScreen(doc,nav,q=>({matches:touch&&q==='(pointer: coarse)'}),v=>help.push(v),()=>{})
  return {screen,nav,help,calls,change}
}
for(const old of [true,false]){
  const {screen,calls,change}=device({old})
  const starting=screen.start()
  assert.equal(calls.length,1,'must run synchronously in tap')
  if(!old)assert.deepEqual(calls[0],{navigationUI:'hide'})
  await starting;assert(screen.active());await screen.start()
  change(null);await screen.start();assert.equal(calls.length,1)
  await screen.toggle();assert(screen.active());await screen.toggle();assert(!screen.active())
}
for(const options of [{blocked:true},{deny:true},{unsupported:true}]){
  const {screen,calls,help}=device(options)
  await screen.start();assert(!screen.active());assert.equal(help.length,0)
  assert(screen.visible());await screen.toggle();assert.deepEqual(help,[true])
}
const app=device({standalone:true});await app.screen.start();assert(!app.screen.visible());assert(!app.calls.length)
const pc=device({touch:false});await pc.screen.start();assert(!pc.calls.length);await pc.screen.toggle();assert(pc.screen.active())
const pad=device();pad.nav.userActivation.isActive=false;await pad.screen.start();assert(!pad.calls.length)
pad.nav.userActivation.isActive=true;await pad.screen.start();assert(pad.screen.active())
for(const type of ['auto','play-and-record','ambient']){
  const n={maxTouchPoints:5,audioSession:{type}}
  const audio=mediaSession(n)
  audio(true);assert.equal(n.audioSession.type,type==='auto'?'playback':type)
  audio(false);assert.equal(n.audioSession.type,type)
}
for(const nav of [undefined,{}, {get audioSession(){throw Error('disabled')}}])mediaSession(nav)(true)
for(const lang of ['sv','en','de','fr']){
  setLanguage(lang)
  const hint=tr('Öppna i Safari. Välj Dela → Lägg till på hemskärmen. Aktivera Öppna som webbapp om valet visas. Starta spelet från ikonen.')
  assert(hint.includes('Safari')&&hint.includes('→'))
  if(lang!=='sv')assert(!hint.includes('hemskärmen'))
}
console.log('PASS mobile launch, native and WebKit exit, opt-out, blocked/installed/desktop, audio sessions and help in four languages')
