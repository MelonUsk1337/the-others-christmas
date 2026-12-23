// test.mjs  Oberoende granskning av spelmekanik och fysik (src/run.js + src/flight.js).
// Kör:  node test.mjs            (alla tester, reproducerbart, inga beroenden, inget nätverk)
//       node test.mjs -v         (mer detaljer per körning)
// Piloten är en simulerad människa: beslut i ~15 Hz, diskreta knappar (steer/lift -1|0|1,
// boost/brake av/på), reaktionstid med seedat brus. Ruttdata och sorteringslösningar hämtas ur spelets tillstånd.
import { Run, stages, end, smooth } from './src/run.js'
import { fly } from './src/flight.js'

const V = process.argv.includes('-v')
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const f1 = (v, n = 1) => Number(v).toFixed(n)
const pad = (s, n) => String(s).padEnd(n)
let fails = 0, warns = 0
const out = (tag, msg) => { if (tag === 'FEL') fails++; if (tag === 'VARN') warns++; console.log(`  [${pad(tag, 4)}] ${msg}`) }
const check = (ok, msg, tag = 'FEL') => out(ok ? 'OK' : tag, msg)
const head = t => console.log('\n' + t + '\n' + '-'.repeat(t.length))

// Husprofilen som run.js använder som golv (kopierad formel, bara för mätning).
function roofFloor(run, s) {
  let f = 0
  for (const b of run.tasks) {
    const d = b.s - s
    if (d < 145 && d > -47) {
      const t = clamp((145-d)/118,0,1)
      f = Math.max(f, (3.5 + (b.h + (b.type==='drop'?4.1:1) - 3.5) * t*t*t*(10 + t*(-15 + 6*t))) * smooth(-47,-8,d))
    }
  }
  return f
}

// ---------------------------------------------------------------- mänsklig pilot
function makePilot(opt, rnd) {
  const P = { hz: 15, react: .12, jit: .05, boost: true, brake: false, rings: true, dodge: true, lagPress: .22, sortErr: 0, ...opt }
  const m = { u: { steer: 0, lift: 0, boost: false, brake: false }, acc: 1, pressAt: Infinity, cool: 0, chooseAt: 0, boosting: false }
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15
  function decide(run) {
    const p = run.p, a = run.task, now = run.clock
    const u = { steer: 0, lift: 0, boost: 0, brake: 0 }
    if (run.mode === 'sort') {
      if (!m.chooseAt) m.chooseAt = now + .9 + rnd() * .4
      else if (now >= m.chooseAt) {
        let pick = run.puzzle.answer
        if (rnd() < P.sortErr) pick = (pick + 1) % run.puzzle.choices.length
        run.choose(pick); m.chooseAt = now + .55 + rnd() * .35
      }
      return u
    }
    m.chooseAt = 0
    if (run.mode !== 'fly') return u
    if(run.road){
      const road=run.avenue.cars.filter(c=>c.pass>p.s-4).sort((a,b)=>a.pass-b.pass)[0]
      const fork=run.forks.find(f=>!f.chosen&&f.s>p.s)
      const air=p.s>=1200
      const next=air&&run.rings.find(g=>!g.checked&&g.s>p.s+4&&g.s<run.goal().s)
      u.lift=clamp(((next?next.y-1.55:run.goal().y)-p.y-p.vy*.23)*.29,-1,1)
      u.shoot=air&&!!run.combat.lock&&run.combat.heat<.72
      const tx=air?(fork&&fork.s-p.s<130?fork.x:next?next.x:a?.x||0):a&&a.s-p.s<80?a.x:fork&&fork.s-p.s<77?fork.x:road?.gap||0
      const err=tx-p.x-p.vx*(air?.43:.22)
      u.steer=clamp(err*.33,-1,1)
      u.boost=!!P.boost&&!!run.energy&&Math.abs(err)<4
      if(run.aim?.ready&&run.aim.d<40&&m.pressAt===Infinity)m.pressAt=now+Math.max(0,P.react+gauss()*P.jit)
      return u
    }
    const g = run.goal(), d = g.s - p.s
    const ring = P.rings && run.rings.find(r => !r.checked && r.s > p.s + 5 && r.s < g.s - 60)
    let tx = g.x, ty = g.y, viaAim = false
    if (ring) { tx = ring.x; ty = ring.ground ? p.y : ring.y - 1.55 }
    const aim = run.aim
    if (!ring && aim && !aim.land && d < 140) viaAim = true
    // väj för snömoln/hinder som syns framför
    let dodging = false, near = false
    if (P.dodge) for (const o of run.hazards) {
      if (o.destroyed || o.hit) continue
      const ds = o.s - 4 - p.s
      if (ds < -6 || ds > 80) continue
      near = true
      const tt = Math.max(0, ds) / Math.max(p.speed, 10), T = now + tt
      const hx = o.bx + o.amp * Math.sin(T * 1.32 + o.phase) + gauss() * .6
      const hy = o.y + 2.2 * Math.sin(T * 1.1 + o.phase) - 1.6
      const bx = viaAim ? p.x + aim.dx : tx
      const mx = p.x + clamp(bx - p.x, -11 * tt, 11 * tt), my = p.y + clamp(ty - p.y, -8 * tt, 8 * tt)
      if (Math.hypot(mx - hx, my - hy) < 6.8) {
        const lo = roofFloor(run, o.s) + 1
        const c = [[hx + 7.2, my], [hx - 7.2, my], [mx, hy + 7.2], [mx, hy - 7.2]]
          .filter(q => Math.abs(q[0]) < 20 && q[1] > Math.max(lo, 4.5) && q[1] < 31)
          .map(q => ({ q, late: Math.max(0, Math.abs(q[0] - p.x) - 11 * tt - 1.5, Math.abs(q[1] - p.y) - 8 * tt - 1.5), cost: Math.hypot(q[0] - bx, q[1] - ty) }))
          .sort((A, B) => A.late - B.late || A.cost - B.cost)[0]
        if (c) { tx = c.q[0]; ty = c.q[1]; viaAim = false; dodging = true; if (c.late > 0) u.brake = 1 }
      }
    }
    if (P.dodge && run.fork && !run.fork.chosen && run.fork.src.checked) {tx=run.fork.x;viaAim=false}
    u.shoot=P.dodge && !!run.combat?.lock && run.combat.heat<.72
    if (viaAim) u.steer = Math.abs(aim.dx) > 1 ? Math.sign(aim.dx) : 0
    else { const e = tx - (p.x + p.vx * .32); u.steer = Math.abs(e) > .8 ? Math.sign(e) : 0 }
    const ey = ty - (p.y + p.vy * .3); u.lift = Math.abs(ey) > .7 ? Math.sign(ey) : 0
    // fart
    const busy = a && d < 170
    if (P.boost && !near && !busy && !u.brake) {
      if (run.energy > .35) m.boosting = true
      if (run.energy < .08) m.boosting = false
      u.boost = m.boosting ? 1 : 0
    } else m.boosting = false
    if (P.brake && a && a.type === 'land' && d < 115 && d > 12) u.brake = 1
    // släpp / landa när siktet visar klart
    if (aim && m.pressAt === Infinity && now > m.cool) {
      const go = aim.land ? aim.ready && (aim.perfect || aim.d < 45) : aim.ready && aim.lag < P.lagPress
      if (go) m.pressAt = now + Math.max(0, P.react + gauss() * P.jit)
    }
    return u
  }
  return {
    P, m,
    tick(run, dt) {
      if (m.pressAt <= run.clock) { run.press(); m.pressAt = Infinity; m.cool = run.clock + .4 }
      m.acc += dt
      if (m.acc >= 1 / P.hz - 1e-9) { m.acc = dt >= 1 / P.hz ? 0 : m.acc - 1 / P.hz; m.u = decide(run) }
      return m.u
    }
  }
}

function play(stage, { fps = 60, seed = 1, pilot = {}, maxClock = 600, hook, setup } = {}) {
  const ev = []
  const run = new Run(stage, e => ev.push({ ...e, t: run.clock, s: run.p.s, mode: run.mode }))
  setup?.(run)
  const pl = makePilot(pilot, rng(seed * 7919 + stage * 131 + 17))
  const dt = 1 / fps
  let flyTime = 0
  while (run.mode !== 'end' && run.clock < maxClock) {
    const u = pl.tick(run, dt), mode = run.mode, pre = hook && { ...run.p, mode, time: run.time }
    let left=dt
    while(left>1e-8&&run.mode!=='end'){
      const h=Math.min(left,1/120)
      if(run.mode==='fly')flyTime+=h
      run.update(h,u);left-=h
    }
    hook?.(run, pre, dt, u)
  }
  return { run, ev, flyTime, tasks: run.tasks.map(t => t.ok), msgs: ev.filter(e => e.name === 'miss').map(e => e.message) }
}

// Räkna om poängen från det spelet faktiskt meddelar spelaren.
function auditScore(r) {
  let sum = 0
  for (const e of r.ev) {
    if (e.name === 'rejoin' || e.name === 'bullseye') sum += +e.message.match(/\+(\d+)/)[1]
    else if (e.name === 'troll') sum += +e.message.match(/\+(\d+)/)[1]
    else if (e.name === 'ring') sum += 75
    else if (e.name === 'hit') sum -= 120
    else if (e.name === 'correct') sum += 150
    else if (e.name === 'wrong') sum -= 75
    else if (e.name === 'success') sum += +e.message.match(/\+(\d+)/)[1]
    else if (e.name === 'miss') sum -= +e.message.match(/−(\d+)/)[1]
  }
  return sum + (r.run.timeBonus || 0)
}

// ================================================================ 1. flight.js i extremlägen
head('1. flight.js: extremvärden, gränser, FPS-oberoende')
{
  const P0 = () => ({ x: 0, y: 15, s: 0, speed: 27, vx: 0, vy: 0, bank: 0, pitch: 0, yaw: 0, air: 1 })
  const fin = p => Object.values(p).every(Number.isFinite)
  // 1a skräpindata
  let p = P0(), ok = true
  for (const inp of [{}, { steer: NaN, lift: Infinity, boost: -5, brake: 'x', wind: 1e9, floor: -3, cruise: NaN }, { steer: 9, lift: -9, boost: 9, brake: 9, wind: -1e9, floor: 99, cruise: 0 }])
    for (const dt of [0, -1, NaN, Infinity, 1e-9, 1 / 240, .016, .1, .25, 5]) { fly(p, inp, dt); ok &&= fin(p) }
  check(ok, 'Skräpindata (NaN/Infinity/negativ dt/extrem vind) ger aldrig NaN i tillståndet')
  // 1b fuzz mot gränser
  const rnd = rng(42); p = P0(); let worst = { x: 0, yHi: 0, under: 0, sp: 0, bank: 0, pitch: 0 }, floor = 3.5
  for (let i = 0; i < 40000; i++) {
    if (i % 90 === 0) floor = 3.5 + rnd() * 3
    const inp = { steer: Math.round(rnd() * 2 - 1), lift: Math.round(rnd() * 2 - 1), boost: +(rnd() < .3), brake: +(rnd() < .2), wind: rnd() * 60 - 30, floor, cruise: 28 + rnd() * 4 }
    fly(p, inp, [1 / 120, 1 / 60, 1 / 30, .1, .25][i % 5])
    worst.x = Math.max(worst.x, Math.abs(p.x)); worst.yHi = Math.max(worst.yHi, p.y); worst.sp = Math.max(worst.sp, p.speed)
    worst.bank = Math.max(worst.bank, Math.abs(p.bank)); worst.pitch = Math.max(worst.pitch, Math.abs(p.pitch))
  }
  check(fin(p) && worst.x <= 22 + 1e-9 && worst.yHi <= 33 + 1e-9 && worst.sp <= 60, `Fuzz 40 000 bildrutor: |x| max ${f1(worst.x, 2)} (22), y max ${f1(worst.yHi, 2)} (33), fart max ${f1(worst.sp)} (60), bank ${f1(worst.bank, 2)}, pitch ${f1(worst.pitch, 2)}`)
  // 1c stilla golv får aldrig passeras
  p = P0(); let under = 0
  for (let i = 0; i < 6000; i++) { fly(p, { lift: -1, boost: +(i % 400 < 200), floor: 3.5 }, [.25, 1 / 30, 1 / 120][i % 3]); under = Math.max(under, 3.5 - p.y) }
  check(under <= 1e-9, `Full dykning mot stilla golv: aldrig under golvet (max ${under.toExponential(1)} m)`)
  // 1d samma styrning, olika FPS
  const script = t => ({ steer: t < 2 ? 1 : t < 4 ? -1 : t < 5 ? 0 : 1, lift: t < 1.5 ? 1 : t < 3 ? -1 : 0, boost: +(t >= 3 && t < 6), brake: +(t >= 7), wind: 4, floor: 3.5, cruise: 30 })
  const res = {}
  for (const fps of [240, 120, 60, 30, 15, 7, 4]) { const q = P0(); for (let k = 0; k < 9 * fps; k++) fly(q, script(k / fps), 1 / fps); res[fps] = q }
  const dev = fps => Math.max(Math.abs(res[fps].x - res[120].x), Math.abs(res[fps].y - res[120].y), Math.abs(res[fps].s - res[120].s))
  check(dev(30) < .5 && dev(15) < 1, `Samma knapptryck i 9 s, avvikelse mot 120 fps: 60 fps ${f1(dev(60), 2)} m, 30 fps ${f1(dev(30), 2)} m, 15 fps ${f1(dev(15), 2)} m, 7 fps ${f1(dev(7), 2)} m, 4 fps ${f1(dev(4), 2)} m`, 'VARN')
  // 1f knappar som boolean (true/false) i stället för 1/0
  {
    const sp = b => { const run = new Run(1); for (let i = 0; i < 240; i++) run.update(1 / 60, { brake: b }); return run.p.speed }
    const a = sp(true), b = sp(1)
    check(Math.abs(a - b) < 1, `Broms hållen i 4 s: brake:true ger ${f1(a)} m/s, brake:1 ger ${f1(b)} m/s.`)
    const q = P0(), r = P0(); for (let i = 0; i < 120; i++) { fly(q, { steer: true, lift: true }, 1 / 60); fly(r, { steer: 1, lift: 1 }, 1 / 60) }
    out('INFO', `Samma sak gäller steer/lift om de skulle skickas som boolean: x ${f1(q.x)} mot ${f1(r.x)} m efter 2 s.`)
  }
  // 1e golv som hoppar upp (hus som "dyker upp" vid låg FPS)
  p = P0(); p.y = 4; let t = 0, peakV = 0, peakA = 0, v0 = 0
  while (p.y < 17.99 && t < 3) { v0 = p.vy; fly(p, { floor: 18 }, 1 / 120); t += 1 / 120; peakV = Math.max(peakV, p.vy); peakA = Math.max(peakA, Math.abs(p.vy - v0) * 120) }
  out('INFO', `Golv hoppar 14 m över släden: uppe efter ${f1(t, 2)} s, topp ${f1(peakV)} m/s och ${f1(peakA / 9.81)} g i ett artificiellt stresstest.`)
}

// ================================================================ 2. hela banor
head('2. Hela banor: 5 seedade körningar per bana, simulerad pilot 15 Hz')
const fullRuns = {}
{
  console.log('  bana         fps  5/5   lev.snitt  krock  ringar  tid kvar(min)  poäng(snitt)  vinst')
  for (let st = 0; st < 5; st++) for (const fps of [120, 60, 30]) {
    const rs = []; for (let seed = 1; seed <= 5; seed++) rs.push(play(st, { fps, seed }))
    fullRuns[st + ':' + fps] = rs
    const n5 = rs.filter(r => r.run.delivered === 5).length
    const avg = k => rs.reduce((a, r) => a + k(r), 0) / rs.length
    console.log(`  ${pad(stages[st][0], 11)} ${pad(fps, 4)} ${n5}/5   ${f1(avg(r => r.run.delivered), 1)}        ${f1(avg(r => r.run.hits = r.ev.filter(e => e.name === 'hit').length), 1)}    ${f1(avg(r => r.run.ringsHit), 1)}/${rs[0].run.rings.length}  ${pad(f1(Math.min(...rs.map(r => r.run.time))), 13)}  ${pad(Math.round(avg(r => r.run.score)), 12)}  ${rs.filter(r => r.run.won).length}/5`)
    if (V) for (const r of rs) console.log('      ', r.tasks.map(o => o ? 'J' : 'n').join(''), r.msgs.join(' | '))
  }
  for (let st = 0; st < 5; st++) {
    const rs = [120, 60, 30].flatMap(f => fullRuns[st + ':' + f])
    const n5 = rs.filter(r => r.run.delivered === 5).length
    check(n5 >= 12, `${stages[st][0]}: 5/5 leveranser i ${n5}/15 körningar` + (n5 < 15 ? '  missar: ' + [...new Set(rs.flatMap(r => r.msgs.map(m => m.replace(/\s+−.*/, ''))))].join(', ') : ''))
  }
}

// ================================================================ 3. poäng och tid
head('3. Poäng och tid')
{
  const all = Object.values(fullRuns).flat()
  let bad = 0, worst = 0
  for (const r of all) { const d = r.run.score - auditScore(r); if (Math.abs(d) > 1e-6) { bad++; worst = Math.max(worst, Math.abs(d)) } }
  check(bad === 0, `Slutpoäng = summan av allt spelet meddelat spelaren (${all.length} körningar)` + (bad ? `, ${bad} avviker, störst ${worst}` : ''))
  // tidbokföring: starttid + bonusar - flygtid = tid kvar
  let tb = 0
  for (const r of all) {
    const bonus = r.ev.filter(e => e.name === 'success').reduce((a, e) => a + +(e.message.match(/\+(\d+) s/)?.[1] || 0), 0)
    tb = Math.max(tb, Math.abs(stages[r.run.i][3] + bonus + 3*r.run.forks.filter(f=>f.gold).length - 2*r.ev.filter(e=>e.name==="ringMiss").length - r.ev.filter(e=>e.name==="detour").length*(r.run.road?3:3+.5*r.run.i) - r.ev.filter(e=>e.name==="hit").length - r.flyTime - r.run.time))
  }
  check(tb < .05, `Tidbokföring stämmer: start + bonus − straff − flygtid = tid kvar (max fel ${f1(tb, 3)} s)`)
  const frozen = all.map(r => r.run.clock - r.flyTime)
  out('INFO', `Klockan står still under inflygning/sortering/lyft: i snitt ${f1(frozen.reduce((a, b) => a + b) / frozen.length)} s av verklig tid per bana räknas inte.`)
  // tidsmarginal utan boost
  for (const st of [0, 4]) {
    const a = play(st, { pilot: { boost: false } }), b = play(st, { pilot: { boost: false, rings: false, lagPress: -9 }, setup: r => { r.press = () => { } } })
    out('INFO', `${stages[st][0]} utan boost: 5/5-pilot har ${f1(a.run.time)} s kvar. Passiv spelare (inga leveranser): ${b.run.reached ? 'når mål med ' + f1(b.run.time) + ' s' : 'tiden tar slut vid s=' + Math.round(b.run.p.s) + ' av ' + end}.`)
  }
  // hack: stor dt (flikbyte, laddning, GC)
  for (const big of [.5, 1, 3]) {
    const run = new Run(1); for (let i = 0; i < 120; i++) run.update(1 / 60, {})
    const s0 = run.p.s, t0 = run.time, v = run.p.speed; run.update(big, {})
    const ds = run.p.s - s0, lost = t0 - run.time
    check(Math.abs(lost - ds / v) < .1, `Run.update(${big}) under flygning: klockan −${f1(lost, 2)} s men släden går bara ${f1(ds)} m (= ${f1(ds / v, 2)} s flygning), ${f1(lost - ds / v, 2)} s försvinner.`, 'VARN')
  }
  {
    const r = play(1, { fps: 60, hook: (run, pre, dt) => { if (pre.mode === 'lift' && !run._st) { run._st = 1; const s0 = run.p.s; run.update(3, {}); run._jump = run.p.s - s0 } } })
    out(r.run._jump > 20 ? 'VARN' : 'OK', `En bildruta på 3 s under lyft: släden hoppar ${f1(r.run._jump || 0)} m på en gång (lyftet är annars ~50 m totalt).`)
  }
  // sorteringens poäng
  {
    const mk = () => { const ev = []; const run = new Run(1, e => ev.push(e)); run.cur = 1; run.buildPost(); return { run, ev } }
    let a = mk(); a.run.update(13, {})
    const said = a.ev.filter(e => e.name === 'miss').map(e => e.message).join(' ')
    const shown = a.ev.filter(e => e.name === 'miss' || e.name === 'wrong').reduce((n, e) => n + +(e.message.match(/−(\d+)/)?.[1] || 0), 0)
    check(a.run.score === -shown, `Sortering, tiden ute utan val: poäng ${a.run.score}, men spelaren får bara se "${said}". ${-shown - a.run.score} poäng dras tyst.`)
    a = mk(); for (const n of [1, 0, 0]) a.run.choose((n+a.run.puzzle.answer)%3)
    check(a.run.tasks[1].ok === true && a.run.correct === 2, `Sortering med ett fel av tre: ${a.run.correct} rätt, leverans ${a.run.tasks[1].ok ? 'godkänd' : 'underkänd'}, poäng ${a.run.score}`)
    a = mk(); for (const n of [0, 1, 2]) a.run.choose(a.run.puzzle.answer)
    check(a.run.score === 750 && a.run.time === stages[1][3] + 3, `Sortering alla rätt: poäng ${a.run.score} (3*150 + 300), tid +${a.run.time - stages[1][3]} s`)
  }
}

// ================================================================ 4. släpp: fönster, för tidig tryckning, låg FPS
head('4. Paketsläpp: träffönster och oförtjänta missar')
function dropSweep(stage, fps, speedMode) {
  // Linjera upp mot första skorstenen med piloten, tryck exakt på avstånd dPress.
  const res = []
  for (let dPress = 130; dPress >= 0; dPress -= 2) {
    let done = false
    const r = play(stage, {
      fps, pilot: { lagPress: -9, boost: false, rings: false, dodge: false }, maxClock: 40,
      setup: run => { run.hazards = [] },
      hook: (run, pre, dt, u) => {
        if (speedMode === 'boost' && run.cur === 0) { u.boost = 1; run.energy = 1 }
        if (speedMode === 'brake' && run.cur === 0) u.brake = +(run.task.s - run.p.s < 200)
        if (!done && run.cur === 0 && run.mode === 'fly' && run.task.s - run.p.s <= dPress) { done = true; run._v = run.p.speed; run.press() }
      }
    })
    const t = r.run.tasks[0], e = r.ev.find(e => e.name === 'success' || e.name === 'miss')
    res.push({ d: dPress, ok: t.ok, perfect: /prick/.test(e?.message || ''), msg: (e?.message || '').replace(/\s+[+−].*/, ''), v: r.run._v })
  }
  return res
}
{
  for (const [st, mode] of [[1, 'cruise'], [1, 'boost'], [4, 'cruise'], [4, 'brake']]) {
    const r = dropSweep(st, 120, mode), ok = r.filter(q => q.ok), early = r.filter(q => !q.ok && /tidigt/.test(q.msg))
    const v = ok[0]?.v || stages[st][4]
    out('INFO', `${pad(stages[st][0] + ' ' + mode, 18)} ${f1(v, 0)} m/s: träff vid d=${ok.at(-1)?.d}..${ok[0]?.d} m (${f1((ok.length * 2) / v, 2)} s). Tryck vid d=${early.at(-1)?.d}..${early[0]?.d} m ger direkt miss "För tidigt" (${f1(early.length * 2 / v, 1)} s lång zon), paketet är förbrukat.`)
  }
  // låg FPS: människa trycker när siktet lyser, reaktion 0,15 s
  for (const st of [1, 4]) for (const fps of [60, 20, 10, 6, 4]) {
    let hit = 0, n = 12
    for (let seed = 1; seed <= n; seed++) { const r = play(st, { fps, seed, pilot: { lagPress: 9, react: .15, boost: false }, maxClock: 25 }); if (r.run.tasks[0].ok) hit++ }
    check(hit >= n - 1, `${stages[st][0]} ${pad(fps + ' fps', 7)}: första skorstenen, tryck så fort siktet är klart: ${hit}/${n} träffar`, fps >= 10 ? 'FEL' : 'VARN')
  }
}

// ================================================================ 5. ringar och hinder vid låg FPS
head('5. Ringar och hinder: provtagning per bildruta')
{
  const rnd = rng(7), cases = []
  for (let i = 0; i < 300; i++) cases.push({ off: (rnd() * 2 - 1) * 9, offy: (rnd() * 2 - 1) * 3, steer: rnd() < .5 ? -1 : 1, boost: rnd() < .5 })
  const run1 = fps => cases.map(c => {
    const run = new Run(2); run.hazards = []; const r = run.rings[4]
    Object.assign(run.p, { s: r.s - 34, x: clamp(r.x + c.off, -21, 21), y: r.y - 1.55 + c.offy, speed: c.boost ? 46 : 30 }); run.energy = 1
    for (let k = 0; k < fps * 2 && !r.checked; k++) run.update(1 / fps, { steer: c.steer, boost: c.boost })
    return !!r.caught
  })
  const truth = run1(480)
  for (const fps of [60, 30, 15, 10]) {
    const got = run1(fps); let lost = 0, gift = 0
    got.forEach((g, i) => { if (truth[i] && !g) lost++; if (!truth[i] && g) gift++ })
    check(lost <= 3, `${pad(fps + ' fps', 7)}: av ${truth.filter(Boolean).length} äkta ringträffar (sidglidning) tappas ${lost} oförtjänt, ${gift} ges gratis`, 'VARN')
  }
  // hinder: tunnling och dubbelräkning
  let tun = {}
  for (const fps of [120, 30, 10, 5, 4]) {
    let hits = 0, n = 0
    for (let k = 0; k < 40; k++) {
      const run = new Run(2); const o = run.hazards[1]; run.hazards = [o]; o.amp = 0; o.bx = 0
      Object.assign(run.p, { s: o.s - 60 - k * .31, x: 0, y: o.y - 1.6, speed: 48 }); run.energy = 1
      for (let j = 0; j < fps * 3; j++) { o.y = o.cy = run.p.y + 1.6; run.update(1 / fps, { boost: true }); o.y -= 2.2 * Math.sin(run.clock * 1.1 + o.phase) }
      n++; if (o.hit) hits++
    }
    tun[fps] = hits + '/' + n
  }
  out('INFO', `Rak krockkurs i 48 m/s, andel som registreras som krock: ` + Object.entries(tun).map(([k, v]) => `${k} fps ${v}`).join(', ') + ' (tunnling gynnar spelaren).')
  // står hindren i ringlinjen?
  console.log('  Andel av tiden ett hinder ligger inom krockradie (4,3 m) för den som flyger rakt ring till ring:')
  for (let st = 0; st < 5; st++) {
    const run = new Run(st), rings = run.rings.filter(r => !r.ground), rows = []
    let worst = 0
    for (const o of run.hazards) {
      const sp = o.s - 4, i = rings.findIndex(r => r.s > sp); if (i < 1) continue
      const A = rings[i - 1], B = rings[i], k = (sp - A.s) / (B.s - A.s), lx = A.x + (B.x - A.x) * k, ly = A.y + (B.y - A.y) * k - 1.55
      let blocked = 0, N = 4000
      for (let j = 0; j < N; j++) { const t = j * .037; if (Math.hypot(o.bx + o.amp * Math.sin(t * 1.32 + o.phase) - lx, o.y + 2.2 * Math.sin(t * 1.1 + o.phase) - ly - 1.6) < 4.3) blocked++ }
      worst = Math.max(worst, blocked / N); rows.push(Math.round(100 * blocked / N))
    }
    out(worst > .5 ? 'VARN' : 'INFO', `${pad(stages[st][0], 11)} per hinder %: ${rows.join(' ')}`)
  }
}

// ================================================================ 6. övergångar
head('6. Övergångar: mark/lyft, inflygning, landning, lyft')
{
  // 6a start på marken, bana 1
  for (const fps of [120, 30, 10]) {
    const run = new Run(0); let t = 0, tOff = 0, maxA = 0, minClear = 9, yPrev = 0, sink = 0
    while (run.p.s < 330) {
      const v0 = run.p.vy; run.update(1 / fps, {}); t += 1 / fps
      if (!tOff && run.p.s >= 135) tOff = t
      maxA = Math.max(maxA, Math.abs(run.p.vy - v0) * fps); sink = Math.max(sink, yPrev - run.p.y); yPrev = run.p.y
    }
    check(sink < .02 && maxA / fps < .3, `Start ${pad(fps + ' fps', 7)}: lättar efter ${f1(tOff)} s, höjd vid s=330: ${f1(run.p.y)} m, sjunker aldrig. Största fartknyck uppåt på en bildruta: ${f1(maxA / fps, 2)} m/s (${f1(maxA / 9.81)} g)`, 'VARN')
  }
  {
    const run = new Run(0); for (let i = 0; i < 60 * 9 && run.p.s < 134; i++) run.update(1 / 60, { steer: 1 })
    const xg = run.p.x; let j = 0; while (run.p.x < 21.9 && j++ < 600) run.update(1 / 60, { steer: 1 })
    out('INFO', `Full höger på marken: stannar vid x=${f1(xg, 2)} (spår 7,5). Efter lyft nås sidogräns 22 m på ${f1(j / 60)} s, utan hopp.`)
  }
  // 6b inflygning: fartsprång när landningen tar över
  console.log('  Fart bildrutan före och efter att "Inflygning" tar över (Paris, tak 2):')
  let worstJump = 0
  for (const [name, sp] of [['broms', 13], ['efter krock', 19], ['marschfart', 29], ['boost', 46]]) for (const d of [76, 50, 20]) {
    const run = new Run(1); run.hazards = []; run.cur = 1
    const a = run.task; Object.assign(run.p, { s: a.s - d - .2, x: a.x, y: a.h + 5, speed: sp })
    run.press(); run.update(1 / 120, { brake: sp < 20 ? 1 : 0 })
    if (run.mode !== 'land') continue
    const pre = run.p.speed; run.update(1 / 120, {}); const post = run.p.speed
    worstJump = Math.max(worstJump, Math.abs(post - pre))
    console.log(`     ${pad(name, 11)} tryck vid d=${pad(d, 3)}: ${f1(pre)} -> ${f1(post)} m/s  (${post > pre ? '+' : ''}${f1(post - pre)}), inflygning ${f1(run.motion.duration, 2)} s`)
  }
  check(worstJump < 4, `Största fartsprång vid övergång flyg -> inflygning: ${f1(worstJump)} m/s på en bildruta`)
  // 6c inflygning underifrån: går släden genom huset?
  {
    let deep = 0, at = 0
    play(3, {
      fps: 120, maxClock: 60, setup: run => { run.hazards = [] },
      hook: (run, p0, dt, u) => {
        if (run.cur !== 1) return
        const d = run.task.s - run.p.s
        if (run.mode === 'fly' && d < 160) u.lift = -1
        if (run.mode === 'land') { const g = roofFloor(run, run.p.s) - run.p.y; if (g > deep) { deep = g; at = d } }
      }
    })
    check(deep < 1, `Landning från låg höjd (tak 15 m, tryck vid ~45 m): släden går som mest ${f1(deep)} m UNDER husets golvprofil (vid d=${f1(at)} m). Golvet gäller inte under inflygning.`)
  }
  // 6d landning och lyft
  {
    let maxDy = 0, lifts = [], sAfter = []
    const r = play(3, { fps: 60, hook: (run, p0) => { if (p0.mode !== 'fly' || run.mode !== 'fly') maxDy = Math.max(maxDy, Math.abs(run.p.y - p0.y) * 60); if (p0.mode === 'lift' && run.mode === 'fly') { lifts.push(run.p.y); sAfter.push(run.p.s - run.tasks[run.cur - 1].s) } } })
    check(maxDy < 16, `Landning/lyft: max vertikal fart ${f1(maxDy)} m/s. Efter lyft: höjd ${lifts.map(y => f1(y)).join(' / ')} m, ${sAfter.map(s => f1(s)).join(' / ')} m förbi taket, fart = marschfart.`)
    const dist = fps => { const run = new Run(1); run.mode = 'lift'; run.cur = 2; run.motion = { ...run.p, t: 0 }; const s0 = run.p.s; while (run.mode === 'lift') run.update(1 / fps, {}); return run.p.s - s0 }
    const a = dist(120), b = dist(10), c = dist(4)
    check(Math.abs(c - a) < 3, `Lyftets längd beror på FPS: 120 fps ${f1(a)} m, 10 fps ${f1(b)} m, 4 fps ${f1(c)} m`, 'VARN')
  }
  // 6e landningsfönstret vid låg FPS
  for (const fps of [10, 5, 4]) {
    let okN = 0, n = 10
    for (let seed = 1; seed <= n; seed++) { const r = play(2, { fps, seed, maxClock: 90 }); if (r.run.tasks[1].ok) okN++ }
    check(okN >= n - 1, `Tokyo ${fps} fps: tak 2 (landning + sortering) klaras ${okN}/${n}`, 'VARN')
  }
}

// ================================================================ 7. hela banor vid låg FPS
head('7. Hela banor vid låg FPS (samma pilot, 5 seeds)')
for (const fps of [15, 10, 6]) {
  const row = []
  for (let st = 0; st < 5; st++) { let d = 0, h = 0; for (let seed = 1; seed <= 5; seed++) { const r = play(st, { fps, seed }); d += r.run.delivered; h += r.ev.filter(e => e.name === 'hit').length; if (V && r.msgs.length) console.log('      ', fps, stages[st][0], seed, r.msgs.join(' | ')) } row.push(`${stages[st][0]} ${f1(d / 5)}/5 (krock ${f1(h / 5)})`) }
  out('INFO', `${pad(fps + ' fps', 7)} ${row.join('  ')}`)
}

console.log(`\nKlart: ${fails} FEL, ${warns} VARN.`)
process.exit(fails ? 1 : 0)
