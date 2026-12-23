// Language selection is kept separate from browser locale. Flags are paired
// with names so the control remains accessible without emoji rendering.
export const languageChoices=[['en','🇬🇧','English'],['sv','🇸🇪','Svenska'],['de','🇩🇪','Deutsch'],['fr','🇫🇷','Français']]
export function languageMenu(current,btn){
 return '<h2>Språkinställningar</h2><div class="language-grid">'+languageChoices.map(([code,flag,name])=>
  '<button data-action="language-'+code+'" class="'+(current===code?'chosen':'')+'" aria-pressed="'+(current===code)+'"><span aria-hidden="true">'+flag+'</span><strong>'+name+'</strong>'+(current===code?' ✓':'')+'</button>').join('')+'</div><div class="row">'+btn('close','Tillbaka')+'</div>'
}
const common=[['ESC / P','Pausa / Fortsätt'],['M','Ljud på eller av'],['F','Helskärm']]
const flight=[['A D / ← →','Styr vänster / höger'],['W S / ↑ ↓','Stig och dyk'],['SHIFT','Turbo'],['Z / B / CTRL','Broms / sladd'],['X','Skjut snöbollar'],['N','Magi / Norrskenssurf'],['J','Ring i bjällran'],['C / R','Växla kamera / håll R för utsikt'],['SPACE','Snabbkast / Landa'],['Drag ↗','Sikta och kasta paket'],['1–4 / H','Sortera paket / Ledtråd']]
const slope=[['A D / ← →','Styr vänster / höger'],['W S / ↑ ↓','Justera lutningen'],['SHIFT','Turbo'],['Z / B / CTRL','Broms'],['SPACE / X','Hopp'],['A / C','↻ 360°-snurr i luften'],['A A / C C','↻ 720°-snurr i luften'],['S / V','⤾ Backflip i luften']]
export function trickKey(q,code){
 if(!q)return null
 if(code==='Space'||code==='KeyX')return 'jump'
 if(code==='KeyC'||q.air||q.hop){
   if(code==='KeyA'||code==='KeyC')return 'spin'
   if(code==='KeyS'||code==='KeyV')return 'flip'
 }
 if(code==='KeyV')return 'flip'
 return null
}
const padDrive=[['L','Styrning'],['RT','Turbo'],['LT / B','Broms / sladd']]
const padFlight=[...padDrive,['X','Skjut snöbollar'],['A','Snabbkast / Landa'],['Y','Magi / Norrskenssurf'],['RB + R','Sikta och kasta paket']]
const padSlope=[...padDrive,['A','Hopp'],['X ↻','360°-snurr'],['X X ↻','720°-snurr'],['Y ⤾','Backflip']]
export function briefControls(run,touch,controller=false){
 const rows=controller?(run?.descent?padSlope:padFlight):run?.descent
   ?touch?[['↕','Hopp'],['↻ 360°','Snurr'],['↻ 720°','Snurr ×2'],['⤾','Backflip'],['✦','Turbo'],['■','Broms']]
     :[['WASD','Styrning'],['SPACE','Hopp'],['A ↻','360°-snurr'],['A A ↻','720°-snurr'],['S ⤾','Backflip'],['SHIFT','Turbo'],['Z','Broms']]
   :touch?[['◉','Styrning'],['✦','Turbo'],['■','Broms'],['❄','Skjut snöbollar'],['↗','Sikta och kasta paket']]
     :[['WASD','Styrning'],['SHIFT','Turbo'],['Z','Broms'],['X','Skjut snöbollar'],['SPACE','Snabbkast / Landa'],['N','Magi / Norrskenssurf']]
 return rows.map(([key,label])=>'<span><kbd>'+key+'</kbd>'+label+'</span>').join('')
}
export function controlsGuide(run,touch,controller=false){
 const entries=controller?[...(run?.descent?padSlope:[...padFlight,['R3','Ring i bjällran'],['LB','Växla kamera'],['← → A / Y','Sortera paket / Ledtråd']]),['Start','Pausa / Fortsätt'],['View','Ljud på eller av']]:[...(run?.descent?slope:flight),...common]
 const intro=controller?(run?.descent?'A Hopp · X ↻ 360° · X X ↻ 720° · Y ⤾ Backflip':'Håll RB och sikta med höger spak. Släpp RB för att kasta.'):touch?(run?.descent?'Styr med tummen. Tryck Hopp och sedan Snurr (två gånger för 720°) eller Backflip.':'Styr med tummen. Använd knapparna på skärmen och svep för att kasta.'):''
 return '<div class="control-guide"><h3>'+(controller?'Handkontroll':'Kontroller')+'</h3><div class="control-grid">'+entries.map(([key,label])=>'<div><kbd>'+key+'</kbd><span>'+label+'</span></div>').join('')+'</div>'+(intro?'<p>'+intro+'</p>':'')+'</div>'
}
