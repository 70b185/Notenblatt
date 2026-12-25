# Notenblatt

Ein Noteneditor im Browser, auf Deutsch und Englisch: Noten per Klick, mit der Computertastatur als Klaviatur oder mit einem MIDI-Keyboard setzen, Akkordfolgen festlegen, Liedtext unterlegen, alles anhören, prüfen lassen und auf A4 drucken. Läuft ohne Installation und ohne Anmeldung. Das Stück bleibt im eigenen Browser.

**[Editor öffnen](https://70b185.github.io/Notenblatt/)** · [English](README.md)

![Der Editor mit eingeschalteter Klaviatur](docs/editor-de.png)

## Was geht

- **Noten setzen:** Notenwert wählen, auf die Zeile klicken. Pausen füllen jeden Takt von selbst auf, neue Takte entstehen beim Weiterschreiben.
- **Klaviatur:** Die Computertastatur oder ein MIDI-Keyboard spielt die Töne, der Ton steht sofort im Blatt (siehe unten).
- **Akkorde:** Akkordsymbole und Gitarren-Griffbilder. Die Akkordfolge lässt sich zuerst festlegen, auf Takte und Zählzeiten verteilen und dann mit einer Melodie versehen.
- **Liedtext:** bis zu sechs Strophen, Silbe für Silbe unter den Noten oder am Stück geschrieben (siehe unten).
- **Form und Vortrag:** Wiederholungen, Klammern, Segno, Coda, D.C./D.S., Fine, Artikulation, Dynamik, Bögen, Triolen, Swing.
- **Anhören:** einzelne Töne, Akkorde, nur die Melodie, nur die Akkorde oder das ganze Stück mit Wiederholungen.
- **Prüfung:** meldet, was nicht aufgeht, und bietet Korrekturen an.
- **Vier Stile:** Klassisch, Modern, Jazz (wie ein Realbook) und Skizze (schnell mit dünnem Stift hingeworfen). Dazu eine Rhythmusansicht auf einer Linie, auf Wunsch mit Zählzeiten.
- **Sichern und öffnen:** eigene Datei (`.notenblatt.json`) zum Weiterarbeiten, außerdem PDF, MusicXML (MuseScore, Sibelius, Dorico …) und MIDI. MusicXML lässt sich auch öffnen.

Die Sprache richtet sich nach dem Browser, der Schalter **DE/EN** steht rechts oben.

![Dasselbe Stück in vier Stilen](docs/stile-de.png)

## Klaviatur

Unten auf **Klaviatur** klicken oder `M` drücken. Es zählt die Lage der Tasten, die Tabelle nennt die Aufschrift einer deutschen Tastatur.

| Taste | Ton suchen | Gesetzte Note anpassen |
|---|---|---|
| `A S D F G H J K L Ö Ä` | weiße Tasten | nächster Ton, geht gleich weiter |
| `W E` `T Z U` `O P` | schwarze Tasten | ebenso |
| `Y` / `X` | Oktave tiefer / höher | Oktave der Klaviatur |
| `←` / `→` | Position im Raster | kürzer / länger |
| `↑` / `↓` | Halbton höher / tiefer | Halbton höher / tiefer |
| `Enter` | setzt die Note | springt ans Ende der Note |

Mehrere Tasten zugleich ergeben einen Akkord, `Umschalt` + Taste fügt einen Ton dazu. `Umschalt` + `←` / `→` springt taktweise beziehungsweise um einen ganzen Schlag, `Umschalt` + `↑` / `↓` um eine Oktave. `1` bis `6` wählt den Notenwert, `.` punktiert, `0` setzt eine Pause, `#` und `-` schreiben eine schwarze Taste als Kreuz oder Be, `Esc` bricht ab. Punkte auf den Tasten zeigen, welche Töne zum gerade geltenden Akkord gehören.

### MIDI-Keyboard

Keyboard anstecken, in der Klaviatur auf **MIDI-Keyboard verbinden** klicken und dem Browser den Zugriff erlauben. Danach verbindet es sich beim nächsten Mal von selbst.

| Am Keyboard | Wirkung |
|---|---|
| Tasten | wie `A` bis `Ä`: Ton suchen, mehrere zugleich ergeben einen Akkord |
| Haltepedal | wie `Enter`: Note setzen, dann weiter |
| Pitch-Rad | wie `←` / `→`: Position, bei der gesetzten Note die Länge |

Das geht in Chrome, Edge und Firefox, unter Android in Chrome. Safari kennt den Anschluss nicht.

## Liedtext

Oben auf **Text** klicken, dann auf eine Note, und die Silbe tippen. Oder links unter **Liedtext** eine ganze Strophe am Stück schreiben, sie verteilt sich von selbst. **Silben trennen** setzt die Trennstriche in deutschen und englischen Wörtern. Fehlen noch Noten, wartet der Text und rückt nach.

| Zeichen | Wirkung |
|---|---|
| Leerzeichen | Wort fertig, nächste Note |
| `-` | trennt Silben: `Stil-le` |
| `--` | hält eine Silbe im Wort eine Note länger: `Glo--ri-a` |
| `_` | hält die letzte Silbe eines Worts eine Note länger: `Nacht_` |
| `*` | lässt eine Note ohne Text (nur am Stück) |

Unter den Noten außerdem: `←` / `→` am Rand der Silbe und `Tab` springen zur Nachbarnote, `↑` / `↓` wechselt die Strophe, `Enter` beendet die Eingabe.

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
| `js/model` | das Stück und alle Änderungen daran, Raster, Liedtext, Silben, Prüfung, Beispiele |
| `js/engrave` | Notensatz: vom Stück zur Zeichenliste, Stile, Federstriche der Skizze, SVG |
| `js/audio` | Klangerzeugung und Ablauf |
| `js/io` | eigenes Dateiformat, MusicXML, MIDI, PDF |
| `js/ui` | Oberfläche, Klaviatur, MIDI-Keyboard |
| `js/sprache` | englisches Wörterbuch: Die deutschen Texte im Code sind die Schlüssel |
| `tools` | erzeugt Schriften, Notenzeichen und Klavieraufnahmen aus den Quellen |

Gespeichert werden nur die klingenden Noten mit Anfang und Dauer. Takte, Pausen, Balken, Vorzeichen und Bögen über den Taktstrich entstehen bei jeder Änderung neu, deshalb ist jeder Takt immer genau voll.

Tests: `node --test test/*.test.js` (Node 22 oder neuer).

## Lizenzen der verwendeten Teile

Schriften, die meisten Notenzeichen und die Klavieraufnahmen stammen aus freien Quellen, siehe [lizenzen/README.md](lizenzen/README.md).
