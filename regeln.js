// AUTOMATISCH ERZEUGT aus der Montage-App (dev/regeln-holen.mjs) – nicht von Hand ändern.
// Regeln: Was steht im Montagebericht, was hat meta abgerechnet, was fehlt. S = { orders, fin, lohn, lohnPos }
const S = { orders: {}, fin: {}, lohn: {}, lohnPos: [], settings: {} };
// Diese Seite ist nur für Inhaber: Sicht des Chefs, keine Subunternehmer-Sonderfälle
const can = { planen: () => true, finanzen: () => true, sub: () => false }, myId = () => "", gem = () => false;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtEUR = n => (Number(n)||0).toLocaleString("de-DE",{style:"currency",currency:"EUR"});
const nn = v => { const x=parseFloat(String(v??"").replace(",",".")); return isNaN(x)?0:x; };
const r2 = x => Math.round(x*100)/100;
const fmtZahl=v=>String(v).replace(".",",");
const leer=v=>v===undefined||v===null||String(v).trim()==="";
const PAUSCHALE="auftragspauschale", ohnePauschale=l=>l.filter(p=>p.k!==PAUSCHALE);
const istTest=o=>!!o?.test||/^TEST/i.test(String(o?.nr||""));
const istReklaAuftrag=o=>/^R[\s-]?\d/i.test(String(o?.nr||"").trim());
const berichtVerschickt=o=>!!o.abschluss && o.berichtStatus==="gesendet";
const leerKm=o=>(o.leerfahrten||[]).reduce((a,l)=>a+nn(l.km),0);
const samstage=o=>(o?.bericht||{}).samstage||[];
const samstagPers=o=>samstage(o).reduce((a,x)=>a+(nn(x.personen)||0),0);
const hotelFahrten=o=>(o.einsatz?.hotelFahrten||[]).filter(f=>f&&nn(f.km));
const hotelKm=o=>hotelFahrten(o).reduce((a,f)=>a+nn(f.km),0);
const sonderListe=b=>(b?.sonder||[]).map((x,i)=>({...x,id:x.id||"s"+i}));
const sonderFertig=b=>sonderListe(b).filter(x=>!leer(x.arbeit));
const spaetDazu=(o,u)=>!!o?.nachgetragen?.[u] && !o.nachgetragen[u].imEinsatz; // erst nach dem Bericht dazugenommen
const kontrPlus=(o,u)=>Object.fromEntries(Object.entries(o?.kontrolle?.[u]?.plus||{}).filter(([,v])=>v!=null&&v!==""));
const lohnMitKontrolle=(o,l)=>{ const k=kontrPlus(o,l.uid); return Object.keys(k).length?{...l,mengen:{...(l.mengen||{}),...k}}:l; };
const lohnFuerBericht=o=>Object.values(S.lohn).filter(l=>l.auftragId===o.id && !spaetDazu(o,l.uid)).map(l=>lohnMitKontrolle(o,l));
function summeMengen(o,uid){
  const tot={};
  (uid?Object.values(S.lohn).filter(l=>l.auftragId===o.id&&l.uid===uid):lohnFuerBericht(o)).forEach(l=>Object.entries(l.mengen||{}).forEach(([k,v])=>{ const q=nn(v); if(q) tot[k]=(tot[k]||0)+q; }));
  delete tot[PAUSCHALE];
  if(!uid && Object.keys(tot).some(k=>k!=="stunden") && !istReklaAuftrag(o) && o.berichtTyp!=="leerfahrt" && S.lohnPos.some(p=>p.k===PAUSCHALE)) tot[PAUSCHALE]=1; // jeder Montagebericht: einmal Auftragspauschale
  return tot;
}
const META_ART=[[/^AP$/i,"auftragspauschale"],[/^Stunden?$/i,"stunden"],[/^Z_VF_oF$/i,"vorderfront_ohne_fussluft"],[/^Z_TW_oF$/i,"trennwand_ohne_fussluft"],[/^Z_SF$/i,"schattenfuge"],[/^VF_\d+$/i,"vorderfront"],[/^TW_\d+$/i,"trennwand"],[/^SH-Zulage$/i,"sh_zulage"],[/^PASS$/i,"passschnitt"],[/^FV$/i,"fliesenversprung_schliessen"],[/^(?:AMA\s*)?([1-5])\.\s*OG$/i,m=>`vertragen_${m[1]}og`],
 [/^D-KM$/i,"km"],[/^D-SAZU|Samstag/i,"samstag"],[/LUX/i,null],[/Vorderfront.*ohne\s*Fu/i,"vorderfront_ohne_fussluft"],[/Vorderfront\s*h.ngend|h.ngende\s*Kab/i,"haengende_kabine"],[/Aufsatz.*Vorderfront/i,"aufsatz_vorderfront"],[/Aufsatz.*Trennwand/i,"aufsatz_trennwand"],[/Vorderfront/i,"vorderfront"],
 [/Trennwand.*geteilt.*ohne\s*Fu/i,"trennwand_geteilt_ohne_fussluft"],[/Trennwand.*geteilt/i,"trennwand_geteilt"],[/Trennwand.*(zw\.|zwischen).*(o\.\s*FL|ohne)/i,"trennwand_zwischen_mauerwerk_o_fl"],[/Trennwand.*(zw\.|zwischen)/i,"trennwand_zwischen_mauerwerk"],[/Trennwand.*ohne\s*Fu/i,"trennwand_ohne_fussluft"],[/Trennwand.*40/i,"trennwand_40_mm"],[/Trennwand/i,"trennwand"],
 [/Seitenwand.*ohne\s*Fu/i,"seitenwand_ohne_fussluft"],[/Seitenwand/i,"seitenwand"],[/Auftragspauschale/i,"auftragspauschale"],[/Montagestunde/i,"stunden"],[/Passschnitt/i,"passschnitt"],[/Aussparung/i,"aussparung"],[/Feinsteinzeug|FSZ/i,"bohrung_fsz"],[/^Abnahme/i,"abnahme"],[/Schamwand/i,"schamwand"],[/Aussteifung/i,"aussteifung_boden_decke"],[/Schattenfuge/i,"schattenfuge"],[/Sonderh/i,"sh_zulage"],[/BLENDE/i,"blende"],
 [/^D-([1-5])\.?\s*OG/i,m=>`vertragen_${m[1]}og`],[/^D-.[NB]$|bernachtung/i,"hotel_uebernachtung"],[/REKLPAU|R-PAUSCH/i,"reklapauschale_bei_fremdverschulden"],[/^D-UZV|Unterbankzentral/i,"unterbankzentralverriegelung"],[/^D-SPW|Spritzwand/i,"spritzwand"],[/^D-GA0?[12]\b/i,"sitzbank_ga01_ga02"],[/^D-GA0?7/i,"sitzbank_ga07"],[/^D-GA0?9/i,"sitzbank_ga09"],
 [/^D-FV$|Fliesenversprung/i,"fliesenversprung_schliessen"],[/^D-DEMONT/i,"demontage_ohne_entsorgung"],[/^D-SOZU|^D-RH$|Rollenhalter|Sonderdr/i,"sonderdruecker_rollenhalter_etc"],[/^D-ZUSOD/i,"andere_duebel"],[/Versiegelung/i,"versiegelung"],[/Spiegel/i,"spiegel"],[/Schiebet.r.*Dusch/i,"schiebetuere_dusche"],[/Schiebet.r/i,"schiebetuere"],[/Rahment.r/i,"rahmentuere"],[/Klappb.nk/i,"klappbaenke"],
 [/Vorh.ng.*schiene/i,"vorhangschiene"],[/Vorh.ng/i,"vorhaenge"],[/Ablage/i,"ablage"],[/Abschr.g/i,"abschraegung"],[/Abwinkl/i,"abwinklung"],[/Tropfkante/i,"tropfkante_an_tuer"],[/Schlie.blech/i,"schliessblech_feilen"],[/berwurf/i,"ueberwurfverriegelung"],[/Mehraufwand/i,"mehraufwand"]];
function metaKey(artikel){ const a=String(artikel||"").trim(); for(const [re,k] of META_ART){ const m=a.match(re); if(m) return typeof k==="function"?k(m):k; } return undefined; }
function berichtMengen(o){ const t={...summeMengen(o)}, b=o.bericht||{};
  const km=r2(nn(b.istKm)+leerKm(o)+hotelKm(o)); if(km) t.km=km;
  if(samstagPers(o)) t.samstag=samstagPers(o);
  const sh=r2(sonderFertig(b).reduce((a,s)=>a+(nn(s.personen)||1)*nn(s.min)/60,0)); if(sh>(t.stunden||0)) t.stunden=sh;
  return t; }
function abrGruppe(o){
  const ist=f=>f&&f.art!=="abnahme"&&f.art!=="nachtrag";
  let fid=ist(S.fin[o.id])?o.id:null;
  if(!fid&&o.abgerechnetMit) fid=Object.keys(S.fin).find(k=>ist(S.fin[k])&&(S.fin[k].art==="andere"?(S.fin[k].fuer||[]).includes(o.nr):S.fin[k].nr===o.abgerechnetMit))||null;
  if(!fid) return null;
  const f=S.fin[fid], hid=f.auftragId||fid;
  const ids=f.art==="andere"?Object.values(S.orders).filter(x=>(f.fuer||[]).includes(x.nr)).map(x=>x.id)
    :[hid,...Object.values(S.orders).filter(x=>x.id!==hid&&x.abgerechnetMit&&x.abgerechnetMit===f.nr).map(x=>x.id)];
  return {fid,f,ids:[...new Set(ids)].filter(i=>S.orders[i])};
}
const posLabel=k=>k==="km"?"Kilometer":k==="samstag"?"Samstagzuschlag":k==="stunden"?"Montagestunden":(S.lohnPos.find(p=>p.k===k)||{}).label||(k.charAt(0).toUpperCase()+k.slice(1)).replace(/_/g," ");
const posEinheit=k=>k==="km"?"km":k==="samstag"?"Pers.":k==="stunden"?"Std.":String((S.lohnPos.find(p=>p.k===k)||{}).einheit||"").replace(/\s*\(.*\)$/,"");
const korrNeu=f=>!!f&&f.korrektur?.status==="neu";
function korrStand(f){ const k=f?.korrektur;
  if(k?.status==="neu") return {offen:true,am:k.am,altSumme:f.summe,summe:k.summe,alt:f.positionen||[],neu:k.positionen?.length?k.positionen:f.positionen||[],ohnePos:!k.positionen?.length,ersetzt:k.art!=="nachtrag"};
  if(f?.korrigiertAus) return {am:k?.am||f.datum,altSumme:f.korrigiertAus.summe,summe:f.summe,alt:f.korrigiertAus.positionen||[],neu:f.positionen||[]};
  if(k?.status==="angenommen"){ const ganz=k.art!=="nachtrag"&&k.positionen?.length; return {am:k.am,altSumme:f.summe,summe:k.summe,alt:f.positionen||[],neu:ganz?k.positionen:f.positionen||[],ersetzt:!!ganz}; }
  return null; }
function abgleich(g){
  const ours={}, meta={}, fremd=[], ks=korrStand(g.f), vor={}, fr=new Map();
  g.ids.forEach(i=>{ const o=S.orders[i]; if(!o?.abschluss||o.berichtTyp==="leerfahrt") return; Object.entries(berichtMengen(o)).forEach(([k,v])=>{ if(nn(v)) ours[k]=r2((ours[k]||0)+nn(v)); }); });
  const zu=(l,ziel,j)=>(l||[]).forEach(p=>{ const k=metaKey(p.artikel), q=nn(p.menge); if(k===null||!q) return; if(k!==undefined){ ziel[k]=r2((ziel[k]||0)+q); return; }
    if(j) fremd.push(p); const n=String(p.artikel||"").trim(), x=fr.get(n.toLowerCase())||{name:n,q:[0,0]}; x.q[j]=r2(x.q[j]+q); fr.set(n.toLowerCase(),x); });
  zu(ks?ks.neu:g.f.positionen,meta,1); if(ks) zu(ks.alt,vor,0);
  // ein Nachtrag aus der Korrektur steckt schon in den neuen Positionen
  g.ids.flatMap(i=>[S.fin[i+"~abnahme"],S.fin[i+"~nachtrag"],S.fin[i+"~nachtrag2"]]).filter(Boolean).forEach(f=>{ const ausK=f.quelle==="korrektur"; if(!(ausK&&ks?.ersetzt)) zu(f.positionen,meta,1); if(ks&&!ausK) zu(f.positionen,vor,0); });
  const ok=g.f.abgleich?.ok||{}, reihe=["km",...S.lohnPos.map(p=>p.k)], ix=k=>{ const i=reihe.indexOf(k); return i<0?999:i; };
  const zeilen=[...new Set([...Object.keys(ours),...Object.keys(meta),...Object.keys(vor)])].sort((a,b)=>ix(a)-ix(b)).map(k=>{ const a=ours[k]||0, m=meta[k]||0, v=vor[k]||0; return {k,a,m,vor:v,korr:!!ks&&Math.abs(v-m)>.005,st:m<a?(ok[k]?"quittiert":"fehlt"):m>a?"mehr":"gleich"}; });
  const fremdKorr=ks?[...fr.values()].filter(x=>Math.abs(x.q[0]-x.q[1])>.005):[], neuNamen=new Set(fremdKorr.map(x=>x.name.toLowerCase()));
  return {ks,zeilen,fremdKorr,fremd:fremd.filter(p=>!neuNamen.has(String(p.artikel||"").trim().toLowerCase())),fehlt:zeilen.filter(z=>z.st==="fehlt"),ohnePos:!((ks?ks.neu:g.f.positionen)||[]).length,keinBericht:!g.ids.some(i=>S.orders[i]?.abschluss&&Object.values(S.lohn).some(l=>l.auftragId===i))};
}
const fehltText=z=>`${posLabel(z.k)}: im Montagebericht ${fmtZahl(z.a)}${posEinheit(z.k)?" "+posEinheit(z.k):""}, ${z.m?`abgerechnet nur ${fmtZahl(z.m)}`:"in der Abrechnung fehlt die Position"}`;
const BUCH={bericht:["📝","Bericht noch nicht abgeschickt","warn"],wartet:["⏳","Wartet auf Montageabrechnung","info"],abweichung:["⚠️","Bericht nicht korrekt","bad"],pruefen:["🔎","Selbst prüfen","warn"],
  passt:["✓","Passt – zur Rechnung freigeben","ok"],zurueck:["↩︎","An meta zurück – wartet auf Korrektur","warn"],rechnung:["💶","An Rechnung übergeben","info"],bezahlt:["🟢","Bezahlt","ok"],ohnePos:["💶","Abgerechnet","ok"]};
function buchStand(o){
  if(!berichtVerschickt(o)&&!abrGruppe(o)) return {k:"bericht"};
  const g=abrGruppe(o);
  if(!g) return {k:o.abgerechnet?"ohnePos":"wartet"};
  const st=g.f.rechnungStatus||"offen";
  if(st==="bezahlt") return {k:"bezahlt",g};
  if(["freigegeben","erstellt","versendet"].includes(st)) return {k:"rechnung",g};
  if(g.f.beanstandet) return {k:"zurueck",g};
  const a=abgleich(g);
  if(a.ohnePos||a.keinBericht) return {k:"pruefen",g,a};
  return {k:a.fehlt.length?"abweichung":"passt",g,a};
}
const buchAuftraege=()=>Object.values(S.orders).filter(o=>!o.storniert&&o.berichtTyp!=="leerfahrt"&&(o.abschluss||abrGruppe(o)))
const kundeVon=f=>f?.kunde||(/lux/i.test([f?.bemerkung,...(f?.positionen||[]).map(p=>p.artikel)].join(" "))?"lu":"de");
const KUNDEN={de:["🇩🇪","meta Deutschland"],lu:["🇱🇺","meta Luxemburg"]};
const kundeText=f=>KUNDEN[kundeVon(f)].join(" ");
const UST_LU=17;
const ustVon=f=>kundeVon(f)==="lu"?UST_LU:null;
const bruttoVon=f=>{ const u=ustVon(f); return u==null?null:Math.round((Number(f?.summe)||0)*(100+u))/100; };
const istLux=f=>kundeVon(f)==="lu";
const lexZeile=(f,o)=>{ const ort=String(o?.plzOrt||"").replace(/^\s*(?:[A-Z]{1,2}-)?\d{4,5}\s+/,"").trim()||String(o?.bauvorhaben||f?.bauvorhaben||"").replace(/^.*,\s*/,"").replace(/^\s*(?:[A-Z]{1,2}-)?\d{4,5}\s+/,"").trim();
  const nr=String(o?.nr||f?.nr||"").trim(), mit=t=>ort?`${t}, ${ort}`:t;
  if(/^R[\s-]?\d/i.test(nr)) return mit(`Reklamation ${nr}`); if(f?.art==="abnahme") return mit(`Sichtabnahme zu Auftrag ${nr}`); if(f?.art==="nachtrag") return mit(`Nachtrag zu Auftrag ${f.nr||nr}`);
  return mit(`Über die erfolgte Montage von Auftrag ${f?.art==="andere"&&(f.fuer||[]).length?f.fuer.join(", "):nr}`); };
const summeText=f=>(Number(f?.summe)||0).toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
const BEAN_GRUENDE=["Kilometer fehlen / falsch","Position fehlt","Menge stimmt nicht","Geschosse / Etagen fehlen","Übernachtung fehlt","Mehraufwand fehlt"];
const LEX_LINK="https://app.lexware.de/permalink/invoices/edit/";
const PHASEN=[["alle","Alle"],["offen","Neu"],["abholbereit","Montagebereit"],["arbeit","Terminiert"],["fertig","Montiert"],["rechnung","Rechnung"],["erledigt","Erledigt"],["storniert","Storniert"]];
const abgerechnet=o=>!!(o.abgerechnet || S.fin[o.id]);
const geldStand=o=>{ const f=can.finanzen()?S.fin[o.id]:null; if(!f) return null; const st=f.rechnungStatus||"offen"; return st==="bezahlt"?"gruen":st==="versendet"?"rot":st==="erstellt"?"orange":"gelb"; };
const geldOffen=o=>!!geldStand(o) && geldStand(o)!=="gruen";
function istFertig(o){ return !!o.abschluss; }
const aendAnteilFertig=o=>{ const a=o?.aenderung; return a?.art==="anteil" && (o.subAnteil?.[a.von]?.abgegebenAm||0)>(a.freiAm||0); }; // Anteil nach der Freigabe wieder abgegeben
const aenderungFrei=o=>o?.aenderung?.status==="frei" && !aendAnteilFertig(o) && (o.aenderung.von===myId()||can.planen());
const berichtAbgegeben=o=>!can.planen() && !aenderungFrei(o) && (gem(o)&&can.sub()?!!o.subAnteil?.[myId()]?.abgegebenAm:!!o.abschluss);
const terminiert=o=>o.terminStatus==="fest" || !!o.einsatz || (o.zeiten||[]).length>0;
const abhBereit=o=>o.prodStatus==="abholbereit" && !o.nichtVerplant;
function running(o){ const z=(o.zeiten||[]); return z.length && !z[z.length-1].e; }
const einfachBericht=o=>!!o?.berichtEinfach && !istFertig(o) && (!!o.berichtEinfachFest || (!running(o) && !o.einsatz?.startAm));
function phase(o){
  if(o.storniert) return "storniert";
  if(gem(o) && can.sub() && (o.monteure||[]).includes(myId())) return o.subAnteil?.[myId()]?.abgegebenAm?(abgerechnet(o)?"erledigt":"fertig"):abgerechnet(o)&&!o.berichtFehlt?.[myId()]&&!o.nachgetragen?.[myId()]?"erledigt":terminiert(o)||istFertig(o)||o.berichtFehlt?.[myId()]||o.nachgetragen?.[myId()]?"arbeit":abhBereit(o)?"abholbereit":"offen"; // gemeinsamer Auftrag: Sub ist fertig, wenn sein Anteil abgegeben ist
  if(abgerechnet(o) && !(o.berichtNachtragen && !istFertig(o))) return geldOffen(o)?"rechnung":"erledigt"; // Vergütung da (Ausnahme: Bericht wird nachgetragen → erst unter Terminiert) (Montageabrechnung von meta) → komplett erledigt
  if(istFertig(o) || berichtVerschickt(o) || berichtAbgegeben(o)) return "fertig"; // Montagebericht geschrieben → Baustelle fertiggestellt, Vergütung steht noch aus
  if(terminiert(o) || einfachBericht(o)) return "arbeit";
  if(abhBereit(o)) return "abholbereit"; // Ware fertig – jetzt einplanen
  return "offen";
}
