// Wer bei meta hat die Abrechnung geschrieben, und wie oft war sie falsch?
// S.mails: m_<id> → { von, an, … } (Kopfdaten), S.verf: { zu: { fid: adresse }, namen: { adresse: name } } (Zuordnung von Hand)
S.mails = {}; S.verf = {}; S.jahr = {};
const SAMMEL = /^(info|montagebericht|rechnung[\w-]*|disposition|no-?reply)@/i;
const metaAdr = t => [...new Set((String(t || "").toLowerCase().match(/[\w.+-]+@meta\.de/g) || []).filter(a => !SAMMEL.test(a)))];
function metaNamen() {
  const n = {};
  Object.values(S.mails).forEach(m => [m.von, m.an].forEach(t => { for (const x of String(t || "").matchAll(/"?([^"<>,;]+?)"?\s*<([\w.+-]+@meta\.de)>/gi)) { const a = x[2].toLowerCase(), name = x[1].trim(); if (!SAMMEL.test(a) && !/@/.test(name) && !n[a]) n[a] = name; } }));
  Object.values(S.jahr).forEach(j => Object.entries(j.namen || {}).forEach(([a, x]) => n[a] = n[a] || x));
  return { ...n, ...(S.verf.namen || {}) };
}
// Reihenfolge: von Hand → persönlicher Absender → zweite meta-Adresse im Empfängerfeld (Kopie an den Verfasser, also „vermutlich“)
function verfasserVon(fid) {
  const f = S.fin[fid] || {}, hand = S.verf.zu?.[fid]; if (hand) return { key: hand, wie: "hand" };
  // Bei einer korrigierten Abrechnung zählt, wer die ERSTE (falsche) Mail geschrieben hat, falls sie noch bekannt ist
  const t0 = f.korrigiertAus?.datum, erste = t0 ? Object.values(S.mails).find(x => !x.aus && Math.abs((x.datum || 0) - t0) < 120000 && /Montageabrechnung/i.test(x.betreff || "") && String(x.betreff).includes(f.nr)) : null;
  const m = erste || S.mails["m_" + (f.mailId || "")]; if (!m) return { key: "", wie: "" };
  const von = metaAdr(m.von); if (von.length) return { key: von[0], wie: "absender" };
  const an = metaAdr(m.an); return an.length === 1 ? { key: an[0], wie: "kopie" } : { key: "", wie: "" };
}
// Fehler einer Abrechnung, so wie meta sie ZUERST geschickt hat (auch wenn sie inzwischen korrigiert ist)
function abrFehler(g) {
  const f = g.f, a = abgleich(g), ks = a.ks, ok = f.abgleich?.ok || {};
  const bean = f.beanstandet || f.korrigiertAus?.beanstandet || null;
  const vergleichbar = !a.keinBericht && !a.ohnePos;
  const preis = {}; [...(f.korrigiertAus?.positionen || []), ...(f.positionen || [])].forEach(p => { const k = metaKey(p.artikel); if (k && nn(p.ep)) preis[k] = nn(p.ep); });
  const pos = !vergleichbar ? [] : a.zeilen.map(z => ({ k: z.k, a: z.a, m: ks ? z.vor : z.m })).filter(z => z.m < z.a && !ok[z.k]).map(z => ({ ...z, eur: r2((z.a - z.m) * (preis[z.k] || 0)) }));
  return { vergleichbar: vergleichbar || !!bean, falsch: pos.length > 0 || !!bean, bestaetigt: !!bean || !!f.korrigiertAus || !!f.korrektur, pos, bean, eur: r2(pos.reduce((s, p) => s + p.eur, 0)), behoben: !!ks && !ks.offen && vergleichbar && !a.fehlt.length };
}
function abrechnungenAlle() {
  const r = new Map(); buchAuftraege().forEach(o => { const g = abrGruppe(o); if (g && !istTest(o) && !r.has(g.fid)) r.set(g.fid, { o, g }); });
  return [...r.values()];
}
// Jahresabgleich: gespeicherte Auswertung des ganzen Postfachs (lohn/abgleich<Jahr>) und alles, was danach in der Montage-App dazukam
const tagIso = t => { const d = new Date(t || 0); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function liveZeile({ o, g }) {
  const f = g.f, e = abrFehler(g), pos = e.pos.map(p => [posLabel(p.k), p.a, p.m, p.eur]);
  return { live: 1, key: "live|" + g.fid, o: o.id, nr: f.nr || o.nr, d: tagIso(f.datum), bv: [o.bauvorhaben, o.plzOrt].filter(Boolean).join(", "), s: f.summe || 0, von: verfasserVon(g.fid).key, lux: istLux(f), b: "", pos, eur: e.eur, n: "",
    st: !e.vergleichbar ? "ohne" : f.beanstandet ? "bean" : e.falsch && e.behoben ? "korr" : e.falsch ? "fehlt" : "ok" };
}
function jahrAbgleich(jahr) {
  const D = S.jahr[jahr], erl = D?.erl || {}, mit = z => { const key = [z.nr, z.d, z.s ?? ""].join("|"); return { ...z, key, erl: !!erl[key] }; };
  const live = abrechnungenAlle().filter(x => new Date(x.g.f.datum || 0).getFullYear() === jahr && (!D || x.g.f.datum > D.am)).map(liveZeile);
  return { am: D?.am || 0, zeilen: [...(D?.zeilen || []).map(mit), ...live], offen: (D?.offen || []).map(mit) };
}
const jahreAlle = () => [...new Set([new Date().getFullYear(), ...Object.keys(S.jahr).map(Number), ...abrechnungenAlle().map(x => new Date(x.g.f.datum || Date.now()).getFullYear())])].sort((a, b) => b - a);
// Ist das Jahr ausgewertet, zählt der Jahresabgleich, sonst nur, was in der Montage-App steht
function statistik(jahr) {
  if (!S.jahr[jahr]) return statistikLive(jahr);
  const namen = metaNamen(), zeilen = new Map(), posAlle = new Map(), alle = jahrAbgleich(jahr).zeilen.filter(z => z.st !== "fremd"), besser = z => ["korr", "bean"].includes(z.st), falsch = z => z.st === "fehlt" || besser(z);
  alle.forEach(x => {
    const z = zeilen.get(x.von) || { key: x.von, name: x.von ? namen[x.von] || x.von : "Nicht zugeordnet", anzahl: 0, geprueft: 0, fehler: 0, bestaetigt: 0, pruefen: 0, eur: 0, sicher: 0, pos: {}, faelle: [] };
    z.anzahl++; if (x.st !== "ohne") z.geprueft++; if (x.st === "pruefen" && !x.erl) z.pruefen++;
    if (falsch(x)) { z.fehler++; if (besser(x)) z.bestaetigt++; z.eur = r2(z.eur + x.eur); new Set((x.pos || []).map(p => p[0])).forEach(p => { z.pos[p] = (z.pos[p] || 0) + 1; posAlle.set(p, (posAlle.get(p) || 0) + 1); });
      z.faelle.push({ nr: x.nr, d: x.d, ziel: x.live ? "a~" + encodeURIComponent(x.o) : "j~" + encodeURIComponent(x.key), text: (x.pos || []).map(p => `${p[0]} ${fmtZahl(p[2])} statt ${fmtZahl(p[1])}`).join(" · ") || x.n || "", ton: besser(x) ? "ok" : "bad", stand: x.st === "korr" ? "korrigiert" : x.st === "bean" ? "bei meta" : fmtEUR(x.eur) }); }
    zeilen.set(x.von, z);
  });
  const l = [...zeilen.values()].map(z => ({ ...z, quote: z.geprueft ? z.fehler / z.geprueft : null, faelle: z.faelle.sort((a, b) => a.d < b.d ? 1 : -1) })).sort((a, b) => (!a.key) - (!b.key) || b.fehler - a.fehler || (b.quote || 0) - (a.quote || 0));
  const g = alle.filter(z => z.st !== "ohne");
  return { ausJahr: true, zeilen: l, gesamt: alle.length, geprueft: g.length, ohneVergleich: alle.length - g.length, falsch: g.filter(falsch).length, bestaetigt: g.filter(besser).length, pos: [...posAlle].sort((a, b) => b[1] - a[1]) };
}
function statistikLive(jahr) {
  const namen = metaNamen(), zeilen = new Map(), posAlle = new Map(); let ohneVergleich = 0, gesamt = 0, falsch = 0, bestaetigt = 0;
  abrechnungenAlle().filter(x => !jahr || new Date(x.g.f.datum || 0).getFullYear() === jahr).forEach(({ o, g }) => {
    gesamt++; const v = verfasserVon(g.fid), e = abrFehler(g);
    const z = zeilen.get(v.key) || { key: v.key, name: v.key ? namen[v.key] || v.key : "Nicht zugeordnet", anzahl: 0, geprueft: 0, fehler: 0, bestaetigt: 0, eur: 0, sicher: 0, pos: {}, faelle: [] };
    z.anzahl++; if (v.wie === "hand" || v.wie === "absender") z.sicher++;
    if (!e.vergleichbar) ohneVergleich++; else { z.geprueft++; if (e.falsch) { z.fehler++; falsch++; if (e.bestaetigt) { z.bestaetigt++; bestaetigt++; } z.eur = r2(z.eur + e.eur); z.faelle.push({ nr: o.nr, datum: g.f.datum, ziel: "a~" + encodeURIComponent(o.id), text: e.pos.length ? e.pos.map(p => `${posLabel(p.k)} ${fmtZahl(p.m)} statt ${fmtZahl(p.a)}`).join(" · ") : "zurückgewiesen: " + String(e.bean?.grund || "").replace(/^- /, ""), ton: e.behoben ? "ok" : e.bestaetigt ? "bad" : "", stand: e.behoben ? "korrigiert" : e.bestaetigt ? "bestätigt" : "weicht ab" }); e.pos.forEach(p => { const n = posLabel(p.k); z.pos[n] = (z.pos[n] || 0) + 1; posAlle.set(n, (posAlle.get(n) || 0) + 1); }); } }
    zeilen.set(v.key, z);
  });
  const l = [...zeilen.values()].map(z => ({ ...z, quote: z.geprueft ? z.fehler / z.geprueft : null, faelle: z.faelle.sort((a, b) => (b.datum || 0) - (a.datum || 0)) }))
    .sort((a, b) => (!a.key) - (!b.key) || b.fehler - a.fehler || (b.quote || 0) - (a.quote || 0));
  return { zeilen: l, gesamt, falsch, bestaetigt, ohneVergleich, geprueft: gesamt - ohneVergleich, pos: [...posAlle].sort((a, b) => b[1] - a[1]) };
}
