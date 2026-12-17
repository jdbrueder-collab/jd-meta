// Wer bei meta hat die Abrechnung geschrieben, und wie oft war sie falsch?
// S.mails: m_<id> → { von, an, … } (Kopfdaten), S.verf: { zu: { fid: adresse }, namen: { adresse: name } } (Zuordnung von Hand)
S.mails = {}; S.verf = {};
const SAMMEL = /^(info|montagebericht|rechnung[\w-]*|disposition|no-?reply)@/i;
const metaAdr = t => [...new Set((String(t || "").toLowerCase().match(/[\w.+-]+@meta\.de/g) || []).filter(a => !SAMMEL.test(a)))];
function metaNamen() {
  const n = {};
  Object.values(S.mails).forEach(m => [m.von, m.an].forEach(t => { for (const x of String(t || "").matchAll(/"?([^"<>,;]+?)"?\s*<([\w.+-]+@meta\.de)>/gi)) { const a = x[2].toLowerCase(), name = x[1].trim(); if (!SAMMEL.test(a) && !/@/.test(name) && !n[a]) n[a] = name; } }));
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
function statistik(jahr) {
  const namen = metaNamen(), zeilen = new Map(), posAlle = new Map(); let ohneVergleich = 0, gesamt = 0, falsch = 0, bestaetigt = 0;
  abrechnungenAlle().filter(x => !jahr || new Date(x.g.f.datum || 0).getFullYear() === jahr).forEach(({ o, g }) => {
    gesamt++; const v = verfasserVon(g.fid), e = abrFehler(g);
    const z = zeilen.get(v.key) || { key: v.key, name: v.key ? namen[v.key] || v.key : "Nicht zugeordnet", anzahl: 0, geprueft: 0, fehler: 0, bestaetigt: 0, eur: 0, sicher: 0, pos: {}, faelle: [] };
    z.anzahl++; if (v.wie === "hand" || v.wie === "absender") z.sicher++;
    if (!e.vergleichbar) ohneVergleich++; else { z.geprueft++; if (e.falsch) { z.fehler++; falsch++; if (e.bestaetigt) { z.bestaetigt++; bestaetigt++; } z.eur = r2(z.eur + e.eur); z.faelle.push({ id: o.id, fid: g.fid, nr: o.nr, datum: g.f.datum, e }); e.pos.forEach(p => { z.pos[p.k] = (z.pos[p.k] || 0) + 1; posAlle.set(p.k, (posAlle.get(p.k) || 0) + 1); }); } }
    zeilen.set(v.key, z);
  });
  const l = [...zeilen.values()].map(z => ({ ...z, quote: z.geprueft ? z.fehler / z.geprueft : null, faelle: z.faelle.sort((a, b) => (b.datum || 0) - (a.datum || 0)) }))
    .sort((a, b) => (!a.key) - (!b.key) || b.fehler - a.fehler || (b.quote || 0) - (a.quote || 0));
  return { zeilen: l, gesamt, falsch, bestaetigt, ohneVergleich, geprueft: gesamt - ohneVergleich, pos: [...posAlle].sort((a, b) => b[1] - a[1]) };
}
