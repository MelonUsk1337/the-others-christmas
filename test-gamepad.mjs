import assert from 'node:assert/strict'
import {aimParcel,createController,createSelection} from './src/gamepad.js'
import {controlsGuide,briefControls} from './src/controls.js'
import {setLanguage,translateHTML} from './src/i18n.js'
import {lobGuide,lob} from './src/lob.js'

const c=createController()
const pad={mapping:'standard',connected:true,index:1,buttons:Array.from({length:17},()=>({pressed:false})),axes:[.02,-.08,0,0]}
const source={getGamepads:()=>[null,pad]}
const tick=t=>c.poll(t,source)
c.poll(0,{})
c.poll(1,{getGamepads(){throw new Error('restricted')}})
tick(2)
assert(!c.active)
pad.mapping='';pad.buttons[0].pressed=true;tick(3)
assert(!c.active)
pad.mapping='standard';tick(4)
assert(c.active&&c.hit(0))
tick(5);assert(!c.hit(0))
assert.equal(c.steer,0);assert.equal(c.lift,0)
pad.axes=[.58,-1,0,0]
for(const i of [1,2,3,7,9])pad.buttons[i].pressed=true
tick(7)
assert(Math.abs(c.steer-.5)<1e-6&&c.lift===1)
assert(c.boost&&c.brake&&c.shoot&&c.hit(3)&&c.hit(9))
assert.equal(c.nav,-1)
tick(80);assert.equal(c.nav,0)
tick(400);assert.equal(c.nav,-1)
pad.axes.fill(0);pad.buttons.forEach(b=>b.pressed=false)
pad.buttons[15].pressed=true;pad.buttons[6].value=.95;tick(405)
assert(c.brake&&c.nav===1&&c.steer===1)
c.reset();tick(410);assert(!c.active&&!c.brake&&!c.steer)
pad.buttons[15].pressed=false;pad.buttons[6].value=0;tick(420)

let count=0
const run={p:{x:1,y:6,s:510,vx:3,speed:36},wind:1,chimney:{x:16,h:5,s:574},
 throwParcel(side,power){assert(lob(run,run.chimney,side,power).perfect);count++}}
const {side,power}=lobGuide(run,run.chimney)
const raw=x=>Math.sign(x)*(.16+.84*Math.abs(x))
pad.axes=[0,0,raw(side),-raw(power)]
pad.buttons[5].pressed=true;tick(430);aimParcel(run,c)
assert(run.drag.manual)
pad.axes.fill(0);tick(445);aimParcel(run,c)
assert.equal(count,0)
pad.buttons[5].pressed=false;tick(460);aimParcel(run,c);aimParcel(run,c)
assert.equal(count,1)
run.drag={id:5}
pad.buttons[5].pressed=true;tick(470);aimParcel(run,c)
assert.equal(run.drag.id,5)
pad.connected=false;assert.equal(tick(475),'lost')
assert(!c.active&&!c.held&&!c.hit(5))
assert.equal(tick(480),undefined)

let selected=-1
const menu=createSelection()
const buttons=[0,1,2].map(n=>({style:{},classList:{contains:()=>n===1},click:()=>{selected=n}}))
menu.choose(buttons,0,true);assert.equal(selected,1)
menu.choose(buttons,1,true);assert.equal(selected,2)
menu.choose(buttons,1,true);assert.equal(selected,0)
menu.clear();assert.equal(buttons[0].style.outline,'')
for(const [locale,heading] of [['sv','Handkontroll'],['en','Gamepad'],['de','Controller'],['fr','Manette']]){
 setLanguage(locale)
 const guide=translateHTML(controlsGuide({},false,true))
 assert(guide.includes(heading)&&guide.includes('RB')&&guide.includes('RT'))
 assert(translateHTML(briefControls({descent:{}},true,true)).includes('720°'))
 assert(!controlsGuide({},false).includes(heading))
}
console.log('PASS standard gamepad simulation, dead zone, triggers, navigation, disconnect, aimed throw, four languages')
