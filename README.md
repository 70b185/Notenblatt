# Notenblatt

Ein Noteneditor im Browser: Noten per Klick oder mit der Tastatur als Klaviatur setzen, Akkordfolgen festlegen, alles anhören, prüfen lassen und auf A4 drucken. Läuft ohne Installation und ohne Anmeldung. Das Stück bleibt im eigenen Browser.

![Der Editor mit eingeschalteter Klaviatur](docs/editor.png)

## Was geht

- **Noten setzen:** Notenwert wählen, auf die Zeile klicken. Pausen füllen jeden Takt von selbst auf, neue Takte entstehen beim Weiterschreiben.
- **Klaviatur:** Die Computertastatur spielt die Töne, der Ton steht sofort im Blatt (siehe unten).
- **Akkorde:** Akkordsymbole und Gitarren-Griffbilder. Die Akkordfolge lässt sich zuerst festlegen, auf Takte und Zählzeiten verteilen und dann mit einer Melodie versehen.
- **Form und Vortrag:** Wiederholungen, Klammern, Segno, Coda, D.C./D.S., Fine, Artikulation, Dynamik, Bögen, Triolen, Swing.
- **Anhören:** einzelne Töne, Akkorde, nur die Melodie, nur die Akkorde oder das ganze Stück mit Wiederholungen.
- **Prüfung:** meldet, was nicht aufgeht, und bietet Korrekturen an.
- **Vier Stile:** Klassisch, Modern, Jazz (wie ein Realbook) und Skizze (von Hand). Dazu eine Rhythmusansicht auf einer Linie, auf Wunsch mit Zählzeiten.
- **Sichern und öffnen:** eigene Datei (`.notenblatt.json`) zum Weiterarbeiten, außerdem PDF, MusicXML (MuseScore, Sibelius, Dorico …) und MIDI. MusicXML lässt sich auch öffnen.

![Dasselbe Stück in vier Stilen](docs/stile.png)

## Klaviatur

Unten auf **Klaviatur** klicken oder `M` drücken.

| Taste | Ton suchen | Gesetzte Note anpassen |
|---|---|---|
| `A S D F G H J K L Ö Ä` | weiße Tasten | nächster Ton, geht gleich weiter |
| `W E` `T Z U` `O P` | schwarze Tasten | ebenso |
| `Y` / `X` | Oktave tiefer / höher | Oktave der Klaviatur |
| `←` / `→` | Position im Raster | kürzer / länger |
| `↑` / `↓` | Halbton höher / tiefer | Halbton höher / tiefer |
| `Enter` | setzt die Note | springt ans Ende der Note |

Mehrere Tasten zugleich ergeben einen Akkord, `Umschalt` + Taste fügt einen Ton dazu. `Umschalt` + `←` / `→` springt taktweise beziehungsweise um einen ganzen Schlag, `Umschalt` + `↑` / `↓` um eine Oktave. `1` bis `6` wählt den Notenwert, `.` punktiert, `0` setzt eine Pause, `#` und `-` schreiben eine schwarze Taste als Kreuz oder Be, `Esc` bricht ab. Punkte auf den Tasten zeigen, welche Töne zum gerade geltenden Akkord gehören.

## Tasten ohne Klaviatur

| Taste | Wirkung |
|---|---|
| `C D E F G A H`, `B` | Note setzen (`Umschalt`: als Akkordton dazu) |
| `1` bis `6`, `.`, `T` | Notenwert, Punkt, Triole |
| `0` | Pause |
| `↑` / `↓` | Ton verschieben (`Umschalt`: Halbton, `Strg`: Oktave) |
| `←` / `→` | Note markieren (`Umschalt`: mehrere) |
| `+` / `-` / `N` | Kreuz, Be, Auflösungszeichen |
| `L`, `S` | Haltebogen, Bindebogen über die Auswahl |
| `Leertaste` | Abspielen und anhalten |
| `Strg` + `Z`, `S`, `O`, `P` | rückgängig, sichern, öffnen, drucken |

## Webseite einrichten

Die Seite braucht keinen Bauschritt, GitHub Pages kann sie direkt aus dem Repository ausliefern:

1. **Settings → General → Danger Zone → Change visibility → Public.** Bei kostenlosen Konten geht Pages nur mit öffentlichen Repositories.
2. **Settings → Pages:** „Deploy from a branch“, Branch `main`, Ordner `/ (root)`, **Save**.
3. Nach ein, zwei Minuten steht der Editor unter `https://<name>.github.io/<repository>/`.

Auf dem eigenen Rechner: im Ordner `python3 -m http.server` starten und `http://localhost:8000` öffnen. Ein Doppelklick auf `index.html` genügt nicht, weil Browser Module nur von einer Webadresse laden.

## Aufbau

Reines JavaScript in Modulen, ohne Framework und ohne Abhängigkeiten.

| Ordner | Inhalt |
|---|---|
| `js/music` | Tonhöhen, Zeit, Akkorde, Griffe, Instrumente |
| `js/model` | das Stück und alle Änderungen daran, Raster, Prüfung, Beispiele |
| `js/engrave` | Notensatz: vom Stück zur Zeichenliste, Stile, SVG |
| `js/audio` | Klangerzeugung und Ablauf |
| `js/io` | eigenes Dateiformat, MusicXML, MIDI, PDF |
| `js/ui` | Oberfläche |
| `tools` | erzeugt Schriften, Notenzeichen und Klavieraufnahmen aus den Quellen |

Gespeichert werden nur die klingenden Noten mit Anfang und Dauer. Takte, Pausen, Balken, Vorzeichen und Bögen über den Taktstrich entstehen bei jeder Änderung neu, deshalb ist jeder Takt immer genau voll.

Tests: `node --test test/*.test.js` (Node 22 oder neuer).

## Lizenzen

Schriften, Notenzeichen und Klavieraufnahmen stammen aus freien Quellen, siehe [lizenzen/README.md](lizenzen/README.md).
