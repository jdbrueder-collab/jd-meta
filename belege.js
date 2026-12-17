/* Unterlagen zu einer Abrechnung nebeneinander: Montagebericht, Sichtabnahme und Abrechnung aus dem Postfach, Rechnung aus Lexware.
   Welche Mail wozu gehört: lohn/belege<Jahr> = { z: { key: { b: [[threadId, Tag], …], a: [threadId, msgId, …], r: [[lexId, art], …],
   s: [[threadId, msgId, Anhang-Nr.], …] Sichtabnahmen, sv: ebenso, aber nur verschickt und ohne Unterschrift } }, form: { msgId: [Anhang-Nr.] } }
   (nur in der Datenbank, nur Inhaber). Fehlt ein Eintrag, wird im Postfach der Montage-App und dann in Gmail gesucht. */
"use strict";
S.belege = {};
const istFormular = n => /^Image_2|^gmail_images|\.pdf$/i.test(n || ""); // so heißen eingescannte und in der App geschriebene Berichte
const vonMeta = m => /@meta\.de/i.test(m.sender || "");
const ohneZitat = t => String(t || "").replace(/\r/g, "").split(/\n(?:Am [^\n]*(?:\n[^\n]*)?schrieb|On [^\n]*(?:\n[^\n]*)?wrote|-{2,} ?(?:Urspr|Original)|Von: )/)[0].replace(/\[image:[^\]]*\]/g, "").replace(/\n{3,}/g, "\n\n").trim();
const nurTag = d => tagIso(Date.parse(d));
// Auftragsnummern in einem Text: „80010/1/2 und R - 80011“ → 80010 mit Teil 1 und 2, R80011
function nummern(t) {
  return [...String(t || "").matchAll(/(?<!\d)(?:R\s*[-–]*\s*)?(\d{5})(?!\d)((?:\s*\/\s*\d{1,2}(?!\d))*)/gi)].map(m => ({ nr: m[1], teile: m[2].match(/\d+/g) || [] }));
}
const passtNr = (a, b) => a.nr === b.nr && (!a.teile.length || !b.teile.length || a.teile.some(x => b.teile.includes(x)));

/* Rechnung in Lexware: zuerst fest zugeordnet, dann Nummer und Betrag, dann nur Nummer */
function rechnungenZu(z, belege, hand = {}, fest = null) {
  const byId = Object.fromEntries(belege.map(b => [b.id, b])), mit = l => l.map(([id, art]) => ({ b: byId[id], art })).filter(x => x.b);
  if (fest?.length) { const l = mit(fest); if (l.length) return l; }
  const f = z.fid ? S.fin[z.fid] : null, zu = Object.entries(hand.zu || {}).filter(([id, x]) => z.fid && x.fid === z.fid && byId[id] && byId[id].status !== "voided").map(([id]) => [id, ""]);
  if (zu.length) return mit(zu);
  const l = belege.filter(b => b.typ === "invoice" && b.status !== "voided"), gleich = b => b.netto != null && Math.abs(b.netto - z.s) < .02;
  const eigene = f && l.find(b => b.id === f.lexId || (f.rechnungsNr && b.nr === f.rechnungsNr)); if (eigene) return [{ b: eigene, art: "" }];
  const von = nummern(z.nr), vermerk = nummern(z.b), tage = b => (Date.parse(b.datum) - Date.parse(z.d)) / 864e5;
  const k = l.filter(b => tage(b) > -5 && tage(b) < 180).map(b => ({ b, n: nummern(b.text) })).filter(x => x.n.some(n => [...von, ...vermerk].some(v => passtNr(v, n)))).sort((a, b) => Math.abs(tage(a.b)) - Math.abs(tage(b.b)));
  const genau = k.find(x => gleich(x.b)); if (genau) return [{ b: genau.b, art: "" }];
  // Nur die Nummer passt: höchstens 45 Tage später und nicht schon die Rechnung zu einer anderen Abrechnung desselben Auftrags
  const andere = k.find(x => tage(x.b) < 45 && x.n.some(n => von.some(v => passtNr(v, n))) && !(z.summen || []).some(s => Math.abs(s - x.b.netto) < .02)); return andere ? [{ b: andere.b, art: "" }] : [];
}
/* Abrechnung von meta: Tabelle aus der Mail lesen */
function abrechnungLesen(html) {
  const d = new DOMParser().parseFromString(html || "", "text/html"), zl = [...d.querySelectorAll("tr")].map(r => [...r.children].map(c => c.textContent.replace(/\s+/g, " ").trim()));
  const zahl = t => /^-?[\d.,]+$/.test(t || "") ? Number(t.replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) : null;
  const pos = zl.filter(r => r.length >= 4 && zahl(r[1]) != null && zahl(r[3]) != null).map(r => [r[0], zahl(r[1]), zahl(r[2]) || 0, zahl(r[3])]);
  return { pos, bem: (zl.flat().find(t => /^Bem\.?:/.test(t)) || "").replace(/^Bem\.?:\s*/, ""), summe: r2(pos.reduce((s, p) => s + p[3], 0)) };
}

/* ---------- Laden, mit Zwischenspeicher ---------- */
const merk = new Map();
function einmal(key, holen) { if (!merk.has(key)) merk.set(key, holen().catch(e => { merk.delete(key); throw e; })); return merk.get(key); }
const gmail = (tool, args) => server.fn("gmail", { tool, args });
const verlauf = id => einmal("t" + id, async () => (await gmail("get_thread", { threadId: id })).payload.messages || []);
const suchen = q => einmal("q" + q, async () => ((await gmail("search_threads", { query: q, pageSize: 6 })).payload.threads || []).map(t => t.id));
const alsBlob = (b64, typ) => URL.createObjectURL(new Blob([Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))], { type: typ }));
const typVon = a => /\.pdf$/i.test(a.filename) ? "application/pdf" : a.mimeType;
const anhang = (m, i) => einmal("a" + m.id + "|" + i, async () => { const a = m.attachments[i], typ = typVon(a), d = await gmail("download_gmail_attachment", { messageId: m.id, attachmentId: a.id, mimeType: typ }); return alsBlob(d.content[0].data, typ); });
const lexBelege = () => einmal("lex", async () => { const [x, hand] = await Promise.all([server.eins("lohn", "lexindex"), server.eins("lohn", "rgabgleich")]); return { l: Object.values(x?.belege || {}), hand: hand || {}, stand: x?.stand || 0 }; });
const lexPdf = id => einmal("p" + id, async () => { const r = await server.fn("sync", { lexDatei: id }); if (!r?.pdf) throw new Error(r?.fehler || "Lexware hat kein PDF geliefert."); return alsBlob(r.pdf, "application/pdf"); });

/* Welche Mails gehören dazu? */
const eintragZu = z => S.belege[String(z.d).slice(0, 4)]?.z?.[z.key];
async function berichtMails(z) {
  const e = eintragZu(z); if (e?.b) return e.b;
  const ids = new Map(), raus = m => m.aus && /montagebericht@meta\.de/i.test(m.an || "");
  Object.values(S.mails).filter(m => raus(m) && m.threadId && (z.oIds || []).includes(m.auftragId)).sort((a, b) => b.datum - a.datum).forEach(m => ids.has(m.threadId) || ids.set(m.threadId, tagIso(m.datum)));
  if (ids.size) return [...ids];
  for (const n of [...new Set([...nummern(z.nr), ...nummern(z.b)].map(x => x.nr))]) for (const id of await suchen(`to:montagebericht@meta.de ${n}`)) { const m = (await verlauf(id)).find(x => !vonMeta(x)); if (m) ids.set(id, nurTag(m.date)); }
  return [...ids].sort((a, b) => Math.abs(Date.parse(a[1]) - Date.parse(z.d)) - Math.abs(Date.parse(b[1]) - Date.parse(z.d))).slice(0, 4);
}
async function abrechnungMails(z) {
  const e = eintragZu(z); if (e?.a) { const l = (await verlauf(e.a[0])).filter(m => e.a.slice(1).includes(m.id)), mitBlatt = l.filter(m => m.attachments?.length || /<table/i.test(m.htmlBody)); return mitBlatt.length ? mitBlatt : l; } // Die erste Mail heißt wie ihr Verlauf
  const f = z.fid ? S.fin[z.fid] : null, k = S.mails["m_" + (f?.mailId || "")]; if (k?.threadId) return (await verlauf(k.threadId)).filter(m => m.id === f.mailId);
  for (const n of [...new Set(nummern(z.nr).map(x => x.nr))]) { const l = []; for (const id of await suchen(`from:meta.de ${n}`)) l.push(...(await verlauf(id)).filter(m => vonMeta(m) && nurTag(m.date) === z.d && (m.subject + m.plaintextBody + m.htmlBody).includes(n))); const t = l.filter(m => /^Montageabrechnung/i.test(m.subject)); if (t.length) return t; }
  // Oft schickt meta die Aufstellung nur als Antwort auf den Bericht, manchmal erst Tage später
  const l = []; for (const [id] of await berichtMails(z)) l.push(...(await verlauf(id)).filter(m => vonMeta(m) && (m.attachments || []).some(x => /^image\.png$|\.pdf$/i.test(x.filename))));
  const ab = m => Math.abs(Date.parse(m.date) - Date.parse(z.d)); return l.sort((x, y) => ab(x) - ab(y)).slice(0, 1);
}

/* ---------- Anzeige ---------- */
const BREIT = matchMedia("(min-width:1000px)"), laedt = t => h("div", { class: "u-laedt" }, h("span", { class: "spin" }), t);
// Alles, was nachgeladen wird, erscheint an seinem Platz. Geht etwas schief, kann man es noch einmal versuchen.
function spaeter(text, holen, malen) {
  const el = h("div"); const los = () => { el.replaceChildren(laedt(text)); holen().then(x => el.replaceChildren(...[malen(x)].flat().filter(Boolean)), e => el.replaceChildren(h("div", { class: "small", style: "color:var(--bad)", text: "Nicht geladen: " + e.message }), h("button", { class: "btn sm ghost", style: "margin-top:8px", onclick: los, text: "Noch einmal" }))); };
  los(); return el;
}
function gross(url, name) {
  let dreh = 0, zoom = 1; const vorher = document.activeElement, bild = h("img", { src: url, alt: name }), feld = h("div", { class: "gr-f" }, bild);
  const stell = () => { const w = feld.clientWidth, hoch = feld.clientHeight, quer = dreh % 180, b = bild.naturalWidth || 1, H = bild.naturalHeight || 1, s = Math.min(w / (quer ? H : b), zoom > 1 ? 9 : hoch / (quer ? b : H)) * zoom, bw = b * s, bh = H * s;
    bild.style.width = bw + "px"; bild.style.height = bh + "px"; bild.style.margin = `${Math.max(0, (hoch - (quer ? bw : bh)) / 2)}px ${Math.max(0, (w - (quer ? bh : bw)) / 2)}px`; bild.style.transformOrigin = "0 0";
    bild.style.transform = { 0: "", 90: `translate(${bh}px,0) rotate(90deg)`, 180: `translate(${bw}px,${bh}px) rotate(180deg)`, 270: `translate(0,${bw}px) rotate(270deg)` }[dreh]; };
  const zu = () => { el.remove(); removeEventListener("resize", stell); removeEventListener("keydown", taste); document.body.classList.remove("gr-auf"); vorher?.focus?.(); }, taste = e => { if (e.key === "Escape") zu(); };
  const k = (t, auf, titel) => h("button", { class: "btn sm", onclick: auf, "aria-label": titel || t, text: t });
  const schluss = k("Schließen", zu), el = h("div", { class: "gr", role: "dialog", "aria-modal": "true", "aria-label": name }, h("div", { class: "gr-k" }, k("−", () => { zoom = Math.max(1, zoom / 1.5); stell(); }, "Kleiner"), k("+", () => { zoom = Math.min(6, zoom * 1.5); stell(); }, "Größer"), k("Drehen", () => { dreh = (dreh + 90) % 360; stell(); }), h("span", { class: "sp" }), schluss), feld);
  bild.addEventListener("load", stell); bild.addEventListener("click", () => { zoom = zoom > 1 ? 1 : 2.2; stell(); }); addEventListener("resize", stell); addEventListener("keydown", taste); document.body.classList.add("gr-auf"); document.body.append(el); stell(); schluss.focus();
}
const pdfZeigen = (url, name, seite) => [BREIT.matches && navigator.pdfViewerEnabled ? h("iframe", { class: "u-pdf", src: url + "#toolbar=0&navpanes=0&view=FitH" + (seite ? "&page=" + seite : ""), title: name }) : null, h("a", { class: "btn sm " + (BREIT.matches ? "ghost" : "pri"), href: url, target: "_blank", rel: "noopener", text: BREIT.matches ? "Groß öffnen" : "PDF öffnen" })];
const anhangEl = (m, i, seite) => { const a = m.attachments[i], pdf = typVon(a) === "application/pdf"; return h("div", { class: "u-blatt" }, spaeter(pdf ? "PDF wird geladen …" : "Bild wird geladen …", () => anhang(m, i), url => pdf ? pdfZeigen(url, a.filename, seite) : h("button", { class: "u-bild", onclick: () => gross(url, a.filename), "aria-label": a.filename + " groß ansehen" }, h("img", { src: url, alt: a.filename })))); };
// Viele Anhänge nicht auf einmal laden: Handy und Postfach haben Grenzen
function stapel(l, sofort, wort) {
  const el = h("div"), zeig = n => { const b = l.slice(0, n).map(x => anhangEl(...x)); el.append(...b); l = l.slice(n); if (l.length) { const k = h("button", { class: "btn sm ghost block", onclick: () => { k.remove(); zeig(6); }, text: `${sofort ? "Weitere " : ""}${l.length} ${l.length === 1 ? wort[0] : wort[1]} zeigen` }); el.append(k); } }; zeig(sofort); return el;
}
const mailText = t => t ? h("div", { class: "u-text", text: t }) : null;
function berichtEl(z) {
  return spaeter("Bericht wird gesucht …", () => berichtMails(z), l => {
    if (!l.length) return h("div", { class: "small mute", text: "Zu diesem Auftrag liegt kein Montagebericht im Postfach." });
    const platz = h("div"), zeig = i => { U.uMail = { key: z.key, i }; wahl?.replaceChildren(...l.map(([, d], j) => h("button", { class: "fp" + (i === j ? " on" : ""), "aria-pressed": String(i === j), onclick: () => zeig(j), text: tag(d) })));
      platz.replaceChildren(spaeter("Bericht wird geladen …", () => verlauf(l[i][0]), ms => { const form = S.belege[String(z.d).slice(0, 4)]?.form || {}, sicht = eintragZu(z)?.s || [], eigene = ms.filter(m => !vonMeta(m)), alleA = eigene.flatMap(m => (m.attachments || []).map((a, j) => [m, j])).filter(([m, j]) => /^image\/|pdf$/i.test(typVon(m.attachments[j])) && !sicht.some(s => s[1] === m.id && s[2] === j));
        const blatt = ([m, j]) => form[m.id] ? form[m.id].includes(j) : istFormular(m.attachments[j].filename), f = alleA.length === 1 ? alleA : alleA.filter(blatt), fotos = alleA.filter(x => !f.includes(x));
        return [h("div", { class: "u-mail" }, h("b", { text: eigene[0]?.subject || "Ohne Betreff" }), klein("geschickt am " + tag(Date.parse(eigene[0]?.date || l[i][1])))), f.length ? stapel(f, 3, ["Seite", "Seiten"]) : h("div", { class: "small mute", style: "margin:8px 0", text: sicht.some(s => eigene.some(m => m.id === s[1])) && !fotos.length ? "In dieser Mail ist nur die Sichtabnahme." : "Kein Formular angehängt, der Bericht steht im Text der Mail." }), ...eigene.map(m => mailText(ohneZitat(m.plaintextBody))), fotos.length ? stapel(fotos, 0, ["Foto", "Fotos"]) : null]; })); };
    const wahl = l.length > 1 ? h("div", { class: "fzeile u-wahl", "aria-label": "Mehrere Berichte" }) : null; zeig(U.uMail?.key === z.key && l[U.uMail.i] ? U.uMail.i : 0); return [wahl, platz];
  });
}
/* Sichtabnahme: fest zugeordnet, in der Montage-App unterschrieben oder vom Bauleiter zurückgeschickt */
const istSicht = n => /sichtabnahme|sichtnahme|abnahme|zustands?fest/i.test(n || "");
function sichtStand(z) {
  const e = eintragZu(z) || {}, os = (z.oIds || []).map(id => S.orders[id]).filter(Boolean), da = new Set([...(e.s || []), ...(e.sv || [])].map(x => x[1]));
  const ml = Object.values(S.mails).filter(m => m.threadId && (z.oIds || []).includes(m.auftragId) && (m.anh || []).some(a => istSicht(a.name)) && !da.has(m.msgId)).sort((a, b) => b.datum - a.datum);
  const r = { fest: e.s || [], verschickt: e.sv || [], zurueck: ml.filter(m => !m.aus), anMeta: ml.filter(m => m.aus && /@meta\.de/i.test(m.an || "")), unter: os.filter(o => o.unterschrift), datei: os.filter(o => !o.unterschrift && o.abnahmeDatei), papier: os.filter(o => !o.unterschrift && !o.abnahmeDatei && o.abnahmePapier), anfrage: os.filter(o => o.abnahmeAnfrage && !o.unterschrift && !o.abnahmeDatei && !o.abnahmePapier) };
  return Object.values(r).some(l => l.length) ? r : null;
}
const ausLager = id => einmal("s" + id, async () => { const b = await server.datei(id); return { url: URL.createObjectURL(b), typ: b.type }; });
const lagerEl = (id, name, klasse = "") => h("div", { class: "u-blatt " + klasse }, spaeter("Bild wird geladen …", () => ausLager(id), ({ url, typ }) => /pdf/i.test(typ) ? pdfZeigen(url, name) : h("button", { class: "u-bild", onclick: () => gross(url, name), "aria-label": name + " groß ansehen" }, h("img", { src: url, alt: name }))));
function sichtEl(z) {
  const r = sichtStand(z), l = [], kopf = (t, u) => h("div", { class: "u-mail" }, h("b", { text: t }), u ? klein(u) : null), proTag = d => tag(typeof d === "number" ? d : Date.parse(d));
  // Anhänge einer Mail; ohne Nummer alle, die wie eine Sichtabnahme heißen
  const ausMail = (t, id, nrn, titel, text) => spaeter("Sichtabnahme wird geladen …", () => verlauf(t), ms => { const m = ms.find(x => x.id === id); if (!m) return h("div", { class: "small mute", text: "Die Mail mit der Sichtabnahme wurde im Postfach nicht gefunden." });
    return [kopf(titel, (vonMeta(m) ? "Mail von meta, " : /^"?JD\b/i.test(m.sender || "") ? "Mail von euch, " : "Mail vom Bauleiter, ") + proTag(m.date)), ...(nrn || (m.attachments || []).map((a, j) => j).filter(j => istSicht(m.attachments[j].filename))).map(j => anhangEl(m, j)), text ? mailText(ohneZitat(m.plaintextBody)) : null]; });
  const gruppen = x => [...x.reduce((g, [t, m, j]) => g.set(m, [t, m, [...(g.get(m)?.[2] || []), j]]), new Map()).values()];
  r.unter.forEach(o => { const u = o.unterschrift, bm = Object.values(S.mails).filter(m => m.aus && m.threadId && m.auftragId === o.id && /@meta\.de/i.test(m.an || "") && m.datum >= u.am && (m.anh || []).some(a => /^Montagebericht.*\.pdf$/i.test(a.name || ""))).sort((a, b) => b.datum - a.datum)[0];
    l.push(banner("ok", `Unterschrieben von ${u.name || "unbekannt"} am ${tag(u.am)}.`));
    if (u.assetId) l.push(lagerEl(u.assetId, "Unterschrift " + (u.name || ""), "u-sign"));
    if (bm) l.push(spaeter("Sichtabnahme wird geladen …", () => verlauf(bm.threadId), ms => { const m = ms.find(x => x.id === bm.msgId), j = (m?.attachments || []).findIndex(a => /^Montagebericht.*\.pdf$/i.test(a.filename)); return j < 0 ? null : [klein("Seite 2 im Montagebericht-PDF"), anhangEl(m, j, 2)]; })); });
  r.datei.forEach(o => { l.push(banner("ok", `Sichtabnahme vom ${tag(o.abnahmeDatei.am)} aus der Montage-App.`), lagerEl(o.abnahmeDatei.assetId, "Sichtabnahme " + o.nr)); });
  r.papier.forEach(() => l.push(banner("info", "Auf Papier erledigt. In der Montage-App liegt kein Bild davon.")));
  gruppen(r.fest).forEach(([t, m, j]) => l.push(ausMail(t, m, j, "Unterschriebene Sichtabnahme")));
  if (!r.unter.length) r.anfrage.forEach(o => { const a = o.abnahmeAnfrage; if (!r.fest.length && !r.zurueck.length) l.push(banner("warn", `Am ${tag(a.am)} an den Bauleiter geschickt, noch keine Antwort.${a.frist ? ` Frist: ${tag(a.frist)}.` : ""}`)); });
  r.zurueck.forEach(m => l.push(ausMail(m.threadId, m.msgId, null, "Antwort vom Bauleiter", true)));
  r.anMeta.forEach(m => l.push(ausMail(m.threadId, m.msgId, null, "An meta geschickt")));
  if (!r.fest.length && r.verschickt.length) { l.push(banner("warn", "Nur verschickt. Eine unterschriebene Fassung liegt nicht im Postfach.")); gruppen(r.verschickt).forEach(([t, m, j]) => l.push(ausMail(t, m, j, "An den Bauleiter geschickt"))); }
  return h("div", null, l);
}
function abrechnungEl(z) {
  if (z.offen) return h("div", { class: "small mute", text: "Dazu liegt keine Abrechnung von meta im Postfach." });
  return spaeter("Abrechnung wird geladen …", () => abrechnungMails(z), ms => {
    if (!ms.length) return h("div", { class: "small mute", text: "Die Mail mit der Abrechnung wurde im Postfach nicht gefunden." });
    return ms.flatMap(m => { const a = abrechnungLesen(m.htmlBody), an = m.attachments || [], eigene = an.map((x, j) => [m, j]).filter(([, j]) => /^image\.png$|\.pdf$/i.test(an[j].filename)), bilder = eigene.length ? eigene : an.map((x, j) => [m, j]).filter(([, j]) => /^image\//i.test(an[j].mimeType));
      return [h("div", { class: "u-mail" }, h("b", { text: a.pos.length ? m.subject : "Antwort von meta" }), klein("vom " + tag(Date.parse(m.date)) + (a.bem ? " · Bem.: " + a.bem : ""))),
        a.pos.length ? h("table", { class: "pos" }, kopfZeile("Artikel", "Menge", "EP", "GP"), h("tbody", null, a.pos.map(([n, x, e, g]) => h("tr", null, h("td", { text: n }), h("td", { text: fmtZahl(x) }), h("td", { text: fmtEUR(e) }), h("td", { text: fmtEUR(g) })))), h("tfoot", null, h("tr", null, h("td", { text: "Summe netto" }), h("td"), h("td"), h("td", { text: fmtEUR(a.summe) })))) : mailText(ohneZitat(m.plaintextBody)),
        a.pos.length ? null : stapel(bilder, 2, ["Anhang", "Anhänge"])]; });
  });
}
const LEX_STAND = { draft: ["Entwurf", "warn"], open: ["Offen", "info"], overdue: ["Überfällig", "bad"], paid: ["Bezahlt", "ok"], paidoff: ["Bezahlt", "ok"], voided: ["Storniert", ""] };
function rechnungEl(z) {
  if (z.offen) return h("div", { class: "small mute", text: "Ohne Abrechnung von meta gibt es keine Rechnung zum Vergleichen." });
  return spaeter("Rechnung wird gesucht …", lexBelege, ({ l, hand, stand }) => {
    const r = rechnungenZu(z, l, hand, eintragZu(z)?.r), neuLaden = h("button", { class: "btn sm ghost", onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = "Lexware wird gefragt …"; try { const x = await server.fn("sync", { lexSuche: 1 }); if (x?.fehler) throw new Error(x.fehler); merk.delete("lex"); zeichnen(); } catch (x) { b.disabled = false; b.textContent = "Neu aus Lexware holen"; toast("Nicht geladen: " + x.message); } }, text: "Neu aus Lexware holen" });
    const fuss = h("div", { class: "u-fuss" }, klein("Stand aus Lexware: " + (stand ? new Date(stand).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "unbekannt")), neuLaden);
    if (!r.length) return [banner("warn", "Zu dieser Abrechnung wurde in Lexware keine Rechnung gefunden."), fuss];
    const sammel = r.some(x => x.art === "sammel"), summe = r2(r.reduce((s, x) => s + (x.b.netto || 0), 0)), diff = r2(summe - z.s);
    return [sammel ? banner("info", "Sammelrechnung: Darin stecken mehrere Abrechnungen, der Betrag ist deshalb höher.") : Math.abs(diff) < .02 ? banner("ok", `Genau wie von meta abgerechnet: ${fmtEUR(summe)} netto.`) : banner("warn", `Rechnung ${fmtEUR(summe)}, Abrechnung ${fmtEUR(z.s)}. Das sind ${fmtEUR(Math.abs(diff))} ${diff > 0 ? "mehr" : "weniger"}.`),
      ...r.map(({ b }) => { const [t, ton] = LEX_STAND[b.status] || [b.status, ""], text = String(b.text || "").replace(/Unsere Dienstleistungen stellen[^·]*·?|Vielen Dank für die gute[^·]*·?|^Rechnung\s*·?/g, "").replace(/(\s*·\s*)+/g, " · ").replace(/^ · | · $/g, "").trim(), pdf = h("div"), zeigPdf = () => pdf.replaceChildren(spaeter("Rechnung wird geladen …", () => lexPdf(b.id), u => pdfZeigen(u, b.nr)));
        if (BREIT.matches && r.length === 1) zeigPdf(); else pdf.append(h("button", { class: "btn sm pri", onclick: zeigPdf, text: "Rechnung laden" }));
        return h("div", { class: "u-rg" }, h("div", { class: "row between" }, h("b", { text: b.nr || "Ohne Nummer" }), chip(ton, t)), kv(["Datum", tag(b.datum)], ["Netto", h("b", { text: b.netto != null ? fmtEUR(b.netto) : "–" })], b.betrag != null && Math.abs(b.betrag - (b.netto || 0)) > .01 ? ["Brutto", fmtEUR(b.betrag)] : null), mailText(text), pdf, h("a", { class: "btn sm ghost", href: LEX_LINK + encodeURIComponent(b.id), target: "_blank", rel: "noopener", text: "In Lexware öffnen ↗" })); }), fuss];
  });
}
const U_TEILE = [["b", "Bericht", "Montagebericht", berichtEl], ["s", "Abnahme", "Sichtabnahme", sichtEl], ["a", "Abrechnung", "Abrechnung von meta", abrechnungEl], ["r", "Rechnung", "Rechnung aus Lexware", rechnungEl]];
/* Am großen Bildschirm alle nebeneinander, am Handy zum Umschalten. Geladen wird nur, was man sieht. Die Sichtabnahme erscheint nur, wenn es eine gibt oder eine angefragt ist.
   z = { key, nr, d, s, b, offen, fid, oIds, summen } */
function unterlagen(z) {
  const sicht = !!sichtStand(z), teile = U_TEILE.filter(([k]) => k !== "s" || sicht);
  const feld = teile.map(([k, , t, bau]) => { const el = h("section", { class: "u-t", "data-teil": k }, h("h4", { text: t })); let da = false; return { k, el, zeig: () => { if (!da) { da = true; el.append(bau(z)); } } }; });
  const leiste = h("div", { class: "seg u-seg" }), stell = () => { const an = teile.some(([k]) => k === U.uTeil) ? U.uTeil : "b"; feld.forEach(f => { f.el.classList.toggle("an", f.k === an); if (BREIT.matches || f.k === an) f.zeig(); });
    leiste.replaceChildren(...teile.map(([k, t]) => h("button", { type: "button", class: an === k ? "on" : "", "aria-pressed": String(an === k), onclick: () => { U.uTeil = k; stell(); }, text: t }))); };
  stell(); return h("section", { class: "card unterlagen" }, h("h3", { text: "Unterlagen nebeneinander" }), leiste, h("div", { class: "u-g" + (sicht ? " vier" : "") }, feld.map(f => f.el)), sicht ? null : h("div", { class: "small mute u-ohne", text: "Zu diesem Auftrag wurde keine Sichtabnahme gefunden." }));
}
