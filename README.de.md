# Notenblatt

Ein Noteneditor im Browser, auf Deutsch und Englisch: Noten per Klick, mit der Computertastatur als Klaviatur oder mit einem MIDI-Keyboard setzen, Akkordfolgen festlegen, Liedtext unterlegen, alles anhören, prüfen lassen und auf A4 drucken. Läuft ohne Installation und ohne Anmeldung. Das Stück bleibt im eigenen Browser.

**[Editor öffnen](https://70b185.github.io/Notenblatt/)** · [English](README.md)

![Der Editor mit eingeschalteter Klaviatur](docs/editor-de.png)

## Was geht

- **Noten setzen:** Notenwert wählen, auf die Zeile klicken. Pausen füllen jeden Takt von selbst auf, neue Takte entstehen beim Weiterschreiben.
- **Klaviatur:** Die Computertastatur oder ein MIDI-Keyboard spielt die Töne, der Ton steht sofort im Blatt (siehe unten).
- **Akkorde:** Akkordsymbole und Gitarren-Griffbilder, über den Noten, gesammelt am Anfang oder beides. Die Akkordfolge lässt sich zuerst festlegen, auf Takte und Zählzeiten verteilen und dann mit einer Melodie versehen.
- **Liedtext:** bis zu sechs Strophen, Silbe für Silbe unter den Noten oder am Stück geschrieben (siehe unten).
- **Weihnachtslieder:** 34 Lieder zum Öffnen, Singen und Verändern, mit Strophen und Akkorden. Alle sind gemeinfrei ([Quellen](lizenzen/lieder.md)).
- **Form und Vortrag:** Wiederholungen, Klammern, Segno, Coda, D.C./D.S., Fine, Artikulation, Dynamik, Bögen, Triolen, Swing.
- **Anhören:** einzelne Töne, Akkorde, nur die Melodie, nur die Akkorde oder das ganze Stück mit Wiederholungen.
- **Prüfung:** meldet, was nicht aufgeht, und bietet Korrekturen an.
- **Vier Stile:** Klassisch, Modern, Jazz (wie ein Realbook) und Skizze (schnell mit dünnem Stift hingeworfen). Dazu eine Rhythmusansicht auf einer Linie, auf Wunsch mit Zählzeiten.
- **Sichern und öffnen:** eigene Datei (`.notenblatt.json`) zum Weiterarbeiten, außerdem PDF, MusicXML (MuseScore, Sibelius, Dorico …) und MIDI. MusicXML lässt sich auch öffnen.

Die Sprache richtet sich nach dem Browser, der Schalter **DE/EN** steht rechts oben.

![Dasselbe Stück in vier Stilen](docs/stile-de.png)

## Tasten

**Buchstaben spielen Töne, solange die Klaviatur an ist. Alles andere geht immer gleich,** in jedem Reiter, mit und ohne sie. Dazu gehören auch `C`, `V`, `B`, `N` und `M`, denn darauf liegt kein Ton. Alles wirkt auf das, was auf dem Blatt blau ist: die Eingabemarke oder, wenn eine Note markiert ist, diese Note. `?` öffnet im Editor die Hilfe: eine Kurzanleitung und alle Tasten, beschriftet wie auf deiner Tastatur, deutsch oder englisch.

| Taste | Nichts markiert | Note markiert |
|---|---|---|
| `←` / `→` | Marke eine Rasterstelle zurück / weiter | kürzer / länger |
| `Umschalt` + `←` / `→` | einen Takt | um einen ganzen Schlag |
| `↑` / `↓` | Notenzeile darüber / darunter | Halbton höher / tiefer |
| `Umschalt` + `↑` / `↓` | | Oktave |
| `Strg` + `↑` / `↓` | | ein Ton der Tonart |
| `Enter` | setzt den gespielten Ton oder öffnet die Note an der Marke | weiter, ans Ende der Note |
| `Entf`, `⌫` | löscht die eben gesetzte Note, sonst die an der Marke oder davor | löscht sie |
| `0` | Pause | Pause dahinter |

| Taste | Wirkung |
|---|---|
| `1` bis `6` | Notenwert, von der Ganzen bis zum Zweiunddreißigstel |
| `.` / `,` | punktiert / Triole |
| `#` / `B` / `N` | Kreuz / Be / Auflösungszeichen. Eine schwarze Taste wird umgeschrieben und klingt gleich: Aus Gis macht `B` As. Auf einer englischen Tastatur liegen Kreuz und Be nebeneinander auf `=` und `-`. Es gehen immer beide Paare |
| `C` | Bindebogen: Er beginnt an der Note, wächst beim Weiterschreiben mit und endet, wo `C` noch einmal kommt. Sind mehrere Noten markiert, geht er gleich über alle |
| `V` | Haltebogen zur nächsten Note mit demselben Ton |
| `Strg` + `←` / `→` | vorige / nächste Note markieren, mit `Umschalt` mehrere |
| `Strg` + `A`, `C`, `X`, `V` | alle markieren, kopieren, ausschneiden, einfügen |
| `Strg` + `Z`, `S`, `O`, `P` | rückgängig, sichern, öffnen, drucken |
| `Esc` | abbrechen, abwählen |
| `Leertaste` | abspielen, anhalten |
| `M` | Klaviatur an und aus |

In den Reitern Akkorde, Text, Zeichen und Takte setzt `Enter` an der Marke, was dort sonst ein Klick setzt, und `Entf` löscht es. Auf dem Mac gilt `⌘` statt `Strg`, nur zusammen mit den Pfeilen `⌥`: `⌘` + Pfeil blättert dort im Browser vor und zurück.

### Klaviatur

Unten auf **Klaviatur** klicken oder `M` drücken. Jetzt spielen die Buchstaben, und jeder Ton steht sofort an der Marke. Es zählt die Lage der Tasten, die Tabelle nennt die Aufschrift einer deutschen Tastatur.

| Taste | Ton |
|---|---|
| `A S D F G H J K L Ö Ä` | weiße Tasten |
| `W E` `T Z U` `O P` | schwarze Tasten |
| `Y` / `X` | Oktave tiefer / höher |
| `Umschalt` + Taste | Ton zum Akkord dazu. Mehrere Tasten zugleich gehen auch |

So entsteht eine Melodie: Ton spielen, `Enter` setzt ihn. Er bleibt markiert, die Pfeile passen Länge und Höhe an. `Enter` geht weiter, oder einfach den nächsten Ton spielen. Punkte auf den Tasten zeigen, welche Töne zum gerade geltenden Akkord gehören. Wie weit `←` und `→` gehen, stellt **Raster** ein.

### MIDI-Keyboard

Keyboard anstecken, die Klaviatur einschalten, dort auf **MIDI-Keyboard verbinden** klicken und dem Browser den Zugriff erlauben. Danach verbindet es sich beim nächsten Mal von selbst.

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

## Webseite einrichten

Die Seite braucht keinen Bauschritt, GitHub Pages kann sie direkt aus dem Repository ausliefern:

1. **Settings → General → Danger Zone → Change visibility → Public.** Bei kostenlosen Konten geht Pages nur mit öffentlichen Repositories.
2. **Settings → Pages:** „Deploy from a branch“, Branch `main`, Ordner `/ (root)`, **Save**.
3. Nach ein, zwei Minuten steht der Editor unter `https://<name>.github.io/<repository>/`.

Auf dem eigenen Rechner: im Ordner `python3 -m http.server` starten und `http://localhost:8000` öffnen. Ein Doppelklick auf `index.html` genügt nicht, weil Browser Module nur von einer Webadresse laden.

Für eine Fassung, die sich per Doppelklick öffnet und ohne Internet läuft: `node tools/einzeldatei.mjs`. Das packt den ganzen Editor samt Schriften, Klavier und Lizenztexten in eine einzige Datei, `notenblatt.html` (etwa 3,5 MB).

## Aufbau

Reines JavaScript in Modulen, ohne Framework und ohne Abhängigkeiten.

| Ordner | Inhalt |
|---|---|
| `js/music` | Tonhöhen, Zeit, Akkorde, Griffe, Instrumente |
| `js/model` | das Stück und alle Änderungen daran, Raster, Liedtext, Silben, Prüfung, Vorlagen |
| `js/lieder` | die Weihnachtslieder |
| `js/engrave` | Notensatz: vom Stück zur Zeichenliste, Stile, Federstriche der Skizze, SVG |
| `js/audio` | Klangerzeugung und Ablauf |
| `js/io` | eigenes Dateiformat, MusicXML, MIDI, PDF |
| `js/ui` | Oberfläche, Eingabe und Tasten, Klaviatur, MIDI-Keyboard |
| `js/sprache` | englisches Wörterbuch: Die deutschen Texte im Code sind die Schlüssel |
| `tools` | erzeugt Schriften, Notenzeichen und Klavieraufnahmen aus den Quellen und packt den Editor in eine einzige HTML-Datei |

Gespeichert werden nur die klingenden Noten mit Anfang und Dauer. Takte, Pausen, Balken, Vorzeichen und Bögen über den Taktstrich entstehen bei jeder Änderung neu, deshalb ist jeder Takt immer genau voll.

Tests (Node 22 oder neuer): `npm test` prüft Musik, Satz und Dateien ohne Browser. `npm ci` und dann `npm run test:browser` bedient den Editor in einem installierten Chrome und vergleicht mit dem erwarteten Ergebnis in `test/browser/soll`.

## Lizenz

Der Code steht unter der [MIT-Lizenz](LICENSE): benutzen, ändern und weitergeben erlaubt, der Hinweis muss dabeibleiben.

Schriften, die meisten Notenzeichen und die Klavieraufnahmen stammen aus anderen freien Quellen und behalten ihre eigenen Lizenzen, siehe [lizenzen/README.md](lizenzen/README.md).
