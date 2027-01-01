/* Lektielyn 2.2 — voksenspørgsmål. Samme bank i gæstetilstand og Supabase.
 * Skill-navne bruges til fokusøvelser. 'correct' er altid en tekststreng.
 * Kør node adult-bank.js --sql for en transaktion der kun erstatter niveau 2.
 */
(function(root) {
  "use strict";
  const bank = [];
  let seed = 924773;
  function shuffle(xs) {
    xs = [...xs];
    for (let i=xs.length-1;i>0;i--) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      const j = seed%(i+1);
      [xs[i],xs[j]]=[xs[j],xs[i]];
    }
    return xs;
  }
  const fmt = n => typeof n==="number" ? String(Math.round(n*10000)/10000).replace(".",",") : n;
  function add(subject, skill, text, correct, wrong, why, pic) {
    correct=String(fmt(correct));
    const options=[...new Set([correct,...wrong.map(x=>String(fmt(x)))])];
    const q={subject,skill,text,correct,options:shuffle(options),why};
    if(pic) q.pic=pic;
    if(!bank.some(x=>x.subject===q.subject&&x.text===q.text&&x.correct===q.correct&&x.why===q.why)) bank.push(q);
  }
  const math=(skill,text,correct,wrong,why)=>add(0,skill,text,correct,wrong,why);
  // Varierede regnetyper. Variation i både fremgangsmåde og hverdagskontekst.
  for(let i=0;i<32;i++){
    const a=3+i%8,b=2+Math.floor(i/8),c=12+i,d=5+i%7,p=[10,15,20,25,30,40,50,60][i%8],base=100+20*i;
    math("Omvendt procent",`Efter ${p} % rabat er prisen ${fmt(base*(100-p)/100)} kr. Hvad var prisen før rabat i kr.?`,base,[base+20,base-20],`Divider ${fmt(base*(100-p)/100)} med ${fmt((100-p)/100)} = ${base}.`);
    math("Procentvis ændring",`En billet stiger fra ${base} til ${fmt(base*(1+p/100))} kr. Hvor mange procent stiger prisen?`,p,[p+5,p-5],`Stigningen er ${fmt(base*p/100)} kr. Divider med ${base} og gang med 100.`);
    math("Procentpoint",`Andelen går fra ${20+i} % til ${20+i+d} %. Hvor mange procentpoint er stigningen?`,d,[d+1,d+3],`Procentpoint er forskellen: ${20+i+d} − ${20+i} = ${d}.`);
    math("Rabat i flere trin",`Først gives ${p} % rabat, derefter 10 % på den nye pris. Hvor stor er den samlede rabat i procent?`,100-(100-p)*.9,[p+10,p-5],`Du betaler ${fmt((100-p)*.9)} % af startprisen, så rabatten er ${fmt(100-(100-p)*.9)} %.`);
    math("Moms",`En faktura lyder på ${base*1.25} kr. inklusive 25 % moms. Hvad er momsen i kroner?`,base/4,[base/5,base/2],`Prisen uden moms er ${base} kr. Momsen er en fjerdedel af ${base}.`);
    const rate=[2,4,5,10][i%4],start=1000+100*i;
    const growth=Math.round(start*(1+rate/100)**2*100)/100;
    math("Rentes rente",`Du sætter ${start} kr. ind til ${rate} % årlig rente. Hvad er saldoen efter to år i kr. (afrundet til to decimaler)?`,growth,[Math.round(start*(1+rate/50)*100)/100,Math.round(start*(1+rate/100)*100)/100],`Gang ${start} med ${fmt(1+rate/100)} to gange; det giver ${fmt(growth)} kr.`);
    math("Forhold",`En opskrift bruger saft og vand i forholdet 1:${a}. Der er ${(a+1)*c} cl i alt. Hvor mange cl er saften?`,c,[a*c,(a+1)*c],`Der er ${a+1} lige store dele. Saften er én del: ${(a+1)*c} ÷ ${a+1} = ${c}.`);
    math("Enhedspris",`En pose på ${a*250} g koster ${a*c} kr. Hvad er kiloprisen i kr.?`,4*c,[2*c,8*c],`Der er ${fmt(a/4)} kg. Divider ${a*c} med ${fmt(a/4)} = ${4*c}.`);
    math("Valuta og kurs",`Ved en kurs på ${700+5*i} kr. pr. 100 euro, hvad koster ${a*20} euro i kroner?`,(700+5*i)*a/5,[(700+5*i)*a/4,(700+5*i)*a/10],`Gang kursen med ${a*20} og divider med 100.`);
    math("Brøker",`Hvad er ${a}/${a+b} af ${(a+b)*c}?`,a*c,[(a+1)*c,(a+b)*c],`Del ${(a+b)*c} med ${a+b} og gang de ${c} med ${a}.`);
    // Forhold og brøkregning med svar formateret ens.
    math("Brøkregning",`Hvad er ${a}/${a+b} − ${a-1}/${a+b}?`,`1/${a+b}`,[`1/${a+b+1}`,`2/${a+b}`],`Nævnerne er ens: træk tællerne fra hinanden. ${a} − ${a-1} = 1.`);
    math("Decimaltal",`Hvad er ${fmt(a/10)} × ${fmt(c/10)}?`,a*c/100,[a*c/10,a*c/1000],`Gang ${a} med ${c}, og flyt kommaet to pladser mod venstre. Svaret er ${fmt(a*c/100)}.`);
    math("Regningsarternes rækkefølge",`Hvad er ${c} + ${a} × (${b} + ${d})?`,c+a*(b+d),[(c+a)*(b+d),c+a*b+d],`Parentesen først: ${b+d}. Gang derefter med ${a}, og læg til sidst ${c} til.`);
    math("Negative tal",`Temperaturen er −${a} °C, stiger ${c} grader og falder derefter ${d} grader. Hvad viser termometeret nu i °C?`,-a+c-d,[-a+c+d,a+c-d],`Regn −${a} + ${c} − ${d} = ${-a+c-d}.`);
    math("Ligninger",`Find x: ${a}(x − ${b}) = ${a*c}.`,c+b,[c-b,c],`Divider med ${a}: x − ${b} = ${c}. Læg ${b} til.`);
    math("Ligninger på begge sider",`Find x: ${a+2}x + ${d} = ${a}x + ${2*c+d}.`,c,[c+d,2*c],`Træk ${a}x og ${d} fra begge sider. Så står der 2x = ${2*c}.`);
    math("Potens",`Hvad er ${a}² − ${a-1}² + ${c}?`,2*a-1+c,[2*a+c,2*a-2+c],`Forskellen mellem kvadraterne er 2 × ${a} − 1. Læg ${c} til.`);
    math("Kvadratrødder",`Hvad er √${c*c} + ${a}?`,c+a,[c-a,2*c+a],`Kvadratroden af ${c*c} er ${c}. Læg ${a} til.`);
    math("Talrækker",`Find næste tal: ${c}, ${c+a}, ${c+2*a+1}, ${c+3*a+3}, …`,c+4*a+6,[c+4*a+3,c+4*a+4],`Forskellene er ${a}, ${a+1}, ${a+2}. Den næste forskel er ${a+3}.`);
    math("Pythagoras",`En retvinklet trekant har kateter på ${3*c} cm og ${4*c} cm. Hvor lang er hypotenusen i cm?`,5*c,[7*c,6*c],`√((3 × ${c})² + (4 × ${c})²) = 5 × ${c} = ${5*c}.`);
    math("Areal",`En have på ${c} m × ${a+4} m har et skur på ${b} m × ${a} m. Hvor mange m² er der tilbage?`,c*(a+4)-b*a,[c*(a+4)+b*a,c*(a+4)-b],`Havens areal er ${c*(a+4)} m². Træk skurets ${b*a} m² fra.`);
    math("Rumfang",`Et akvarium måler ${a*10} × ${b*10} × ${c} cm. Hvor mange liter rummer det?`,a*b*c/10,[a*b*c,a*b*c/100],`Gang målene sammen: ${a*b*c*100} cm³. 1 liter = 1.000 cm³.`);
    math("Cirkel",`En cirkel har radius ${c} cm. Hvad er omkredsen i cm, afrundet til nærmeste hele tal (brug π ≈ 3,14)?`,Math.round(6.28*c),[Math.round(3.14*c),Math.round(6.28*c)+3],`Omkreds = 2 × π × radius = 2 × 3,14 × ${c} ≈ ${Math.round(6.28*c)} cm.`);
    math("Målestok",`På et kort i målestok 1:${5000* b} er afstanden ${c} cm. Hvor mange meter er det i virkeligheden?`,50*b*c,[5*b*c,100*b*c],`Hver cm svarer til ${50*b} m. Gang med ${c}.`);
    math("Fart og tid",`En bil kører ${c*a} km på ${a*10} minutter. Hvad er gennemsnitsfarten i km/t?`,c*6,[c*3,c*12],`Tiden er ${a*10}/60 timer. Divider afstanden med tiden: ${c*6} km/t.`);
    math("Løbetempo",`En løber tilbagelægger ${a} km på ${a*(c%3+4)+Math.floor(a*15/60)} minutter og ${a*15%60} sekunder. Hvad er tempoet pr. km?`,`${c%3+4}:15 min/km`,[`${c%3+4}:30 min/km`,`${c%3+5}:15 min/km`],`Omregn den samlede tid til sekunder og divider med ${a}: ${c%3+4} min og 15 sek pr. km.`);
    math("Tid og pauser",`Et tog afgår kl. 13:${String(i+10).padStart(2,"0")}. Turen varer ${c} minutter, med yderligere ${b} minutters forsinkelse. Hvornår ankommer toget?`,`${13+Math.floor((i+10+c+b)/60)}:${String((i+10+c+b)%60).padStart(2,"0")}`,[`${13+Math.floor((i+10+c)/60)}:${String((i+10+c)%60).padStart(2,"0")}`,`${13+Math.floor((i+10+c+b+5)/60)}:${String((i+10+c+b+5)%60).padStart(2,"0")}`],`Læg ${c+b} minutter til afgangstidspunktet. Husk at skifte time efter 59 minutter.`);
    math("Arbejdshastighed",`${a} personer bruger ${c*2} timer på et arbejde. Hvor længe tager det med ${a*2} personer, hvis alle arbejder lige hurtigt og arbejdet kan deles ligeligt?`,c,[c*2,c*4],`Dobbelt så mange personer bruger halvt så lang tid: ${c*2} ÷ 2 = ${c} timer.`);
    // Svar i procent er heltal, hvis posen har 20 kugler.
    let total=20+20*Math.floor(i/15),red=(3+i%15)*total/20,blue=total-red;
    math("Sandsynlighed",`En pose har ${red} røde og ${blue} blå kugler. Hvad er sandsynligheden i procent for at trække en blå kugle tilfældigt?`,blue/total*100,[blue/total*100-5,blue/total*100+5],`Der er ${total} kugler i alt. ${blue}/${total} × 100 = ${blue/total*100} %.`);
    math("Kombinatorik",`En menu har ${a} forretter, ${b} hovedretter og ${d} desserter. Hvor mange menuer kan man sammensætte med én fra hver gruppe?`,a*b*d,[a+b+d,a*b*d+a],`For hver forret kan du vælge enhver hovedret og dessert: ${a} × ${b} × ${d}.`);
    math("Gennemsnit",`Fem målinger skal i gennemsnit være ${c}. De første fire er ${c-a}, ${c+b}, ${c+1} og ${c-2}. Hvad skal den sidste være?`,c+a-b+1,[c+a-b,c+a-b+2],`Summen skal være ${5*c}. De første fire summerer til ${4*c-a+b-1}, så der mangler ${c+a-b+1}.`);
    math("Median",`Find medianen af tallene ${c+a+4}, ${c-2}, ${c}, ${c+a}, ${c-1}.`,c,[c-1,c+a],`Sorter tallene: ${c-2}, ${c-1}, ${c}, ${c+a}, ${c+a+4}. Medianen er det midterste tal.`);
    math("Vægtet gennemsnit",`Du køber ${a} kg af en vare til ${c} kr./kg og ${2*a} kg til ${c+3*d} kr./kg. Hvad er gennemsnitsprisen i kr./kg?`,c+2*d,[c+3*d,c+d],`Pris i alt: ${a*c+2*a*(c+3*d)} kr. Divider med ${3*a} kg. Den dyre vare vejer dobbelt så meget.`);
    math("Fordeling",`En regning på ${a*c} kr. deles ligeligt mellem ${a} personer. Der lægges 10 % drikkepenge til. Hvad betaler hver person i kr.?`,c*1.1,[c,c*1.2],`Hver betaler ${c} kr. plus 10 %, altså ${fmt(c*1.1)} kr.`);
    math("Enhedsomregning",`Hvor mange milliliter er ${fmt(c/10)} liter plus ${a*25} ml?`,c*100+a*25,[c*10+a*25,c*1000+a*25],`1 liter er 1.000 ml. ${fmt(c/10)} liter = ${c*100} ml; læg ${a*25} ml til.`);
    math("Økonomi",`Et abonnement koster ${c*5} kr. pr. måned. Ved årsbetaling får du to måneder gratis. Hvor meget sparer du på et år i kroner?`,c*10,[c*5,c*15],`To måneders betaling spares: 2 × ${c*5} = ${c*10} kr.`);
  }
  // Almindelige vanskelige danske ord – alle forkerte svar er bevidste stavefejl.
  const spell=`akkompagnement|akompagnement|akkompangement
akkompagnere|akompagnere|akkompangere
akkumulere|akumulere|akkummulere
akvarel|akvarell|akkvarel
ambitiøs|ambitsiøs|ambitionøs
ambivalens|ambivalanc|ambivallens
analfabetisme|analfabettisme|analfabetissme
anonymitet|anonymnitet|anonymittet
antropologi|anthropologi|antropollogi
apokalyptisk|apokalybtisk|apokalyptiskk
arkæologi|arkeologi|arkæollogi
assimilere|asimilere|assimmilere
asymmetrisk|assymmetrisk|asymetrisk
atmosfærisk|atmosferisk|atmosfærrisk
autentisk|authentisk|autenttisk
autoritær|autorritær|autoriter
ballast|balast|ballasst
bevidsthed|bevissthed|bevisthed
bibliografi|biblliografi|bibliografy
bureaukrati|byrokrati|beaurokrati
chikane|chikkane|chikagne
cirkulation|cirkullation|cirkulasjon
deklaration|dekklaration|dekleration
desillusioneret|desilusioneret|desillusionneret
differentiere|diferentiere|differensiere
dilemma|dillemma|dilema
disciplin|diciplin|disiplin
diskrepans|diskreppans|diskrepanc
disproportion|disproporttion|dissproportion
dokumentation|dokkumentation|dokumentassion
effektivisering|efektivisering|effektivissering
eklektisk|ekklektisk|eklekttisk
ekspedition|expedition|ekspedittion
eksperiment|experiment|eksperimment
eksplicit|explicit|eksplisit
ekspropriation|ekspropiation|ekspropriasion
ekstrapolation|extrapolation|ekstrapollation
emancipation|emmansipation|emancipattion
entreprenør|entrepenør|entrepprenør
etymologi|etimologi|etymollogi
eufemisme|eufemissme|eufemmisme
evangelium|evangellium|evangelumm
facilitere|facillitere|facilittere
filosofisk|filossofisk|filosoffisk
fleksibilitet|fleksibillitet|flexibilitet
forudsætning|forudsetning|forrudsætning
frappere|frapere|frapperre
frustration|frustation|frustrassion
fundamentalt|fundammentalt|fundamentallt
generaliserende|genneraliserende|generaliserene
gennemslagskraft|genemslagskraft|gennemslagsskraft
geopolitisk|geopollitisk|geopolittisk
grammatisk|gramatisk|grammattisk
hierarki|hirarki|hierarkki
hypotetisk|hypottetisk|hypothetisk
identifikation|identiffikation|identifikassion
illusion|ilusion|illussion
immanent|imanent|immannent
implicit|implisit|implicitt
improvisation|improvisassion|improvissation
indskrænke|indskrenke|indskrænnke
indvending|indvennding|indvendding
infrastruktur|infrastuktur|infrastrukktur
innovation|inovation|innovattion
insinuation|insinnuation|insinuattion
integritet|integrritet|integrittet
intellektuel|intelektuel|intellektuell
intelligens|inteligens|intelligenss
interferens|interfferens|interferenss
intervention|interventtion|intervension
irrelevant|irelevant|irrellevant
irritation|iritation|irritattion
jurisdiktion|jurisdktion|jurisdikktion
kalligrafi|kaligrafi|kalliggrafi
koalition|koalittion|koallition
kollektiv|kolektiv|kollecktiv
kommentator|komentator|kommentattor
kommission|komision|kommision
komplementær|komplemmentær|komplementtær
kompliceret|kompliseret|komplisseret
koncession|koncesion|koncesssion
konfiguration|konfigurration|konfigurassion
konglomerat|konglommerat|konglomeratt
konjunktur|konjunngtur|konjunkktur
konkurrencedygtig|konkurencedygtig|konkurrancedygtig
konnotation|konotation|konnotattion
konsekvent|konsekvennt|consekvent
konsensus|konsensuss|konssensus
korrespondance|korespondance|korrespondanse
kriterium|kriterrium|kritterium
legitimitet|legittimitet|legitimitett
litteratur|literatur|litterratur
logistik|logisstik|logistikk
manipulation|manippulation|manipulassion
metaforisk|mettaforisk|metaforrisk
metamorfose|metamorffose|metamorfosse
metodologi|metodollogi|metodologgi
mytologi|mytollogi|mythologi
negligere|neglligere|negligerre
nomenklatur|nomenklattur|nomenkllatur
nostalgi|nostallgi|nostalggi
okkult|okult|okkullt
okkupation|okupation|okkupattion
omhyggelig|omhygelig|omhyggellig
opmærksomhed|opmerksomhed|opmærksommhed
ortografi|ortoggrafi|ortograffi
parallel|paralel|parrallel
parlamentarisk|parlammentarisk|parlamentarrisk
perception|perseption|percepttion
perifer|periffer|perifær
permanent|permannent|permanennt
perspektiv|perspecktiv|perspektivv
plagiat|plaggiat|plagiatt
pluralisme|plurallisme|pluralissme
præliminær|prælliminær|præliminnær
prærogativ|prærogattiv|prærrogativ
privilegium|priviligium|privilegieum
professionalisme|profesionalisme|proffessionalisme
proportional|proportionnal|proporttional
psykologisk|psykollogisk|psykologgisk
rationel|rationnell|rattionel
referendum|referendumm|referrendum
refleksion|refleksjon|reflekssion
renæssance|renæsance|renæssanse
resonans|resonnans|resonanss
ressource|resource|ressourcce
retorisk|retorrisk|rettorisk
simultan|simulltan|simultann
skizofreni|skitzofreni|skisofreni
sociologisk|sociollogisk|sociologgisk
sofistikeret|sofisttikeret|sofistikkeret
spontanitet|spontanittet|sponntanitet
statistisk|stattistisk|statisttisk
strategi|strattegi|strateggi
subjektiv|subjekktiv|subjektivv
successivt|succesivt|successivvt
symmetri|symetri|symmettri
synkronisere|synkronissere|synkkronisere
syntetisk|syntettisk|synthetisk
terminologi|terminollogi|terminologgi
terrestrisk|terestrisk|terresttrisk
transaktion|transakttion|transaktionn
transparent|transparrent|transparennt
troværdighed|troverdighed|troværdiged
umiddelbart|umidelbart|umiddelbarrt
uomtvistelig|uomtvisttelig|uomtvistellig
validitet|validittet|valliditet
variabilitet|variabillitet|variabilittet
verificere|verifficere|verificerre
væsentlighed|væsenlighed|væsentligghed
ækvivalent|ækvivallent|ækvivalennt`;
  for(const line of spell.split("\n")){
    let [word,w1,w2]=line.split("|");
    if([w1,w2].some(x=>x.includes(" "))) continue;
    add(1,"Stav ordet","Hvilket ord er stavet rigtigt?",word,[w1,w2],`Det staves ${word}.`);
  }
  // Kontekstbaserede spørgsmål kræver mere end blot at kende ordets udseende.
  function rows(subject,skill,input){
    for(const line of input.trim().split("\n")){
      const [text,correct,w1,w2,why]=line.split("|");
      if(!why)throw Error("Mangler forklaring: "+line);
      add(subject,skill,text,correct,[w1,w2],why);
    }
  }
  rows(1,"Et eller flere ord",`
Hvilken form passer: "Vi går ___ ud fra, at alle kommer."|indtil videre|indtilvidere|ind til videre|Udtrykket skrives indtil videre.
Hvilken form passer: "Han gjorde det ___."|på forhånd|påforhånd|på for hånd|På forhånd er to ord.
Hvilken form passer: "Hun taler ___ flydende engelsk."|i øvrigt|iøvrigt|i-øvrigt|I øvrigt skrives i to ord.
Hvilken form passer: "Det er ___ ikke nødvendigt."|overhovedet|over hovedet|over-hovedet|Overhovedet er ét ord i betydningen slet eller absolut.
Hvilken form passer: "Det er ___ det samme."|stort set|stortset|stort-set|Stort set skrives i to ord.
Hvilken form passer: "Vi går ___ den anden vej."|i stedet|istedet|i-stedet|I stedet skrives i to ord.
Hvilken form passer: "Jeg har ___ to timer til rådighed."|i hvert fald|ihvertfald|i hver fald|I hvert fald består af tre ord.
Hvilken form passer: "Han er ___ god til det."|særdeles|sær deles|sær-deles|Særdeles skrives i ét ord.
Hvilken form passer: "Jeg har ___ ingen kommentarer."|for øvrigt|forøvrigt|for-øvrigt|For øvrigt skrives i to ord.
Hvilken form passer: "Resultatet er ___ tilfredsstillende."|alt i alt|alti alt|altialt|Udtrykket skrives alt i alt.
Hvilken form passer: "Han blev ___ overrasket."|sågar|så gar|så-gar|Sågar er ét ord.
Hvilken form passer: "Hun arbejdede ___ på projektet."|side om side|sideomside|side-om-side|Udtrykket er tre separate ord.
Hvilken form passer: "De gik ___ efter mødet."|hver til sit|hvertilsit|hvert til sit|Udtrykket er hver til sit.
Hvilken form passer: "Hun har ___ besluttet sig."|for længst|forlængst|for-længst|For længst skrives i to ord.
Hvad er den korrekte sammensætning: et kort til et medlemskab?|medlemskort|medlemsskort|medlems kort|Medlemskort er ét ord med ét s som fugebogstav.
Hvad er den korrekte sammensætning: et møde for forældre?|forældremøde|forældre møde|forældresmøde|Forældremøde skrives i ét ord uden fuge-s.
Hvad er den korrekte sammensætning: en plan for projektet?|projektplan|projekt plan|projektsplan|Projektplan skrives i ét ord.
Hvad er den korrekte sammensætning: et udvalg for arbejdsmiljø?|arbejdsmiljøudvalg|arbejdsmiljø udvalg|arbejds miljøudvalg|Sammensatte navneord skrives sammen.
Hvad er den korrekte sammensætning: et kursus i efteruddannelse?|efteruddannelseskursus|efter uddannelses kursus|efteruddannelse kursus|Efteruddannelseskursus er ét ord med fuge-s.
Hvad er den korrekte form, når noget er gjort af sig selv?|automatisk|automat tisk|automatiskk|Automatisk staves med ét t mellem a og i.
`);
  rows(2,"Sætningsanalyse",`
Hvad er det egentlige grundled i "I går kom der tre beskeder"?|tre beskeder|i går|kom|Tre beskeder er det egentlige grundled; der er foreløbigt grundled.
Hvilket led er "enestående" i "Oplevelsen var enestående"?|omsagnsled til grundled|direkte objekt|udsagnsled|Enestående beskriver grundleddet gennem verbet var.
Hvilket led er "sin kollega" i "Hun gav sin kollega en bog"?|indirekte objekt|direkte objekt|grundled|Sin kollega er modtageren; en bog er direkte objekt.
Hvilket led er "et godt råd" i "Hun gav ham et godt råd"?|direkte objekt|indirekte objekt|adverbialled|Rådet er det, som gives, og derfor direkte objekt.
Hvad er "selvom det regnede" i "Vi cyklede, selvom det regnede"?|adverbial ledsætning|relativsætning|hovedsætning|Ledsætningen angiver en indrømmelse.
Hvilken type ledsætning er "som du anbefalede" i "Jeg læste bogen, som du anbefalede"?|relativsætning|betingelsessætning|årsagssætning|Som du anbefalede beskriver bogen.
Hvad er "at hun kommer" i "Jeg håber, at hun kommer"?|objektsætning|relativsætning|betingelsessætning|Ledsætningen fungerer som objekt for håber.
Hvad er "at det regner" i "Det er tydeligt, at det regner"?|egentlig grundledssætning|direkte objekt|relativsætning|Det er foreløbigt grundled; at det regner er det egentlige grundled.
Hvilken type ledsætning indledes med "medmindre"?|betingelsessætning|årsagssætning|tidssætning|Medmindre indfører en undtagende betingelse.
Hvilken type ledsætning indledes med "eftersom"?|årsagssætning|tidssætning|betingelsessætning|Eftersom betyder omtrent fordi.
Hvilken type ledsætning indledes med "indtil"?|tidssætning|relativsætning|årsagssætning|Indtil angiver tidspunktet, hvor noget ophører eller ændres.
Hvad er "vistnok" i "Hun er vistnok kommet hjem"?|adverbium|adjektiv|præposition|Vistnok modificerer udsagnet, ikke et navneord.
Hvilken ordklasse tilhører "skønt" i "Skønt hun var træt, fortsatte hun"?|konjunktion|adjektiv|substantiv|Skønt indleder her en indrømmende ledsætning.
Hvilken ordklasse tilhører "trods" i "Trods stormen sejlede skibet"?|præposition|adverbium|verbum|Trods er her en præposition foran stormen.
Hvilket ord er et participium i "De udsolgte billetter blev annulleret"?|annulleret|billetter|blev|Annulleret er kort tillægsform, her i passivkonstruktionen.
Hvilken form af verbet er "at have læst"?|perfektum infinitiv|præteritum|præsens participium|Have + kort tillægsform er perfektum infinitiv.
Hvilket udsagn er i passiv?|Ansøgningen blev vurderet af udvalget.|Udvalget vurderede ansøgningen.|Udvalget har vurderet ansøgningen.|Blev vurderet er passiv med blive.
`);
  rows(2,"Grammatisk præcision",`
Vælg: Hverken chefen ___ medarbejderne kendte svaret.|eller|og|men|Hverken forbindes med eller.
Vælg: Det skal ikke være dyrere ___ nødvendigt.|end|en|som|Ved sammenligning af grad bruges end.
Vælg: Det er vigtigt, at alle ___ ansvar.|tager|tage|taget|Ledsætningen har grundleddet alle og skal have et bøjet verbum.
Vælg: To af de forslag, som bestyrelsen modtog, ___ godkendt i går.|blev|bliver|blevet|I går og passiv kræver blev.
Vælg: Jeg havde hellere set, at han ___ på forhånd.|havde spurgt|har spurgt|ville at spørge|Førdatid passer til den afsluttede, ikke-realiserede handling.
Vælg: Han sagde, at hun havde glemt ___ taske (hendes egen).|sin|hans|deres|Sin henviser til grundleddet hun i ledsætningen.
Vælg: Vi inviterede ___, der havde tilmeldt sig.|dem|de|disse som|Dem er objektformen efter inviterede.
Vælg: ___, der kommer først, får en plads.|De|Dem|Deres|De er grundleddet til får.
Vælg: Der gik ___ tid med arbejdet end forventet.|mindre|færre|mindst|Tid er en mængde, der kan være mindre.
Vælg: Der var ___ afbud end forventet.|færre|mindre|mindst|Afbud kan tælles, så færre passer.
Vælg: Efter mødet ___ rapporten stadig på bordet.|lå|lagde|lagt|At ligge i datid er lå; lægge er en bevægelse.
Vælg: Hun ___ dokumentet på bordet i går.|lagde|lå|ligget|At lægge i datid er lagde.
Vælg: Hendes forklaring synes ___ troværdig.|at være|og være|at er|Efter synes bruges infinitivformen at være her.
Vælg: De forsøgte at ___ virkningen af afgørelsen.|forudse|forudser|forudså|Efter at står navneformen.
Vælg: Vi kan kun ___ konsekvenserne, hvis vi kender årsagen.|vurdere|vurderer|vurderet|Efter kan står navneform uden nutids-r.
Vælg: Efter den lange debat ___ udvalget forslaget i går.|vedtog|vedtaget|vedtagede|Datid af vedtage er vedtog.
Vælg: Både Lea og Lise har ___ i rapporten.|skrevet|skrevede|skriver|Har + kort tillægsform danner førnutid.
Vælg den korrekte flertalsform: flere ___ (af kriterium).|kriterier|kriteriummer|kriteriums|Flertallet af kriterium er kriterier.
Vælg den korrekte flertalsform: flere ___ (af museum).|museer|museummer|museums|Flertallet af museum er museer.
Vælg den korrekte flertalsform: flere ___ (af drama).|dramaer|dramaerne|dramas|Ubestemt flertal er dramaer.
Vælg: Hun har stor respekt ___ sin forgænger.|for|af|på|Fast forbindelse: respekt for.
Vælg: Det afhænger ___, hvor længe det varer.|af|på|for|Fast forbindelse: afhænge af.
Vælg: Vi gjorde ham opmærksom ___ problemet.|på|om|for|Fast forbindelse: opmærksom på.
Vælg: Aftalen trådte ___ kraft sidste år.|i|på|til|Fast forbindelse: træde i kraft.
`);
  rows(2,"Komma uden startkomma",`
Hvilken sætning er korrekt med komma uden startkomma?|Da gæsterne var gået, ryddede vi op.|Da gæsterne var gået ryddede vi op.|Da, gæsterne var gået ryddede vi op.|Der sættes komma efter en foranstillet ledsætning.
Hvilken sætning er korrekt med komma uden startkomma?|Hun sagde at hun kom senere.|Hun, sagde at hun kom senere.|Hun sagde at, hun kom senere.|Der sættes ikke startkomma foran at-ledsætningen.
Hvilken sætning er korrekt med komma uden startkomma?|Hvis du kommer, bliver jeg glad.|Hvis du kommer bliver jeg glad.|Hvis, du kommer bliver jeg glad.|En foranstillet ledsætning afsluttes med komma.
Hvilken sætning er korrekt med komma uden startkomma?|Vi blev hjemme, og de tog af sted.|Vi blev hjemme og de tog af sted.|Vi, blev hjemme og de tog af sted.|To selvstændige helsætninger forbundet af og adskilles af komma.
Hvilken sætning er korrekt med komma uden startkomma?|Hun læste rapporten og skrev et svar.|Hun læste rapporten, og skrev et svar.|Hun læste, rapporten og skrev et svar.|Der er fælles grundled, så der sættes ikke komma foran og.
Hvilken sætning er korrekt med komma uden startkomma?|Planen var god, men den blev ændret.|Planen var god men den blev ændret.|Planen var, god men den blev ændret.|Der skal komma mellem de to helsætninger.
Hvilken sætning er korrekt med komma uden startkomma?|Selvom det regnede, løb vi videre.|Selvom det regnede løb vi videre.|Selvom, det regnede løb vi videre.|Komma efter en foranstillet ledsætning.
Hvilken sætning er korrekt med komma uden startkomma?|Du kan rejse når du har fri.|Du kan, rejse når du har fri.|Du kan rejse når, du har fri.|Der sættes ikke startkomma foran den afsluttende ledsætning.
Hvilken sætning markerer korrekt indskuddet "der var samlet i går" som parentetisk information?|Bestyrelsen, der var samlet i går, traf en beslutning.|Bestyrelsen der var samlet i går traf en beslutning.|Bestyrelsen, der var samlet i går traf en beslutning.|En parentetisk, tilføjende ledsætning sættes mellem kommaer.
Hvilken sætning er korrekt med komma uden startkomma?|Kaffe, te og vand var på bordet.|Kaffe te og vand var på bordet.|Kaffe, te, og vand var på bordet.|Komma mellem de første opremsningsled, men ikke før det sidste og.
`);
  rows(4,"Nuanceret ordforråd",`
What does "to exacerbate a problem" mean?|to make it worse|to conceal it|to resolve it|Exacerbate betyder at forværre.
What does "a tenuous connection" mean?|a weak connection|a permanent connection|an obvious connection|Tenuous betyder svag eller spinkel.
What does "a compelling argument" mean?|a convincing argument|an irrelevant argument|a vague argument|Compelling betyder stærkt overbevisende.
What does "to corroborate a claim" mean?|to support it with evidence|to deny it publicly|to repeat it verbatim|Corroborate betyder at underbygge.
What does "a tacit agreement" mean?|an unspoken agreement|a legally invalid agreement|a temporary agreement|Tacit betyder stiltiende.
What does "to mitigate a risk" mean?|to reduce its severity|to transfer it automatically|to increase its likelihood|Mitigate betyder at afbøde eller begrænse.
What does "to undermine confidence" mean?|to weaken confidence|to restore confidence|to exaggerate confidence|Undermine betyder at underminere eller svække.
What does "an ostensibly simple task" mean?|an apparently simple task|an inherently simple task|an officially assigned task|Ostensibly betyder tilsyneladende.
What does "a negligible difference" mean?|an insignificant difference|an unmeasurable difference|a substantial difference|Negligible betyder ubetydelig.
What does "to scrutinise a proposal" mean?|to examine it closely|to endorse it without question|to abandon it abruptly|Scrutinise betyder at undersøge nøje.
What does "an unprecedented event" mean?|an event with no previous example|an event planned in advance|an event of uncertain origin|Unprecedented betyder uden fortilfælde.
What does "a plausible explanation" mean?|a believable explanation|a proven explanation|an implausible explanation|Plausible betyder troværdig eller sandsynlig.
What does "a stringent requirement" mean?|a strict requirement|a vague requirement|an optional requirement|Stringent betyder streng.
What does "to refute an argument" mean?|to disprove it|to summarise it|to qualify it politely|Refute betyder at modbevise.
What does "an equivocal response" mean?|an ambiguous response|an enthusiastic response|an unequivocal response|Equivocal betyder tvetydig.
What does "an inadvertent error" mean?|an unintentional error|a deliberate error|an obvious error|Inadvertent betyder utilsigtet.
What does "a pervasive influence" mean?|an influence found throughout|an influence restricted to a few|an influence that disappeared|Pervasive betyder gennemgribende eller vidt udbredt.
What does "to relinquish control" mean?|to give up control|to regain control|to exercise control|Relinquish betyder at give afkald på.
What does "a cursory examination" mean?|a brief and superficial examination|a thorough examination|an examination conducted twice|Cursory betyder overfladisk.
What does "to concede a point" mean?|to admit it may be valid|to insist it is false|to ignore it entirely|Concede betyder at indrømme eller medgive.
What does "a contentious issue" mean?|an issue causing disagreement|an issue already settled|an issue nobody cares about|Contentious betyder omstridt.
What does "to preclude a possibility" mean?|to prevent it from occurring|to anticipate it|to put it into practice|Preclude betyder at udelukke.
What does "to uphold a ruling" mean?|to confirm it remains valid|to overturn it|to postpone it|Uphold betyder at stadfæste eller opretholde.
What does "an elusive solution" mean?|a solution difficult to find|a solution easily tested|a solution that is illegal|Elusive betyder svær at få fat på.
What does "a coherent account" mean?|a logically connected account|an incomplete account|an intentionally misleading account|Coherent betyder sammenhængende.
What does "a prudent decision" mean?|a sensible and cautious decision|a hasty decision|a reckless decision|Prudent betyder fornuftig og forsigtig.
What does "an impartial observer" mean?|an unbiased observer|an uninformed observer|an affected observer|Impartial betyder upartisk.
What does "to infer a conclusion" mean?|to draw it from evidence|to announce it as a fact|to reject it prematurely|Infer betyder at udlede.
What does "a redundant clause" mean?|an unnecessary clause|an ambiguous clause|an essential clause|Redundant betyder overflødig.
What does "an intrinsic property" mean?|a property inherent in something|a property acquired from outside|a property that can be removed easily|Intrinsic betyder iboende.
What does "a detrimental effect" mean?|a harmful effect|a beneficial effect|a neutral effect|Detrimental betyder skadelig.
What does "to reconcile two accounts" mean?|to make them consistent|to keep them separate|to discard both|Reconcile betyder her at forene eller afstemme.
What does "a feasible approach" mean?|an approach that can be carried out|an approach that must fail|an approach that is already complete|Feasible betyder gennemførlig.
What does "an astute observation" mean?|a perceptive observation|a carelessly made observation|an irrelevant observation|Astute betyder skarpsindig.
What does "to circumvent a restriction" mean?|to find a way around it|to introduce it|to extend it|Circumvent betyder at omgå.
What does "a provisional agreement" mean?|a temporary agreement|a binding permanent agreement|a historical agreement|Provisional betyder foreløbig.
What does "to substantiate an allegation" mean?|to provide evidence for it|to retract it|to make it anonymously|Substantiate betyder at dokumentere eller underbygge.
What does "a salient feature" mean?|a particularly noteworthy feature|a feature deliberately hidden|a feature with no importance|Salient betyder fremtrædende.
What does "a discrepancy" mean?|a difference between things that should agree|an unexpected opportunity|an exact match|Discrepancy betyder uoverensstemmelse.
What does "to deter someone" mean?|to discourage someone from acting|to instruct someone|to persuade someone to act|Deter betyder afskrække.
What does "a fortuitous encounter" mean?|an encounter occurring by chance|an encounter arranged in advance|an encounter required by law|Fortuitous betyder tilfældig.
What does "envisage" mean?|imagine as a future possibility|avoid thinking about something|inspect something in person|Envisage betyder at forestille sig.
What does "to be oblivious to something" mean?|to be unaware of it|to be highly interested in it|to be responsible for it|Oblivious betyder uvidende om eller uopmærksom på.
What does "a prescriptive rule" mean?|a rule stating what should be done|a rule describing what usually happens|a rule that no longer applies|Prescriptive betyder normgivende.
What does "to allay fears" mean?|to reduce fears|to confirm fears|to spread fears|Allay betyder at dæmpe.
What does "a convoluted explanation" mean?|an excessively complicated explanation|a simple direct explanation|an exceptionally accurate explanation|Convoluted betyder indviklet.
What does "to be cognisant of the risks" mean?|to be aware of the risks|to deny the risks|to be protected from the risks|Cognisant betyder bevidst om.
What does "a sporadic occurrence" mean?|an irregular occurrence|a constant occurrence|a predictable daily occurrence|Sporadic betyder sporadisk eller uregelmæssig.
What does "a retrospective analysis" mean?|an analysis looking back at past events|an analysis predicting future events|an analysis of simultaneous events|Retrospective betyder bagudskuende.
`);
  rows(4,"Idiomer og betydning",`
What does "to read between the lines" mean?|to understand an implied meaning|to skip difficult passages|to translate word for word|Man forstår det, der antydes uden at blive sagt direkte.
What does "to take something with a pinch of salt" mean?|to regard it with scepticism|to accept it as proven|to find it offensive|Man tager et udsagn med et gran salt.
What does "to bite the bullet" mean?|to face something difficult reluctantly|to act without considering consequences|to abandon a difficult task|Man tager mod til sig og gør noget ubehageligt.
What does "to be on the fence" mean?|to be undecided|to strongly oppose something|to be fully committed|Man har endnu ikke valgt side.
What does "to move the goalposts" mean?|to change criteria after the fact|to complete a task early|to explain targets more clearly|Man ændrer spillereglerne undervejs.
What does "to throw in the towel" mean?|to give up|to offer assistance|to make another attempt|Udtrykket betyder at opgive.
What does "to put the cart before the horse" mean?|to do things in the wrong order|to plan carefully|to refuse to work|Man sætter tingene i den forkerte rækkefølge.
What does "to cut corners" mean?|to skip necessary steps to save effort|to solve a problem creatively|to delay a project|Udtrykket betyder at springe over hvor gærdet er lavest.
What does "to go out on a limb" mean?|to take a personal risk|to remove a risk|to seek unanimous approval|Man vover noget, fx ved at udtale sig uden støtte.
What does "to beat around the bush" mean?|to avoid addressing the main point|to exaggerate a minor detail|to give a concise answer|Man taler uden om sagen.
What does "to let sleeping dogs lie" mean?|to avoid reviving a potential conflict|to forgive every mistake|to reveal an important secret|Man lader en gammel strid eller sag ligge.
What does "to add fuel to the fire" mean?|to make a tense situation worse|to resolve a disagreement|to start a new project|Man gør en konflikt værre.
What does "to have a vested interest" mean?|to benefit personally from an outcome|to know nothing about a subject|to be legally required to decide|Man har en personlig interesse i udfaldet.
What does "to turn a blind eye" mean?|to deliberately ignore wrongdoing|to misunderstand accidentally|to investigate closely|Man ser bevidst gennem fingre med noget.
What does "to draw the line" mean?|to set a limit on what is acceptable|to avoid making a decision|to conclude an agreement|Man sætter en grænse.
What does "to leave no stone unturned" mean?|to explore every possibility|to accept the first explanation|to conceal valuable information|Man undersøger alle muligheder.
What does "to weather the storm" mean?|to endure a difficult period|to create a difficult situation|to prepare for a holiday|At komme igennem en vanskelig periode.
What does "to keep someone in the loop" mean?|to keep someone informed|to prevent someone from acting|to give someone complete control|Man holder nogen orienteret.
What does "to get cold feet" mean?|to become nervous about a commitment|to become physically tired|to become certain of a decision|Man bliver nervøs og tøver før en beslutning.
What does "the elephant in the room" mean?|an obvious issue everyone avoids|a minor issue that caused confusion|an unexpected guest|Det er det åbenlyse problem, ingen vil omtale.
`);
  rows(4,"Avanceret engelsk grammatik",`
Choose: Had I known earlier, I ___ differently.|would have acted|will have acted|would act|Third conditional: had known + would have acted.
Choose: Not until the report was published ___ the scale of the problem.|did we understand|we understood|had we understand|Efter et indledende negativt udtryk kommer inversion.
Choose: I would rather you ___ me before making that decision.|consulted|consult|to consult|Would rather + andet grundled bruger normalt datid om et ønske.
Choose: If only I ___ more careful yesterday.|had been|would be|have been|If only + førdatid udtrykker fortidsfortrydelse.
Choose: She insisted that he ___ the document before Friday.|submit|submits|submitting|Mandative subjunctive: grundformen submit efter insisted that.
Choose: No sooner had he arrived ___ the meeting began.|than|when|then|Den faste konstruktion er no sooner ... than.
Choose: Hardly had we sat down ___ the alarm rang.|when|than|that|Den faste konstruktion er hardly ... when.
Choose: Were the plan to fail, we ___ a different approach.|would need|will have needed|had needed|Were ... to angiver en hypotetisk betingelse.
Choose: It is time we ___ the issue seriously.|took|take|have taken|It is time + grundled bruger datid til at udtrykke, at tiden er inde.
Choose: By this time next week, we ___ the project.|will have completed|would complete|had completed|Future perfect bruges om noget afsluttet inden et fremtidigt tidspunkt.
Choose: She has been working here ___ 2019.|since|for|during|Since efterfølges af et begyndelsestidspunkt.
Choose: He denied ___ the confidential file.|having copied|to have copied|that copying|Deny efterfølges af gerundium; having copied angiver en tidligere handling.
Choose: The evidence suggests that the results ___ inaccurate.|are|is|being|Results er flertal og kræver are.
Choose: Neither of the two proposed solutions ___ fully satisfactory (formal singular agreement).|is|are being|have been|Neither kan i formelt sprog behandles som ental; is passer.
Choose: The committee recommended that the deadline ___ extended.|be|is being|to be|Mandative subjunctive bruger be.
Choose: The man ___ car was damaged filed a claim.|whose|whom|which|Whose angiver ejerskab.
Choose: The manager, to ___ I spoke, approved the plan.|whom|whose|which|Efter præpositionen to er whom korrekt.
Choose: Scarcely ___ the door when the phone rang.|had she closed|she closed|has she close|Scarcely først i sætningen kræver inversion.
Choose: If I ___ you, I would reconsider.|were|am|had been|Were bruges i irrealis om en hypotetisk situation.
Choose: Such was the pressure that he ___ resign.|had to|must have|ought|Had to udtrykker nødvendighed i datid.
Choose: He objected to ___ treated unfairly.|being|be|been|To er her præposition og efterfølges af gerundium.
Choose: I look forward to ___ from you.|hearing|hear|heard|To er præposition i look forward to og efterfølges af -ing.
Choose: Despite ___ repeatedly warned, he continued.|being|to be|been|Despite efterfølges af et navneord eller en -ing-form.
Choose: The report is worth ___.|reading|to read|read|Worth efterfølges af gerundium.
Choose: I wish I ___ speak French fluently now.|could|can|will|Wish + could udtrykker et ønske om en evne, man ikke har.
Choose: He needn't ___ so early; the flight was delayed.|have left|had left|leaving|Needn't have + participium betyder, at handlingen var unødvendig.
Choose: The letter ___ yesterday, but it never arrived.|should have been delivered|should be delivering|should had delivered|Should have been + participium er perfekt passiv.
Choose: She was accused ___ deliberately misleading the public.|of|for|to|Fast udtryk: accused of.
Choose: We are accustomed to ___ under pressure.|working|work|worked|To er en præposition efter accustomed, så working er korrekt.
Choose: Only after reading the contract ___ the hidden clause.|did I notice|I did notice|I noticed|Efter indledende only after bruges inversion.
Choose: Under no circumstances ___ this file be shared externally.|should|does|has|Under no circumstances kræver inversion med hjælpeverbum.
Choose: He spoke as though he ___ everything, but he didn't.|knew|knows|has known|As though kan bruge datid til at markere en uvirkelig situation.
Choose: Provided that everyone agrees, we ___ proceed tomorrow.|can|would have|had|Provided that angiver en betingelse; can proceed er korrekt.
Choose: The more carefully you plan, ___ the outcome.|the better|better|the best|Parallel sammenligning: the more ..., the better ....
Choose: Two years ___ passed since we last met.|have|has|had been|Years er grammatisk flertal, og since passer til førnutid.
Choose: She is believed ___ abroad last year.|to have moved|having moved|to moving|Passiv rapportering med fortid bruger to have + participium.
Choose: The data ___ before the analysis began.|had been collected|have collecting|was been collect|Førdatid passiv: had been collected.
Choose: Little ___ that the decision would change everything.|did he know|he knew|had he know|Little i begyndelsen kræver inversion.
Choose: The novel, ___ ending surprised me, is highly acclaimed.|whose|which|whom|Whose kan angive ejerskab også for ting.
Choose: ___ the delay, we arrived before the meeting started.|Notwithstanding|Whereas|Although|Notwithstanding kan stå foran et navneord og betyder trods.
`);
  rows(4,"Dansk til engelsk",`
Hvad betyder "at være tilbøjelig til at gøre noget"?|to be inclined to do something|to be obliged to do something|to be entitled to do something|Inclined betyder tilbøjelig.
Hvad betyder "at tage højde for en faktor"?|to take a factor into account|to put a factor at risk|to take a factor for granted|Take into account betyder tage højde for.
Hvad betyder "at udvise tilbageholdenhed"?|to exercise restraint|to demonstrate resilience|to claim entitlement|Exercise restraint betyder udvise tilbageholdenhed.
Hvad betyder "at skelne mellem to begreber"?|to distinguish between two concepts|to dispose of two concepts|to disagree with two concepts|Distinguish between betyder skelne mellem.
Hvad betyder "at aflægge forklaring under ed"?|to testify under oath|to speak off the record|to file a complaint|Testify under oath betyder afgive forklaring under ed.
Hvad betyder "at opretholde en standard"?|to maintain a standard|to undermine a standard|to abolish a standard|Maintain betyder opretholde.
Hvad betyder "at trække en påstand tilbage"?|to retract a claim|to reiterate a claim|to corroborate a claim|Retract betyder trække tilbage.
Hvad betyder "at give nogen medhold"?|to rule in someone's favour|to rule someone out|to hold someone accountable|Rule in someone's favour betyder give medhold.
Hvad betyder "at begrænse omfanget"?|to limit the scope|to determine the sequence|to broaden the scope|Scope betyder omfang.
Hvad betyder "at udlede noget af data"?|to infer something from data|to impose something on data|to omit something from data|Infer betyder udlede.
`);
  // Relativt svære hovedstæder uden flag som hjælp, med naboregioner som distraktorer.
  rows(5,"Hovedstæder",`
Hvad er hovedstaden i Kasakhstan?|Astana|Almaty|Bisjkek|Astana er hovedstaden; Almaty var tidligere hovedstad.
Hvad er hovedstaden i Kirgisistan?|Bisjkek|Dusjanbe|Tasjkent|Bisjkek er hovedstaden i Kirgisistan.
Hvad er hovedstaden i Tadsjikistan?|Dusjanbe|Tasjkent|Asjkhabad|Dusjanbe er hovedstaden i Tadsjikistan.
Hvad er hovedstaden i Usbekistan?|Tasjkent|Samarkand|Bukhara|Tasjkent er hovedstaden i Usbekistan.
Hvad er hovedstaden i Turkmenistan?|Asjkhabad|Dusjanbe|Bisjkek|Asjkhabad er hovedstaden i Turkmenistan.
Hvad er hovedstaden i Mongoliet?|Ulaanbaatar|Astana|Ulan-Ude|Ulaanbaatar er hovedstaden i Mongoliet.
Hvad er hovedstaden i Georgien?|Tbilisi|Jerevan|Baku|Tbilisi er hovedstaden i Georgien.
Hvad er hovedstaden i Armenien?|Jerevan|Baku|Tbilisi|Jerevan er hovedstaden i Armenien.
Hvad er hovedstaden i Aserbajdsjan?|Baku|Tbilisi|Jerevan|Baku er hovedstaden i Aserbajdsjan.
Hvad er hovedstaden i Bhutan?|Thimphu|Kathmandu|Dhaka|Thimphu er hovedstaden i Bhutan.
Hvad er hovedstaden i Laos?|Vientiane|Phnom Penh|Hanoi|Vientiane er hovedstaden i Laos.
Hvad er hovedstaden i Myanmar?|Naypyidaw|Yangon|Mandalay|Naypyidaw afløste Yangon som hovedstad.
Hvad er hovedstaden i Brunei?|Bandar Seri Begawan|Kota Kinabalu|Kuala Lumpur|Bandar Seri Begawan er hovedstaden i Brunei.
Hvad er hovedstaden i Timor-Leste?|Dili|Kupang|Port Moresby|Dili er hovedstaden i Timor-Leste.
Hvad er hovedstaden i Oman?|Muscat|Doha|Manama|Muscat er hovedstaden i Oman.
Hvad er hovedstaden i Bahrain?|Manama|Doha|Muscat|Manama er hovedstaden i Bahrain.
Hvad er hovedstaden i Moldova?|Chișinău|Bukarest|Sofia|Chișinău er hovedstaden i Moldova.
Hvad er hovedstaden i Montenegro?|Podgorica|Cetinje|Sarajevo|Podgorica er hovedstaden i Montenegro.
Hvad er hovedstaden i Nordmakedonien?|Skopje|Ohrid|Tirana|Skopje er hovedstaden i Nordmakedonien.
Hvad er hovedstaden i Burkina Faso?|Ouagadougou|Bamako|Niamey|Ouagadougou er hovedstaden i Burkina Faso.
Hvad er hovedstaden i Benin?|Porto-Novo|Cotonou|Lomé|Porto-Novo er den officielle hovedstad; regeringen holder hovedsageligt til i Cotonou.
Hvad er hovedstaden i Elfenbenskysten?|Yamoussoukro|Abidjan|Bouaké|Yamoussoukro er den officielle hovedstad.
Hvad er hovedstaden i Senegal?|Dakar|Conakry|Banjul|Dakar er hovedstaden i Senegal.
Hvad er hovedstaden i Mali?|Bamako|Niamey|Ouagadougou|Bamako er hovedstaden i Mali.
Hvad er hovedstaden i Guinea?|Conakry|Freetown|Bissau|Conakry er hovedstaden i Guinea.
Hvad er hovedstaden i Sierra Leone?|Freetown|Monrovia|Conakry|Freetown er hovedstaden i Sierra Leone.
Hvad er hovedstaden i Liberia?|Monrovia|Freetown|Accra|Monrovia er hovedstaden i Liberia.
Hvad er hovedstaden i Ghana?|Accra|Kumasi|Lomé|Accra er hovedstaden i Ghana.
Hvad er hovedstaden i Togo?|Lomé|Accra|Porto-Novo|Lomé er hovedstaden i Togo.
Hvad er hovedstaden i Rwanda?|Kigali|Kampala|Nairobi|Kigali er hovedstaden i Rwanda.
Hvad er hovedstaden i Burundi?|Gitega|Kigali|Bujumbura|Gitega er den politiske hovedstad.
Hvad er hovedstaden i Malawi?|Lilongwe|Blantyre|Lusaka|Lilongwe er hovedstaden i Malawi.
Hvad er hovedstaden i Zambia?|Lusaka|Harare|Lilongwe|Lusaka er hovedstaden i Zambia.
Hvad er hovedstaden i Botswana?|Gaborone|Windhoek|Maseru|Gaborone er hovedstaden i Botswana.
Hvad er hovedstaden i Namibia?|Windhoek|Walvis Bay|Gaborone|Windhoek er hovedstaden i Namibia.
Hvad er hovedstaden i Lesotho?|Maseru|Mbabane|Gaborone|Maseru er hovedstaden i Lesotho.
Hvad er hovedstaden i Madagaskar?|Antananarivo|Maputo|Port Louis|Antananarivo er hovedstaden i Madagaskar.
Hvad er hovedstaden i Mauritius?|Port Louis|Victoria|Antananarivo|Port Louis er hovedstaden i Mauritius.
Hvad er hovedstaden i Barbados?|Bridgetown|Castries|Kingstown|Bridgetown er hovedstaden i Barbados.
Hvad er hovedstaden i Belize?|Belmopan|Belize City|San Salvador|Belmopan er hovedstaden i Belize.
Hvad er hovedstaden i Honduras?|Tegucigalpa|Managua|San José|Tegucigalpa er hovedstaden i Honduras.
Hvad er hovedstaden i Nicaragua?|Managua|Tegucigalpa|San Salvador|Managua er hovedstaden i Nicaragua.
Hvad er hovedstaden i Costa Rica?|San José|San Salvador|Managua|San José er hovedstaden i Costa Rica.
Hvad er hovedstaden i Guyana?|Georgetown|Paramaribo|Cayenne|Georgetown er hovedstaden i Guyana.
Hvad er hovedstaden i Surinam?|Paramaribo|Georgetown|Cayenne|Paramaribo er hovedstaden i Surinam.
Hvad er hovedstaden i Ecuador?|Quito|Guayaquil|Lima|Quito er hovedstaden i Ecuador.
Hvad er hovedstaden i Paraguay?|Asunción|Montevideo|Sucre|Asunción er hovedstaden i Paraguay.
Hvad er Bolivias forfatningsmæssige hovedstad?|Sucre|La Paz|Santa Cruz|Sucre er forfatningsmæssig hovedstad; regeringen har sæde i La Paz.
Hvad er hovedstaden i Fiji?|Suva|Apia|Nukuʻalofa|Suva er hovedstaden i Fiji.
Hvad er hovedstaden i Samoa?|Apia|Suva|Port Vila|Apia er hovedstaden i Samoa.
Hvad er hovedstaden i Vanuatu?|Port Vila|Honiara|Suva|Port Vila er hovedstaden i Vanuatu.
Hvad er hovedstaden i Tonga?|Nukuʻalofa|Apia|Rarotonga|Nukuʻalofa er hovedstaden i Tonga.
`);
  rows(5,"Floder og søer",`
Hvilken flod løber gennem Budapest?|Donau|Rhinen|Elben|Donau løber gennem Budapest.
Hvilken flod løber gennem Beograd?|Donau|Dnepr|Volga|Donau og Sava mødes i Beograd.
Hvilken flod løber gennem Prag?|Vltava|Oder|Wisła|Vltava (Moldau) løber gennem Prag.
Hvilken flod løber gennem Warszawa?|Wisła|Oder|Elben|Wisła eller Weichsel løber gennem Warszawa.
Hvilken flod løber gennem Kyiv?|Dnepr|Donau|Dnestr|Dnepr løber gennem Kyiv.
Hvilken flod løber gennem Bagdad?|Tigris|Eufrat|Jordan|Tigris løber gennem Bagdad.
Hvilken flod løber ud i Sortehavet via et stort delta i Rumænien og Ukraine?|Donau|Rhinen|Volga|Donaudeltaet ligger ved Sortehavet.
Hvilken flod løber ud i Det Kaspiske Hav?|Volga|Dnepr|Donau|Volga løber ud i Det Kaspiske Hav.
Hvilken flod løber gennem Köln?|Rhinen|Elben|Weser|Rhinen løber gennem Köln.
Hvilken flod løber gennem Frankfurt am Main?|Main|Mosel|Neckar|Byen ligger ved floden Main.
Hvilken flod løber gennem Dresden?|Elben|Rhinen|Oder|Elben løber gennem Dresden.
Hvilken flod løber gennem Lyon?|Rhône|Loire|Seinen|Rhône og Saône mødes i Lyon.
Hvilken flod løber gennem Porto?|Douro|Tajo|Guadiana|Douro løber ud i Atlanterhavet ved Porto.
Hvilken flod løber gennem Sevilla?|Guadalquivir|Ebro|Douro|Guadalquivir løber gennem Sevilla.
Hvilken flod løber gennem Lissabon?|Tajo|Douro|Ebro|Tajo (Tejo på portugisisk) løber ud ved Lissabon.
Hvilken flod løber gennem Shanghai?|Huangpu|Yangtze|Huang He|Huangpu er floden gennem det centrale Shanghai.
Hvilken af disse floder løber gennem Laos og Cambodja?|Mekong|Irrawaddy|Salween|Mekong løber gennem begge lande.
Hvilken flod løber gennem Delhi?|Yamuna|Indus|Brahmaputra|Yamuna løber gennem Delhi.
Hvilken flod løber gennem den egyptiske hovedstad?|Nilen|Congo|Niger|Kairo ligger ved Nilen.
Hvilken flod løber gennem Bamako?|Niger|Senegal|Congo|Bamako ligger ved Niger.
Hvilken flod danner en del af grænsen mellem Zambia og Zimbabwe?|Zambezi|Orange|Limpopo|Zambezi danner grænse, blandt andet ved Victoriafaldene.
Hvilken sø ligger mellem Peru og Bolivia?|Titicaca|Maracaibo|Poopó|Titicacasøen ligger på grænsen.
Hvilken sø er verdens dybeste?|Bajkalsøen|Tanganyikasøen|Victoriasøen|Bajkalsøen er verdens dybeste sø.
Hvilken sø ligger mellem Tanzania, Uganda og Kenya?|Victoriasøen|Malawisøen|Tanganyikasøen|Alle tre lande har kyst til Victoriasøen.
Hvilken af De Store Søer ligger helt i USA?|Michigan|Superior|Huron|Michigan ligger helt i USA; de andre deles med Canada.
Hvilken flod forbinder Ontariosøen med Atlanterhavet?|Saint Lawrence|Mississippi|Hudson|Saint Lawrence løber fra Ontariosøen mod Atlanterhavet.
`);
  rows(5,"Stræder og kanaler",`
Hvilket stræde adskiller Spanien og Marokko?|Gibraltarstrædet|Messinastrædet|Dardanellerne|Gibraltarstrædet forbinder Middelhavet og Atlanterhavet.
Hvilket stræde forbinder Sortehavet med Marmarahavet?|Bosporus|Dardanellerne|Otrantostrædet|Bosporus går gennem Istanbul.
Hvilket stræde forbinder Marmarahavet med Det Ægæiske Hav?|Dardanellerne|Bosporus|Kerchstrædet|Dardanellerne forbinder de to have.
Hvilket stræde forbinder Den Persiske Golf med Omanbugten?|Hormuzstrædet|Bab el-Mandeb|Malaccastrædet|Hormuzstrædet ligger mellem Iran og Oman.
Hvilket stræde forbinder Rødehavet med Adenbugten?|Bab el-Mandeb|Hormuzstrædet|Gibraltarstrædet|Bab el-Mandeb ligger mellem Yemen og Afrikas Horn.
Hvilket stræde ligger mellem Sumatra og Malayahalvøen?|Malaccastrædet|Sundastrædet|Lombokstrædet|Malaccastrædet er mellem Malayahalvøen og Sumatra.
Hvilket stræde adskiller Alaska og det østlige Rusland?|Beringstrædet|Davisstrædet|Danmarksstrædet|Beringstrædet forbinder Stillehavet og det Arktiske Ocean.
Hvilket stræde ligger mellem Grønland og Island?|Danmarksstrædet|Davisstrædet|Framstrædet|Danmarksstrædet adskiller Grønland og Island.
Hvilket stræde ligger mellem Grønland og Baffin Island?|Davisstrædet|Danmarksstrædet|Beringstrædet|Davisstrædet adskiller Baffin Island og Grønland.
Hvilket farvand ligger mellem Tasmanien og det australske fastland?|Bassstrædet|Torresstrædet|Cookstrædet|Bassstrædet ligger mellem Tasmanien og fastlandet.
Hvilket stræde adskiller Australiens nordspids og Ny Guinea?|Torresstrædet|Bassstrædet|Cookstrædet|Torresstrædet ligger mellem Cape York og Ny Guinea.
Hvilket stræde adskiller New Zealands Nordø og Sydø?|Cookstrædet|Bassstrædet|Torresstrædet|Cookstrædet adskiller Nordøen og Sydøen.
Hvilken kanal forbinder Middelhavet med Rødehavet?|Suezkanalen|Panamakanalen|Kielerkanalen|Suezkanalen ligger i Egypten.
Hvilken kanal forbinder Nordsøen og Østersøen gennem Nordtyskland?|Kielerkanalen|Suezkanalen|Göta Kanal|Kielerkanalen forbinder de to have.
Hvilket farvand adskiller Sicilien fra det italienske fastland?|Messinastrædet|Otrantostrædet|Gibraltarstrædet|Messinastrædet ligger mellem Sicilien og Calabrien.
`);
  rows(5,"Bjerge og landskaber",`
Hvilken bjergkæde danner en naturlig grænse mellem Frankrig og Spanien?|Pyrenæerne|Alperne|Apenninerne|Pyrenæerne strækker sig fra Atlanterhavet til Middelhavet.
Hvilken bjergkæde løber gennem det meste af Italien?|Apenninerne|Karpaterne|Pyrenæerne|Apenninerne strækker sig ned langs den italienske halvø.
Hvilken bjergkæde danner traditionelt en del af grænsen mellem Europa og Asien?|Uralbjergene|Alperne|Atlasbjergene|Uralbjergene er en af de almindeligt anvendte kontinentalgrænser.
Hvilken bjergkæde ligger i bl.a. Marokko og Algeriet?|Atlasbjergene|Drakensberg|Hindukush|Atlasbjergene ligger i det nordvestlige Afrika.
Hvilken bjergkæde ligger mellem Sortehavet og Det Kaspiske Hav?|Kaukasus|Himalaya|Uralbjergene|Kaukasus strækker sig mellem de to have.
Hvilket land ligger Kilimanjaro i?|Tanzania|Kenya|Uganda|Kilimanjaro ligger i det nordlige Tanzania.
Hvilket land ligger Aconcagua i?|Argentina|Chile|Peru|Aconcagua ligger i Argentina i Andesbjergene.
Hvilket bjerg er Japans højeste?|Fuji|Aso|Tateyama|Fuji er Japans højeste bjerg.
Hvilket land ligger Mount Ararat i?|Tyrkiet|Armenien|Georgien|Ararat ligger i det østlige Tyrkiet nær Armenien.
På hvilket kontinent ligger Drakensberg?|Afrika|Asien|Sydamerika|Drakensberg ligger i det sydlige Afrika.
Hvilken ørken ligger i det nordlige Chile?|Atacama|Gobi|Namib|Atacama ligger ved det nordlige Chiles stillehavskyst.
Hvilken ørken strækker sig over dele af Mongoliet og Kina?|Gobi|Thar|Taklamakan|Gobi strækker sig over det sydlige Mongoliet og det nordlige Kina.
Hvilken ørken ligger langs Namibias atlanterhavskyst?|Namib|Kalahari|Sahara|Namib er en kystørken.
Hvilken bjergkæde følger Sydamerikas vestlige side?|Andesbjergene|Rocky Mountains|Appalacherne|Andesbjergene strækker sig langs Sydamerikas vestlige side.
Hvilken af disse bjergkæder går gennem Nepal?|Himalaya|Tien Shan|Kaukasus|Himalaya går blandt andet gennem Nepal.
Hvilken vulkan ligger på Sicilien?|Etna|Vesuv|Stromboli|Etna ligger på øen Sicilien; Stromboli er en anden ø.
`);
  rows(5,"Grænser og regioner",`
Hvilket af disse lande har både kyst til Middelhavet og Atlanterhavet?|Marokko|Algeriet|Tunesien|Marokko har kyst ved begge have.
Hvilket af disse lande har både kyst til Østersøen og Nordsøen?|Tyskland|Polen|Finland|Tyskland har kyst til begge have.
Hvilket af disse lande har kyst til både Sortehavet og Middelhavet?|Tyrkiet|Bulgarien|Rumænien|Tyrkiet har kyst til begge have.
Hvilket af disse lande har ikke adgang til havet?|Paraguay|Uruguay|Ecuador|Paraguay er en indlandsstat.
Hvilket af disse lande er omgivet af Sydafrika?|Lesotho|Botswana|Namibia|Lesotho er helt omgivet af Sydafrika.
Hvilket af disse lande grænser til både Ecuador og Panama?|Colombia|Peru|Venezuela|Colombia har landgrænser med begge.
Hvilket af disse lande grænser til både Østrig og Polen?|Tjekkiet|Slovenien|Kroatien|Tjekkiet grænser til både Østrig og Polen.
Hvilket af disse lande grænser til hverken Rusland eller Kina?|Usbekistan|Mongoliet|Kasakhstan|Usbekistan grænser hverken til Rusland eller Kina.
Hvilket europæisk land grænser til både Frankrig og Østrig?|Schweiz|Belgien|Slovenien|Schweiz har landegrænser til begge.
Hvilket af disse lande har grænse til både Thailand og Vietnam?|Laos|Malaysia|Myanmar|Laos grænser til både Thailand og Vietnam.
Hvilket af disse lande har kyst til både Stillehavet og Det Caribiske Hav?|Costa Rica|Ecuador|Chile|Costa Rica har kyster på begge sider.
Hvilket land ligger Zanzibar i?|Tanzania|Kenya|Mozambique|Zanzibar er en del af Tanzania.
Hvilket land hører Azorerne til?|Portugal|Spanien|Frankrig|Azorerne er en portugisisk øgruppe.
Hvilket land hører De Kanariske Øer til?|Spanien|Portugal|Marokko|De Kanariske Øer er en spansk øgruppe.
Hvilken af disse øer er delt mellem tre selvstændige stater?|Borneo|Sumatra|Sri Lanka|Borneo er delt mellem Indonesien, Malaysia og Brunei.
Hvilken af disse øer er delt mellem Haiti og Den Dominikanske Republik?|Hispaniola|Jamaica|Puerto Rico|De to lande deler øen Hispaniola.
Hvilken af disse regioner ligger hovedsageligt i Belgien?|Vallonien|Bretagne|Valais|Vallonien er den sydlige region i Belgien.
Hvilken af disse regioner ligger i Italien?|Lombardiet|Occitanien|Valencia|Lombardiet ligger i Norditalien.
Hvilket af disse lande gennemskæres af ækvator?|Kenya|Egypten|Marokko|Ækvator passerer gennem Kenya.
Hvilket af disse lande gennemskæres af ækvator?|Indonesien|Vietnam|Thailand|Ækvator passerer gennem flere af Indonesiens øer.
Hvilket af disse lande har både kyst til Atlanterhavet og Det Indiske Ocean?|Sydafrika|Namibia|Mozambique|Sydafrika har kyst mod begge oceaner.
Hvilket af disse lande har en landgrænse til Frankrig i Sydamerika?|Brasilien|Argentina|Chile|Brasilien grænser til Fransk Guyana, der er en fransk region.
`);
  rows(1,"Sammenskrivning og betydning",`
Hvilken er korrekt, når man mener en nært forestående trussel?|en forestående trussel|en forrestående trussel|en fore stående trussel|Forestående betyder nært forestående og skrives sammen.
Hvilken stavemåde passer til et skriftligt svar på en forespørgsel?|en besvarelse|en besvarerelse|en besværelse|Besvarelse kommer af at besvare.
Hvad er den korrekte form i "Den ___ virksomhed har ansat flere"?|konkurrencedygtige|konkurencedygtige|konkurrance dygtige|Konkurrencedygtig har dobbelt r og skrives sammen.
Vælg korrekt stavning af ordet for en samlet beregning eller oversigt.|opgørelse|opgørrelse|opgørrrelse|Opgørelse er en samlet beregning eller oversigt.
Vælg korrekt stavning af betegnelsen for en person, der har stillet op til valg.|kandidat|candidat|kandidatt|Kandidat skrives med ét n og ét t.
Hvad er den korrekte betegnelse for et fællestræk mellem to ting?|lighedspunkt|ligheds punkt|lighedsppunkt|Sammensatte navneord skrives sammen.
Hvad er korrekt, når en organisation handler ensartet over tid?|konsekvent|konsekvennt|consekvent|Konsekvent staves med k.
Hvad er korrekt, når en forsker kontrollerer et resultat igen?|efterprøver|efter prøver|efter-prøver|Verbet efterprøve skrives sammen.
Hvad er korrekt, når noget er af mindre betydning?|uvæsentligt|uvæsenligt|u væsentligt|Uvæsentlig har t i væsentlig og skrives sammen.
Vælg korrekt stavning: Han måtte ___ sine udgifter.|specificere|specifficere|specifisere|Ordet specificere staves med c i sidste led.
Hvilket ord betyder en tale eller tekst til forsvar for noget?|apologi|appologi|apollogi|Apologi staves med ét p og ét l.
Hvilket ord er korrekt for en modsætning, der tilsyneladende er selvmodsigende?|paradoks|paradox|paradokss|Den danske stavning er paradoks.
Hvilken stavemåde er korrekt, når man gør noget mindre alvorligt i en fremstilling?|bagatellisere|bagatelisere|bagatellissere|Bagatellisere har dobbelt l og ét s.
Hvilket ord er korrekt for en fremgangsmåde i flere led?|procedure|prosedure|procedurre|Procedure staves med c og ét r.
Hvilken betegnelse er korrekt for en afgrænsning eller præcisering?|specificering|specifisering|specifficering|Specificering er dannet af specificere.
Hvilken er korrekt i betydningen "i overensstemmelse med"?|i henhold til|ihenhold til|i henholdtil|I henhold til består af tre ord.
Hvilken form bruger man om noget, der fortsætter uden ophør?|uafbrudt|uafbrydt|u afbrudt|Uafbrudt er kort tillægsform af afbryde med u-.
Hvilken stavning passer i "Der er tale om en ___ aftale"?|gensidig|gen sidig|gensidigg|Gensidig skrives sammen.
Hvilken stavning passer i "Det er en ___ af den nuværende situation"?|karakteristik|karakterristik|karakteristikk|Karakteristik skrives uden dobbelte konsonanter.
Hvilken stavning passer i "Virksomheden har gennemført en ___"?|omstrukturering|omstrukturrering|omstruktureringg|Omstrukturering skrives i ét ord.
`);
  rows(2,"Sætningsstruktur og stil",`
Hvilken sætning bruger korrekt refleksivt pronomen, når ejeren er Anna?|Anna fortalte, at hun havde glemt sin nøgle.|Anna fortalte, at hun havde glemt sig nøgle.|Anna fortalte, at hun havde glemt sit nøgle.|Sin passer til fælleskøn (en nøgle) og henviser til hun.
Hvilken sætning har korrekt kongruens?|De undersøgte de mest komplekse problemstillinger.|De undersøgte de mest kompleks problemstillinger.|De undersøgte de mest komplekst problemstillinger.|Tillægsordet bøjes i flertal: komplekse.
Hvilken sætning indeholder en relativsætning?|Bogen, som hun skrev, blev udgivet.|Hun skrev bogen, fordi hun havde tid.|Hvis hun har tid, skriver hun.|Som hun skrev henviser til bogen.
Hvilken sætning er i førdatid?|Hun havde afsluttet analysen.|Hun har afsluttet analysen.|Hun afslutter analysen.|Havde + kort tillægsform danner førdatid.
Hvilken sætning indeholder et foreløbigt grundled?|Der var mange ansøgere.|Mange ansøgere kom.|Ansøgerne ventede.|Der er foreløbigt grundled for mange ansøgere.
Hvilket udtryk er et adverbialled i "Hun kom hjem efter mødet"?|efter mødet|hun|kom|Efter mødet angiver tid.
Hvilken sætning har et indirekte objekt?|Hun gav ham en ny chance.|Hun købte en ny bog.|Hun læste rapporten grundigt.|Ham er modtageren af chancen.
Hvilken sætning har et direkte objekt?|Hun bearbejdede dataene.|Hun faldt i søvn.|Hun forblev rolig.|Dataene er det, der bearbejdes.
Hvilken sætning er en indirekte spørgesætning?|Jeg ved ikke, hvor længe det varer.|Hvor længe varer det?|Det varer længe.|Hvor længe det varer er et indirekte spørgsmål.
Hvilken sætning har en ledsætning, der angiver betingelse?|Du kan deltage, hvis du tilmelder dig.|Du kom, fordi du havde tid.|Du gik, mens jeg arbejdede.|Hvis indleder en betingelsessætning.
Hvilken sætning er i aktiv?|Udvalget valgte en ny formand.|En ny formand blev valgt.|Formanden blev genvalgt.|Aktiv betyder, at grundleddet udfører handlingen.
Hvilken sætning er i s-passiv?|Problemet undersøges nærmere.|Vi undersøger problemet.|Vi har undersøgt problemet.|Undersøges er s-passiv.
Hvilket led er "i jubilæumsåret" i "Klubben voksede i jubilæumsåret"?|tidsadverbial|direkte objekt|omsagnsled|Leddet angiver, hvornår klubben voksede.
Hvilket led er "på trods af regnen" i "De spillede på trods af regnen"?|adverbial|grundled|direkte objekt|Leddet angiver en omstændighed.
Hvad er "fordi" i "Han blev hjemme, fordi han var forkølet"?|underordnende konjunktion|ordstillingsadverbium|præposition|Fordi indleder en årsagsledsætning.
Hvad er "men" i "Hun var træt, men hun fortsatte"?|sideordnende konjunktion|præposition|relativt pronomen|Men forbinder to sideordnede helsætninger.
Hvad er "som ringede" i "Personen, som ringede, var min nabo"?|relativsætning|årsagssætning|tidssætning|Som ringede beskriver personen.
Hvad er "ikke" i "Vi har ikke set filmen"?|adverbium|præposition|adjektiv|Ikke er et nægtende adverbium.
Hvad er "fremragende" i "En fremragende præstation"?|adjektiv|præposition|substantiv|Fremragende beskriver præstationen.
Hvad er "imidlertid" i "Situationen var imidlertid uændret"?|adverbium|præposition|substantiv|Imidlertid modificerer udsagnet og markerer et modsætningsforhold.
`);
  // Begræns gentagelser; spørgsmål med samme generiske tekst i stavning er tilsigtede,
  // fordi det er de konkrete svarmuligheder som udgør opgaven.
  function adultRound(args,exam,focus) {
    const randomShuffle = xs => {
      xs=[...xs];
      for(let i=xs.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [xs[i],xs[j]]=[xs[j],xs[i]];
      }
      return xs;
    };
    let sub=args.subject;
    const mode=exam?"":args.mode;
    if(mode==="focus"&&focus) sub=focus.topic;
    if(mode==="write") sub=0;
    if(mode==="build"||mode==="listen") sub=1;
    const topics=exam?[0,0,0,0,0,1,1,1,1,1,2,2,2,2,2]:
      sub===3?randomShuffle([0,1,2,Math.floor(Math.random()*3),Math.floor(Math.random()*3)]):Array(5).fill(sub);
    const pool=randomShuffle(bank);
    const picked=[];
    for(const topic of topics) {
      let candidates=pool.filter(x=>x.subject===topic&&!picked.includes(x)
       &&!picked.some(q=>q.text===x.text&&q.correct===x.correct)
       &&(mode!=="write"||/^[0-9]+$/.test(x.correct))
       &&(!["build","listen"].includes(mode)||x.text==="Hvilket ord er stavet rigtigt?"));
      if(mode==="focus"&&focus){
        const targeted=candidates.filter(x=>x.skill===focus.skill);
        if(targeted.length)candidates=targeted;
      }else if(topic===0){
        const fresh=candidates.filter(x=>!picked.some(q=>q.subject===0&&q.skill===x.skill));
        if(fresh.length)candidates=fresh;
      }
      if(!candidates.length)throw Error("Voksenbanken indeholder for få opgaver.");
      picked.push(candidates[0]);
    }
    return picked.map(q=>({...q,options:randomShuffle(q.options)}));
  }
  if(typeof module!=="undefined"&&module.exports){
    module.exports=bank;
    Object.defineProperty(bank,"adultRound",{value:adultRound});
    if(require.main===module&&process.argv.includes("--sql")){
      const json=JSON.stringify(bank).replace(/'/g,"''");
      console.log("begin;\n"+
        "create temporary table adult_bank_payload on commit drop as select (value->>'subject')::int as subject,value as body from jsonb_array_elements('"+json+"'::jsonb);\n"+
        "do $$ begin if (select count(*) from adult_bank_payload) <> "+bank.length+" then raise exception 'Ufuldstændig opgavebank'; end if; end $$;\n"+
        "delete from lyn.bank where level=2;\n"+
        "insert into lyn.bank(level,subject,body) select 2,subject,body from adult_bank_payload;\n"+
        "commit;");
    }
  } else {root.LEKTIELYN_ADULT_BANK=bank;root.LEKTIELYN_ADULT_ROUND=adultRound;}
})(typeof window==="undefined"?globalThis:window);

