// Adapted from Felix Yang's Tailfin (MIT), src/simulation/attitude-axis.ts
// blob 67437e88d4413fdbdae32d700aba2c30b636b6dd. See assets/tailfin-LICENSE.txt.
// The team supplies its own target angle. Keep the angular momentum in
// the replay state, integrating the rate-limited servo on the same SI clock.
export function attitude(state,axis,velocity,target,h,rate,acceleration,lag,gain){
  const before=state[velocity]||0
  const desired=Math.min(rate,Math.max(-rate,(target-state[axis])*gain))
  const maxChange=h*acceleration
  const change=(desired-before)*(-Math.expm1(-h/lag))
  const after=before+Math.max(-maxChange,Math.min(maxChange,change))
  state[axis]+=h*(before+after)*.5
  state[velocity]=after
}
