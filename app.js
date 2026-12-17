/* Meta-Bereich: Montageberichte ↔ Montageabrechnungen von meta, auf den Daten der Montage-App.
   Regeln kommen wortgleich aus der Montage-App (regeln.js). Gelesen und geschrieben wird dieselbe Datenbank,
   Mails gehen über denselben Server-Zugang zu jd.brueder.meta@gmail.com. */
"use strict";
const $ = s => document.querySelector(s);
const MONTAGE = "https://jdbrueder-collab.github.io/jd-montage/";
const LOKAL = ["localhost", "127.0.0.1"].includes(location.hostname), TEST = LOKAL && !new URLSearchParams(location.search).has("cloud");
const U = { sicht: "pruefen", id: "", q: "", form: null, jahr: new Date().getFullYear(), person: null, bereit: false, fehler: "", busy: false };
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue;
    if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else if (k === "value") el.value = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v); }
  el.append(...kids.flat().filter(x => x != null && x !== false)); return el;
}
const pill = (ton, text, lg) => h("span", { class: "pill " + ton + (lg ? " lg" : ""), text });
let tUhr; function toast(t, ms = 4000) { $("#toastHost").replaceChildren(h("div", { class: "toast", text: t })); clearTimeout(tUhr); tUhr = setTimeout(() => $("#toastHost").replaceChildren(), ms); }
const tag = t => t ? new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
const wo = o => [o.bauvorhaben, o.plzOrt].filter(Boolean).join(", ");

/* ---------- Server ---------- */
let sb = null, ich = null;
const server = {
  async spalte(col) { const out = {}; for (let von = 0; ; von += 1000) { const { data, error } = await sb.from("docs").select("id,data").eq("col", col).order("id").range(von, von + 999); if (error) throw new Error(error.message); data.forEach(r => out[r.id] = { ...r.data, id: r.id }); if (data.length < 1000) return out; } },
  // Von den Mails nur die Kopfdaten, nicht den Text
  async mails() { const out = {}; for (let von = 0; ; von += 1000) { const { data, error } = await sb.from("docs").select("id,von:data->>von,an:data->>an,aus:data->aus,datum:data->datum,betreff:data->>betreff,auftragId:data->>auftragId,threadId:data->>threadId,msgId:data->>msgId,anh:data->anh").eq("col", "mails").like("id", "m_%").order("id").range(von, von + 999); if (error) throw new Error(error.message); data.forEach(r => out[r.id] = r); if (data.length < 1000) return out; } },
  async eins(col, id) { const { data, error } = await sb.from("docs").select("data").eq("col", col).eq("id", id).maybeSingle(); if (error) throw new Error(error.message); return data?.data || null; },
  async upd(col, id, patch) { const { error } = await sb.rpc("doc_update", { p_col: col, p_id: id, p_patch: patch }); if (error) throw new Error(error.message); },
  async set(col, id, data) { const { error } = await sb.from("docs").upsert({ col, id, data, updated_at: new Date().toISOString() }); if (error) throw new Error(error.message); },
  async fn(name, body) { const { data, error } = await sb.functions.invoke(name, { body }); if (error) { let m = ""; try { m = (await error.context.json()).message; } catch (e) { /* keine Einzelheiten */ } throw new Error(m || "Server nicht erreichbar"); } return data; }
};
async function laden() {
  const [orders, fin, lohn, mails, pos, allg, verf] = await Promise.all([server.spalte("auftraege"), server.spalte("finanzen"), server.spalte("lohnberichte"), server.mails(), server.eins("einstellungen", "lohnpositionen"), server.eins("einstellungen", "allgemein"), server.eins("lohn", "metaverfasser")]);
  Object.assign(S, { orders, fin, lohn, mails, lohnPos: pos?.items || [], settings: allg || {}, verf: verf || {} });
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
    const box = h("div", { class: "login" }); document.body.append(box);
    const zeig = code => {
      const msg = h("div", { class: "hint", role: "alert" }), inp = h("input", { class: "inp", id: "lg", type: code ? "text" : "email", inputmode: code ? "numeric" : "email", autocomplete: code ? "one-time-code" : "email", value: code ? "" : mail });
      const los = async () => { b.disabled = true; msg.textContent = "";
        try {
          if (!code) { mail = inp.value.trim().toLowerCase(); const { error } = await sb.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false } }); if (error) throw new Error(/rate|seconds/i.test(error.message) ? "Bitte kurz warten und noch einmal versuchen." : "Diese Adresse ist in der Montage-App nicht freigeschaltet."); return zeig(true); }
          const { data, error } = await sb.auth.verifyOtp({ email: mail, token: inp.value.replace(/\D/g, ""), type: "email" }); if (error) throw new Error("Der Code stimmt nicht oder ist abgelaufen.");
          box.remove(); fertig(data.session);
        } catch (e) { msg.textContent = e.message; b.disabled = false; } };
      const b = h("button", { class: "btn primary block", onclick: los, text: code ? "Anmelden" : "Code schicken" });
      inp.addEventListener("keydown", e => { if (e.key === "Enter") los(); });
      box.replaceChildren(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Anmelden" })), h("div", { class: "pad" }, h("span", { text: code ? "Code aus der Mail an " + mail + " eingeben." : "Mit derselben E-Mail wie in der Montage-App." }), h("label", { for: "lg", class: "hintline", text: code ? "Code" : "E-Mail" }), inp, msg, b))); inp.focus();
    };
    zeig(false);
  });
}

/* ---------- Ansichten ---------- */
const TON = { bericht: "amber", wartet: "neutral", abweichung: "red", pruefen: "amber", passt: "green", zurueck: "blue", rechnung: "blue", bezahlt: "green", ohnePos: "neutral", korrektur: "amber" };
const TEXT = { ...Object.fromEntries(Object.entries(BUCH).map(([k, v]) => [k, v[1]])), korrektur: "Korrektur von meta ist da" };
const SICHT = [
  ["pruefen", "Zu tun", k => ["abweichung", "passt", "pruefen", "korrektur"].includes(k), "red"], ["abweichung", "Bericht nicht korrekt", k => k === "abweichung", "red"], ["passt", "Passt", k => k === "passt", "amber"],
  ["zurueck", "Bei meta", k => k === "zurueck", "blue"], ["wartet", "Wartet auf Abrechnung", k => k === "wartet", "blue"], ["bericht", "Nicht abgeschickt", k => k === "bericht", "amber"],
  ["rechnung", "Rechnung", k => ["rechnung", "bezahlt", "ohnePos"].includes(k), "zero"], ["alle", "Alle Berichte", () => true, "zero"]];
const stand = o => { const s = buchStand(o); return s.g && korrNeu(s.g.f) && (s.g.f.rechnungStatus || "offen") === "offen" ? { ...s, k: "korrektur", a: s.a || abgleich(s.g) } : s; };
// Aufträge in denselben Bereichen wie in der Montage-App („Alle“ = alles, was noch nicht erledigt ist)
const PHASE_TON = { offen: "neutral", abholbereit: "blue", arbeit: "blue", fertig: "amber", rechnung: "amber", erledigt: "green", storniert: "neutral" };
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
const passtSuche = o => !U.q || [o.nr, o.bauvorhaben, o.plzOrt, o.adresse].join(" ").toLowerCase().includes(U.q.toLowerCase());
const inSicht = k => alle().filter(r => (SICHT.find(x => x[0] === k) || SICHT[0])[2](r.s.k));
const mobil = () => matchMedia("(max-width: 980px)").matches;
const geh = x => { location.hash = x; };
function ausHash() { const t = decodeURIComponent(location.hash.slice(1)), [a, b] = t.split("~"); U.form = null;
  if (a === "a" && b) { U.id = b; } else { U.id = ""; U.sicht = a === "statistik" || SICHT.some(x => x[0] === a) || istBereich(a) ? a : "pruefen"; } zeichnen(); $("#detail").scrollTop = 0; }
function zeichnen() {
  if (!U.bereit) { $("#side").replaceChildren(); $("#listHead").replaceChildren(h("div", { class: "lh-top" }, h("h2", { text: U.fehler ? "Nicht geladen" : "Wird geladen …" }))); $("#rows").replaceChildren(...(U.fehler ? [h("div", { class: "pad" }, h("div", { class: "alert" }, h("span", { text: U.fehler })))] : Array.from({ length: 6 }, () => h("div", { class: "skel" })))); $("#detail").replaceChildren(); return; }
  seite(); liste(); detail(); $("#main").dataset.view = U.id || U.sicht === "statistik" ? "detail" : "list";
}
function navPunkte() { return SICHT.map(([k, l, , ton]) => ({ k, l, n: inSicht(k).length, ton })); }
function seite() {
  const nav = (an, l, n, ton, auf) => h("button", { class: "nav" + (an ? " on" : ""), onclick: auf }, h("span", { class: "nm", text: l }), n == null ? null : h("span", { class: "badge " + (n ? ton : "zero"), text: n }));
  const ext = (l, url) => h("a", { class: "nav", href: url, target: "_blank", rel: "noopener", style: "text-decoration:none" }, h("span", { class: "nm", text: l }), h("span", { class: "ext", text: "↗" }));
  const p = navPunkte();
  $("#side").replaceChildren(h("div", { class: "nav-label", style: "padding-top:0", text: "Berichte & Abrechnungen" }), ...p.map(x => nav(U.sicht === x.k && U.sicht !== "statistik", x.l, x.n, x.ton, () => geh(x.k))),
    h("div", { class: "nav-label", text: "Aufträge" }), ...PHASEN.map(([k, l]) => nav(U.sicht === "b-" + k, l, bereich(k).length, "zero", () => geh("b-" + k))),
    h("div", { class: "nav-label", text: "Auswertung" }), nav(U.sicht === "statistik", "Fehler je Verfasser", null, "", () => geh("statistik")),
    h("div", { class: "nav-label", text: "Verknüpft" }), ext("Montage-App", MONTAGE), ext("Lieferanten-Post", "https://claude.ai/artifact/R8NMHQPLb44b87upMk3Gov"));
}
function zeileEl(o, s) {
  const f = s?.g?.f, ph = phase(o);
  return h("button", { class: "row" + (U.id === o.id ? " on" : ""), onclick: () => geh("a~" + encodeURIComponent(o.id)) },
    h("div", { class: "l1" }, h("span", { class: "who", text: "Auftrag " + o.nr }), h("span", { class: "when", text: s ? tag(f?.datum || o.berichtGesendetAm || o.abschluss?.am) : o.termin ? tag(o.termin) : o.kw ? `KW ${o.kw}/${o.jahr || ""}` : "" })),
    h("div", { class: "subj", text: wo(o) || "–" }),
    s?.k === "abweichung" ? h("div", { class: "subj", style: "color:var(--red)", text: "Fehlt: " + s.a.fehlt.map(z => `${posLabel(z.k)} (${fmtZahl(z.m)} statt ${fmtZahl(z.a)})`).join(", ") }) : null,
    h("div", { class: "l3" }, h("span", { class: "betrag", text: f ? fmtEUR(f.summe) : o.abgerechnetMit || "" }), s ? pill(TON[s.k], TEXT[s.k]) : pill(PHASE_TON[ph], phaseText(ph))));
}
function liste() {
  const b = istBereich(U.sicht) ? U.sicht.slice(2) : "", s = U.sicht === "statistik" || b ? SICHT[0] : SICHT.find(x => x[0] === U.sicht);
  // Die Suche geht wie in der Montage-App über alle Aufträge, auch erledigte und stornierte
  const l = U.q ? Object.values(S.orders).filter(passtSuche).sort(nrSort).map(o => ({ o, s: imBuch(o) ? stand(o) : null })) : b ? bereich(b).map(o => ({ o, s: null })) : inSicht(s[0]);
  const sel = h("select", { class: "sel mob-nav", "aria-label": "Ansicht wählen", onchange: e => geh(e.target.value) }, h("optgroup", { label: "Berichte & Abrechnungen" }, navPunkte().map(x => h("option", { value: x.k, text: `${x.l} (${x.n})` }))), h("optgroup", { label: "Aufträge" }, PHASEN.map(([k, n]) => h("option", { value: "b-" + k, text: `${k === "alle" ? "Alle Aufträge" : n} (${bereich(k).length})` }))), h("option", { value: "statistik", text: "Statistik: Fehler je Verfasser" })); sel.value = b ? U.sicht : s[0];
  $("#listHead").replaceChildren(sel, h("div", { class: "lh-top", style: "padding-bottom:12px" }, h("h2", { text: U.q ? "Suche" : b ? (b === "alle" ? "Alle Aufträge" : phaseText(b)) : s[1] }), h("span", { class: "sub", text: l.length + (l.length === 1 ? " Auftrag" : " Aufträge") })));
  $("#rows").replaceChildren(...(l.length ? l.map(x => zeileEl(x.o, x.s)) : [h("div", { class: "empty", text: U.q ? "Kein Auftrag gefunden." : "Hier ist gerade nichts." })]));
}
function detail() {
  const d = $("#detail"), w = h("div", { class: "detail-in" }); d.replaceChildren(w);
  if (U.id && S.orders[U.id]) return auftrag(w, S.orders[U.id]);
  if (U.sicht === "statistik") return statistikSeite(w);
  uebersicht(w);
}
const kpi = (ton, k, v, s, auf) => h("button", { class: "card kpi " + ton, onclick: auf }, h("span", { class: "k", text: k }), h("span", { class: "v", text: v }), h("span", { class: "s", text: s }));
function uebersicht(w) {
  const n = k => inSicht(k).length, ab = inSicht("abweichung"), eur = r2(ab.reduce((s, r) => s + abrFehler(r.s.g).eur, 0)), st = statistik(U.jahr), vorn = Math.max(0, ...st.zeilen.filter(z => z.key).map(z => z.fehler)), top = vorn ? st.zeilen.filter(z => z.key && z.fehler === vorn) : [];
  w.append(h("div", { class: "ov-head" }, h("div", null, h("h1", { text: "Meta-Abrechnungen" }), h("p", { text: "Jede Abrechnung von meta wird Position für Position mit dem Montagebericht verglichen." }))),
    h("div", { class: "kpis" }, kpi(n("abweichung") ? "red" : "ok", "Bericht nicht korrekt", n("abweichung"), !n("abweichung") ? "nichts offen" : eur ? `rund ${fmtEUR(eur)} fehlen` : "Betrag nicht bekannt", () => geh("abweichung")), kpi(n("passt") ? "amber" : "ok", "Passt", n("passt"), "bereit für Lexware Office", () => geh("passt")),
      kpi("", "Bei meta", n("zurueck"), "wartet auf Korrektur", () => geh("zurueck")), kpi("", "Wartet auf Abrechnung", n("wartet"), "Bericht ist verschickt", () => geh("wartet"))),
    h("section", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Fehler je Verfasser " + U.jahr }), h("button", { class: "btn small ghost", onclick: () => geh("statistik"), text: "Statistik öffnen" })), h("div", { class: "note-box", text: st.geprueft ? `${st.falsch} von ${st.geprueft} geprüften Abrechnungen weichen vom Bericht ab.${top.length ? ` Am häufigsten: ${top.map(z => z.name).join(" und ")} (${top.length > 1 ? "je " : ""}${vorn}).` : ""}` : "Noch keine Abrechnungen zum Vergleichen." })));
}

/* ---------- Ein Auftrag: Bericht neben Abrechnung ---------- */
function auftrag(w, o) {
  const buch = imBuch(o), ph = phase(o), s = buch ? stand(o) : { k: "" }, g = s.g, f = g?.f, a = s.a || (g ? abgleich(g) : null), offen = !!g && (f.rechnungStatus || "offen") === "offen" && !f.beanstandet && s.k !== "korrektur";
  w.append(h("button", { class: "btn small back", onclick: () => geh(U.sicht), text: "‹ Zurück" }),
    h("div", { class: "d-title" }, h("div", { class: "sline" }, pill(PHASE_TON[ph], phaseText(ph), true), buch ? pill(TON[s.k], TEXT[s.k], true) : null), h("h1", { text: "Auftrag " + o.nr }), h("div", { class: "d-meta" }, h("span", { text: wo(o) }))));
  const verf = g ? verfasserVon(g.fid) : null, namen = metaNamen();
  const zeile = (k, ...v) => h("div", { class: "srow" }, h("span", { class: "k", text: k }), h("div", { class: "v" }, ...v));
  const neben = Object.entries(S.fin).filter(([k, x]) => ["abnahme", "nachtrag"].includes(x.art) && (x.auftragId || k.replace(/~.*/, "")) === o.id).map(([, x]) => x);
  const karte = h("section", { class: "card" }, zeile("Auftrag", h("b", { text: o.nr }), h("div", { class: "facts" }, ...[["KW", o.kw ? `${o.kw}/${o.jahr || ""}` : ""], ["Termin", tag(o.termin)], ["Kabinen", o.kabinen], ["Vorgang", o.vorgang], ["Geld", geldText(o)]].filter(x => x[1]).map(([k, v]) => h("span", null, k + " ", h("b", { text: v })))), o.abgerechnetMit ? h("span", { class: "hintline", text: "Abgerechnet mit " + o.abgerechnetMit }) : null), zeile("Bericht", h("span", { text: berichtVerschickt(o) ? "Abgeschickt am " + tag(o.berichtGesendetAm || o.abschluss?.am) : o.abschluss ? "Fertig, aber noch nicht abgeschickt" : "Kein Montagebericht in der Montage-App" })),
    zeile("Abrechnung", h("span", { text: f ? `${fmtEUR(f.summe)} netto vom ${tag(f.datum)}${f.nr && f.nr !== o.nr ? ` (Nr. ${f.nr})` : ""}` : "Noch nicht da" }), g && g.ids.length > 1 ? h("span", { class: "hintline", text: "Gemeinsame Abrechnung für " + g.ids.map(i => S.orders[i].nr).join(", ") + ". Verglichen wird mit allen Berichten zusammen." }) : null));
  if (g) { const leute = Object.keys({ ...namen, ...Object.fromEntries(Object.values(S.mails).flatMap(m => [...metaAdr(m.von), ...(/Montageabrechnung/i.test(m.betreff || "") ? metaAdr(m.an) : [])]).map(x => [x, 1])) }).sort();
    const sel = h("select", { class: "sel", id: "verf", "aria-label": "Verfasser", onchange: async e => { const zu = { ...(S.verf.zu || {}) }, alt = S.verf; e.target.value ? zu[g.fid] = e.target.value : delete zu[g.fid]; S.verf = { ...S.verf, zu, am: Date.now() };
      try { await server.set("lohn", "metaverfasser", S.verf); toast("Verfasser gespeichert"); } catch (x) { S.verf = alt; toast("Nicht gespeichert: " + x.message); } neu(); } }, h("option", { value: "", text: verf.wie === "hand" ? "Automatisch erkennen" : verf.key ? `${namen[verf.key] || verf.key} (automatisch)` : "Nicht erkannt, bitte wählen" }), leute.filter(x => verf.wie === "hand" || x !== verf.key).map(x => h("option", { value: x, text: namen[x] ? `${namen[x]} (${x.split("@")[0]})` : x })));
    sel.value = verf.wie === "hand" ? verf.key : "";
    karte.append(zeile("Verfasser", sel, verf.wie === "kopie" ? h("span", { class: "hintline", text: "Vermutlich: Die Abrechnung kam von info@meta.de, diese Person stand mit im Empfängerfeld." }) : null)); }
  neben.forEach(x => karte.append(zeile(x.art === "abnahme" ? "Sichtabnahme" : "Nachtrag", h("span", { text: `${fmtEUR(x.summe)} netto vom ${tag(x.datum)}` }))));
  w.append(karte);

  const box = (ton, t) => h("div", { class: "note-box " + ton, style: "white-space:pre-wrap", text: t });
  const hinweis = { abweichung: ["red", "meta hat weniger abgerechnet, als im Montagebericht steht. Stimmt der Bericht, die Abrechnung zurückweisen. Stimmt der Bericht nicht, ihn in der Montage-App korrigieren."], passt: ["green", "Alles aus dem Montagebericht ist abgerechnet."],
    pruefen: ["amber", (a?.keinBericht ? "Zu diesem Auftrag gibt es in der Montage-App keinen Bericht mit Positionen." : "meta hat keine einzelnen Positionen geschickt.") + " Bitte selbst prüfen."], zurueck: ["blue", f?.beanstandet ? `Am ${tag(f.beanstandet.am)} an ${f.beanstandet.an || "meta"} zurückgewiesen. Sobald die korrigierte Abrechnung kommt, wird neu verglichen.\n${f.beanstandet.grund || ""}` : ""],
    wartet: ["blue", "Die Montageabrechnung von meta ist noch nicht da."], bericht: ["amber", "Der Montagebericht ist noch nicht an meta gegangen."], rechnung: ["blue", f ? `Für Lexware Office freigegeben${f.rechnungsNr ? ". Rechnung " + f.rechnungsNr : ""}.` : ""], bezahlt: ["green", f?.rechnungsNr ? "Bezahlt. Rechnung " + f.rechnungsNr + "." : "Bezahlt."],
    korrektur: ["amber", `meta hat eine Korrektur geschickt${f?.korrektur?.summe != null ? `: ${fmtEUR(f.korrektur.summe)} statt ${fmtEUR(f.summe)}` : ""}. Angenommen oder abgelehnt wird sie in der Montage-App.`] }[s.k];
  if (a && !a.ohnePos) {
    const sym = { fehlt: ["red", "fehlt"], quittiert: ["neutral", "ok so"], mehr: ["green", "mehr"], gleich: ["green", "stimmt"] };
    w.append(h("section", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Vergleich" })), hinweis ? box(...hinweis) : null, h("div", { class: "scroll" }, h("table", { class: "tbl" }, h("thead", null, h("tr", null, h("th", { text: "Position" }), h("th", { class: "r", text: "Bericht" }), h("th", { class: "r", text: "meta" }), h("th"))),
      h("tbody", null, a.zeilen.map(z => h("tr", { class: z.st === "fehlt" ? "bad" : "" }, h("td", { text: posLabel(z.k) }), h("td", { class: "r", text: z.a ? fmtZahl(z.a) : "–" }), h("td", { class: "r" }, h("b", { text: z.m ? fmtZahl(z.m) : "–" }), z.korr ? h("div", { class: "hintline", text: "vorher " + (z.vor ? fmtZahl(z.vor) : "–") }) : null),
        h("td", { class: "r akt" }, pill(...sym[z.st]), offen && ["fehlt", "quittiert"].includes(z.st) ? h("button", { class: "btn small ghost", onclick: () => quittieren(g, z), text: z.st === "fehlt" ? "Ist ok so" : "Doch prüfen" }) : null)))))),
      a.fremd.length ? h("div", { class: "card-f", text: "Weitere Positionen von meta: " + a.fremd.map(p => `${p.artikel} (${fmtZahl(nn(p.menge))})`).join(", ") }) : null));
  } else if (hinweis?.[1]) w.append(h("section", { class: "card", style: "overflow:hidden" }, box(...hinweis)));

  const knopf = (cls, t, auf, aus) => h("button", { class: "btn " + cls, onclick: auf, disabled: aus || U.busy, text: t }), zurM = (t, ziel, cls = "") => h("a", { class: "btn " + cls, href: MONTAGE + "#" + ziel, target: "_blank", rel: "noopener", text: t + " ↗" });
  const akt = h("div", { class: "actions" }), kannZurueck = offen && !!S.orders[g.fid] && !f.lexId;
  if (U.form?.art === "zurueck" && kannZurueck) { w.append(zurueckForm(o, g)); return; }
  if (U.form?.art === "frei" && offen) { w.append(freiForm(o, g, s, a)); return; }
  if (s.k === "korrektur") akt.append(zurM("Korrektur ansehen und entscheiden", "buch~" + encodeURIComponent(o.id), "primary"));
  if (offen && s.k === "abweichung" && kannZurueck) akt.append(knopf("primary", "Zurückweisen", () => formAuf("zurueck", o, g, a)));
  if (offen && !istLux(f)) akt.append(knopf(s.k === "passt" ? "accent" : "", "Für Lexware freigeben", () => { U.form = { art: "frei" }; detail(); }));
  if (offen && istLux(f)) w.append(h("section", { class: "card", style: "overflow:hidden" }, box("blue", `Luxemburg wird von Hand in Lexware geschrieben.\n${lexZeile(f, S.orders[f.auftragId || g.fid] || o)}\n${summeText(f)} € netto, ${fmtEUR(bruttoVon(f))} brutto mit 17 % MwSt`)));
  if (offen && s.k !== "abweichung" && kannZurueck) akt.append(knopf("", "Zurückweisen", () => formAuf("zurueck", o, g, a)));
  if (s.k === "zurueck") akt.append(knopf("", "Rücksendung zurücknehmen", () => zuruecknehmen(g)));
  if (o.abschluss && (offen || !g)) akt.append(zurM("Bericht korrigieren", "buch~" + encodeURIComponent(o.id)));
  if (f?.lexId && s.k === "rechnung") akt.append(h("a", { class: "btn", href: LEX_LINK + encodeURIComponent(f.lexId), target: "_blank", rel: "noopener", text: "In Lexware öffnen ↗" }));
  akt.append(zurM("Auftrag in der Montage-App", "a-" + encodeURIComponent(o.id), "ghost")); w.append(akt);
}
async function quittieren(g, z) { const ok = { ...(g.f.abgleich?.ok || {}) }; z.st === "fehlt" ? ok[z.k] = true : delete ok[z.k];
  try { await finSpeichern(g.fid, { abgleich: { ...(g.f.abgleich || {}), ok, am: Date.now(), von: ich.id } }); neu(); } catch (e) { toast("Nicht gespeichert: " + e.message); } }
async function zuruecknehmen(g) { if (!U.sicher) { U.sicher = setTimeout(() => U.sicher = null, 4000); return toast("Noch einmal tippen: Die Abrechnung gilt dann wieder. Eine Mail an meta geht nicht raus."); } clearTimeout(U.sicher); U.sicher = null;
  try { await finSpeichern(g.fid, { beanstandet: null }); neu(); toast("Rücksendung zurückgenommen"); } catch (e) { toast("Nicht gespeichert: " + e.message); } }

/* ---------- Zurückweisen: Mail an meta mit dem Montagebericht ---------- */
const berichtMail = o => Object.values(S.mails).filter(m => m.aus && m.auftragId === o.id && /montagebericht@meta\.de/i.test(m.an || "") && (m.anh || []).some(x => /\.pdf$/i.test(x.name || ""))).sort((a, b) => (b.datum || 0) - (a.datum || 0))[0];
function formAuf(art, o, g, a) {
  const o2 = S.orders[g.fid], test = istTest(o2);
  U.form = { art, an: test ? S.settings.testEmail || "jd.brueder.meta@gmail.com" : "info@meta.de", betreff: `Montageabrechnung für Auftrag ${o2.nr} – bitte korrigieren`, gruende: new Set(), text: (a?.fehlt || []).map(fehltText).join("\n"), selbst: null, pdf: !!berichtMail(o2), sicher: false, fehler: "" }; detail();
}
const grundText = F => [...F.gruende, ...F.text.split("\n").map(x => x.trim()).filter(Boolean)].map(x => "- " + x.replace(/^-\s*/, "")).join("\n");
const brief = (F, o, f) => `Guten Tag,\n\nvielen Dank für die Montageabrechnung zu Auftrag ${o.nr}${o.bauvorhaben ? " (" + o.bauvorhaben + ")" : ""} vom ${tag(f.datum)}.\n\nBeim Prüfen ist uns aufgefallen, dass etwas nicht stimmt:\n${grundText(F) || "- …"}\n\nKönnten Sie die Abrechnung bitte korrigieren und uns neu zuschicken?${F.pdf ? " Den Montagebericht haben wir zur Kontrolle beigefügt." : ""}\n\nVielen Dank und freundliche Grüße\n${S.settings.monteurName || "JD Brüder"}`;
function zurueckForm(o0, g) {
  const F = U.form, o = S.orders[g.fid], f = g.f, bm = berichtMail(o);
  const mail = h("textarea", { class: "inp", id: "zMail", "aria-label": "Mail", oninput: e => { F.selbst = e.target.value; } }); mail.value = F.selbst ?? brief(F, o, f);
  const frisch = () => { if (F.selbst == null) mail.value = brief(F, o, f); };
  const was = h("textarea", { class: "inp", id: "zWas", style: "min-height:90px", "aria-label": "Was stimmt nicht", oninput: e => { F.text = e.target.value; frisch(); } }); was.value = F.text;
  const fuss = F.sicher ? h("div", { class: "form-foot confirm" }, h("span", { class: "note", style: "color:var(--fg)", text: `Mail an ${F.an} senden?` }), h("button", { class: "btn ghost", disabled: U.busy, onclick: () => { F.sicher = false; detail(); }, text: "Nein" }), h("button", { class: "btn accent", disabled: U.busy, onclick: () => zurueckweisen(g), text: U.busy ? "Wird gesendet …" : "Ja, zurückweisen" }))
    : h("div", { class: "form-foot" }, h("span", { class: "note", text: "Von jd.brueder.meta@gmail.com" }), h("button", { class: "btn ghost", onclick: () => { U.form = null; detail(); }, text: "Abbrechen" }), h("button", { class: "btn primary", onclick: () => { F.fehler = !/^\S+@\S+\.\S+$/.test(F.an) ? "Bitte einen Empfänger eintragen." : !grundText(F) ? "Bitte angeben, was nicht stimmt." : ""; F.sicher = !F.fehler; detail(); }, text: "Zurückweisen" }));
  return h("section", { class: "card composer" }, h("div", { class: "card-h" }, h("h3", { text: "Abrechnung zurückweisen" })), h("div", { class: "form" },
    h("div", { class: "grund" }, BEAN_GRUENDE.map(x => h("button", { type: "button", class: F.gruende.has(x) ? "on" : "", "aria-pressed": F.gruende.has(x) ? "true" : "false", onclick: e => { F.gruende.has(x) ? F.gruende.delete(x) : F.gruende.add(x); e.currentTarget.classList.toggle("on"); e.currentTarget.setAttribute("aria-pressed", String(F.gruende.has(x))); frisch(); }, text: x }))),
    h("label", { class: "hintline", for: "zWas", text: "Was stimmt nicht?" }), was, h("div", { class: "field" }, h("label", { for: "zAn", text: "An" }), h("input", { class: "inp", id: "zAn", type: "email", value: F.an, oninput: e => { F.an = e.target.value.trim(); } })), h("div", { class: "field" }, h("label", { for: "zB", text: "Betreff" }), h("input", { class: "inp", id: "zB", value: F.betreff, oninput: e => { F.betreff = e.target.value; } })), mail,
    h("label", { class: "check" }, h("input", { type: "checkbox", checked: F.pdf, disabled: !bm, onchange: e => { F.pdf = e.target.checked; frisch(); } }), bm ? `Montagebericht vom ${tag(bm.datum)} als PDF mitschicken` : "Verschickter Montagebericht nicht im Postfach gefunden, Mail geht ohne PDF"), F.fehler ? h("div", { class: "alert", role: "alert" }, h("span", { text: F.fehler })) : null), fuss);
}
async function zurueckweisen(g) {
  const F = U.form, o = S.orders[g.fid]; if (U.busy) return; U.busy = true; F.fehler = ""; detail(); let raus = false;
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
  return h("section", { class: "card composer" }, h("div", { class: "card-h" }, h("h3", { text: "Für Lexware Office freigeben" })), h("div", { class: "pad" }, fehlt.length ? h("div", { class: "alert" }, h("b", { text: "Es fehlt noch etwas" }), h("span", { text: fehlt.map(fehltText).join("; ") })) : null,
    h("span", { text: `Rechnung über ${fmtEUR(f.summe)} netto an ${kundeText(f).replace(/^\S+\s/, "")}. In Lexware wird ein Entwurf angelegt, verschickt wird noch nichts.` }), U.form.fehler ? h("div", { class: "alert", role: "alert" }, h("span", { text: U.form.fehler })) : null),
    h("div", { class: "form-foot" }, h("button", { class: "btn ghost", disabled: U.busy, onclick: () => { U.form = null; detail(); }, text: "Abbrechen" }), h("button", { class: "btn accent", disabled: U.busy, onclick: () => freigeben(g), text: U.busy ? "Entwurf wird angelegt …" : fehlt.length ? "Trotzdem freigeben" : "Ja, freigeben" })));
}
async function freigeben(g) {
  if (U.busy) return; U.busy = true; U.form.fehler = ""; detail();
  try { await nochOffen(g.fid); await finSpeichern(g.fid, { rechnungStatus: "freigegeben", freigegebenAm: Date.now() });
    let r; try { r = await server.fn("sync", { lexRechnung: g.fid }); } catch (e) { r = { fehler: e.message }; }
    const f = await server.eins("finanzen", g.fid).catch(() => null); if (f) S.fin[g.fid] = { ...f, id: g.fid };
    U.busy = false; U.form = null; neu(); toast(r?.ok ? "Freigegeben. Der Entwurf liegt in Lexware Office." : "Freigegeben, aber der Entwurf in Lexware fehlt noch: " + (r?.fehler || "unbekannter Fehler") + " Bitte in der Montage-App noch einmal anlegen.", r?.ok ? 5000 : 12000);
  } catch (e) { U.busy = false; U.form.fehler = e.message; neu(); }
}

/* ---------- Statistik ---------- */
function statistikSeite(w) {
  const jahre = [...new Set([new Date().getFullYear(), ...abrechnungenAlle().map(x => new Date(x.g.f.datum || Date.now()).getFullYear())])].sort((a, b) => b - a), st = statistik(U.jahr), max = Math.max(1, ...st.zeilen.map(z => z.fehler));
  const sel = h("select", { class: "sel", "aria-label": "Jahr", onchange: e => { U.jahr = +e.target.value; U.person = null; detail(); } }, jahre.map(j => h("option", { value: j, text: j }))); sel.value = U.jahr;
  w.append(h("button", { class: "btn small back", onclick: () => geh("pruefen"), text: "‹ Zur Liste" }), h("div", { class: "ov-head" }, h("div", null, h("h1", { text: "Wer macht die meisten Fehler?" }), h("p", { text: "Gezählt wird die erste Abrechnung zu jedem Auftrag, auch wenn sie später korrigiert wurde." })), sel),
    h("div", { class: "kpis" }, kpi("", "Abrechnungen", st.gesamt, "von meta bekommen"), kpi("", "Geprüft", st.geprueft, st.ohneVergleich ? st.ohneVergleich + " ohne Bericht zum Vergleichen" : "alle vergleichbar"), kpi(st.falsch ? "red" : "ok", "Weicht vom Bericht ab", st.falsch, st.geprueft ? Math.round(st.falsch / st.geprueft * 100) + " % der geprüften" : "–"), kpi("", "Davon bestätigt", st.bestaetigt, "zurückgewiesen oder von meta korrigiert")));
  const leute = h("section", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Verfasser" })));
  if (!st.zeilen.length) leute.append(h("div", { class: "empty", text: "Für dieses Jahr gibt es noch keine Abrechnungen." }));
  st.zeilen.forEach(z => { const auf = U.person === z.key;
    leute.append(h("button", { class: "person", "aria-expanded": String(auf), onclick: () => { U.person = auf ? null : z.key; detail(); } }, h("div", { class: "p1" }, h("b", { text: z.name }), h("span", { class: "num", text: z.geprueft ? `${z.fehler} von ${z.geprueft} abweichend (${Math.round(z.quote * 100)} %)` : "nichts zu vergleichen" })), h("div", { class: "balken" }, h("i", { style: `width:${z.fehler / max * 100}%` })),
      h("span", { class: "hintline", text: [z.fehler ? `${z.bestaetigt} davon bestätigt` : "", z.eur ? `rund ${fmtEUR(z.eur)} zu wenig` : "", Object.entries(z.pos).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${posLabel(k)} ${n}×`).join(", "), z.key && z.sicher < z.anzahl ? `Verfasser bei ${z.anzahl - z.sicher} von ${z.anzahl} vermutet` : ""].filter(Boolean).join(" · ") || "keine Abweichung" })));
    if (auf) leute.append(h("div", { class: "scroll" }, h("table", { class: "tbl" }, h("tbody", null, z.faelle.length ? z.faelle.map(x => h("tr", null, h("td", null, h("a", { href: "#a~" + encodeURIComponent(x.id), text: x.nr })), h("td", { text: x.e.pos.length ? x.e.pos.map(p => `${posLabel(p.k)}: ${fmtZahl(p.m)} statt ${fmtZahl(p.a)}`).join("; ") : "zurückgewiesen: " + String(x.e.bean?.grund || "").replace(/^- /, "") }), h("td", { class: "r" }, x.e.behoben ? pill("green", "korrigiert") : x.e.bestaetigt ? pill("red", "bestätigt") : pill("neutral", "nur abweichend")))) : h("tr", null, h("td", { text: "Keine Abweichungen." })))))); });
  w.append(leute);
  if (st.pos.length) w.append(h("section", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Was am häufigsten abweicht" })), h("div", { class: "scroll" }, h("table", { class: "tbl" }, h("tbody", null, st.pos.slice(0, 10).map(([k, n]) => h("tr", null, h("td", { text: posLabel(k) }), h("td", { class: "r", text: n + "×" }))))))));
  w.append(h("p", { class: "status-line", text: "Gezählt wird, wenn meta weniger abgerechnet hat, als im Montagebericht steht. Das kann auch an einem falschen Bericht liegen. „Bestätigt“ heißt: von euch zurückgewiesen oder von meta korrigiert. meta schickt alle Abrechnungen über info@meta.de, ohne Namen im Text. Der Verfasser wird am zweiten meta-Empfänger erkannt und ist dann als „vermutlich“ gezählt. Im Auftrag lässt er sich von Hand festlegen." }));
}

/* ---------- Start ---------- */
$("#q").addEventListener("input", e => { U.q = e.target.value.trim(); if (U.bereit) { if (mobil() && (U.id || U.sicht === "statistik")) geh("alle"); else liste(); } });
window.addEventListener("hashchange", ausHash);
(async () => {
  zeichnen();
  try {
    if (TEST) { const d = (await import("./dev/testdaten.mjs")).daten(); Object.assign(S, d); ich = { id: "test" }; const ms = t => new Promise(r => setTimeout(r, t)); window.JD_TEST = [];
      Object.assign(server, { eins: async (c, i) => c === "finanzen" ? { ...S.fin[i] } : null, upd: async (...x) => { await ms(150); window.JD_TEST.push(["upd", ...x]); }, set: async (...x) => { window.JD_TEST.push(["set", ...x]); }, fn: async (n, b) => { await ms(300); window.JD_TEST.push([n, b]); if (b.tool === "get_thread") return { payload: { messages: [{ id: "b90002", attachments: [{ id: "a1", filename: "Montagebericht_90002.pdf" }] }] } }; if (b.tool === "download_gmail_attachment") return { content: [{ data: "JVBERi0=" }] }; return { ok: true, payload: {} }; } });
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
