// Transport the lead deer's heading down two 3.54 m spans. Each span is
// split into four travel cells. Their state lives on the player so a save,
// replay or fresh team is independent of the frame rate and of other runs.
// Tension reaches the runners faster than a deer reaches a hoofprint.
const {min,max,sin,cos,exp}=Math
export function followTraces(p,h,street=false){
  const v=p.speed
  const travel=min(.186,max(.106,3.54/(v*.79+2)))
  const w=1-exp(-4*h/(travel+1.9*h))
  const k=1-exp(-h/(street?.075:.088))
  const strength=min(1,v/5)
  const cue=p.lead*strength
  const target=(street?.685:.775)*cue
  const turn=(p.frontAngle||0)+k*(target-(p.frontAngle||0))
  const lerp=(a,b)=>(a||0)+(b-(a||0))*w
  const a=lerp(p.trace1,turn),b=lerp(p.trace2,a),c=lerp(p.trace3,b)
  const mid=lerp(p.midTrack,c)
  const d=lerp(p.trace4,mid),e=lerp(p.trace5,d),f=lerp(p.trace6,e)
  const rear=lerp(p.rearTrack,f)
  p.trace1=a;p.trace2=b;p.trace3=c;p.midTrack=mid
  p.trace4=d;p.trace5=e;p.trace6=f;p.rearTrack=rear
  p.frontAngle=turn
  // The inside pair cut the corner. On a counter-steer, limit the bend at
  // each breast strap to leave space for the next pair and their antlers.
  const bend=(ahead,trail)=>max(ahead-.94,min(ahead+.94,trail))
  p.midAngle=bend(turn,mid*.765)
  p.rearAngle=bend(p.midAngle,rear*.53)
}
export function clearTraces(p){
  p.trace1=p.trace2=p.trace3=p.midTrack=p.trace4=p.trace5=p.trace6=p.rearTrack=0
}
// Calculate the position of each rank in the sleigh's local coordinates.
// The loaded tow spans retain their length as the hitch articulates.
export function hitchPose(dst,yaw,front,mid,rear){
  const a=rear+yaw,b=mid+yaw,c=front+yaw
  dst.rx=2.74*sin(a);dst.rz=-1.34-2.74*cos(a)
  dst.mx=dst.rx+3.54*sin(b);dst.mz=dst.rz-3.54*cos(b)
  dst.fx=dst.mx+3.54*sin(c);dst.fz=dst.mz-3.54*cos(c)
  return dst
}
