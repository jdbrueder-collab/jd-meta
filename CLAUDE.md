# JD Meta-Abrechnungen

Vergleicht die Montageberichte von JD Brüder mit den Montageabrechnungen von meta: zurückweisen (Mail von jd.brueder.meta@gmail.com), für Lexware Office freigeben (Entwurf), Statistik der Fehler je Verfasser. Online: https://jdbrueder-collab.github.io/jd-meta/ (GitHub Pages aus `main`, öffentlich). Keine echten Auftrags-, Mail- oder Lieferantendaten ins Repo.

- Daten, Anmeldung und Server-Funktionen (`gmail`, `sync`) sind die der Montage-App (Supabase). Hier gibt es keinen eigenen Server. Zugriff nur für Inhaber.
- `regeln.js` ist wortgleich aus der Montage-App erzeugt: nach Änderungen dort `node dev/regeln-holen.mjs` (erwartet `~/jd-montage`), nie von Hand ändern.
- `statistik.js`: Verfasser von Hand (`lohn/metaverfasser`) → persönlicher Absender → zweite meta-Adresse im Empfängerfeld („vermutlich“).
- `app.js`: Oberfläche und Schritte. Vor jedem Schreiben wird der Stand frisch geprüft (`nochOffen`).
- Prüfen: `node dev/abgleich-test.mjs`. Auf localhost läuft die Seite mit erfundenen Daten (`dev/testdaten.mjs`), mit `?cloud` mit den echten.
