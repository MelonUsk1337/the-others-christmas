// Standard Gamepad API layout. Keep a single owner until disconnect or a
// keyboard/pointer event, so an idle second controller cannot steer the sleigh.
function axis(value){
  if(!Number.isFinite(value)||Math.abs(value)<=.16)return 0
  return Math.sign(value)*Math.min(1,(Math.abs(value)-.16)/.84)
}
function standard(p){return p&&p.connected!==false&&p.mapping==='standard'}
function pressed(p){return p.buttons.some(b=>b.pressed||b.value>.5)||p.axes.some(v=>Math.abs(v)>.35)}

export function createController(){
  let owner=null,previous=0,direction=0,repeat=0,blocked=false
  const c={active:false,steer:0,lift:0,shoot:0,boost:0,brake:0,nav:0,aimX:0,aimY:0,
    held:0,edges:0,hit(i){return !!(c.edges&(1<<i))},
    reset(){
      if(c.active)blocked=true
      owner=null;previous=direction=0;c.active=false
      c.steer=c.lift=c.shoot=c.boost=c.brake=c.nav=c.aimX=c.aimY=c.held=c.edges=0
    },
    poll(now,source){
      let pads
      try{pads=source?.getGamepads?.()}catch{/* A parent frame can disallow gamepad access. */}
      let p=pads?.[owner]
      if(c.active&&!standard(p)){c.reset();blocked=false;return 'lost'}
      if(!c.active){
        if(!pads)return
        p=Array.prototype.find.call(pads,item=>standard(item)&&pressed(item))
        if(!p){blocked=false;return}
        if(blocked)return
        owner=p.index;c.active=true
      }
      let bits=0
      for(let i=0;i<16;i++)if(p.buttons[i]?.pressed||p.buttons[i]?.value>.5)bits|=1<<i
      c.held=bits;c.edges=bits&~previous;previous=bits
      const down=i=>(bits>>i)&1
      c.steer=down(15)-down(14)||axis(p.axes[0])
      c.lift=down(12)-down(13)||-axis(p.axes[1])||0
      c.aimX=axis(p.axes[2]);c.aimY=Math.max(0,-axis(p.axes[3]))
      c.shoot=down(2);c.boost=down(7);c.brake=down(1)||down(6)
      const d=Math.abs(c.steer)>Math.abs(c.lift)?c.steer:-c.lift
      const next=Math.abs(d)>.52?Math.sign(d):0
      c.nav=next&&(next!==direction||now>=repeat)?next:0
      if(c.nav)repeat=now+(direction===next?155:380)
      direction=next
    }
  }
  return c
}

// RB holds the trajectory open. Releasing it commits the last aimed shot,
// even when the player lets the spring-loaded right stick centre first.
export function aimParcel(run,c){
  if(run.drag&&run.drag.id!=='gamepad')return
  if(!run.chimney){if(run.drag)run.drag=null;return}
  if(c.hit(5))run.drag={id:'gamepad',held:0,side:0,power:0,manual:false}
  const m=run.drag
  if(!m)return
  if(!(c.held&(1<<5))){
    run.drag=null
    if(m.manual)run.bank?.throw(m)||run.throwParcel(m.side,m.power)
    else run.press()
  }else if(c.aimX||c.aimY){
    m.manual=true;m.side=c.aimX;m.power=c.aimY
  }
}

export function createSelection(){
  let current=null
  function clear(){
    if(current){current.style.outline='';current.style.outlineOffset='';current=null}
  }
  function choose(buttons,nav,confirm){
    if(!buttons.length){clear();return}
    let i=buttons.indexOf(current)
    if(i<0)i=Math.max(0,buttons.findIndex(b=>b.classList.contains('main')||b.classList.contains('chosen')))
    const b=buttons[(i+nav+buttons.length)%buttons.length]
    if(current!==b){
      clear();current=b;b.style.outline='3px solid #ffdc7f';b.style.outlineOffset='3px'
      b.scrollIntoView?.({block:'nearest',inline:'nearest'})
    }
    if(confirm)b.click()
  }
  return {clear,choose}
}
