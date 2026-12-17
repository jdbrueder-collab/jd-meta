# JD Meta-Abrechnungen

Vergleicht die Montageberichte von JD Brüder mit den Montageabrechnungen von meta: zurückweisen (Mail von jd.brueder.meta@gmail.com), für Lexware Office freigeben (Entwurf), Statistik der Fehler je Verfasser. Online: https://jdbrueder-collab.github.io/jd-meta/ (GitHub Pages aus `main`, öffentlich). Keine echten Auftrags-, Mail- oder Lieferantendaten ins Repo.

- Daten, Anmeldung und Server-Funktionen (`gmail`, `sync`) sind die der Montage-App (Supabase). Hier gibt es keinen eigenen Server. Zugriff nur für Inhaber.
- `regeln.js` (Regeln, Symbole) und `montage.css` (Aussehen) sind wortgleich aus der Montage-App erzeugt: nach Änderungen dort `node dev/regeln-holen.mjs` (erwartet `~/jd-montage`), nie von Hand ändern. Eigenes Aussehen nur in `app.css`. Die App soll aussehen wie die Montage-App.
- Jahresabgleich: Die Auswertung des ganzen Postfachs steht nur in der Datenbank (`lohn/abgleich<Jahr>`, nur Inhaber), nie hier im Repo. Aufbau siehe `dev/testdaten.mjs`. Neuere Abrechnungen rechnet `jahrAbgleich` aus der Montage-App dazu, abgehakte stehen im Feld `erl`.
- `belege.js`: „Unterlagen nebeneinander“ in jedem Fall (Montagebericht und Abrechnung aus Gmail, Rechnung aus Lexware über `sync` `lexDatei`). Dazu die Sichtabnahme, wenn es eine gibt oder eine angefragt ist (`sichtStand`): feste Zuordnung `s`/`sv`, Unterschrift oder Datei aus der Montage-App, Antwort des Bauleiters aus `mails`. Ob eine Antwort wirklich unterschrieben ist, erkennt die App nicht, deshalb heißt es dort nur „Antwort vom Bauleiter“. Feste Zuordnung in `lohn/belege<Jahr>` (nur Datenbank, Aufbau oben in der Datei). Ohne Eintrag sucht die App selbst: zuerst `mails` der Montage-App, dann Gmail, die Rechnung über `lohn/lexindex`. PDFs zeigt der Browser selbst (am Handy Knopf „PDF öffnen“), keine fremde PDF-Bibliothek.
- `statistik.js`: Verfasser von Hand (`lohn/metaverfasser`) → persönlicher Absender → zweite meta-Adresse im Empfängerfeld („vermutlich“).
- `app.js`: Oberfläche und Schritte. Vor jedem Schreiben wird der Stand frisch geprüft (`nochOffen`).
- Prüfen: `node dev/abgleich-test.mjs`. Auf localhost läuft die Seite mit erfundenen Daten (`dev/testdaten.mjs`), mit `?cloud` mit den echten.
- Aufträge, Nummern, Bereiche (`PHASEN`, `phase`) und Bezeichnungen (`BUCH`) kommen aus der Montage-App, hier keine eigenen einführen.
- Nach jeder Änderung die Zahl hinter `?v=` in `index.html` erhöhen, sonst zeigen Handys bis zu 10 Minuten alte Dateien.
