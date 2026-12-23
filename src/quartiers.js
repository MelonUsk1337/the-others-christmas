// Neighbourhood landmarks join the district batches, so they share the
// existing light, fog, shadows, culling and draw calls on mobile.
export function quartiers(index,start,{box,light,pole,beam,dot,orb,glow,shadow},length,edge){
  const red=0xce2140,cream=0xffefbb,ink=0x203147,gold=0xffae41,teal=0x16f7ef
  const side=Math.abs(Math.round(start/length))%2?-1:1
  const pi=Math.PI
  for(let n=0;n<3;n++){
    const z=-start-(n+.5)*length/3
    if(index===1){
      // Alternating Christmas book stalls, flower carts and striped cafés.
      const a=n===1?-side:side,x=a*(edge+1.6),c=[0x087260,red,0x34678b][n]
      shadow(x,z,6,12)
      box(x,1.42,z,3.8,2.84,8.5,0x572a38)
      light(x-1.92*a,1.74,z,.09,1.58,8,cream)
      box(x-2*a,1,z,.8,.21,8.4,c)
      box(x,2.98,z,4.25,.25,8.94,c)
      for(let i=0;i<17;i++){
        const w=z+i*.5-4
        beam(x-1.65*a,3,w,x-3.18*a,2.46,w,.51,i%2?c:cream)
        dot(x-a*3.23,2.15,w,.088,gold)
        const height=.18+(i*7%5)*.064
        box(x-a*2.15,1.09+height*.5,w,.27,height,.34,[red,c,gold,ink][i%4])
      }
      for(const b of [-1,1]){
        pole(x-a*2,1.92,z+b*4,.09,2,ink)
        const t=x-2.95*a,u=z+b*6.6
        pole(t,.5,u,.075,1,ink);pole(t,1,u,.85,.1,cream)
        for(const d of [-1,1]){
          pole(t,.32,u+d*1.1,.38,.63,c)
          box(t,.92,u+d*1.4,.69,.72,.14,c)
        }
        dot(t,1.22,u,.16,gold)
      }
      // A brass street clock with a starburst dial and hanging holly.
      const q=z+14
      pole(x,4,q,.16,8,ink)
      orb(x,8,q,1.78,1.78,.44,ink)
      for(let i=0;i<12;i++){
        const v=i*pi/6,dx=Math.sin(v),dy=Math.cos(v)
        dot(x+dx*1.44,8+dy*1.44,q+.35,.11,gold)
        beam(x+dx*1.78,8+dy*1.78,q,x+dx*2.12,8+dy*2.12,q,.075,cream,true)
      }
      beam(x,8,q+.48,x-.74,8.43,q+.48,.13,cream,true)
      beam(x,8,q+.48,x+.41,9.12,q+.48,.09,cream,true)
      glow(x,8,q+.6,4,gold)
    }else if(index===2){
      // Paper lanterns on a bowed cable above the arcade, ramen counters
      // and backlit gateways along the left side opposite the elevated rail.
      const x=-edge-1.35,c=n===1?teal:0xff4376
      for(const a of [-1,1]){
        const v=z+a*6
        pole(x,5.3,v,.37,10.6,red)
        pole(x,1,v,.5,2,ink)
        light(x+.38,6.1,v,.052,6.9,.13,c)
        beam(x,9.9,v,x,11.1,v+a*3,.32,ink)
        dot(x,11.2,v+a*3,.23,c)
      }
      box(x,8.56,z,.69,.48,15.2,red)
      box(x,10.2,z,1.46,.75,17.4,ink)
      light(x+.75,10.27,z,.087,.11,17.45,c)
      box(x,9.5,z,.86,2.2,2.4,red)
      for(let j=0;j<3;j++)light(x+.49,9.95-.4*j,z,.11,.13,1.2+.22*j,cream)
      for(let i=-5;i<=5;i++){
        const v=z+i,h=6.3+i*i*.053,k=i%2?gold:c
        beam(x,h,v,x,h+(2*i+1)*.053,v+1,.067,ink)
        pole(x,h-.84,v,.36,1.13,k,true)
        for(const b of [-1,1])pole(x,h-.84+b*.57,v,.3,.11,ink)
        if(i%3===0)glow(x+.35,h-.84,v,2.6,k)
      }
      const q=z-18
      box(x,1.5,q,4,3,10,ink)
      light(x+2.01,1.75,q,.05,1.31,9.64,gold)
      box(x+2.21,1,q,.76,.14,10,red)
      for(let j=0;j<7;j++){
        const v=q+1.4*j-4.2
        box(x+2.2,2.74,v,.26,1.17,1.33,j%2?red:0x313758)
        pole(x+3,.33,v,.081,.66,ink)
        pole(x+3,.69,v,.4,.12,red)
        light(x+2.37,2.78,v,.04,.57,.091,cream)
      }
      light(x+2.31,3.42,q,.16,.12,10.4,teal)
      box(x,3.28,q,4.71,.23,10.5,ink)
    }
  }
}
