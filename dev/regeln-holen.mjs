// Holt Abgleich-Regeln, Symbole (regeln.js) und das Aussehen (montage.css) wortgleich aus der Montage-App,
// damit beide Apps immer gleich rechnen und gleich aussehen.
// Aufruf: node dev/regeln-holen.mjs   (erwartet den Klon ~/jd-montage)
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
const lines = readFileSync(homedir() + "/jd-montage/original-claude.html", "utf8").split(/\r?\n/);
const NAMEN = ["esc", "fmtEUR", "nn", "r2", "fmtZahl", "leer", "PAUSCHALE", "istTest", "istReklaAuftrag", "berichtVerschickt", "leerKm", "samstage", "samstagPers",
  "hotelFahrten", "hotelKm", "sonderListe", "sonderFertig", "spaetDazu", "kontrPlus", "lohnMitKontrolle", "lohnFuerBericht", "summeMengen",
  "META_ART", "metaKey", "berichtMengen", "abrGruppe", "posLabel", "posEinheit", "korrNeu", "korrStand", "abgleich", "fehltText", "BUCH", "buchStand", "buchAuftraege",
  "kundeVon", "KUNDEN", "kundeText", "UST_LU", "ustVon", "bruttoVon", "istLux", "lexZeile", "summeText", "BEAN_GRUENDE", "LEX_LINK",
  "PHASEN", "abgerechnet", "geldStand", "geldOffen", "istFertig", "aendAnteilFertig", "aenderungFrei", "berichtAbgegeben", "terminiert", "abhBereit", "running", "einfachBericht", "phase", "ICONS", "ic"];
const out = [];
for (const n of NAMEN) {
  const re = new RegExp(`^(?:const|let) ${n}\\s*=|^function ${n}\\(`);
  const i = lines.findIndex((l) => re.test(l));
  if (i < 0) throw new Error("In der Montage-App nicht gefunden: " + n);
  let s = "", j = i;
  for (; j < i + 150; j++) { s += (s ? "\n" : "") + lines[j]; try { new Function(s); break; } catch { /* Anweisung geht in der nächsten Zeile weiter */ } }
  if (j >= i + 150) throw new Error("Ende nicht gefunden: " + n);
  // Steht auf derselben Zeile noch eine zweite Deklaration (const a=…, b=…), bleibt sie unverändert dabei
  out.push(s);
}
const datei = `// AUTOMATISCH ERZEUGT aus der Montage-App (dev/regeln-holen.mjs) – nicht von Hand ändern.
// Regeln: Was steht im Montagebericht, was hat meta abgerechnet, was fehlt. S = { orders, fin, lohn, lohnPos }
const S = { orders: {}, fin: {}, lohn: {}, lohnPos: [], settings: {} };
// Diese Seite ist nur für Inhaber: Sicht des Chefs, keine Subunternehmer-Sonderfälle
const can = { planen: () => true, finanzen: () => true, sub: () => false }, myId = () => "", gem = () => false;
${out.join("\n")}
`;
writeFileSync(new URL("../regeln.js", import.meta.url), datei);
const a = lines.indexOf("<style>"), b = lines.indexOf("</style>"); if (a < 0 || b < a) throw new Error("Stylesheet der Montage-App nicht gefunden");
writeFileSync(new URL("../montage.css", import.meta.url), "/* AUTOMATISCH ERZEUGT aus der Montage-App (dev/regeln-holen.mjs) – nicht von Hand ändern. Eigenes steht in app.css. */\n" + lines.slice(a + 1, b).join("\n") + "\n");
console.log(NAMEN.length + " Regeln und das Aussehen übernommen");
