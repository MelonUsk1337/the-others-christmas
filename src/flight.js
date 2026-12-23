import {followTraces} from './traces.js'
import {attitude} from './attitude.js'
/* Flight model for the sleigh team. SI units, forward is +s (world z = -s).
 * Rotations are for a THREE 'YXZ' rig facing -Z:
 *   pitch > 0 nose up, yaw < 0 nose right, bank < 0 right side down.
 * p.air is take-off progress: 0 on the snow, 1 in free flight.
 * No hidden state and no allocations, so p can be saved, copied or replayed. */
const { abs, min, max, sin, asin, atan2, exp, sqrt, ceil } = Math;

const STEP = 1 / 120;       // longest internal step
const CEILING = 33, SIDE = 22, TRACK = 7.5;
const CLIMB = 14;           // automatic take-off height
const TOP = 52, SLOW = 13;  // full boost, full brake
const GALLOP = 39;          // full boost while still on snow
const NOSE = 13, TAIL = 2.1, HALF = 1.1; // team extent from origin
const DRIFT = .34;          // share of the side wind that carries the team

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const num = (v, d) => typeof v === "boolean" ? +v : Number.isFinite(v) ? v : d;
const toward = (v, goal, most) => v + clamp(goal - v, -most, most);
const PUSH = 28;           // m/s2 available to get back inside a moved limit
// Fastest speed that can still stop at the limit from `gap` metres outside.
const rescue = gap => sqrt(2 * PUSH * gap);

/* Keep a velocity inside what the distance to each limit allows. It brakes
 * exponentially towards a limit and never crosses one that stands still. If
 * the limit itself jumps past us we are carried out fast, but not teleported. */
function contain(pos, v, lo, hi, k, h) {
  if (pos < lo) { const r = rescue(lo - pos); return toward(v, clamp(v, r, max(r, 9)), PUSH * h); }
  if (pos > hi) { const r = rescue(pos - hi); return toward(v, clamp(v, -max(r, 9), -r), PUSH * h); }
  return toward(v, clamp(v, k * (lo - pos), k * (hi - pos)), PUSH * h);
}

function step(p, h, steer, lift, boost, brake, wind, ground, floor, cruise, rising) {
  // Take-off progress, paced by distance so the climb angle looks alike.
  const rate = ground ? -.8 : clamp(p.speed / 158, .098, .312);
  const air0 = p.air;
  p.air = clamp(air0 + rate * h, 0, 1);
  const a = (air0 + p.air) / 2, free = ease(a);

  // Trail braking unloads the runners. While sliding the brake can
  // shorten the turn without killing the forward momentum.
  const trail=free*brake*clamp((abs(steer)-.14)*2.8,0,1)*clamp((p.speed-15)/5,0,1)
  const drift=p.drift=mix(num(p.drift,0),trail,1-exp(-h*(trail?9:4.7)))
  brake*=1-.76*drift
  // Forward: the traces tighten first on snow, then the team pulls hard.
  // Boost tops out at a wild gallop there and opens up fully once airborne.
  const goal = mix(mix(cruise, mix(GALLOP, TOP, free), boost), SLOW, brake);
  const pull = mix(min(5.8 + 4 * boost, 1.6 + 1.1 * p.speed), 8 + 14 * boost, free);
  // Gravity exchanges height for forward speed. A shallow pull-out coasts,
  // but climbing also increases drag, especially at turbo speeds.
  const slope = clamp(p.vy / max(p.speed, 16), -.7, .7)*free;
  const response = goal<p.speed && free>.9 && brake<.1 && p.vy<=.2 ? .35 : 1+.9*boost+1.4*brake;
  // Runners displace loose powder. Ploughing resistance increases with
  // yaw and immersion and falls as the runners plane over shallower snow.
  const powder = ground ? 1 - ease(clamp((p.s-28)/106,0,1)) : 0;
  const depthDrag = powder*(.67 + .055*abs(p.vx) + .038*p.speed)*min(1,p.speed/2);
  const thrust = clamp(response * (goal - p.speed), -8 - 13 * brake, pull)
    - (slope<0 ? 15 : 19+.004*p.speed*p.speed) * slope - depthDrag - free*.004*p.vx*p.vx;
  const speed0 = p.speed;
  p.speed = clamp(speed0 + thrust * h, min(speed0,9), max(60,min(speed0,82)));
  const ds = (speed0 + p.speed) / 2 * h;

  // Sideways: sliding runners on snow, quick but weighty in the air.
  const reach = mix(min(9, .45 * p.speed), min(18, 4 + .36 * p.speed), free);
  const gust = wind * DRIFT * mix(.2, 1, free) * min(1, p.speed / 8);
  // Coasting sheds lateral speed slowly. Counter-steering bites faster
  // than releasing the reins and the body swings past the direction of travel.
  const grip = mix(3.2, 2.45 + 1.65*abs(steer), free) + powder*.78;
  const side = p.sideLimit ?? mix(TRACK, SIDE, free);
  const vx0 = p.vx;
  // The driver cues the lead deer. The command reaches the wheel pair
  // through the two breast straps before it can load the runners.
  const gate = clamp((side - Math.sign(steer)*p.x)/4.2,0,1)
  const lag = mix(.056,.038,free) * (1.13-.19*boost)
  const k=1-exp(-h/lag)
  p.lead = mix(num(p.lead,0),steer*gate,k)
  p.middle = mix(num(p.middle,0),p.lead,k)
  p.wheel = mix(num(p.wheel,0),p.middle,k)
  const load=p.wheel
  const cut = (vx0-gust)*load<0
  const sideForce=(load*reach*(1+.37*drift)+gust-vx0)*grip*(1-.33*drift)*(cut&&p.quickGrip?1.38:1)
  const accel=cut?(p.quickGrip?50:36)-10*drift:32
  let vx = vx0 + clamp(sideForce,-accel,accel) * h;
  vx = contain(p.x, vx, -side, side, 2.5, h);
  const inX = abs(p.x) <= side;
  p.x += (vx0 + vx) / 2 * h;
  if (inX) p.x = clamp(p.x, -side, side);
  p.x = clamp(p.x, -SIDE, SIDE);
  p.vx = vx;
  const ax = (vx - vx0) / h;

  followTraces(p,h)
  // Up and down. The take-off profile integrates to exactly CLIMB metres;
  // with the key released vy decays to zero and the height is held.
  const climb = ground
    ? -min(6, 1.6 * max(0, p.y - floor))
    : CLIMB * (p.air - air0) / h * 30 * a * a * (1 - a) * (1 - a)
      + lift * min(17, .50 * p.speed) * free;
  const vy0 = p.vy;
  let vy = vy0 + clamp((climb - vy0) * 5.4, -42, 42) * h;
  // Meet the oncoming roof ramp with its own vertical velocity, giving
  // the team time to arrest a dive. Bound dv even against the moving floor.
  const avoidance = rising + 2.6 * (floor - p.y);
  const ceiling = 2.6 * (CEILING - p.y);
  vy = toward(vy0,clamp(vy,avoidance,ceiling),42*h);
  if(p.y<floor && rising===0)vy=toward(vy0,clamp(max(vy,rescue(floor-p.y)),0,15),PUSH*h);
  const above = p.y >= floor;
  p.y += (vy0 + vy) / 2 * h;
  if (above) p.y = max(p.y, floor);
  p.y = min(p.y, CEILING);
  p.vy = vy;
  p.s += ds;

  // Damped sprung body, isolated from the reins and the hoof contacts.
  function spring(key,target,w){
    const rate=key+'Rate',x=p[key]||0,u=p[rate]||0
    p[rate]=u+h*(w*w*(target-x)-1.44*w*u)
    p[key]=x+h*p[rate]
  }
  spring('sag',free*clamp(-.004*(vy-vy0)/h,-.095,.072)+powder*.014*(1+sin(p.s*1.52)),16)
  spring('sway',clamp(.0031*ax+.002*gust,-.085,.085)*(.23+.77*free),11)
  spring('nod',clamp(.0029*thrust,-.058,.048)*(.3+.7*free),13)
  // Attitude. Lean leads the turn, the nose follows the airflow, so a side
  // wind makes the team crab into it instead of just sliding.
  const v = max(p.speed, 8), slip = p.vx - gust;
  const bank = -clamp(.027 * slip + .009 * ax, -.62, .62) * free;
  const pitch = clamp(.8 * atan2(p.vy, v) + .2 * atan2(climb, v) + .005 * thrust * free, -.36, .36);
  const yaw = -clamp(mix(1.15,.66,free)*atan2(slip,v)+free*(.15+.46*drift)*load,-.82,.82);
  // Three independent acceleration-limited axes give a brief follow-through.
  attitude(p,'bank','bankRate',bank,h,2.50,19,.058,8.5);
  attitude(p,'pitch','pitchRate',pitch,h,1.43,12,.061,7.2);
  attitude(p,'yaw','yawRate',yaw,h,2.38,16,.059,8.6);

  // The whole 13 m team has to clear the floor, not only the runners.
  const turn = 4 * h, clear = max(0, p.y - floor);
  const lean = asin(min(1, .5 * clear / HALF));
  p.bank = toward(p.bank, clamp(p.bank, -lean, lean), turn);
  const room = max(0, clear - HALF * abs(sin(p.bank)));
  p.pitch = toward(p.pitch, clamp(p.pitch, -asin(min(1, room / NOSE)), asin(min(1, room / TAIL))), turn);
}

/** Advance p by dt seconds. Mutates and returns p. */
export function fly(p, input, dt) {
  dt = min(num(dt, 0), .25);
  if (!(dt > 0)) return p;
  const steer = clamp(num(input.steer, 0), -1, 1);
  const lift = clamp(num(input.lift, 0), -1, 1);
  const boost = clamp(num(input.boost, 0), 0, 1);
  const brake = clamp(num(input.brake, 0), 0, 1);
  const wind = clamp(num(input.wind, 0), -30, 30);
  const floor = clamp(num(input.floor, 0), 0, CEILING);
  const rising = clamp(num(input.rising,0),0,17);
  const cruise = clamp(num(input.cruise, 28), 28, 32);
  const n = max(1, ceil(dt / STEP - 1e-6)), h = dt / n;
  for (let i = 0; i < n; i++)
    step(p, h, steer, lift, boost, brake, wind, !!input.ground, floor, cruise,rising);
  return p;
}
