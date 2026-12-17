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
  orders["90002"].unterschrift = { am: T - 9 * D, name: "Testperson", assetId: "unterschrift" }; orders["90001"].abnahmeAnfrage = { am: T - 2 * D, an: "bau@example.com", frist: T + 5 * D }; orders["90007"].abnahmeAnfrage = orders["90001"].abnahmeAnfrage;
  mails.m_s90007 = { msgId: "s90007", threadId: "ts90007", von: "Bau <bau@example.com>", an: "jd@example.com", datum: T - D, betreff: "AW: Sichtabnahme 90007", auftragId: "90007", anh: [{ name: "Sichtabnahme_90007.svg" }] };
  mails.m_n1 = { msgId: "n1", threadId: "tn1", von: "Person A (Test) <test-a@meta.de>", an: "jd@example.com", datum: T, betreff: "Hallo", auftragId: "", anh: [] };
  const lohnPos = [["auftragspauschale", "Auftragspauschale"], ["vorderfront", "Vorderfront"], ["trennwand", "Trennwand"], ["hotel_uebernachtung", "Übernachtung"]].map(([k, label]) => ({ k, label, einheit: "Stück" }));
  // Jahresabgleich (lohn/abgleich2026): st = ok, fehlt, pruefen, korr, bean, ohne, fremd; pos = [Name, Bericht, meta, Betrag]
  const jahr = { 2026: { jahr: 2026, am: T - 30 * D, namen: { "test-a@meta.de": "Person A (Test)", "test-b@meta.de": "Person B (Test)" }, zeilen: [
    { nr: "80001", d: "2026-03-10", bv: "Beispielschule, Musterstadt", s: 1200, von: "test-a@meta.de", lux: 0, b: "", st: "ok", eur: 0, pos: [], n: "" },
    { nr: "80002", d: "2026-04-02", bv: "Beispielbad, Probestadt", s: 900, von: "test-b@meta.de", lux: 1, b: "Pos.1+2", st: "fehlt", eur: 86.4, pos: [["Sonderhöhe", 2, 0, 72]], n: "Luxemburg, mit 20 % Zuschlag." },
    { nr: "80003", d: "2026-04-20", bv: "Beispielhalle, Testhausen", s: 450, von: "test-a@meta.de", lux: 0, b: "", st: "pruefen", eur: 41, pos: [["Stunden", 1, 0, 41]], n: "Stand nur im Mailtext." },
    { nr: "80004", d: "2026-05-05", bv: "Beispielbüro, Talstadt", s: 300, von: "test-b@meta.de", lux: 0, b: "", st: "korr", eur: 80, pos: [["Kilometer", 200, 100, 80]], n: "" },
    { nr: "80005", d: "2026-05-06", bv: "Beispielturm, Altdorf", s: 700, von: "", lux: 0, b: "", st: "ohne", eur: 0, pos: [], n: "Kein Montagebericht gefunden." }], offen: [{ nr: "80009", d: "2026-02-01", eur: 500, n: "Beispiel: grob geschätzt." }] } };
  const belege = { 2026: { form: { r80003: [1] }, z: { "80002|2026-04-02|900": { b: [["tr80002", "2026-04-01"], ["tr80002b", "2026-03-20"]], a: ["ta80002", "a80002"], s: [["tr80002", "r80002", 1]] }, "80003|2026-04-20|450": { b: [["tr80003", "2026-04-19"]], a: ["tr80003", "m80003"], r: [["x3", "sammel"]] }, "80004|2026-05-05|300": { sv: [["ts80004", "s80004", 0]] }, "80005|2026-05-06|700": { b: [] } } } };
  return { belege, jahr, orders, fin, lohn, lohnPos, mails, settings: { monteurName: "JD Brüder GbR" }, verf: { zu: { 90007: "test-c@meta.de" }, namen: { "test-c@meta.de": "Person C (Test)" } } };
}
// Erfundenes Postfach und erfundene Lexware-Rechnungen für die Ansicht „Unterlagen nebeneinander“
const blatt = (t, f = "#fff") => btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100"><rect width="800" height="1100" fill="${f}"/><text x="60" y="120" font-size="46" font-family="sans-serif">${t}</text><path d="M60 200h680M60 280h680M60 360h680M60 440h680" stroke="#888"/></svg>`);
const bild = (id, filename) => ({ id, filename, mimeType: "image/svg+xml", size: 9000 }), WIR = "JD <jd@example.com>", META = "meta Trennwandanlagen <info@meta.de>";
const tabelle = (b, l) => `<table><tr><td colspan="4"><b>Bem.:</b> ${b}</td></tr><tr><th>Artikel</th><th>Menge</th><th>EP</th><th>GP</th></tr>${l.map(([n, m, e]) => `<tr><td>${n}</td><td>${m.toFixed(2)}</td><td>${e.toFixed(2)}</td><td>${(m * e).toFixed(2)}</td></tr>`).join("")}</table>`;
const mail = (id, sender, date, subject, plaintextBody, attachments = [], htmlBody = "") => ({ id, sender, date: date + "T10:00:00.000Z", subject, plaintextBody, attachments, htmlBody });
export const datei = () => new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="300" height="90"><path d="M10 60q40-90 70 0t70-10 60 5 70-20" fill="none" stroke="#000" stroke-width="4"/></svg>'], { type: "image/svg+xml" });
const VERLAUF = {
  ts80004: [mail("s80004", WIR, "2026-05-04", "Abnahme 80004", "Bitte unterschreiben.", [bild("1", "Abnahme.svg")])],
  ts90007: [mail("s90007", "Bau <bau@example.com>", "2026-12-14", "AW: Sichtabnahme 90007", "Anbei die unterschriebene Sichtabnahme.", [bild("1", "logo.svg"), bild("2", "Sichtabnahme_90007.svg")])],
  tr80002: [mail("r80002", WIR, "2026-04-01", "80002 Beispielbad", "Guten Tag,\n\nanbei der Bericht. 2 × Sonderhöhe.\n\nAm Mi., 1. Apr. 2026 schrieb Person:\n> alt", [bild("1", "Image_260401_1.svg"), bild("2", "Image_260401_2.svg"), bild("3", "IMG_1.svg"), bild("4", "IMG_2.svg")])],
  tr80002b: [mail("r80002b", WIR, "2026-03-20", "80002 erster Teil", "Nur Text, kein Formular.")],
  ta80002: [mail("a80002", META, "2026-04-02", "Montageabrechnung für Auftrag 80002", "", [], tabelle("Pos.1+2", [["Auftragspauschale", 1, 58], ["13 mm Vorderfront", 16, 43.75], ["D-KM", 177.5, 0.8]]))],
  tr80003: [mail("r80003", WIR, "2026-04-19", "80003", "Stunden stehen im Text.", [bild("1", "IMG_9.svg"), bild("2", "IMG_10.svg")]), mail("m80003", "Person A <test-a@meta.de>", "2026-04-20", "Re: 80003", "Hier die Aufstellung", [bild("3", "image.png")])],
  tb90002: [mail("b90002", WIR, "2026-12-07", "Montagebericht 90002", "", [{ id: "a1", filename: "Montagebericht_90002.pdf", mimeType: "application/pdf" }])],
  t90002: [mail("x90002", META, "2026-12-12", "Montageabrechnung für Auftrag 90002", "", [], tabelle("", [["Auftragspauschale", 1, 58], ["D-KM", 70, 0.8]]))] };
export function postfach({ tool, args, lexDatei }) {
  if (lexDatei) return { pdf: "JVBERi0=" };
  if (tool === "get_thread") return { payload: { messages: VERLAUF[args.threadId] || [] } };
  if (tool === "search_threads") return { payload: { threads: Object.entries(VERLAUF).filter(([, m]) => args.query.includes("to:montagebericht") ? m[0].sender === WIR && m[0].subject.includes(args.query.split(" ").pop()) : m.some(x => x.sender !== WIR && x.subject.includes(args.query.split(" ").pop()))).map(([id]) => ({ id })) } };
  if (tool === "download_gmail_attachment") return { content: [{ data: args.mimeType === "application/pdf" ? "JVBERi0=" : blatt(args.messageId + " Anhang " + args.attachmentId) }] };
  return { payload: {} };
}
const re = (id, nr, datum, netto, status, text, x = {}) => ({ id, nr, datum: datum + "T00:00:00.000+02:00", netto, betrag: netto, offen: 0, status, typ: "invoice", land: "DE", kunde: "Beispielkunde", text: "Rechnung · " + text, ...x });
export const lexindex = () => ({ stand: new Date("2026-12-15T09:00:00").getTime(), belege: Object.fromEntries([
  re("x1", "RE1", "2026-03-12", 1200, "paid", "Bauleistungen Auftrag 80001 (Beispielschule)"), re("x2", "RE2", "2026-04-04", 910, "open", "Bauleistungen Auftrag 80002 (Beispielbad)"), re("x2s", "RE2S", "2026-04-03", 900, "voided", "Bauleistungen Auftrag 80002"),
  re("x3", "RE3", "2026-05-01", 1500, "paid", "80001-0 · 80003-0"), re("x4", "RE4", "2026-05-07", 300, "paid", "Auftrag 80004/2"), re("x7", "RE999", "2026-12-13", 464.7, "open", "ohne Nummer")].map(b => [b.id, b])) });
