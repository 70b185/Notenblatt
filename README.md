# Notenblatt

A sheet music editor that runs in the browser, in English and German. *Notenblatt* is German for a sheet of music. Click notes onto the staff, play them on your computer keyboard or a MIDI keyboard, plan a chord progression, add lyrics, listen to everything, have it checked and print it on A4. No installation, no account. Your piece stays in your own browser.

**[Open the editor](https://70b185.github.io/Notenblatt/)** · [Deutsche Anleitung](README.de.md)

![The editor with the keyboard strip switched on](docs/editor.png)

## What it does

- **Place notes:** pick a note value, click the staff. Rests fill every bar by themselves, new bars appear as you go on writing.
- **Keyboard:** your computer keyboard or a MIDI keyboard plays the notes, and they show up on the staff right away (see below).
- **Chords:** chord symbols and guitar diagrams. You can plan the progression first, spread it over bars and beats and then write a melody on top.
- **Lyrics:** up to six verses, typed syllable by syllable below the notes or written in one go (see below).
- **Form and expression:** repeats, endings, segno, coda, D.C./D.S., fine, articulation, dynamics, slurs, ties, triplets, swing.
- **Listen:** single notes, chords, only the melody, only the chords or the whole piece including repeats.
- **Check:** points out what does not add up and offers to fix it.
- **Four styles:** Classical, Modern, Jazz (like a Real Book) and Sketch (dashed off with a thin pen). Plus a rhythm view on a single line, with counts if you like.
- **Save and open:** its own file format (`.notenblatt.json`) to continue later, plus PDF, MusicXML (MuseScore, Sibelius, Dorico …) and MIDI. MusicXML can be opened as well.

The language follows your browser. The **DE/EN** switch is at the top right.

![The same song in four styles](docs/styles.png)

## Keyboard

Click **Keyboard** at the bottom or press `M`. The keys work by position, so every layout is fine. The table shows the labels of an English keyboard.

| Key | Looking for a note | Adjusting the placed note |
|---|---|---|
| `A S D F G H J K L ; '` | white keys | next note, moves on right away |
| `W E` `T Y U` `O P` | black keys | same |
| `Z` / `X` | octave down / up | octave of the keyboard |
| `←` / `→` | position on the grid | shorter / longer |
| `↑` / `↓` | semitone up / down | semitone up / down |
| `Enter` | places the note | jumps to the end of the note |

Several keys at once make a chord, `Shift` + key adds a note. `Shift` + `←` / `→` jumps by a bar or a whole beat, `Shift` + `↑` / `↓` by an octave. `1` to `6` pick the note value, `.` adds a dot, `0` places a rest, `#` and `-` spell a black key as sharp or flat, `Esc` cancels. Dots on the keys show which notes belong to the current chord.

### MIDI keyboard

Plug in the keyboard, click **Connect MIDI keyboard** in the keyboard strip and allow access. From then on it connects by itself.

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

## Keys without the keyboard strip

| Key | What it does |
|---|---|
| `C D E F G A B` | place a note (`Shift`: add it to the chord) |
| `1` to `6`, `.`, `T` | note value, dot, triplet |
| `0` | rest |
| `↑` / `↓` | move the pitch (`Shift`: semitone, `Ctrl`: octave) |
| `←` / `→` | select a note (`Shift`: several) |
| `+` / `-` / `N` | sharp, flat, natural |
| `L`, `S` | tie, slur across the selection |
| `Space` | play and stop |
| `Ctrl` + `Z`, `S`, `O`, `P` | undo, save, open, print |

## Host it yourself

There is no build step, GitHub Pages can serve the repository as it is: **Settings → Pages**, “Deploy from a branch”, branch `main`, folder `/ (root)`. On your own computer run `python3 -m http.server` in the folder and open `http://localhost:8000`. Double-clicking `index.html` is not enough, because browsers only load modules from a web address.

## How it is built

Plain JavaScript modules, no framework, no dependencies. Code and comments are in German.

| Folder | Contents |
|---|---|
| `js/music` | pitches, time, chords, guitar shapes, instruments |
| `js/model` | the piece and everything that changes it, grid, lyrics, checks, examples |
| `js/engrave` | engraving: from the piece to a list of strokes, styles, SVG |
| `js/audio` | sound and playback |
| `js/io` | file format, MusicXML, MIDI, PDF |
| `js/ui` | interface, keyboard strip, MIDI keyboard |
| `js/sprache` | English dictionary: the German texts in the code are the keys |
| `tools` | builds fonts, music symbols and piano samples from their sources |

Only the sounding notes are stored, with start and length. Bars, rests, beams, accidentals and ties across bar lines are worked out anew with every change, so every bar is always exactly full.

Tests: `node --test test/*.test.js` (Node 22 or newer).

## Licenses of the parts used

Fonts, most of the music symbols and the piano samples come from free sources, see [lizenzen/README.md](lizenzen/README.md).
