export function makeMenu(){
  const cv=document.getElementById('flakes'),ctx=cv.getContext('2d')
  let w,h
  function resize(){w=cv.width=innerWidth;h=cv.height=innerHeight}
  resize()
  const snow=Array.from({length:Math.min(190,w*.11)},()=>({x:Math.random(),y:Math.random(),r:Math.random()**3*2.7+.55,phase:Math.random()*6.28}))
  return {resize,update(ms,dt){
    ctx.clearRect(0,0,w,h)
    for(const f of snow){
      f.y=(f.y+dt*(6+f.r*11)/h)%1
      f.x=(f.x+dt*(14+Math.cos(ms*.0007+f.phase)*11)/w)%1
      ctx.fillStyle='rgba(233,250,255,'+(.3+.23*Math.sin(ms*.0017+f.phase))+')'
      ctx.beginPath();ctx.arc(w*f.x,h*f.y,f.r,0,Math.PI*2);ctx.fill()
    }
  }}
}
