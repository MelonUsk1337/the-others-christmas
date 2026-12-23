// Real-time cinematics use the original game scenery and animated sleigh.
// The clock is paused during the film, and the final shot eases to gameplay.
export const films=[
 {duration:13, title:['Midnattsuppdraget','The midnight mission','Die Mitternachtsmission','La mission de minuit'],beats:[
  [0,['En natt. Fem platser. Hela julen hänger på dig!','One night. Five destinations. Christmas depends on you!','Eine Nacht. Fünf Ziele. Weihnachten liegt in deiner Hand!','Une nuit. Cinq destinations. Noël dépend de toi !']],
  [3.3,['Få ut så många klappar som möjligt innan tiden tar slut.','Deliver as many gifts as you can before time runs out.','Liefere so viele Geschenke wie möglich, bevor die Zeit abläuft.','Livre autant de cadeaux que possible avant la fin du temps.']],
  [6.8,['Följ guldringarna. Sikta och svep för att kasta klappar.','Follow the gold rings. Aim and swipe to throw gifts.','Folge den Goldringen. Ziele und wische, um Pakete zu werfen.','Suis les anneaux dorés. Vise et glisse pour lancer les cadeaux.']],
  [10,['Landa på tak, matcha klappar med strumpor. Nu kör vi!','Land on roofs, match gifts to stockings. Let’s go!','Lande auf Dächern, ordne Geschenke den Strümpfen zu. Los!','Pose-toi sur les toits, associe cadeaux et chaussettes. En route !']]]},
 {duration:9,title:['Ljusens stad','City of lights','Stadt der Lichter','La ville lumière'],beats:[
  [0,['Från norrskenet till Seines gyllene tak.','From the northern lights to the golden rooftops of the Seine.','Vom Nordlicht zu den goldenen Dächern an der Seine.','Des aurores boréales aux toits dorés de la Seine.']],
  [4,['Barnen i Paris väntar. Se upp för nissen!','The children of Paris are waiting. Watch out for the elf!','Die Kinder von Paris warten. Vorsicht vor dem Wichtel!','Les enfants de Paris attendent. Gare au lutin !']]]},
 {duration:9,title:['Neonnatten','Neon night','Neonnacht','Nuit néon'],beats:[
  [0,['Över molnen väntar Tokyo, en ocean av neon.','Beyond the clouds, Tokyo awaits in an ocean of neon.','Über den Wolken wartet Tokio, ein Meer aus Neon.','Au-delà des nuages, Tokyo attend dans un océan de néons.']],
  [4,['Ovädret drar in. Håll kursen mellan höghusen.','A storm is rolling in. Hold your course between the towers.','Ein Gewitter zieht auf. Halte Kurs zwischen den Türmen.','L’orage approche. Garde le cap entre les tours.']]]},
 {duration:8,title:['Manhattan!','Manhattan!','Manhattan!','Manhattan !'],beats:[
  [0,['New York glittrar som en miljon julgransljus.','New York sparkles like a million Christmas lights.','New York funkelt wie eine Million Weihnachtslichter.','New York scintille comme un million de lumières de Noël.']],
  [4,['Men isen på skyskraporna är farlig. Håll i dig!','But the ice on the skyscrapers is dangerous. Hang on!','Doch das Eis an den Wolkenkratzern ist gefährlich. Halt dich fest!','Mais la glace sur les gratte-ciel est dangereuse. Accroche-toi !']]]},
 {duration:9,title:['Jul i paradiset','Christmas in paradise','Weihnachten im Paradies','Noël au paradis'],beats:[
  [0,['Sista etappen: Karibiska kusten i Costa Rica.','Final leg: the Caribbean coast of Costa Rica.','Letzte Etappe: die Karibikküste Costa Ricas.','Dernière étape : la côte caraïbe du Costa Rica.']],
  [4,['Se upp för apor och hungriga fiskar. De sista klapparna måste fram!','Watch out for monkeys and hungry fish. Deliver the last gifts!','Vorsicht vor Affen und hungrigen Fischen. Die letzten Geschenke warten!','Attention aux singes et poissons affamés. Livre les derniers cadeaux !']]]}
]
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export function filmText(n,remaining,lang){
 const f=films[n],t=Math.max(0,Math.min(f.duration,(1-remaining)*f.duration))
 return [f.title[lang],f.beats.findLast?f.beats.findLast(x=>x[0]<=t)[1][lang]:f.beats.filter(x=>x[0]<=t).at(-1)[1][lang]]
}
// Offsets are relative to the current sleigh (world Z=-s). Each shot has
// a distinct arc, framed by the existing environment. No physics mutation.
const paths=[
 [[-32,15,40,0,3,-14,48],[-10,7,9,0,1,-5,50],[6,3,-12,0,1,-5,49],[0,0,0,0,0,0,0]],
 [[-38,17,26,0,-12,-95,45],[-19,7,15,0,-9,-55,51],[8,2,2,0,-4,-12,48],[0,0,0,0,0,0,0]],
 [[26,29,30,-12,-9,-85,53],[9,9,10,0,-10,-33,55],[-12,0,-4,0,1,-9,50],[0,0,0,0,0,0,0]],
 [[-50,22,34,8,-14,-97,47],[-23,13,16,5,-12,-55,48],[8,3,7,2,-3,-12,54],[0,0,0,0,0,0,0]],
 [[44,25,30,4,-18,-79,49],[24,12,12,2,-6,-53,51],[-10,1,1,0,0,-12,55],[0,0,0,0,0,0,0]]
]
export function cinematicPose(n,remaining,p,camera,aim){
 if(remaining<=0)return
 const progress=Math.max(0,1-remaining), u=Math.min(2.999999,progress*3),i=Math.floor(u),f=ease(u-i)
 const a=paths[n][i],b=paths[n][i+1],q=a.map((v,k)=>v+(b[k]-v)*f)
 const weight=1-ease((progress-.77)/.23)
 const x=p.x+q[0],y=Math.max(2.8,p.y+q[1]),z=-p.s+q[2]
 camera.position.x+=(x-camera.position.x)*weight
 camera.position.y+=(y-camera.position.y)*weight
 camera.position.z+=(z-camera.position.z)*weight
 aim.x+=(p.x+q[3]-aim.x)*weight
 aim.y+=(Math.max(1,p.y+q[4])-aim.y)*weight
 aim.z+=(-p.s+q[5]-aim.z)*weight
 camera.fov+=(Math.max(40,q[6])+Math.max(0,1-camera.aspect)*12-camera.fov)*weight
}
