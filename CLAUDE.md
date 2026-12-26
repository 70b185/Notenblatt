# Notenblatt

Noteneditor im Browser, Deutsch und Englisch: Noten klicken oder spielen, Akkorde und Griffe, Liedtext, Anhören, Prüfung, A4-Druck, PDF, MusicXML, MIDI. Bedienung und Ordner erklärt `README.de.md`.

**Achtung:** Das Repo ist öffentlich, und jeder Push auf `main` geht über GitHub Pages sofort live: <https://70b185.github.io/Notenblatt/>

## Wichtige Dateien

- `js/model/score.js`: das Stück und alle Änderungen daran. `js/model/check.js`: die Prüfung
- `js/engrave/layout.js`: Notensatz. `js/engrave/stile.js`: die vier Stile. `js/engrave/hand.js`: Federstriche der Skizze
- `js/ui/app.js`: Zustand, `edit()` mit Rückgängig, Ereignisse. `js/ui/tasten.js`, `belegung.js`: Tasten
- `js/sprache/en.js`: englisches Wörterbuch. `js/lieder/weihnachten.js`: 34 Lieder
- `js/io/`: Dateiformat, MusicXML, MIDI, PDF. `js/audio/`: Klang und Ablauf
- `test/*.test.js`: Tests ohne Browser. `test/browser/`: Prüfungen in Chrome, erwartete Ausgabe in `soll/`

## Befehle

Alle gelaufen am 26.12.2026 unter Linux mit Node 22, Python 3.13, Chrome 159.

- `npm test`: 107 Tests, ohne Installation, wenige Sekunden
- `npm ci`, dann `npm run test:browser`: 49 Läufe, etwa drei Minuten, braucht ein installiertes Chrome (sonst `CHROME=/pfad`)
  - einzeln: `npm run test:browser -- bindebogen`. Gewollte Änderung übernehmen: `-- --neu bindebogen`, vorher ansehen
- `npm run build`: alles in eine Datei, `notenblatt.html` (3,5 MB, nicht im Repo). Holt esbuild über npx
- `npm start`: Editor auf <http://localhost:8080>. Die Webseite selbst braucht keinen Bauschritt
- `python3 tools/build-assets.py <quellen>`: Schriften, Notenzeichen, Klavier neu erzeugen. Nur nötig, wenn neue Zeichen dazukommen. Braucht fontTools und ffmpeg, die Quellen liegen nicht im Repo (Liste im Skript). Letzter Lauf: gleich bis auf Zeitstempel und die Versalhöhe der Skizzenschrift in `fontdata.js` (0,571 statt 0,579)

## Feste Entscheidungen

- Reines JavaScript in Modulen, zur Laufzeit keine Abhängigkeiten. `playwright-core` ist nur für die Prüfungen da
- Gespeichert werden nur klingende Noten mit Anfang und Dauer (Viertel = 3360 Ticks). Takte, Pausen, Balken und Haltebögen über Taktstriche entstehen daraus neu
- Die deutschen Texte im Code sind die Schlüssel fürs Wörterbuch. `test/sprache.test.js` meldet fehlende und überflüssige Einträge
- Töne liegen nach Tastenposition, alles andere nach dem Zeichen auf der Taste. Mit und ohne Klaviatur tun Tasten dasselbe
- C Bindebogen, V Haltebogen, B Be, N Auflösungszeichen, M Klaviatur, ? Hilfe. Deutsche Tastatur: `.` und `-`, englische: `=` und `-`
- Von Note zu Note: am Mac ⌥+Pfeil, sonst Strg+Pfeil. ⌘+Pfeil gehört dem Browser
- MIDI-Keyboard wirkt wie die Klaviatur, Pedal = Enter, Pitch-Rad = Pfeil links/rechts
- Skizze soll dünn, unregelmäßig und schnell hingeworfen wirken
- Griffe über den Noten und am Anfang sind zwei unabhängige Schalter (`page.grips`: ueber, anfang, beides, aus)
- Lieder nur, wenn gemeinfrei, mit Beleg in `lizenzen/lieder.md`. Jedes passt in jedem Stil auf eine A4-Seite
- MIT-Lizenz auf „70b185“, kein Klarname. Fremde Schriften heißen „… NB“, weil die OFL das verlangt
- Texte: kurz, deutsch, du-Form. Fertige Änderungen testen, committen, pushen

## Am echten Gerät getestet

Nichts planmäßig. Alle Prüfungen liefen in Chrome ohne Fenster unter Linux, Handy, Finger, Mac-Tasten und MIDI-Keyboard sind dabei nur nachgestellt. Offen sind:

- Safari, Firefox, Mac, Windows, iPad, Android
- echtes MIDI-Keyboard mit Pedal und Pitch-Rad
- Ausdruck auf Papier (geprüft ist nur, dass das PDF genau A4 hat), Klang über Lautsprecher
