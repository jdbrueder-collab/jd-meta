// Erfundene Beispieldaten (keine echten Aufträge)
export function daten() {
  const T = new Date("2026-12-15T10:00:00").getTime(), D = 864e5;
  const orders = {}, fin = {}, lohn = {}, mails = {};
  const auf = (id, ort, x = {}) => orders[id] = { id, nr: id, bauvorhaben: "Beispielbau " + id.slice(-1), plzOrt: ort, abschluss: { typ: "ok", am: T - 9 * D, by: "u1" }, berichtStatus: "gesendet", berichtGesendetAm: T - 8 * D, bericht: { istKm: 140 }, ...x };
  const ber = (id, m) => lohn[id + "_u1"] = { id: id + "_u1", auftragId: id, uid: "u1", mengen: m };
  const P = (l) => l.map(([artikel, menge, ep]) => ({ artikel, menge, ep, gp: Math.round(menge * ep * 100) / 100 }));
  const abr = (id, l, x = {}, mail = {}) => { const positionen = P(l); fin[id] = { id, nr: id, datum: T - 3 * D, mailId: "x" + id, positionen, summe: positionen.reduce((s, p) => s + p.gp, 0), rechnungStatus: "offen", kunde: "de", quelle: "mail", ...x };
    mails["m_x" + id] = { msgId: "x" + id, threadId: "t" + id, von: "meta Trennwandanlagen <info@meta.de>", an: "jd@example.com, test-a@meta.de", datum: T - 3 * D, betreff: "Montageabrechnung für Auftrag " + id, auftragId: id, anh: [], ...mail }; };
  const voll = { vorderfront: 4, trennwand: 3 };
  const alles = [["Auftragspauschale", 1, 58], ["13 mm Vorderfront", 4, 43.75], ["13 mm Trennwand", 3, 21.9], ["D-KM", 140, 0.8]];
  auf("90001", "56305 Beispielort"); ber("90001", voll); abr("90001", alles);
  auf("90002", "50667 Musterstadt"); ber("90002", { ...voll, hotel_uebernachtung: 2 }); abr("90002", [...alles.slice(0, 3), ["D-KM", 70, 0.8]], {}, { an: "jd@example.com, test-b@meta.de" });
  auf("90003", "10115 Probestadt"); ber("90003", voll);
  auf("90004", "80331 Testhausen"); ber("90004", voll); abr("90004", alles.slice(0, 3), { beanstandet: { am: T - D, grund: "- Kilometer fehlen", an: "info@meta.de" } });
  auf("90005", "20095 Hafenort", { berichtStatus: "offen", berichtGesendetAm: null }); ber("90005", voll);
  auf("90006", "70173 Talstadt"); ber("90006", voll); const alt = P([...alles.slice(0, 2), ["D-KM", 140, 0.8]]);
  abr("90006", alles, { korrigiertAus: { summe: alt.reduce((s, p) => s + p.gp, 0), datum: T - 6 * D, positionen: alt, beanstandet: { am: T - 5 * D, grund: "- Trennwände fehlen" } } }, { von: "Person B (Test) <test-b@meta.de>", an: "jd@example.com" });
  auf("90007", "04109 Neustadt"); ber("90007", voll); abr("90007", alles, { rechnungStatus: "versendet", rechnungsNr: "RE999" });
  auf("90008", "28195 Altdorf"); abr("90008", alles, {}, { an: "jd@example.com" });
  orders["90010"] = { id: "90010", nr: "90010/1", bauvorhaben: "Beispielbau 10", plzOrt: "01067 Neuort", kw: 2, jahr: 2027, kabinen: "4", prodStatus: "offen", terminStatus: "offen" };
  orders["90011"] = { ...orders["90010"], id: "90011", nr: "90011", prodStatus: "abholbereit" };
  orders["90012"] = { ...orders["90010"], id: "90012", nr: "90012", terminStatus: "fest", termin: T + 5 * D };
  orders["90013"] = { ...orders["90010"], id: "90013", nr: "R-90013", storniert: { am: T } };
  mails.m_b90002 = { msgId: "b90002", threadId: "tb90002", aus: true, von: "JD <jd@example.com>", an: "montagebericht@meta.de", datum: T - 8 * D, betreff: "Montagebericht 90002", auftragId: "90002", anh: [{ name: "Montagebericht_90002.pdf", mime: "application/pdf", size: 40000 }] };
  mails.m_n1 = { msgId: "n1", threadId: "tn1", von: "Person A (Test) <test-a@meta.de>", an: "jd@example.com", datum: T, betreff: "Hallo", auftragId: "", anh: [] };
  const lohnPos = [["auftragspauschale", "Auftragspauschale"], ["vorderfront", "Vorderfront"], ["trennwand", "Trennwand"], ["hotel_uebernachtung", "Übernachtung"]].map(([k, label]) => ({ k, label, einheit: "Stück" }));
  // Jahresabgleich (lohn/abgleich2026): st = ok, fehlt, pruefen, korr, bean, ohne, fremd; pos = [Name, Bericht, meta, Betrag]
  const jahr = { 2026: { jahr: 2026, am: T - 30 * D, namen: { "test-a@meta.de": "Person A (Test)", "test-b@meta.de": "Person B (Test)" }, zeilen: [
    { nr: "80001", d: "2026-03-10", bv: "Beispielschule, Musterstadt", s: 1200, von: "test-a@meta.de", lux: 0, b: "", st: "ok", eur: 0, pos: [], n: "" },
    { nr: "80002", d: "2026-04-02", bv: "Beispielbad, Probestadt", s: 900, von: "test-b@meta.de", lux: 1, b: "Pos.1+2", st: "fehlt", eur: 86.4, pos: [["Sonderhöhe", 2, 0, 72]], n: "Luxemburg, mit 20 % Zuschlag." },
    { nr: "80003", d: "2026-04-20", bv: "Beispielhalle, Testhausen", s: 450, von: "test-a@meta.de", lux: 0, b: "", st: "pruefen", eur: 41, pos: [["Stunden", 1, 0, 41]], n: "Stand nur im Mailtext." },
    { nr: "80004", d: "2026-05-05", bv: "Beispielbüro, Talstadt", s: 300, von: "test-b@meta.de", lux: 0, b: "", st: "korr", eur: 80, pos: [["Kilometer", 200, 100, 80]], n: "" },
    { nr: "80005", d: "2026-05-06", bv: "Beispielturm, Altdorf", s: 700, von: "", lux: 0, b: "", st: "ohne", eur: 0, pos: [], n: "Kein Montagebericht gefunden." }], offen: [{ nr: "80009", d: "2026-02-01", eur: 500, n: "Beispiel: grob geschätzt." }] } };
  return { jahr, orders, fin, lohn, lohnPos, mails, settings: { monteurName: "JD Brüder GbR" }, verf: { zu: { 90007: "test-c@meta.de" }, namen: { "test-c@meta.de": "Person C (Test)" } } };
}
