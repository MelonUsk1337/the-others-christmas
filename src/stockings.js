// One closed outline per parcel. Coordinates are shared with the embossed
// stocking motifs and the modelling workflow (100 × 100, Y down).
function radial(n,outer,inner,rotation=0){
  let d=''
  for(let k=0;k<2*n;k++){
    const a=k*Math.PI/n+rotation,r=k%2?inner:outer
    d+=(k?'L':'M')+Math.round(50+r*Math.sin(a))+' '+Math.round(50-r*Math.cos(a))
  }
  return d+'Z'
}
const silhouettes=[
 ['Stjärna',radial(5,48,22)],
 ['Hjärta','M50 92 C42 83 5 61 5 34 C5 6 36 2 50 24 C64 2 95 6 95 34 C95 61 58 83 50 92Z'],
 ['Julgran','M50 3 L78 36 L65 36 L86 58 L73 58 L95 82 L59 82 L59 96 L41 96 L41 82 L5 82 L27 58 L14 58 L35 36 L22 36Z'],
 ['Bjällra','M43 16 C39 0 61 0 57 16 C88 23 68 60 91 70 L91 79 L61 79 C61 99 39 99 39 79 L9 79 L9 70 C32 60 12 23 43 16Z'],
 ['Vante','M22 76 C10 39 14 6 40 6 C62 6 67 19 65 43 C82 24 96 40 86 55 L66 76 L71 76 L71 94 L18 94 L18 76Z'],
 ['Måne','M64 5 C32 5 8 26 8 52 C8 96 67 113 92 69 C48 86 23 29 64 5Z'],
 ['Pepparkaksgubbe','M36 34 C15 1 85 1 64 34 L80 30 C98 25 101 49 83 52 L67 54 L82 76 C92 93 71 103 62 89 L50 73 L38 89 C29 103 8 93 18 76 L33 54 L17 52 C-1 49 2 25 20 30Z'],
 ['Polkagris','M12 86 L45 21 C61 -10 102 11 89 39 L83 51 L65 42 L71 30 C74 23 66 20 62 27 L30 95Z'],
 ['Snögubbe','M33 8 L67 8 L67 24 L78 24 L78 31 L68 31 Q75 44 62 51 C99 65 82 96 50 96 C18 96 1 65 38 51 Q25 44 32 31 L22 31 L22 24 L33 24Z'],
 ['Julstrumpa','M11 7 L64 7 L64 28 L59 28 L59 53 L74 51 C97 49 100 80 80 85 L38 95 Q16 98 16 77 L16 28 L11 28Z'],
 ['Krona','M6 22 L31 44 L50 10 L69 44 L94 22 L82 85 L18 85Z'],
 ['Stuga','M3 47 L50 7 L70 25 L70 14 L82 14 L82 35 L97 47 L95 54 L84 54 L84 92 L16 92 L16 54 L5 54Z'],
 ['Badanka','M12 44 C0 10 54 -1 55 31 Q55 42 46 49 Q72 59 94 38 C95 109 1 100 10 56 L23 52 L4 47 L4 42Z'],
 ['Nalle','M24 24 C8 2 44 -1 42 17 Q50 15 58 17 C56 -1 92 2 76 24 Q87 39 72 49 C104 47 97 76 76 67 C103 91 67 106 60 88 Q50 91 40 88 C33 106 -3 91 24 67 C3 76 -4 47 28 49 Q13 39 24 24Z'],
 ['Kanin','M39 42 C-4 -1 38 -14 50 34 C62 -14 104 -1 61 42 C100 54 89 94 50 94 C11 94 0 54 39 42Z'],
 ['Raket','M50 4 Q72 18 72 56 L90 75 L90 94 L64 81 L60 91 L40 91 L36 81 L10 94 L10 75 L28 56 Q28 18 50 4Z'],
 ['Fisk','M5 50 Q34 2 74 40 L95 22 L95 78 L74 60 Q34 98 5 50Z'],
 ['Slott','M8 92 L8 39 L4 39 L17 16 L31 39 L27 39 L27 54 L38 54 L38 30 L33 30 L50 4 L67 30 L62 30 L62 54 L73 54 L73 39 L69 39 L83 16 L96 39 L92 39 L92 92Z'],
 ['Snöflinga',radial(8,47,19)],
 ['Äpple','M47 25 C44 7 63 3 76 6 Q69 17 55 18 L55 25 C103 14 88 71 73 88 Q65 99 50 91 Q35 99 27 88 C12 71 -3 14 47 25Z'],
 ['Katt','M12 10 L36 28 Q50 24 64 28 L88 10 L88 56 C88 102 12 102 12 56Z'],
 ['Hund','M34 22 C5 4 -2 79 15 77 Q23 76 24 58 C26 102 74 102 76 58 Q77 76 85 77 C102 79 95 4 66 22 Q50 13 34 22Z'],
 ['Lok','M6 79 L6 24 L3 24 L3 15 L47 15 L47 24 L43 24 L43 41 L65 41 L65 29 L60 29 L60 18 L86 18 L86 29 L81 29 L81 41 Q93 44 89 65 L97 79 L85 79 C84 98 60 98 59 79 L39 79 C38 98 14 98 13 79Z'],
 ['Bil','M5 72 L5 54 L20 48 L34 25 L67 25 L80 48 L95 54 L95 72 L87 72 C87 92 63 92 63 72 L37 72 C37 92 13 92 13 72Z'],
 ['Segelbåt','M5 68 L45 68 L45 60 L11 60 L55 5 L55 19 L89 60 L55 60 L55 68 L95 68 L78 90 L22 90Z'],
 ['Fjäril','M50 40 C4 -18 -7 33 23 53 C-5 81 30 108 50 70 C70 108 105 81 77 53 C107 33 96 -18 50 40Z'],
 ['Gitarr','M7 72 Q5 54 24 54 Q27 30 46 41 L71 16 L70 11 L81 4 L96 19 L89 30 L84 29 L59 54 Q70 73 46 76 C46 100 10 98 7 72Z'],
 ['Nyckel','M55 46 L33 68 L45 80 L35 90 L23 78 L15 86 L5 76 L45 36 C31 2 90 -7 91 24 C92 44 73 55 55 46Z'],
 ['Paraply','M5 52 Q7 19 45 14 L47 6 L53 6 L55 14 Q93 19 95 52 Q83 40 73 52 Q64 43 55 50 L55 78 C55 103 21 101 21 78 L31 78 Q38 94 45 78 L45 50 Q36 43 27 52 Q17 40 5 52Z'],
 ['Blixt','M55 4 L86 4 L60 40 L87 40 L25 96 L41 55 L13 55Z'],
 ['Pokal','M27 10 L73 10 L73 19 L95 19 Q93 54 69 55 Q65 63 56 65 L56 80 L75 85 L75 94 L25 94 L25 85 L44 80 L44 65 Q35 63 31 55 Q7 54 5 19 L27 19Z'],
 ['Häst','M30 7 L45 18 L60 8 L58 18 C82 23 89 58 80 79 L88 83 L88 94 L20 94 L20 83 L31 78 Q45 69 48 49 L23 62 L9 49 L30 22Z'],
 ['Val','M6 51 C10 21 57 12 64 57 Q77 61 78 46 Q60 28 71 13 L83 26 L94 15 Q102 34 87 49 C80 98 1 100 6 51Z'],
 ['Svamp','M5 55 C5 -8 95 -8 95 55 Q94 61 65 59 L75 88 Q50 100 25 88 L35 59 Q6 61 5 55Z'],
 ['Sköldpadda','M16 58 Q27 7 68 33 Q76 39 76 49 C88 12 110 64 80 65 L69 66 L75 81 L60 81 L54 68 L33 68 L28 81 L13 81 L18 66 L4 61Z'],
 ['Glasstrut','M25 51 C4 49 10 26 24 28 C22 -3 78 -3 76 28 C90 26 96 49 75 51 L50 96Z'],
 ['Fågel','M5 27 Q34 43 47 61 C53 23 68 14 82 28 L97 34 L83 40 Q67 102 20 73 L5 81 L17 60Z'],
 ['Blomma','M36 28 C21 -4 79 -4 64 28 C96 13 104 48 76 52 C108 65 83 99 63 76 C75 104 25 104 37 76 C17 99 -8 65 24 52 C-4 48 4 13 36 28Z'],
 ['Dinosaurie','M4 35 Q21 63 41 45 Q50 39 59 42 L63 20 Q64 3 85 13 L96 26 L94 35 L76 35 L80 59 L75 72 L79 91 L63 91 L57 72 L42 72 L37 91 L21 91 L26 68 Q6 60 4 35Z'],
 ['Flygplan','M43 31 Q44 4 50 4 Q56 4 57 31 L95 56 L95 67 L57 54 L55 77 L69 88 L69 95 L50 90 L31 95 L31 88 L45 77 L43 54 L5 67 L5 56Z'],
 ['Karamell','M5 27 L28 40 C34 17 66 17 72 40 L95 27 L95 73 L72 60 C66 83 34 83 28 60 L5 73Z'],
 ['Päron','M45 18 L47 5 L58 5 L54 18 C69 20 61 31 79 51 C111 110 -11 110 21 51 C39 31 31 20 45 18Z'],
 ['Moln','M16 49 Q11 23 35 33 C45 4 83 18 80 42 C99 40 102 77 84 78 L17 78 C-1 76 -1 51 16 49Z'],
 ['Löv','M5 86 L20 71 C2 21 65 29 92 8 C89 70 72 86 26 79 L12 94Z'],
 ['Diamant','M4 36 L24 11 L76 11 L96 36 L50 91Z'],
 ['Fjärilsrosett','M7 15 Q18 6 50 32 Q82 6 93 15 L93 54 L68 52 L84 88 L66 82 L56 94 L50 58 L44 94 L34 82 L16 88 L32 52 L7 54Z'],
 ['Kopp','M9 22 L68 22 L68 29 C106 12 102 75 66 70 Q64 78 54 86 L23 86 Q9 73 9 59Z'],
 ['Ljusstake','M49 4 Q69 30 54 32 L54 37 L65 37 L65 68 L93 68 Q89 93 50 93 Q11 93 7 68 L35 68 L35 37 L46 37 L46 32 Q30 30 49 4Z'],
 ['Pusselbit','M9 22 L37 22 C20 -3 80 -3 63 22 L84 22 L84 43 C104 25 104 85 84 67 L84 90 L9 90 L9 66 C34 84 34 24 9 42Z'],
 ['Bok','M5 18 Q29 9 50 23 Q71 9 95 18 L95 81 Q69 76 50 89 Q31 76 5 81Z']
]
const palettes=[
 ['#b80e32','#ffda86','#fff2c0','#077458'],
 ['#075848','#f8c64b','#fffcec','#d01c3b'],
 ['#124899','#9df1ff','#fff3bf','#ffb42c'],
 ['#653083','#f3acdb','#ffd978','#009882'],
 ['#e9ad39','#8d1230','#fffde8','#ab1233']
]
export const shapes=silhouettes.map(([name,path],i)=>{
 const [base,ink,accent,ribbon]=palettes[i%5]
 return {name,path,paper:{base,ink,accent,ribbon,pattern:Math.floor(i/5)}}
})

function tile(i){
 const {ink,accent,base,pattern}=shapes[i].paper
 const motifs=[
   '<path d="M24 1L29 18L47 18L33 29L38 46L24 35L10 46L15 29L1 18L19 18Z"/>',
   '<path d="M24 1L40 24L33 24L45 40L28 40L28 46L20 46L20 40L3 40L15 24L8 24Z"/>',
   '<path d="M24 2V46M2 24H46M8 8L40 40M8 40L40 8M16 8L24 15L32 8M16 40L24 33L32 40" fill="none" stroke="currentColor" stroke-width="4"/>',
   '<path d="M6 4L18 4L44 30L44 42ZM2 22L2 36L12 46L26 46ZM27 2L45 2L45 20Z"/>',
   '<path d="M24 44Q-8 22 7 9Q14 2 24 13Q34 2 41 9Q56 22 24 44Z"/>',
   '<circle cx="24" cy="27" r="18"/><rect x="17" y="2" width="14" height="9"/><path fill="'+base+'" d="M6 28L15 22L24 28L33 22L42 28V33L33 27L24 33L15 27L6 33Z"/>',
   '<path d="M24 1L31 17L47 24L31 31L24 47L17 31L1 24L17 17Z"/><circle cx="24" cy="24" r="5" fill="'+base+'"/>',
   '<path d="M8 41L22 12Q26 3 35 8Q43 13 36 24" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="M9 29L18 34M14 19L23 24M20 9L29 14" stroke="'+base+'" stroke-width="4"/>',
   '<path d="M24 20C5 -16 -12 32 19 29L8 42L18 45L24 30L30 45L40 42L29 29C60 32 43 -16 24 20Z"/>',
   '<circle cx="24" cy="24" r="9"/><path d="M3 5Q17 4 17 16Q4 19 3 5M45 5Q31 4 31 16Q44 19 45 5M3 43Q17 44 17 32Q4 29 3 43M45 43Q31 44 31 32Q44 29 45 43"/>'
 ]
 const repeat=(x,y,c,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')" fill="'+c+'" color="'+c+'">'+motifs[(pattern+(s===1?0:(i%5)*2))%10]+'</g>'
 return '<rect width="96" height="96" fill="'+base+'"/>'+repeat(0,0,ink,1)+repeat(48,48,ink,1)+repeat(60,12,accent,.5)+repeat(12,60,accent,.5)
}
export function paperTile(i){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">'+tile(i)+'</svg>'
}

// On harder routes at least one stocking has a similar outline. The paper
// stays decorative — only an exact silhouette determines the answer.
const families=[[0,10,18,29,37,44],[1,19,33,35,41],[2,11,15,17,24,39],[3,8,14,28,30,47],[4,9,20,21,31],[5,12,16,32,34,36,43],[6,13,22,23,38],[7,26,27],[25,40,45,49],[42,46,48]]
export function makeStockings(level=0,seed=1){
  let x=(seed+Math.imul(level+1,0x9e3779b9))>>>0
  function draw(n){
    x=(x+0x9e3779b9)>>>0
    let h=Math.imul(x^x>>>16,0x21f0aaad)
    h=Math.imul(h^h>>>15,0x735a2d97)
    return Math.floor(((h^h>>>15)>>>0)*n/4294967296)
  }
  const slots=level<2?3:4, rounds=[],deck=shapes.map((_,i)=>i)
  const gifts=Array.from({length:3},()=>deck.splice(draw(deck.length),1)[0])
  for(const gift of gifts){
    const choices=[],near=families.find(f=>f.includes(gift)).filter(i=>i!==gift)
    while(choices.length<Math.min(2,level-1))choices.push(near.splice(draw(near.length),1)[0])
    while(choices.length<slots-1){
      const i=draw(shapes.length)
      if(i!==gift&&!choices.includes(i))choices.push(i)
    }
    for(let i=choices.length-1;i>0;i--){
      const j=draw(i+1),tmp=choices[i]
      choices[i]=choices[j];choices[j]=tmp
    }
    let answer=draw(slots)
    if(rounds.length===2&&rounds.every(r=>r.answer===answer))answer=(answer+1+draw(slots-1))%slots
    choices.splice(answer,0,gift)
    rounds.push({gift,choices,answer})
  }
  return {rounds}
}

function giftFace(i){
  const {name,path,paper:{base,accent,ribbon}}=shapes[i]
  return `<div class="wrapped-gift" style="--gx:${100*(i%10)/9}%;--gy:${25*Math.floor(i/10)}%" role="img" aria-label="Julklapp med ${name.toLowerCase()} som kontur"><svg viewBox="-4 -4 108 112" aria-hidden="true">
    <defs>
      <path d="${path}" id="wr-outline"/>
      <clipPath id="wr-clip"><use href="#wr-outline"/></clipPath>
      <pattern id="wr-print" patternUnits="userSpaceOnUse" width="16.66667" height="16.66667" viewBox="0 0 96 96">${tile(i)}</pattern>
      <linearGradient id="wr-shine" x2=".6" y2="1"><stop stop-color="#fff" stop-opacity=".6"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".64" stop-color="#130522" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>
    </defs>
    <use href="#wr-outline" fill="${base}" stroke="#250828" stroke-width="2.8" transform="translate(0 4)"/>
    <use href="#wr-outline" fill="#26021e" opacity=".56" transform="translate(0 4)"/>
    <use href="#wr-outline" fill="url(#wr-print)" stroke="${accent}" stroke-width="1.7"/>
    <g clip-path="url(#wr-clip)">
      <path d="M37 -2L55 103" stroke="#1b052a" opacity=".35" stroke-width="11"/>
      <path d="M37 -2L55 103" stroke="${ribbon}" stroke-width="8"/>
      <path d="M34 -2L52 103M40 -2L58 103" stroke="${accent}" stroke-width=".75"/>
      <path fill="url(#wr-shine)" d="M0 0H100V100H0Z"/>
    </g>
  </svg></div>`
}
function stocking(idx,n,cls,locked){
  const {name,path}=shapes[idx]
  return `<button data-action="pick${n}" aria-label="Strumpa ${n+1}, ${name}" class="${cls}"${locked?' disabled':''}>
    <svg viewBox="0 0 108 158" aria-hidden="true">
      <path d="M26 27Q16 -3 34 3Q44 7 28 27" stroke="#ffce76" stroke-width="4"/>
      <circle cx="31" cy="5" r="4" fill="#fffacc"/>
      <path fill="url(#wr-wool)" stroke="#ffb799" stroke-width="1.5" d="M12 30H90V94Q117 112 99 135Q92 145 77 148L49 154Q12 158 12 128Z"/>
      <path d="M17 43V127Q17 154 47 149L80 142" stroke="#ffd798" stroke-width="1.5" stroke-dasharray="3 4"/>
      <path fill="url(#wr-cuff)" d="M12 116Q45 115 45 154Q12 157 12 127ZM90 94Q121 118 92 141Q72 109 90 94Z"/>
      <rect x="7" y="12" width="88" height="27" rx="8" fill="url(#wr-cuff)"/>
      <path d="M14 18H87M14 33H87" stroke="#be7d4d" stroke-width="2" stroke-dasharray="1 5"/>
      <path transform="translate(17 41) scale(.67)" fill="#fffae5" stroke="#69182e" stroke-width="3" d="${path}"/>
      <text x="60" y="138" fill="#fff7d1" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="24">${n+1}</text>
    </svg>
  </button>`
}
export function stockingsUI(puzzle,round=0,opts={}){
  const {gift,choices,answer}=puzzle.rounds[round]
  const {total=9,remaining=total,receipts=[],feedback=null,hint=false,practice=false,canHint=true}=opts
  const locked=feedback!=null,ok=feedback===answer
  const msg=locked?(ok?'Rätt strumpa!  +150':'−75  ·  Rätt strumpa var '+(answer+1)):hint?'Välj den lysande strumpan.  −2 s':'Tryck på strumpan vars bild matchar paketets form.'
  const keys=choices.map((i,n)=>stocking(i,n,n===answer&&(hint||locked)?'lit':feedback===n?'miss':'',locked))
  const stamps=[0,1,2].map(n=>n<round?(receipts[n]?'✓':'×'):n===round?'●':'○').join(' ')
  return `<div class="stockings">
    <div class="wr-top"><span class="kicker">${practice?'Övning':'Julposten'} · ${round+1}/3</span><strong id="remain">${remaining.toFixed(1).replace('.',',')} s</strong></div>
    <div id="sorttime"><i style="width:${100*Math.max(0,Math.min(1,remaining/total))}%"></i></div>
    ${giftFace(gift)}
    <p id="match" aria-live="polite" class="${locked?ok?'yes':'no':''}">${msg}</p>
    <div class="socks"><svg width="0" height="0" style="position:absolute;width:0;height:0"><defs>
      <linearGradient id="wr-wool" x2="1" y2=".45"><stop stop-color="#ac1023"/><stop offset=".4" stop-color="#ef2741"/><stop offset="1" stop-color="#810924"/></linearGradient>
      <linearGradient id="wr-cuff" x2=".1" y2="1"><stop stop-color="#fff"/><stop offset=".63" stop-color="#fff5da"/><stop offset="1" stop-color="#e0b48d"/></linearGradient>
    </defs></svg>${keys.join('')}</div>
    <div class="wr-foot"><span aria-label="Två rätt krävs">${stamps}</span>
      <button class="link" data-action="hint" ${!canHint||remaining<=2||locked?'disabled':''}>${canHint?'Tips · H  −2 s':'Tips använt'}</button>
      ${practice?'<button data-action="home" class="link">Avbryt</button>':''}
    </div>
  </div>`
}
