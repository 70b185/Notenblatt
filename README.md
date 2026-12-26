# Notenblatt

A sheet music editor that runs in the browser, in English and German. *Notenblatt* is German for a sheet of music. Click notes onto the staff, play them on your computer keyboard or a MIDI keyboard, plan a chord progression, add lyrics, listen to everything, have it checked and print it on A4. No installation, no account. Your piece stays in your own browser.

**[Open the editor](https://70b185.github.io/Notenblatt/)** · [Deutsche Anleitung](README.de.md)

![The editor with the piano keys switched on](docs/editor.png)

## What it does

- **Place notes:** pick a note value, click the staff. Rests fill every bar by themselves, new bars appear as you go on writing.
- **Piano keys:** your computer keyboard or a MIDI keyboard plays the notes, and they show up on the staff right away (see below).
- **Chords:** chord symbols and guitar diagrams, above the notes, together at the top or both. You can plan the progression first, spread it over bars and beats and then write a melody on top.
- **Lyrics:** up to six verses, typed syllable by syllable below the notes or written in one go (see below).
- **Christmas carols:** 34 songs to open, sing from and change, with verses and chords. All of them are in the public domain ([sources](lizenzen/lieder.md)).
- **Form and expression:** repeats, endings, segno, coda, D.C./D.S., fine, articulation, dynamics, slurs, ties, triplets, swing.
- **Listen:** single notes, chords, only the melody, only the chords or the whole piece including repeats.
- **Check:** points out what does not add up and offers to fix it.
- **Four styles:** Classical, Modern, Jazz (like a Real Book) and Sketch (dashed off with a thin pen). Plus a rhythm view on a single line, with counts if you like.
- **Save and open:** its own file format (`.notenblatt.json`) to continue later, plus PDF, MusicXML (MuseScore, Sibelius, Dorico …) and MIDI. MusicXML can be opened as well.

The language follows your browser. The **DE/EN** switch is at the top right.

![The same song in four styles](docs/styles.png)

## Keys

**Letters play notes while the piano keys are on. Everything else always works the same,** in every tab, with or without them. That includes `C`, `V`, `B`, `N` and `M`, which carry no note. Everything acts on whatever is blue on the sheet: the cursor or, if a note is selected, that note. `?` opens the help in the editor: a quick guide and all keys, labelled for your keyboard, English or German.

| Key | Nothing selected | Note selected |
|---|---|---|
| `←` / `→` | cursor one grid step back / forward | shorter / longer |
| `Shift` + `←` / `→` | one bar | by a whole beat |
| `↑` / `↓` | staff above / below | semitone up / down |
| `Shift` + `↑` / `↓` | | octave |
| `Ctrl` + `↑` / `↓` | | one step of the scale |
| `Enter` | places the note you played, or opens the one at the cursor | goes on, to the end of the note |
| `Del`, `⌫` | deletes the note you just placed, else the one at the cursor or before it | deletes it |
| `0` | rest | rest after it |

| Key | What it does |
|---|---|
| `1` to `6` | note value, from whole note to thirty-second note |
| `.` / `,` | dotted / triplet |
| `=` / `-` / `N` | sharp / flat / natural. A black key is respelled and sounds the same: `-` turns G♯ into A♭. On a German keyboard, sharp and flat are on `#` and `B`. Both sets always work |
| `C` | slur: starts at the note, grows as you go on writing and ends where you press `C` again. If several notes are selected, it covers all of them at once |
| `V` | tie to the next note of the same pitch |
| `Ctrl` + `←` / `→` | select the previous / next note, several with `Shift` |
| `Ctrl` + `A`, `C`, `X`, `V` | select all, copy, cut, paste |
| `Ctrl` + `Z`, `S`, `O`, `P` | undo, save, open, print |
| `Esc` | cancel, deselect |
| `Space` | play, stop |
| `M` | piano keys on and off |

In the tabs Chords, Lyrics, Marks and Bars, `Enter` places at the cursor what a click would place there, and `Del` deletes it. On a Mac, use `⌘` instead of `Ctrl`, except with the arrows, where it is `⌥`: `⌘` + arrow goes back and forward in the browser there.

### Piano keys

Click **Piano keys** at the bottom or press `M`. Now the letters play, and every note shows up at the cursor right away. The keys work by position, so every layout is fine. These are the labels of an English keyboard:

| Key | Note |
|---|---|
| `A S D F G H J K L ; '` | white keys |
| `W E` `T Y U` `O P` | black keys |
| `Z` / `X` | octave down / up |
| `Shift` + key | adds a note to the chord. Pressing several keys at once works too |

Writing a melody goes like this: play a note, and `Enter` places it. It stays selected, so the arrows adjust its length and pitch. `Enter` goes on, or simply play the next note. Dots on the keys show which notes belong to the current chord. **Grid** sets how far `←` and `→` go.

### MIDI keyboard

Plug in the keyboard, switch on the piano keys, click **Connect MIDI keyboard** there and allow access. From then on it connects by itself.

| On the keyboard | What it does |
|---|---|
| Keys | like the letter keys: look for a note, several at once make a chord |
| Sustain pedal | like `Enter`: place the note, then go on |
| Pitch wheel | like `←` / `→`: position, or the length of the placed note |

This works in Chrome, Edge and Firefox, on Android in Chrome. Safari does not support it.

## Lyrics

Click **Lyrics** at the top, then a note, and type the syllable. Or write a whole verse in one go under **Verses** on the left, it spreads out by itself. **Split syllables** adds the hyphens in English and German words. If there are not enough notes yet, the text waits and moves in later.

| Character | What it does |
|---|---|
| Space | word done, next note |
| `-` | splits syllables: `si-lent` |
| `--` | holds a syllable inside a word for one more note: `Glo--ri-a` |
| `_` | holds the last syllable of a word for one more note: `night_` |
| `*` | leaves a note without text (only when writing in one go) |

Below the notes, `←` / `→` at the edge of a syllable and `Tab` go to the neighboring note, `↑` / `↓` change the verse, `Enter` finishes.

## Host it yourself

There is no build step, GitHub Pages can serve the repository as it is: **Settings → Pages**, “Deploy from a branch”, branch `main`, folder `/ (root)`. On your own computer run `python3 -m http.server` in the folder and open `http://localhost:8000`. Double-clicking `index.html` is not enough, because browsers only load modules from a web address.

For a copy that opens with a double-click and works offline, run `node tools/einzeldatei.mjs`. It packs the whole editor, with fonts, piano and license texts, into one file, `notenblatt.html` (about 3.5 MB).

## How it is built

Plain JavaScript modules, no framework, no dependencies. Code and comments are in German.

| Folder | Contents |
|---|---|
| `js/music` | pitches, time, chords, guitar shapes, instruments |
| `js/model` | the piece and everything that changes it, grid, lyrics, checks, templates |
| `js/lieder` | the Christmas carols |
| `js/engrave` | engraving: from the piece to a list of strokes, styles, SVG |
| `js/audio` | sound and playback |
| `js/io` | file format, MusicXML, MIDI, PDF |
| `js/ui` | interface, input and keys, piano keys, MIDI keyboard |
| `js/sprache` | English dictionary: the German texts in the code are the keys |
| `tools` | builds fonts, music symbols and piano samples from their sources, and packs the editor into a single HTML file |

Only the sounding notes are stored, with start and length. Bars, rests, beams, accidentals and ties across bar lines are worked out anew with every change, so every bar is always exactly full.

Tests (Node 22 or later): `npm test` checks music, engraving and files without a browser. `npm ci` followed by `npm run test:browser` operates the editor in an installed Chrome and compares the output with `test/browser/soll`.

## License

The code is under the [MIT License](LICENSE): use it, change it and share it, just keep the notice.

Fonts, most of the music symbols and the piano samples come from other free sources and keep their own licenses, see [lizenzen/README.md](lizenzen/README.md).
