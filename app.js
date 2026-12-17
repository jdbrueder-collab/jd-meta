/* Meta-Bereich: Montageberichte ↔ Montageabrechnungen von meta, auf den Daten der Montage-App.
   Regeln, Symbole (regeln.js) und Aussehen (montage.css) kommen wortgleich aus der Montage-App. Gelesen und
   geschrieben wird dieselbe Datenbank, Mails gehen über denselben Server-Zugang zu jd.brueder.meta@gmail.com. */
"use strict";
const $ = s => document.querySelector(s);
const MONTAGE = "https://jdbrueder-collab.github.io/jd-montage/", LIEFERANTEN = "https://claude.ai/artifact/R8NMHQPLb44b87upMk3Gov";
const LOKAL = ["localhost", "127.0.0.1"].includes(location.hostname), TEST = LOKAL && !new URLSearchParams(location.search).has("cloud");
const U = { sicht: "pruefen", id: "", jz: "", jf: "fehlt", q: "", form: null, jahr: new Date().getFullYear(), person: null, bereit: false, fehler: "", busy: false };
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue;
    if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "value") el.value = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v); }
  el.append(...kids.flat().filter(x => x != null && x !== false)); return el;
}
const sym = n => { const t = document.createElement("template"); t.innerHTML = ic(n); return t.content.firstChild; };
const chip = (ton, text) => h("span", { class: "chip " + ton, text });
const banner = (ton, text) => h("div", { class: "banner " + ton, style: "white-space:pre-wrap", text });
const karte = (titel, ...k) => h("section", { class: "card" }, titel ? h("h3", { text: titel }) : null, ...k);
const klein = t => h("div", { class: "small mute", text: t });
let tUhr; function toast(t, ms = 4000) { $("#toastHost").replaceChildren(h("div", { class: "toast", text: t })); clearTimeout(tUhr); tUhr = setTimeout(() => $("#toastHost").replaceChildren(), ms); }
const tag = t => t ? new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";

/* ---------- Server ---------- */
let sb = null, ich = null;
const server = {
  async spalte(col) { const out = {}; for (let von = 0; ; von += 1000) { const { data, error } = await sb.from("docs").select("id,data").eq("col", col).order("id").range(von, von + 999); if (error) throw new Error(error.message); data.forEach(r => out[r.id] = { ...r.data, id: r.id }); if (data.length < 1000) return out; } },
  // Von den Mails nur die Kopfdaten, nicht den Text
  async mails() { const out = {}; for (let von = 0; ; von += 1000) { const { data, error } = await sb.from("docs").select("id,von:data->>von,an:data->>an,aus:data->aus,datum:data->datum,betreff:data->>betreff,auftragId:data->>auftragId,threadId:data->>threadId,msgId:data->>msgId,anh:data->anh").eq("col", "mails").like("id", "m_%").order("id").range(von, von + 999); if (error) throw new Error(error.message); data.forEach(r => out[r.id] = r); if (data.length < 1000) return out; } },
  async eins(col, id) { const { data, error } = await sb.from("docs").select("data").eq("col", col).eq("id", id).maybeSingle(); if (error) throw new Error(error.message); return data?.data || null; },
  async upd(col, id, patch) { const { error } = await sb.rpc("doc_update", { p_col: col, p_id: id, p_patch: patch }); if (error) throw new Error(error.message); },
  async set(col, id, data) { const { error } = await sb.from("docs").upsert({ col, id, data, updated_at: new Date().toISOString() }); if (error) throw new Error(error.message); },
  async datei(id) { const { data, error } = await sb.storage.from("assets").download(id); if (error) throw new Error(error.message || "Datei nicht gefunden"); return data; },
  async fn(name, body) { const { data, error } = await sb.functions.invoke(name, { body }); if (error) { let m = ""; try { m = (await error.context.json()).message; } catch (e) { /* keine Einzelheiten */ } throw new Error(m || "Server nicht erreichbar"); } return data; }
};
async function laden() {
  const [orders, fin, lohn, mails, pos, allg, verf, j26, b26] = await Promise.all([server.spalte("auftraege"), server.spalte("finanzen"), server.spalte("lohnberichte"), server.mails(), server.eins("einstellungen", "lohnpositionen"), server.eins("einstellungen", "allgemein"), server.eins("lohn", "metaverfasser"), server.eins("lohn", "abgleich2026"), server.eins("lohn", "belege2026")]);
  Object.assign(S, { orders, fin, lohn, mails, lohnPos: pos?.items || [], settings: allg || {}, verf: verf || {}, jahr: j26 ? { 2026: j26 } : {}, belege: b26 ? { 2026: b26 } : {} });
}
async function finSpeichern(fid, patch) { await server.upd("finanzen", fid, patch); S.fin[fid] = { ...S.fin[fid], ...patch }; }
// Unmittelbar vor jedem Schritt nachsehen, ob in der Montage-App inzwischen etwas passiert ist
async function nochOffen(fid) {
  const f = await server.eins("finanzen", fid); if (!f) throw new Error("Die Abrechnung gibt es nicht mehr.");
  const vorher = S.fin[fid]; S.fin[fid] = { ...f, id: fid };
  if ((f.rechnungStatus || "offen") !== "offen" || f.lexId) throw new Error("Diese Abrechnung ist inzwischen schon freigegeben.");
  if (f.beanstandet) throw new Error("Diese Abrechnung ist inzwischen schon an meta zurückgegangen.");
  if (korrNeu(f)) throw new Error("Von meta liegt eine Korrektur vor. Bitte zuerst in der Montage-App ansehen.");
  if (f.mailId !== vorher.mailId || Math.abs((f.summe || 0) - (vorher.summe || 0)) > .005) throw new Error("meta hat inzwischen eine neue Abrechnung geschickt. Bitte noch einmal prüfen.");
}

/* ---------- Anmeldung (gleiche Anmeldung wie Montage-App) ---------- */
function anmelden() {
  return new Promise(fertig => {
    let mail = ""; try { mail = localStorage.getItem("jdLoginMail") || ""; } catch (e) { /* kein Speicher */ }
    const zeig = code => {
      const msg = h("div", { class: "small", style: "color:var(--bad);margin-top:8px", role: "alert" }), inp = h("input", { class: "i", id: "lg", type: code ? "text" : "email", inputmode: code ? "numeric" : "email", autocomplete: code ? "one-time-code" : "email", value: code ? "" : mail });
      const los = async () => { b.disabled = true; msg.textContent = "";
        try {
          if (!code) { mail = inp.value.trim().toLowerCase(); const { error } = await sb.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false } }); if (error) throw new Error(/rate|seconds/i.test(error.message) ? "Bitte kurz warten und noch einmal versuchen." : "Diese Adresse ist in der Montage-App nicht freigeschaltet."); return zeig(true); }
          const { data, error } = await sb.auth.verifyOtp({ email: mail, token: inp.value.replace(/\D/g, ""), type: "email" }); if (error) throw new Error("Der Code stimmt nicht oder ist abgelaufen.");
          fertig(data.session);
        } catch (e) { msg.textContent = e.message; b.disabled = false; } };
      const b = h("button", { class: "btn pri block", style: "margin-top:12px", onclick: los, text: code ? "Anmelden" : "Code schicken" });
      inp.addEventListener("keydown", e => { if (e.key === "Enter") los(); });
      $("#app").replaceChildren(karte("Anmelden", h("div", { text: code ? "Code aus der Mail an " + mail + " eingeben." : "Mit derselben E-Mail wie in der Montage-App." }), h("label", { class: "f", for: "lg", text: code ? "Code" : "E-Mail" }), inp, msg, b)); inp.focus();
    };
    zeig(false);
  });
}

/* ---------- Ansichten ---------- */
const TON = { ...Object.fromEntries(Object.entries(BUCH).map(([k, v]) => [k, v[2]])), korrektur: "warn" };
const TEXT = { ...Object.fromEntries(Object.entries(BUCH).map(([k, v]) => [k, v[1]])), korrektur: "Korrektur von meta ist da" };
// Farbbalken der Karten wie in der Montage-App: rot, gelb, grün, sonst blau oder grau
const BALKEN = { bad: "r", warn: "y", ok: "g", info: "b" };
const SICHT = [
  ["pruefen", "Zu tun", k => ["abweichung", "passt", "pruefen", "korrektur"].includes(k)], ["abweichung", "Nicht korrekt", k => k === "abweichung"], ["passt", "Passt", k => k === "passt"],
  ["zurueck", "Bei meta", k => k === "zurueck"], ["wartet", "Wartet", k => k === "wartet"], ["bericht", "Nicht abgeschickt", k => k === "bericht"],
  ["rechnung", "Rechnung", k => ["rechnung", "bezahlt", "ohnePos"].includes(k)], ["alle", "Alle", () => true]];
const stand = o => { const s = buchStand(o); return s.g && korrNeu(s.g.f) && (s.g.f.rechnungStatus || "offen") === "offen" ? { ...s, k: "korrektur", a: s.a || abgleich(s.g) } : s; };
// Aufträge in denselben Bereichen wie in der Montage-App („Alle“ = alles, was noch nicht erledigt ist)
const PHASE_TON = { offen: "", abholbereit: "info", arbeit: "info", fertig: "warn", rechnung: "warn", erledigt: "ok", storniert: "" };
const phaseText = k => (PHASEN.find(p => p[0] === k) || [k, k])[1];
const imBuch = o => !o.storniert && o.berichtTyp !== "leerfahrt" && !!(o.abschluss || abrGruppe(o));
const istBereich = k => k.startsWith("b-") && PHASEN.some(p => p[0] === k.slice(2));
const nrSort = (a, b) => String(a.nr).localeCompare(String(b.nr), "de", { numeric: true });
const kwVon = o => o.kw ? (o.jahr || 0) * 100 + +o.kw : 999999;
function bereich(k) {
  const l = Object.values(S.orders).filter(o => k === "alle" ? !["erledigt", "storniert"].includes(phase(o)) : phase(o) === k), fertig = ["fertig", "rechnung", "erledigt", "storniert"].includes(k);
  return l.sort((a, b) => fertig ? (b.abschluss?.am || b.abgerechnetAm || 0) - (a.abschluss?.am || a.abgerechnetAm || 0) || nrSort(a, b) : kwVon(a) - kwVon(b) || nrSort(a, b));
}
const geldText = o => { const k = geldStand(o); return k ? { gelb: "Rechnung schreiben", orange: "Rechnung geschrieben", rot: "Versendet, kein Geldeingang", gruen: "Bezahlt" }[k] : ""; };
let cache = null; const neu = () => { cache = null; zeichnen(); };
const alle = () => cache || (cache = buchAuftraege().map(o => ({ o, s: stand(o) })));
const treffer = (...t) => !U.q || t.join(" ").toLowerCase().includes(U.q.toLowerCase());
const inSicht = k => alle().filter(r => (SICHT.find(x => x[0] === k) || SICHT[0])[2](r.s.k));
const geh = x => { location.hash = x; };
const hauptSicht = () => ["jahr", "statistik"].includes(U.sicht) ? U.sicht : istBereich(U.sicht) ? "b-alle" : "pruefen";
function ausHash() {
  const [a, ...r] = location.hash.slice(1).split("~"), b = decodeURIComponent(r.join("~")), vorher = hauptSicht(); U.form = null; U.id = ""; U.jz = "";
  if (a === "a" && b) U.id = b; else if (a === "j" && b) { U.jz = b; U.sicht = "jahr"; }
  else U.sicht = ["statistik", "jahr"].includes(a) || SICHT.some(x => x[0] === a) || istBereich(a) ? a : "pruefen";
  if (hauptSicht() !== vorher) U.q = "";
  document.body.classList.remove("menu-auf", "fab-weg"); zeichnen(); scrollTo(0, 0);
}
function zeichnen() {
  const w = $("#app");
  if (!U.bereit) { $("#nav").replaceChildren(); w.replaceChildren(U.fehler ? banner("bad", U.fehler) : h("div", { class: "empty" }, h("span", { class: "spin" }), h("br"), h("br"), "App wird geladen …")); return; }
  w.replaceChildren(); menue();
  if (U.id && S.orders[U.id]) return auftrag(w, S.orders[U.id]);
  if (U.sicht === "statistik") return statistikSeite(w);
  if (U.sicht === "jahr") return U.jz ? jahrFall(w) : jahrSeite(w);
  return istBereich(U.sicht) ? auftraege(w) : berichte(w);
}
/* Menü: runder Knopf unten rechts wie in der Montage-App */
function menue() {
  const offen = inSicht("pruefen").length, akt = hauptSicht(), zu = () => document.body.classList.remove("menu-auf");
  const p = (ziel, s, l, n) => h("a", { href: "#" + ziel, class: akt === ziel ? "on" : "", onclick: zu }, h("span", { class: "dm-ic" }, sym(s)), h("span", { class: "dm-l", text: l }), n ? h("span", { class: "badge", text: n }) : null);
  const ext = (url, s, l) => h("a", { href: url, target: "_blank", rel: "noopener", onclick: zu }, h("span", { class: "dm-ic" }, sym(s)), h("span", { class: "dm-l", text: l }), h("span", { class: "mute", text: "↗" }));
  $("#nav").replaceChildren(h("div", { class: "dock-schleier", onclick: zu }),
    h("div", { class: "dock-menu" }, p("pruefen", "receipt", "Abgleich", offen), p("b-alle", "list", "Aufträge"), p("jahr", "calendar", "Jahresabgleich"), p("statistik", "chart", "Statistik"), h("hr", { class: "dm-hr" }), ext(MONTAGE, "wrench", "Montage-App"), ext(LIEFERANTEN, "inbox", "Lieferanten-Post")),
    h("button", { type: "button", class: "dock-fab", "aria-label": "Menü öffnen" + (offen ? `, ${offen} offen` : ""), onclick: () => document.body.classList.toggle("menu-auf") }, sym("menu"), offen ? h("span", { class: "badge", text: offen }) : null));
}
const titel = (s, t, unter, rechts) => h("div", { class: "seite-t" }, h("h2", null, sym(s), t), rechts || null, unter ? klein(unter) : null);
const pillen = (l, an, auf) => h("div", { class: "fzeile" }, l.map(([k, t, n]) => h("button", { class: "fp" + (an === k ? " on" : ""), "aria-pressed": String(an === k), onclick: () => auf(k) }, t, h("span", { class: "n", text: " " + n }))));
// Suchfeld: zeichnet nur die Liste darunter neu, damit man beim Tippen im Feld bleibt
function mitSuche(w, platz, oben, malen) {
  const l = h("div"), frisch = () => { oben.hidden = !!U.q; l.replaceChildren(...malen()); };
  w.append(h("div", { class: "toolbar" }, h("input", { class: "i", type: "search", value: U.q, placeholder: platz, "aria-label": platz, oninput: e => { U.q = e.target.value.trim(); frisch(); } })), oben, l); frisch();
  oben.querySelector(".on")?.scrollIntoView({ block: "nearest", inline: "center" });
}
const eg = (farbe, ziel, nr, extra, l1, l2, st, r1, r2) => h("a", { class: "eg " + farbe, href: "#" + ziel }, h("span", { class: "eg-bar" }), h("div", { class: "eg-m" }, h("div", { class: "eg-k" }, h("b", { text: nr }), extra), h("div", { class: "eg-bv", text: l1 || "Bauvorhaben unbekannt" }), l2 ? h("div", { class: "eg-s", text: l2 }) : null, st ? h("div", { class: "eg-st", text: st }) : null), h("div", { class: "eg-r" }, r1 || "", r2 ? h("span", { text: r2 }) : null));
const luZ = ja => ja ? h("span", { class: "cc", text: "LU" }) : null;
function zeileEl(o, s) {
  const f = s?.g?.f, ph = phase(o), zf = f ? korrStand(f)?.summe ?? f.summe : null;
  const txt = s?.k === "abweichung" ? "Fehlt: " + s.a.fehlt.map(z => `${posLabel(z.k)} ${fmtZahl(z.m)} statt ${fmtZahl(z.a)}`).join(" · ") : s ? TEXT[s.k] : phaseText(ph) + (geldText(o) ? " · " + geldText(o) : "");
  return eg(BALKEN[s ? TON[s.k] : PHASE_TON[ph]] || "", "a~" + encodeURIComponent(o.id), o.nr, luZ(/^(L-|LU)/i.test(o.plzOrt || "")), o.bauvorhaben, o.plzOrt, txt, zf != null ? fmtEUR(zf) : o.kw && !s ? "KW " + o.kw : "", s ? tag(f?.datum || o.berichtGesendetAm || o.abschluss?.am) : tag(o.termin));
}
const oderLeer = (l, t) => l.length ? l : [h("div", { class: "empty", text: t })];
// Die Suche geht wie in der Montage-App über alle Aufträge, auch erledigte und stornierte
const gesucht = () => oderLeer(Object.values(S.orders).filter(o => treffer(o.nr, o.bauvorhaben, o.plzOrt, o.adresse)).sort(nrSort).map(o => zeileEl(o, imBuch(o) ? stand(o) : null)), "Kein Auftrag gefunden.");
const SUCHE = "Auftrag, Bauvorhaben oder Ort suchen", LEER = "Hier ist gerade nichts.";
function berichte(w) {
  const ab = inSicht("abweichung"), eur = r2(ab.reduce((s, r) => s + abrFehler(r.s.g).eur, 0));
  w.append(titel("receipt", "Abgleich", "Jede Abrechnung von meta, Position für Position mit dem Montagebericht verglichen."));
  mitSuche(w, SUCHE, pillen(SICHT.map(([k, t]) => [k, t, inSicht(k).length]), U.sicht, geh), () => U.q ? gesucht() : [
    ...(ab.length && ["pruefen", "abweichung"].includes(U.sicht) ? [h("div", { class: "banner bad", style: "margin:12px 0 4px", text: `${ab.length === 1 ? "Eine Abrechnung stimmt" : ab.length + " Abrechnungen stimmen"} nicht mit dem Bericht überein.${eur ? ` Es fehlen rund ${fmtEUR(eur)}.` : ""}` })] : []),
    ...oderLeer(inSicht(U.sicht).map(x => zeileEl(x.o, x.s)), LEER)]);
}
function auftraege(w) {
  w.append(titel("list", "Aufträge", "Dieselben Aufträge und Bereiche wie in der Montage-App."));
  mitSuche(w, SUCHE, pillen(PHASEN.map(([k, t]) => ["b-" + k, t, bereich(k).length]), U.sicht, geh), () => U.q ? gesucht() : oderLeer(bereich(U.sicht.slice(2)).map(o => zeileEl(o, null)), LEER));
}
const zurueck = (ziel, t = "Zurück") => h("a", { class: "back", href: "#" + ziel }, sym("back"), t);
const kv = (...z) => h("dl", { class: "kv" }, z.filter(x => x && x[1]).flatMap(([k, ...v]) => [h("dt", { text: k }), h("dd", null, ...v)]));
const extern = (t, url, cls = "ghost") => h("a", { class: "btn block " + cls, href: url, target: "_blank", rel: "noopener", text: t + " ↗" });
const kopfKarte = (nr, bv, ort, chips, ...rest) => h("section", { class: "card" }, h("div", { class: "kopf-z" }, h("div", null, h("div", { class: "big", text: nr }), bv ? h("div", { style: "font-weight:600", text: bv }) : null, ort ? klein(ort) : null), h("div", { class: "kopf-c" }, chips)), ...rest);

/* ---------- Ein Auftrag: Bericht neben Abrechnung ---------- */
function verfasserFeld(g) {
  const verf = verfasserVon(g.fid), namen = metaNamen(), leute = Object.keys({ ...namen, ...Object.fromEntries(Object.values(S.mails).flatMap(m => [...metaAdr(m.von), ...(/Montageabrechnung/i.test(m.betreff || "") ? metaAdr(m.an) : [])]).map(x => [x, 1])) }).sort();
  const wahl = h("select", { class: "i", id: "verf", "aria-label": "Verfasser", onchange: async e => { const zu = { ...(S.verf.zu || {}) }, alt = S.verf; e.target.value ? zu[g.fid] = e.target.value : delete zu[g.fid]; S.verf = { ...S.verf, zu, am: Date.now() };
    try { await server.set("lohn", "metaverfasser", S.verf); toast("Verfasser gespeichert"); } catch (x) { S.verf = alt; toast("Nicht gespeichert: " + x.message); } neu(); } }, h("option", { value: "", text: verf.wie === "hand" ? "Automatisch erkennen" : verf.key ? `${namen[verf.key] || verf.key} (automatisch)` : "Nicht erkannt, bitte wählen" }), leute.filter(x => verf.wie === "hand" || x !== verf.key).map(x => h("option", { value: x, text: namen[x] ? `${namen[x]} (${x.split("@")[0]})` : x })));
  wahl.value = verf.wie === "hand" ? verf.key : "";
  return ["Verfasser", wahl, verf.wie === "kopie" ? klein("Vermutlich: Die Abrechnung kam von info@meta.de, diese Person stand mit im Empfängerfeld.") : ""];
}
function auftrag(w, o) {
  const buch = imBuch(o), ph = phase(o), s = buch ? stand(o) : { k: "" }, g = s.g, f = g?.f, a = s.a || (g ? abgleich(g) : null), offen = !!g && (f.rechnungStatus || "offen") === "offen" && !f.beanstandet && s.k !== "korrektur";
  const neben = Object.entries(S.fin).filter(([k, x]) => ["abnahme", "nachtrag"].includes(x.art) && (x.auftragId || k.replace(/~.*/, "")) === o.id).map(([, x]) => x);
  w.append(zurueck(U.sicht), kopfKarte(o.nr, o.bauvorhaben, o.plzOrt, [chip(PHASE_TON[ph], phaseText(ph)), buch ? chip(TON[s.k], TEXT[s.k]) : null].filter(Boolean),
    kv(["KW", o.kw ? `${o.kw}/${o.jahr || ""}` : ""], ["Termin", tag(o.termin)], ["Kabinen", o.kabinen && o.kabinen !== "0" ? String(o.kabinen) : ""], ["Geld", geldText(o)],
      ["Bericht", berichtVerschickt(o) ? "abgeschickt am " + tag(o.berichtGesendetAm || o.abschluss?.am) : o.abschluss ? "fertig, aber noch nicht abgeschickt" : "kein Montagebericht in der Montage-App"],
      ["Abrechnung", f ? h("b", { text: fmtEUR(f.summe) }) : "noch nicht da", f ? ` netto vom ${tag(f.datum)}${f.nr && f.nr !== o.nr ? ` (Nr. ${f.nr})` : ""}` : "", g && g.ids.length > 1 ? klein("Gemeinsam für " + g.ids.map(i => S.orders[i].nr).join(", ") + ". Verglichen wird mit allen Berichten zusammen.") : "", o.abgerechnetMit ? klein("Abgerechnet mit " + o.abgerechnetMit) : ""],
      ...neben.map(x => [x.art === "abnahme" ? "Sichtabnahme" : "Nachtrag", `${fmtEUR(x.summe)} netto vom ${tag(x.datum)}`]), g ? verfasserFeld(g) : null)));

  const hinweis = { abweichung: ["bad", "meta hat weniger abgerechnet, als im Montagebericht steht. Stimmt der Bericht, die Abrechnung zurückweisen. Stimmt der Bericht nicht, ihn in der Montage-App korrigieren."], passt: ["ok", "Alles aus dem Montagebericht ist abgerechnet."],
    pruefen: ["warn", (a?.keinBericht ? "Zu diesem Auftrag gibt es in der Montage-App keinen Bericht mit Positionen." : "meta hat keine einzelnen Positionen geschickt.") + " Bitte selbst prüfen."], zurueck: ["info", f?.beanstandet ? `Am ${tag(f.beanstandet.am)} an ${f.beanstandet.an || "meta"} zurückgewiesen. Sobald die korrigierte Abrechnung kommt, wird neu verglichen.\n${f.beanstandet.grund || ""}` : ""],
    wartet: ["info", "Die Montageabrechnung von meta ist noch nicht da."], bericht: ["warn", "Der Montagebericht ist noch nicht an meta gegangen."], rechnung: ["info", f ? `Für Lexware Office freigegeben${f.rechnungsNr ? ". Rechnung " + f.rechnungsNr : ""}.` : ""], bezahlt: ["ok", f?.rechnungsNr ? "Bezahlt. Rechnung " + f.rechnungsNr + "." : "Bezahlt."],
    korrektur: ["warn", `meta hat eine Korrektur geschickt${f?.korrektur?.summe != null ? `: ${fmtEUR(f.korrektur.summe)} statt ${fmtEUR(f.summe)}` : ""}. Angenommen oder abgelehnt wird sie in der Montage-App.`] }[s.k];
  if (a && !a.ohnePos) {
    const art = { fehlt: ["bad", "fehlt"], quittiert: ["", "ok so"], mehr: ["ok", "mehr"], gleich: ["ok", "stimmt"] };
    const zeile = z => h("tr", null, h("td", { text: posLabel(z.k) }), h("td", { text: z.a ? fmtZahl(z.a) : "–" }), h("td", z.korr ? { class: "korrigiert" } : null, h("b", { text: z.m ? fmtZahl(z.m) : "–" }), z.korr ? h("small", { text: "vorher " + (z.vor ? fmtZahl(z.vor) : "–") }) : null),
      h("td", { class: "akt-z" }, chip(...art[z.st]), offen && ["fehlt", "quittiert"].includes(z.st) ? h("button", { class: "btn sm ghost", onclick: () => quittieren(g, z), text: z.st === "fehlt" ? "Ist ok so" : "Doch prüfen" }) : null));
    w.append(karte("Bericht und Abrechnung im Vergleich", hinweis?.[1] ? banner(...hinweis) : null, h("table", { class: "pos" }, kopfZeile("Position", "Bericht", "meta", ""), h("tbody", null, a.zeilen.map(zeile))),
      a.fremd.length ? h("div", { class: "small mute", style: "margin-top:10px", text: "Weitere Positionen von meta: " + a.fremd.map(p => `${p.artikel} (${fmtZahl(nn(p.menge))})`).join(", ") }) : null));
  } else if (hinweis?.[1]) w.append(banner(...hinweis));

  if (!U.form && (f || o.abschluss)) w.append(unterlagen(belegFall(o, g)));
  const knopf = (cls, t, auf) => h("button", { class: "btn block " + cls, onclick: auf, disabled: U.busy, text: t });
  const akt = h("div", { class: "akt" }), kannZurueck = offen && !!S.orders[g.fid] && !f.lexId, inMontage = MONTAGE + "#buch~" + encodeURIComponent(o.id);
  if (U.form?.art === "zurueck" && kannZurueck) { w.append(zurueckForm(o, g)); return; }
  if (U.form?.art === "frei" && offen) { w.append(freiForm(o, g, s, a)); return; }
  if (s.k === "korrektur") akt.append(extern("Korrektur ansehen und entscheiden", inMontage, "pri"));
  if (s.k === "abweichung" && kannZurueck) akt.append(knopf("bad", "Zurückweisen", () => formAuf("zurueck", o, g, a)));
  if (offen && !istLux(f)) akt.append(knopf(s.k === "passt" ? "ok" : "ghost", "Für Lexware freigeben", () => { U.form = { art: "frei" }; zeichnen(); }));
  if (offen && istLux(f)) w.append(banner("info", `Luxemburg wird von Hand in Lexware geschrieben.\n${lexZeile(f, S.orders[f.auftragId || g.fid] || o)}\n${summeText(f)} € netto, ${fmtEUR(bruttoVon(f))} brutto mit 17 % MwSt`));
  if (offen && s.k !== "abweichung" && kannZurueck) akt.append(knopf("ghost", "Zurückweisen", () => formAuf("zurueck", o, g, a)));
  if (s.k === "zurueck") akt.append(knopf("ghost", "Rücksendung zurücknehmen", () => zuruecknehmen(g)));
  if (o.abschluss && (offen || !g)) akt.append(extern("Bericht korrigieren", inMontage));
  if (f?.lexId && s.k === "rechnung") akt.append(extern("In Lexware öffnen", LEX_LINK + encodeURIComponent(f.lexId)));
  akt.append(extern("Auftrag in der Montage-App", MONTAGE + "#a-" + encodeURIComponent(o.id))); w.append(akt);
}
// Derselbe Fall im Jahresabgleich hat vielleicht schon fest zugeordnete Unterlagen
function belegFall(o, g) {
  const f = g?.f, d = tagIso(f?.datum || o.berichtGesendetAm || o.abschluss?.am), alle = jahrAbgleich(+d.slice(0, 4)).zeilen, j = f && alle.find(x => !x.live && x.o === o.id && x.d === d && Math.abs(x.s - f.summe) < .02), key = j?.key || "a|" + o.id;
  return { key, nr: f?.nr || o.nr, d, s: f ? korrStand(f)?.summe ?? f.summe : 0, b: j?.b || "", offen: !f, fid: g?.fid, oIds: g?.ids || [o.id], summen: andereSummen(alle, f?.nr || o.nr, j?.key || "live|" + g?.fid) };
}
const andereSummen = (l, nr, key) => { const n = nummern(nr).map(x => x.nr); return l.filter(x => x.key !== key && nummern(x.nr).some(y => n.includes(y.nr))).map(x => x.s); };
const kopfZeile = (...t) => h("thead", null, h("tr", null, t.map(x => h("th", { text: x }))));
async function quittieren(g, z) { const ok = { ...(g.f.abgleich?.ok || {}) }; z.st === "fehlt" ? ok[z.k] = true : delete ok[z.k];
  try { await finSpeichern(g.fid, { abgleich: { ...(g.f.abgleich || {}), ok, am: Date.now(), von: ich.id } }); neu(); } catch (e) { toast("Nicht gespeichert: " + e.message); } }
async function zuruecknehmen(g) { if (!U.sicher) { U.sicher = setTimeout(() => U.sicher = null, 4000); return toast("Noch einmal tippen: Die Abrechnung gilt dann wieder. Eine Mail an meta geht nicht raus."); } clearTimeout(U.sicher); U.sicher = null;
  try { await finSpeichern(g.fid, { beanstandet: null }); neu(); toast("Rücksendung zurückgenommen"); } catch (e) { toast("Nicht gespeichert: " + e.message); } }

/* ---------- Zurückweisen: Mail an meta mit dem Montagebericht ---------- */
const berichtMail = o => Object.values(S.mails).filter(m => m.aus && m.auftragId === o.id && /montagebericht@meta\.de/i.test(m.an || "") && (m.anh || []).some(x => /\.pdf$/i.test(x.name || ""))).sort((a, b) => (b.datum || 0) - (a.datum || 0))[0];
function formAuf(art, o, g, a) {
  const o2 = S.orders[g.fid], test = istTest(o2);
  U.form = { art, an: test ? S.settings.testEmail || "jd.brueder.meta@gmail.com" : "info@meta.de", betreff: `Montageabrechnung für Auftrag ${o2.nr} – bitte korrigieren`, gruende: new Set(), text: (a?.fehlt || []).map(fehltText).join("\n"), selbst: null, pdf: !!berichtMail(o2), sicher: false, fehler: "" }; zeichnen();
}
const grundText = F => [...F.gruende, ...F.text.split("\n").map(x => x.trim()).filter(Boolean)].map(x => "- " + x.replace(/^-\s*/, "")).join("\n");
const brief = (F, o, f) => `Guten Tag,\n\nvielen Dank für die Montageabrechnung zu Auftrag ${o.nr}${o.bauvorhaben ? " (" + o.bauvorhaben + ")" : ""} vom ${tag(f.datum)}.\n\nBeim Prüfen ist uns aufgefallen, dass etwas nicht stimmt:\n${grundText(F) || "- …"}\n\nKönnten Sie die Abrechnung bitte korrigieren und uns neu zuschicken?${F.pdf ? " Den Montagebericht haben wir zur Kontrolle beigefügt." : ""}\n\nVielen Dank und freundliche Grüße\n${S.settings.monteurName || "JD Brüder"}`;
function zurueckForm(o0, g) {
  const F = U.form, o = S.orders[g.fid], f = g.f, bm = berichtMail(o);
  const mail = h("textarea", { class: "i", id: "zMail", style: "min-height:260px", oninput: e => { F.selbst = e.target.value; } }); mail.value = F.selbst ?? brief(F, o, f);
  const frisch = () => { if (F.selbst == null) mail.value = brief(F, o, f); };
  const was = h("textarea", { class: "i", id: "zWas", oninput: e => { F.text = e.target.value; frisch(); } }); was.value = F.text;
  const l = (f, t) => h("label", { class: "f", for: f, text: t }), k = (cls, t, auf) => h("button", { class: "btn " + cls, disabled: U.busy, onclick: auf, text: t });
  return karte("Abrechnung zurückweisen",
    h("div", { class: "row" }, BEAN_GRUENDE.map(x => h("button", { type: "button", class: "fp" + (F.gruende.has(x) ? " on" : ""), "aria-pressed": String(F.gruende.has(x)), onclick: e => { F.gruende.has(x) ? F.gruende.delete(x) : F.gruende.add(x); e.currentTarget.classList.toggle("on"); e.currentTarget.setAttribute("aria-pressed", String(F.gruende.has(x))); frisch(); }, text: x }))),
    l("zWas", "Was stimmt nicht?"), was, l("zAn", "An"), h("input", { class: "i", id: "zAn", type: "email", value: F.an, oninput: e => { F.an = e.target.value.trim(); } }), l("zB", "Betreff"), h("input", { class: "i", id: "zB", value: F.betreff, oninput: e => { F.betreff = e.target.value; } }), l("zMail", "Mail"), mail,
    h("label", { class: "haken" }, h("input", { type: "checkbox", checked: F.pdf, disabled: !bm, onchange: e => { F.pdf = e.target.checked; frisch(); } }), bm ? `Montagebericht vom ${tag(bm.datum)} als PDF mitschicken` : "Verschickter Montagebericht nicht im Postfach gefunden, Mail geht ohne PDF"),
    F.fehler ? h("div", { class: "banner bad", role: "alert", text: F.fehler }) : null, F.sicher ? banner("warn", `Mail an ${F.an} senden?`) : null,
    h("div", { class: "grid2" }, F.sicher ? [k("ghost", "Nein", () => { F.sicher = false; zeichnen(); }), k("bad", U.busy ? "Wird gesendet …" : "Ja, zurückweisen", () => zurueckweisen(g))]
      : [k("ghost", "Abbrechen", () => { U.form = null; zeichnen(); }), k("bad", "Zurückweisen", () => { F.fehler = !/^\S+@\S+\.\S+$/.test(F.an) ? "Bitte einen Empfänger eintragen." : !grundText(F) ? "Bitte angeben, was nicht stimmt." : ""; F.sicher = !F.fehler; zeichnen(); })]));
}
async function zurueckweisen(g) {
  const F = U.form, o = S.orders[g.fid]; if (U.busy) return; U.busy = true; F.fehler = ""; zeichnen(); let raus = false;
  try {
    await nochOffen(g.fid);
    const attachments = [];
    if (F.pdf) { const bm = berichtMail(o), t = await server.fn("gmail", { tool: "get_thread", args: { threadId: bm.threadId } }), m = (t.payload.messages || []).find(x => x.id === bm.msgId), p = (m?.attachments || []).find(x => /\.pdf$/i.test(x.filename || "")); if (!p) throw new Error("Der Montagebericht ließ sich nicht laden. Haken beim PDF entfernen oder noch einmal versuchen.");
      const d = await server.fn("gmail", { tool: "download_gmail_attachment", args: { messageId: m.id, attachmentId: p.id, mimeType: "application/pdf" } }); attachments.push({ filename: p.filename, mimeType: "application/pdf", content: d.content[0].data }); }
    raus = true; await server.fn("gmail", { tool: "send_message", args: { to: [F.an], subject: F.betreff.trim(), body: F.selbst ?? brief(F, o, g.f), attachments } });
    const b = { am: Date.now(), von: ich.id, grund: grundText(F), an: F.an };
    try { await finSpeichern(g.fid, { beanstandet: b }); } catch (e) { S.fin[g.fid] = { ...S.fin[g.fid], beanstandet: b }; toast("Die Mail ist raus, aber der Stand wurde nicht gespeichert: " + e.message, 12000); U.busy = false; U.form = null; return neu(); }
    U.busy = false; U.form = null; neu(); toast("Zurückgewiesen. Die Mail an meta ist gesendet.");
  } catch (e) { U.busy = false; F.sicher = false; F.fehler = e.message + (raus ? " Bitte zuerst im Postfach unter „Gesendet“ nachsehen, ob die Mail trotzdem raus ist." : ""); neu(); }
}

/* ---------- Freigeben für Lexware Office ---------- */
function freiForm(o, g, s, a) {
  const f = g.f, fehlt = a?.fehlt || [];
  return karte("Für Lexware Office freigeben", fehlt.length ? banner("bad", "Es fehlt noch etwas: " + fehlt.map(fehltText).join("; ")) : null,
    h("p", { style: "margin:0 0 12px", text: `Rechnung über ${fmtEUR(f.summe)} netto an ${kundeText(f).replace(/^\S+\s/, "")}. In Lexware wird ein Entwurf angelegt, verschickt wird noch nichts.` }), U.form.fehler ? h("div", { class: "banner bad", role: "alert", text: U.form.fehler }) : null,
    h("div", { class: "grid2" }, h("button", { class: "btn ghost", disabled: U.busy, onclick: () => { U.form = null; zeichnen(); }, text: "Abbrechen" }), h("button", { class: "btn ok", disabled: U.busy, onclick: () => freigeben(g), text: U.busy ? "Entwurf wird angelegt …" : fehlt.length ? "Trotzdem freigeben" : "Ja, freigeben" })));
}
async function freigeben(g) {
  if (U.busy) return; U.busy = true; U.form.fehler = ""; zeichnen();
  try { await nochOffen(g.fid); await finSpeichern(g.fid, { rechnungStatus: "freigegeben", freigegebenAm: Date.now() });
    let r; try { r = await server.fn("sync", { lexRechnung: g.fid }); } catch (e) { r = { fehler: e.message }; }
    const f = await server.eins("finanzen", g.fid).catch(() => null); if (f) S.fin[g.fid] = { ...f, id: g.fid };
    U.busy = false; U.form = null; neu(); toast(r?.ok ? "Freigegeben. Der Entwurf liegt in Lexware Office." : "Freigegeben, aber der Entwurf in Lexware fehlt noch: " + (r?.fehler || "unbekannter Fehler") + " Bitte in der Montage-App noch einmal anlegen.", r?.ok ? 5000 : 12000);
  } catch (e) { U.busy = false; U.form.fehler = e.message; neu(); }
}

/* ---------- Jahresabgleich: jede Abrechnung des Jahres mit dem Bericht verglichen ---------- */
const JST = { fehlt: ["Fehlt etwas", "bad"], pruefen: ["Bitte prüfen", "warn"], korr: ["Von meta korrigiert", "info"], bean: ["Zurückgewiesen", "info"], ohne: ["Kein Bericht zum Vergleichen", ""], ok: ["Stimmt", "ok"], fremd: ["Anderer Monteur", ""] };
const JF = [["fehlt", "Fehlt"], ["pruefen", "Prüfen"], ["offen", "Ohne Abrechnung"], ["korr", "Korrigiert"], ["bean", "Bei meta"], ["ohne", "Ohne Bericht"], ["ok", "Stimmt"], ["erl", "Geklärt"], ["alle", "Alle"]];
const zuWenig = z => ["fehlt", "pruefen"].includes(z.st);
const posKurz = z => (z.pos || []).map(([n, a, m]) => `${n} ${fmtZahl(m)} statt ${fmtZahl(a)}`).join(" · ");
function jahrWahl() {
  const sel = h("select", { class: "i jahr-w", "aria-label": "Jahr", onchange: e => { U.jahr = +e.target.value; U.person = null; zeichnen(); } }, jahreAlle().map(j => h("option", { value: j, text: j }))); sel.value = U.jahr; return sel;
}
const zahlen = (...z) => h("section", { class: "card zahlen" }, z.map(([t, v, s, ton]) => h("div", null, h("small", { text: t }), h("b", { class: ton || "", text: v }), h("small", { text: s }))));
function jahrSeite(w) {
  const J = jahrAbgleich(U.jahr), imF = (k, z) => k === "alle" ? !!z.st : k === "erl" ? z.erl : !z.erl && (k === "offen" ? !z.st : z.st === k), alleZ = [...J.zeilen, ...J.offen], zahl = k => alleZ.filter(z => imF(k, z)).length;
  const sum = k => fmtEUR(J.zeilen.filter(z => imF(k, z)).reduce((s, z) => s + z.eur, 0)), stk = k => zahl(k) === 1 ? "1 Abrechnung" : zahl(k) + " Abrechnungen";
  w.append(titel("calendar", "Jahresabgleich", J.am ? `Alle Abrechnungen aus dem Postfach, Stand ${tag(J.am)}. Neuere kommen aus der Montage-App dazu.` : "Alle Abrechnungen aus der Montage-App. Was davor nur per Mail kam, ist noch nicht dabei.", jahrWahl()),
    zahlen(["Abrechnungen", J.zeilen.length, fmtEUR(J.zeilen.reduce((s, x) => s + (x.s || 0), 0))], ["Es fehlen", sum("fehlt"), stk("fehlt"), "rot"], ["Noch zu prüfen", sum("pruefen"), stk("pruefen"), "gelb"]));
  mitSuche(w, "Auftrag oder Bauvorhaben suchen", pillen(JF.filter(([k]) => zahl(k) || k === U.jf || k === "fehlt").map(([k, t]) => [k, t, zahl(k)]), U.jf, k => { U.jf = k; zeichnen(); }), () => {
    const l = alleZ.filter(x => U.q ? treffer(x.nr, x.bv, x.b, x.n) : imF(U.jf, x)), el = [];
    if (!U.q && ["fehlt", "pruefen"].includes(U.jf)) el.push(...l.sort((a, b) => b.eur - a.eur).map(jahrKarte)); // das meiste Geld zuerst
    else { const gr = new Map(); l.sort((a, b) => a.d < b.d ? 1 : -1).forEach(x => { const m = x.d.slice(0, 7); gr.set(m, [...(gr.get(m) || []), x]); });
      gr.forEach((x, m) => el.push(h("div", { class: "eg-kw" }, h("span", { text: new Date(m + "-15").toLocaleDateString("de-DE", { month: "long" }) }), h("span", { text: x.length })), ...x.map(jahrKarte))); }
    const hin = U.q ? "" : { offen: "Zu diesen Berichten liegt im Postfach keine Abrechnung. Das heißt nicht, dass sie nicht bezahlt sind. Beträge sind grob geschätzt.", ohne: "Zu diesen Abrechnungen liegt im Postfach kein Bericht mit Positionen.", pruefen: "Hier ist nicht sicher, ob etwas fehlt: schlecht lesbar, nur in der Mail erwähnt oder von meta anders aufgeteilt." }[U.jf];
    return [...(hin && el.length ? [h("div", { class: "small mute", style: "margin:12px 2px 4px", text: hin })] : []), ...oderLeer(el, U.q ? "Nichts gefunden." : LEER)];
  });
}
function jahrKarte(z) {
  if (!z.st) return eg(z.erl ? "g" : "y", "j~" + encodeURIComponent(z.key), z.nr, null, z.n, "Bericht vom " + tag(z.d), z.erl ? "Geklärt" : "Keine Abrechnung gefunden", z.eur ? "ca. " + fmtEUR(z.eur).replace(/,\d\d/, "") : "");
  const w = zuWenig(z) && z.eur;
  return eg(z.erl ? "g" : BALKEN[JST[z.st][1]] || "", z.live ? "a~" + encodeURIComponent(z.o) : "j~" + encodeURIComponent(z.key), z.nr, luZ(z.lux), z.bv, z.b, z.erl ? "Geklärt" : (zuWenig(z) && posKurz(z)) || JST[z.st][0], w ? h("div", { class: "minus", text: "− " + fmtEUR(z.eur) }) : fmtEUR(z.s), tag(z.d));
}
function jahrFall(w) {
  const J = jahrAbgleich(U.jahr), z = [...J.zeilen, ...J.offen].find(x => x.key === U.jz), namen = metaNamen(); w.append(zurueck("jahr", "Jahresabgleich"));
  if (!z) return w.append(h("div", { class: "empty", text: "Diesen Eintrag gibt es nicht mehr." }));
  const offen = !z.st, [t, ton] = offen ? ["Keine Abrechnung gefunden", "warn"] : JST[z.st], zuschlag = z.lux && z.pos?.length && z.eur ? r2(z.eur - z.pos.reduce((s, p) => s + p[3], 0)) : 0;
  w.append(kopfKarte(z.nr, z.bv, "", [chip(z.erl ? "ok" : ton, z.erl ? "Geklärt" : t)],
    kv(offen ? ["Bericht vom", tag(z.d)] : ["Abrechnung", h("b", { text: fmtEUR(z.s) }), ` netto vom ${tag(z.d)}`], ["Vermerk", z.b], ["Verfasser", z.von ? namen[z.von] || z.von : ""], [offen ? "Geschätzt" : z.st === "korr" ? "Nachgezahlt" : "Zu wenig", z.eur ? h("b", { class: z.st === "korr" || offen ? "" : "minus", text: (offen ? "ca. " : "") + fmtEUR(z.eur) }) : ""])));
  if (z.pos?.length) w.append(karte("Bericht und Abrechnung im Vergleich", h("table", { class: "pos" }, kopfZeile("Position", "Bericht", "meta", "Betrag"), h("tbody", null, z.pos.map(([n, a, m, e]) => h("tr", null, h("td", { text: n }), h("td", { text: fmtZahl(a) }), h("td", null, h("b", { text: m ? fmtZahl(m) : "–" })), h("td", { text: e ? fmtEUR(e) : "–" }))), zuschlag > .005 ? h("tr", null, h("td", { text: "20 % Luxemburg" }), h("td"), h("td"), h("td", { text: fmtEUR(zuschlag) })) : null))));
  if (z.n) w.append(banner(offen || z.st === "pruefen" ? "warn" : "info", z.n));
  w.append(unterlagen({ ...z, offen, oIds: z.o ? [z.o] : [], summen: andereSummen(J.zeilen, z.nr, z.key) }));
  const akt = h("div", { class: "akt" });
  if (!z.live && (z.erl || offen || zuWenig(z))) akt.append(h("button", { class: "btn block " + (z.erl ? "ghost" : "pri"), disabled: U.busy, onclick: () => geklaert(z), text: z.erl ? "Doch noch offen" : "Als geklärt abhaken" }));
  if (z.o && S.orders[z.o]) akt.append(h("a", { class: "btn block ghost", href: "#a~" + encodeURIComponent(z.o), text: "Zum Auftrag" }));
  w.append(akt);
}
async function geklaert(z) {
  const D = S.jahr[U.jahr], alt = D.erl || {}, erl = { ...alt }; z.erl ? delete erl[z.key] : erl[z.key] = Date.now(); U.busy = true; D.erl = erl; zeichnen();
  try { await server.upd("lohn", "abgleich" + U.jahr, { erl }); toast(z.erl ? "Wieder offen" : "Abgehakt"); } catch (e) { D.erl = alt; toast("Nicht gespeichert: " + e.message); }
  U.busy = false; zeichnen();
}

/* ---------- Statistik ---------- */
function statistikSeite(w) {
  const st = statistik(U.jahr), max = Math.max(1, ...st.zeilen.map(z => z.fehler)), J = st.ausJahr;
  w.append(titel("chart", "Statistik", J ? `Wer macht die meisten Fehler? Alle Abrechnungen ${U.jahr}, auch die aus dem Postfach.` : "Wer macht die meisten Fehler? Gezählt wird die erste Abrechnung zu jedem Auftrag, auch wenn sie später korrigiert wurde.", jahrWahl()),
    zahlen(["Abrechnungen", st.gesamt, st.ohneVergleich ? st.ohneVergleich + " ohne Bericht" : "alle vergleichbar"], ["Zu wenig", st.falsch, st.geprueft ? `${Math.round(st.falsch / st.geprueft * 100)} % von ${st.geprueft}` : "–", st.falsch ? "rot" : ""], [J ? "Davon korrigiert" : "Davon bestätigt", st.bestaetigt, J ? "oder zurückgewiesen" : "von euch oder meta"]));
  const leute = karte("Verfasser"); if (!st.zeilen.length) leute.append(h("div", { class: "empty", text: "Für dieses Jahr gibt es noch keine Abrechnungen." }));
  st.zeilen.forEach(z => { const auf = U.person === z.key;
    leute.append(h("button", { class: "pers", "aria-expanded": String(auf), onclick: () => { U.person = auf ? null : z.key; zeichnen(); } }, h("div", { class: "row between" }, h("b", { text: z.name }), h("span", { class: "small", text: z.geprueft ? `${z.fehler} von ${z.geprueft} zu wenig (${Math.round(z.quote * 100)} %)` : "nichts zu vergleichen" })), h("div", { class: "balken" }, h("i", { style: `width:${z.fehler / max * 100}%` })),
      klein([z.eur ? `rund ${fmtEUR(z.eur)}` : "", z.bestaetigt ? `${z.bestaetigt} davon ${J ? "korrigiert oder zurückgewiesen" : "bestätigt"}` : "", z.pruefen ? `${z.pruefen} noch zu prüfen` : "", Object.entries(z.pos).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}×`).join(", "), !J && z.key && z.sicher < z.anzahl ? `Verfasser bei ${z.anzahl - z.sicher} von ${z.anzahl} vermutet` : ""].filter(Boolean).join(" · ") || "keine Abweichung")));
    if (auf) leute.append(h("div", { class: "pers-l" }, oderLeer(z.faelle.map(x => h("a", { class: "kz", href: "#" + x.ziel }, h("b", { text: x.nr }), h("span", { text: x.text }), h("em", { class: x.ton, text: x.stand }))), "Keine Abweichungen."))); });
  w.append(leute);
  if (st.pos.length) w.append(karte("Was am häufigsten fehlt", h("table", { class: "pos" }, h("tbody", null, st.pos.slice(0, 10).map(([k, n]) => h("tr", null, h("td", { text: k }), h("td", { text: n + "×" })))))));
  w.append(h("p", { class: "small mute", style: "margin:4px 4px 0", text: "„Zu wenig“ heißt: meta hat weniger abgerechnet, als im Montagebericht steht. Das kann auch an einem falschen Bericht liegen. meta schickt alle Abrechnungen über info@meta.de, ohne Namen im Text. Der Verfasser wird am zweiten meta-Empfänger erkannt, ist also vermutet." }));
}

/* ---------- Start ---------- */
$("#aktualisieren").append(sym("refresh"));
$("#aktualisieren").addEventListener("click", async e => {
  if (!U.bereit) return location.reload(); if (U.form || U.busy) return toast("Bitte zuerst fertig machen oder abbrechen.");
  const b = e.currentTarget; b.classList.add("dreht"); try { if (!TEST) await laden(); neu(); toast("Alles auf dem neuesten Stand"); } catch (x) { toast("Nicht geladen: " + x.message); } b.classList.remove("dreht");
});
let yAlt = 0; window.addEventListener("scroll", () => { const y = scrollY, unten = innerHeight + y > document.documentElement.scrollHeight - 40; if (Math.abs(y - yAlt) < 6 && !unten) return; document.body.classList.toggle("fab-weg", y > yAlt && y > 120 && !unten); yAlt = y; }, { passive: true });
window.addEventListener("hashchange", ausHash);
(async () => {
  zeichnen();
  try {
    if (TEST) { const T = await import("./dev/testdaten.mjs"), d = T.daten(); Object.assign(S, d); ich = { id: "test" }; const ms = t => new Promise(r => setTimeout(r, t)); window.JD_TEST = [];
      Object.assign(server, { eins: async (c, i) => c === "finanzen" ? { ...S.fin[i] } : i === "lexindex" ? T.lexindex() : null, upd: async (...x) => { await ms(150); window.JD_TEST.push(["upd", ...x]); }, set: async (...x) => { window.JD_TEST.push(["set", ...x]); }, datei: async id => T.datei(id), fn: async (n, b) => { await ms(300); window.JD_TEST.push([n, b]); return (b.tool || b.lexDatei) ? T.postfach(b) : { ok: true, payload: {} }; } });
    } else {
      sb = supabase.createClient(JD_CONFIG.url, JD_CONFIG.key, { auth: { persistSession: true, autoRefreshToken: true } });
      const { data: { session } } = await sb.auth.getSession(); ich = (session || await anmelden()).user;
      const { data: chef } = await sb.rpc("is_owner"); if (!chef) throw new Error("Diesen Bereich sehen nur die Inhaber. Bitte mit Jonathans oder Davids Zugang anmelden.");
      await laden();
      let uhr; const frisch = () => { clearTimeout(uhr); uhr = setTimeout(async () => { if (U.busy || U.form) return frisch(); try { await laden(); neu(); } catch (e) { /* nächstes Mal */ } }, 1500); };
      sb.channel("jd-meta").on("postgres_changes", { event: "*", schema: "public", table: "docs" }, p => { if (["auftraege", "finanzen", "lohnberichte"].includes((p.new?.col) || (p.old?.col))) frisch(); }).subscribe();
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") frisch(); });
    }
    U.bereit = true; ausHash();
  } catch (e) { U.fehler = e.message || String(e); zeichnen(); }
})();
