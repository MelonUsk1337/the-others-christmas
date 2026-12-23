import words from './phrases.js'
import ui from './screens.js'
export const locales=['sv','en','de','fr']
export let lang=0
const rows=[...words,...ui,
 ['Lämna helskärm','Exit full screen','Vollbild verlassen','Quitter le plein écran'],
 ['Webbläsaren tillåter inte helskärm.','Full screen is unavailable in this browser.','Dieser Browser erlaubt kein Vollbild.','Ce navigateur ne permet pas le plein écran.'],
 ['Öppna i Safari. Välj Dela → Lägg till på hemskärmen. Aktivera Öppna som webbapp om valet visas. Starta spelet från ikonen.','Open in Safari. Tap Share → Add to Home Screen. Turn on Open as Web App if shown. Launch the game from its icon.','In Safari öffnen. Teilen → Zum Home-Bildschirm wählen. Falls verfügbar, Als Web-App öffnen aktivieren. Dann über das Symbol starten.','Ouvrez le jeu dans Safari. Touchez Partager → Sur l’écran d’accueil. Activez Ouvrir comme app web si proposé. Lancez le jeu depuis son icône.'],
 ['Öppna spelet i mobilens webbläsare. Välj helskärm eller Lägg till på startskärmen i menyn.','Open the game in your mobile browser. Try full screen or choose Add to Home screen from the menu.','Öffne das Spiel im Browser deines Handys. Wähle Vollbild oder im Menü Zum Startbildschirm hinzufügen.','Ouvrez le jeu dans le navigateur du téléphone. Essayez le plein écran ou choisissez Ajouter à l’écran d’accueil dans le menu.'],
 ['Handkontroll','Gamepad','Controller','Manette'],
 ['Håll RB och sikta med höger spak. Släpp RB för att kasta.','Hold RB and aim with the right stick. Release RB to throw.','Halte RB und ziele mit dem rechten Stick. Lass RB zum Werfen los.','Maintiens RB et vise avec le stick droit. Relâche RB pour lancer.'],
 ['A Hopp · X ↻ 360° · X X ↻ 720° · Y ⤾ Backflip','A Jump · X ↻ 360° · X X ↻ 720° · Y ⤾ Backflip','A Sprung · X ↻ 360° · X X ↻ 720° · Y ⤾ Rückwärtssalto','A Saut · X ↻ 360° · X X ↻ 720° · Y ⤾ Salto arrière'],
 ['Växla kamera','Switch camera','Kamera wechseln','Changer de caméra'],
 ['RB + höger spak · Släpp RB','RB + right stick · Release RB','RB + rechter Stick · RB loslassen','RB + stick droit · Relâche RB'],
 ['Språkinställningar','Language Settings','Spracheinstellungen','Paramètres de langue'],
 ['Boka ett möte','Book a meeting','Termin buchen','Réserver un rendez-vous'],
 ['Tomtemor','Mrs Claus','Frau Weihnachtsmann','Mère Noël'],
 ['Stortomten','Head Santa','Oberweihnachtsmann','Grand Père Noël'],
 ['360°-snurr i luften','360° spin in air','360°-Drehung in der Luft','Rotation 360° en l’air'],
 ['720°-snurr i luften','720° spin in air','720°-Drehung in der Luft','Rotation 720° en l’air'],
 ['Backflip i luften','Backflip in air','Rückwärtssalto in der Luft','Salto arrière en l’air'],
 ['Styrning','Steering','Lenkung','Direction'],
 ['Snurr ×2','Spin ×2','Drehung ×2','Rotation ×2'],
 ['SPACE Hopp · A ↻ 360° · A A ↻ 720° · S ⤾ Backflip','SPACE Jump · A ↻ 360° · A A ↻ 720° · S ⤾ Backflip','SPACE Sprung · A ↻ 360° · A A ↻ 720° · S ⤾ Rückwärtssalto','SPACE Saut · A ↻ 360° · A A ↻ 720° · S ⤾ Salto arrière'],
 ['Trick','Tricks','Tricks','Figures'],
 ['Magi / Norrskenssurf','Magic / Aurora surf','Magie / Polarlichtsurfen','Magie / Surf boréal'],
 ['Kontroller','Controls','Steuerung','Commandes'],
 ['Pausa / Fortsätt','Pause / Resume','Pause / Weiter','Pause / Reprendre'],
 ['Styr vänster / höger','Steer left / right','Links / rechts lenken','Tourne à gauche / droite'],
 ['Stig och dyk','Climb and dive','Steigen und tauchen','Monte et plonge'],
 ['Broms / sladd','Brake / drift','Bremsen / driften','Frein / dérapage'],
 ['Skjut snöbollar','Fire snowballs','Schneebälle werfen','Lance des boules de neige'],
 ['Växla kamera / håll R för utsikt','Switch camera / hold R for view','Kamera wechseln / R halten','Change la caméra / maintiens R'],
 ['Snabbkast / Landa','Quick throw / land','Schnellwurf / landen','Lancer rapide / atterrir'],
 ['Sikta och kasta paket','Aim and throw gifts','Zielen und Pakete werfen','Vise et lance les cadeaux'],
 ['Sortera paket / Ledtråd','Sort gifts / hint','Pakete sortieren / Tipp','Trie les cadeaux / indice'],
 ['Justera lutningen','Adjust pitch','Neigung anpassen','Ajuste l’inclinaison'],
 ['360°-snurr','360° spin','360°-Drehung','Rotation 360°'],['720°-snurr','720° spin','720°-Drehung','Rotation 720°'],
 ['Styr med tummen. Tryck Hopp och sedan Snurr (två gånger för 720°) eller Backflip.','Steer with your thumb. Tap Jump then Spin (twice for 720°) or Backflip.','Lenke mit dem Daumen. Tippe auf Sprung, dann Drehung (zweimal für 720°) oder Rückwärtssalto.','Pilote au pouce. Appuie sur Saut puis Rotation (deux fois pour 720°) ou Salto arrière.'],
 ['Styr med tummen. Använd knapparna på skärmen och svep för att kasta.','Steer with your thumb. Use the on-screen buttons and swipe to throw.','Lenke mit dem Daumen. Nutze die Bildschirmtasten und wische zum Werfen.','Pilote au pouce. Utilise les boutons à l’écran et glisse pour lancer.'],
 ['Hopp · Snurr ×2 · Backflip','Jump · Spin ×2 · Backflip','Sprung · Drehung ×2 · Rückwärtssalto','Saut · Rotation ×2 · Salto arrière'],
 ['X Hopp · C 360° · C C 720° · V Backflip · Z Broms','X Jump · C 360° · C C 720° · V Backflip · Z Brake','X Sprung · C 360° · C C 720° · V Rückwärtssalto · Z Bremse','X Saut · C 360° · C C 720° · V Salto arrière · Z Frein'],
 ['Missat trick!','Failed trick!','Trick misslungen!','Figure manquée !'],['Hopp','Jump','Sprung','Saut'],['Snurr','Spin','Drehung','Rotation'],['Backflip','Backflip','Rückwärtssalto','Salto arrière'],
 ['Nissen kastar snöbollar. Väj när du får varningen!','The elf throws snowballs. Dodge when warned!','Der Wichtel wirft Schneebälle. Weiche bei der Warnung aus!','Le lutin lance des boules de neige. Esquive à l’alerte !'],
 ['Nissen laddar en snöboll!','The elf is winding up!','Der Wichtel holt aus!','Le lutin prépare son lancer !'],
 ['Snöboll på väg! Väj!','Incoming snowball! Dodge!','Schneeball im Anflug! Ausweichen!','Boule de neige ! Esquive !'],
 ['Nissens snöboll!','Elf snowball!','Schneeballtreffer!','Touché par le lutin !'],
 ['Takstuds','Roof bounce','Dachtrick','Rebond de toit'],
 ['Sida','Side','Seite','Profil'],['Bakom','Chase','Hinten','Dos'],
 ['Kanon','Cannon','Kanone','Canon'],['Dra uppåt och åt sidan','Drag up and sideways','Nach oben und zur Seite ziehen','Glisse vers le haut et de côté'],
 ['Dra längre','Drag higher','Weiter ziehen','Monte plus'],['Dra kortare','Drag less','Kürzer ziehen','Monte moins'],
 ['Släpp nu!','Release!','Loslassen!','Relâche !'],['Magi','Magic','Magie','Magie'],['Sköld','Shield','Schild','Bouclier'],
 ['Klicka och dra uppåt','Click and drag up','Klicken und hochziehen','Clique et glisse en haut'],['Nytt mål','Next goal','Nächstes Ziel','Prochain défi'],
 ['Medaljer','Medals','Medaillen','Médailles'],['Fullträffar','Bullseyes','Volltreffer','En plein centre'],
 ['Alla ringar','Every ring','Alle Ringe','Tous les anneaux'],['Ingen skada','No damage','Ohne Schaden','Sans dégâts'],
 ['Fånga nissen','Catch the elf','Wichtel fangen','Attrape le lutin'],['Alla brev','All letters','Alle Briefe','Toutes les lettres'],
 ['Huvudstopp','Main stops','Hauptstopps','Étapes clés'],['Brev','Letters','Briefe','Lettres'],['adresser','addresses','Adressen','adresses'],
 ['Kvarter','Districts','Viertel','Quartiers'],['Skjut','Shoot','Schuss','Tir'],['Kasta','Throw','Wurf','Lancer'],['Lobba','Lob','Lupfen','Lober'],
 ['Fullträff','Bullseye','Volltreffer','Dans le mille'],['I skorstenen','In the chimney','Im Kamin','Dans la cheminée'],['Missat kast','Missed throw','Fehlwurf','Tir raté'],
 ['Klappar','Gifts','Pakete','Cadeaux'],['Svep','Swipe','Wischen','Glisse'],
 ['MELLANSLAG','SPACE','LEERTASTE','ESPACE'],['SKIFT','SHIFT','UMSCHALT','MAJ'],
 ['Kasta på grönt','Throw on green','Bei Grün werfen','Lance au vert'],['Öva julposten','Practice sorting','Sortieren üben','Entraînement'],
 ['Rekord','Best','Rekord','Record'],['Broms','Brake','Bremse','Frein'],['Språk','Language','Sprache','Langue']
]
const dict=new Map(rows.map(row=>[row[0].toLowerCase(),row]))
const find=new RegExp('(^|[^a-zåäöé])('+[...dict.keys()].filter(Boolean).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?=$|[^a-zåäöé])','gi')
export function setLanguage(code){lang=Math.max(0,locales.indexOf(code))}
export function tr(s){
 if(!lang||typeof s!=='string'||!/[a-zåäö]/i.test(s))return s
 return s.replace(find,(_,prefix,key)=>prefix+(dict.get(key.toLowerCase())?.[lang]??key))
}
// Only translate UI text and accessible labels. Never rewrite ids, SVG paths,
// styles, user filenames, action attributes or data loaded into game state.
export function translateHTML(html){
 if(!lang)return html
 return html.replace(/<[^>]*>|[^<]+/g,part=>part[0]==='<'?part.replace(/(aria-label|title)="([^"]*)"/g,(_,k,v)=>k+'="'+tr(v)+'"'):tr(part))
}
