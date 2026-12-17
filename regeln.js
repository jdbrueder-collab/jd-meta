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
const ICONS={
  check:'<path d="M20 6 9 17l-5-5"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  menu:'<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  pin:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  xcircle:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
  car:'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 13H8"/><path d="M16 17H8"/>',
  pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  list:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  clip:'<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  settings:'<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  ban:'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  nav:'<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  pause:'<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  spark:'<path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9z"/>',
  euro:'<path d="M4 10h12"/><path d="M4 14h9"/><path d="M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2"/>',
  refresh:'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  handshake:'<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
  bed:'<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
  megaphone:'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  scissors:'<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
  factory:'<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/>',
  bau:'<rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/>',
  mappin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
  wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  message:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  flask:'<path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
  chart:'<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  trenddown:'<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  smartphone:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  hand:'<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  ruler:'<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  package:'<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  door:'<path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/><path d="M14 12v.01"/>',
  hammer:'<path d="m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9"/><path d="M17.64 15 22 10.64"/><path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>',
  star:'<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  map:'<path d="M14.1 6 9.9 4 3 7v13l6.9-3 4.2 2 6.9-3V3z"/><path d="M9.9 4v13"/><path d="M14.1 6v13"/>',
  thermo:'<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  grad:'<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  arrowr:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  film:'<rect x="2" y="2" width="20" height="20" rx="2"/><path d="M7 2v20"/><path d="M17 2v20"/><path d="M2 12h20"/><path d="M2 7h5"/><path d="M2 17h5"/><path d="M17 17h5"/><path d="M17 7h5"/>',
  plug:'<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  bot:'<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><path d="M8 16h.01"/><path d="M16 16h.01"/>',
  laptop:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  play:'<path d="M7 4v16l13-8z" fill="currentColor"/>',
  circle:'<circle cx="12" cy="12" r="9"/>',
  armchair:'<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2"/><path d="M19 18v2"/>'
};
const ic=(n,cls="")=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||""}</svg>`;
