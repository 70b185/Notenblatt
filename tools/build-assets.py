#!/usr/bin/env python3
"""Erzeugt die Bestandteile, die Notenblatt aus freien Quellen übernimmt.

Aufruf:  python3 tools/build-assets.py <quellen-ordner>

Der Ordner enthält die ausgepackten Quellen (siehe QUELLEN unten):
  Bravura von github.com/steinbergmedia/bravura, die übrigen Notenschriften aus den npm-Paketen
  @vexflow-fonts/*, die Textschriften aus @expo-google-fonts/*, das Klavier aus
  @audio-samples/piano-mp3-velocity8.

Ergebnis:
  js/engrave/zeichen/*.js  Umrisse und Maße der Notenzeichen, eine Datei je Stil (die Skizze zeichnet hand.js)
  js/engrave/fontdata.js   Zeichenbreiten der Textschriften, damit der Satz ohne Browser rechnen kann
  assets/fonts/*           lateinische Teilmengen der Textschriften
  assets/piano/*.mp3       gekürzte Klavieraufnahmen
Lizenzen: siehe lizenzen/README.md
"""
import json, os, subprocess, sys
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
from fontTools.pens.basePen import BasePen
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

QUELLEN = {
    'klassisch': ('bravura/repo/redist/otf/Bravura.otf', 'bravura/repo/redist/Bravura.json', 'Bravura, © Steinberg Media Technologies GmbH'),
    'modern': ('vf/sebastian/package/sebastian.otf', 'vf/sebastian/package/metadata.json', 'Sebastian, © Florian Kretlow und Ben Byram-Wigfield'),
    'jazz': ('vf/musejazz/package/musejazz.otf', 'vf/musejazz/package/metadata.json', 'MuseJazz, © Torsten Hämmerle und Abraham Lee'),
}

GLYPHS = {
    'brace': 0xE000, 'repeatDot': 0xE044, 'segno': 0xE047, 'coda': 0xE048,
    'gClef': 0xE050, 'gClef8vb': 0xE052, 'cClef': 0xE05C, 'unpitchedPercussionClef1': 0xE069, 'fClef': 0xE062, 'fClef8vb': 0xE064,
    **{f'timeSig{i}': 0xE080 + i for i in range(10)},
    'timeSigCommon': 0xE08A, 'timeSigCutCommon': 0xE08B, 'timeSigPlus': 0xE08C,
    'noteheadWhole': 0xE0A2, 'noteheadHalf': 0xE0A3, 'noteheadBlack': 0xE0A4,
    'noteheadSlashHorizontalEnds': 0xE101, 'noteheadSlashWhiteWhole': 0xE102, 'noteheadSlashWhiteHalf': 0xE103,
    'augmentationDot': 0xE1E7,
    'flag8thUp': 0xE240, 'flag8thDown': 0xE241, 'flag16thUp': 0xE242, 'flag16thDown': 0xE243,
    'flag32ndUp': 0xE244, 'flag32ndDown': 0xE245, 'flag64thUp': 0xE246, 'flag64thDown': 0xE247,
    'accidentalFlat': 0xE260, 'accidentalNatural': 0xE261, 'accidentalSharp': 0xE262,
    'accidentalDoubleSharp': 0xE263, 'accidentalDoubleFlat': 0xE264,
    'accidentalParensLeft': 0xE26A, 'accidentalParensRight': 0xE26B,
    'articAccentAbove': 0xE4A0, 'articAccentBelow': 0xE4A1, 'articStaccatoAbove': 0xE4A2, 'articStaccatoBelow': 0xE4A3,
    'articTenutoAbove': 0xE4A4, 'articTenutoBelow': 0xE4A5, 'articMarcatoAbove': 0xE4AC, 'articMarcatoBelow': 0xE4AD,
    'fermataAbove': 0xE4C0, 'fermataBelow': 0xE4C1, 'breathMarkComma': 0xE4CE,
    'restWhole': 0xE4E3, 'restHalf': 0xE4E4, 'restQuarter': 0xE4E5, 'rest8th': 0xE4E6,
    'rest16th': 0xE4E7, 'rest32nd': 0xE4E8, 'rest64th': 0xE4E9, 'rest128th': 0xE4EA,
    'repeat1Bar': 0xE500,
    'dynamicPP': 0xE52B, 'dynamicMP': 0xE52C, 'dynamicMF': 0xE52D, 'dynamicFF': 0xE52F,
    'dynamicPiano': 0xE520, 'dynamicForte': 0xE522, 'dynamicPPP': 0xE52A, 'dynamicFFF': 0xE530,
    'dynamicSforzato': 0xE539,
    **{f'tuplet{i}': 0xE880 + i for i in range(10)},
    'metNoteWhole': 0xECA2, 'metNoteHalfUp': 0xECA3, 'metNoteQuarterUp': 0xECA5,
    'metNote8thUp': 0xECA7, 'metNote16thUp': 0xECA9,
    'metNote32ndUp': 0xECAB, 'metAugmentationDot': 0xECB7,
}


class PathPen(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.out = []

    @staticmethod
    def n(v):
        return str(int(round(v)))

    def _moveTo(self, p):
        self.out.append('M' + ' '.join(map(self.n, p)))

    def _lineTo(self, p):
        self.out.append('L' + ' '.join(map(self.n, p)))

    def _curveToOne(self, a, b, c):
        self.out.append('C' + ' '.join(map(self.n, (*a, *b, *c))))

    def _closePath(self):
        self.out.append('Z')

    def _endPath(self):
        pass


def build_glyphs(src, style):
    otf, metafile, credit = QUELLEN[style]
    font = TTFont(os.path.join(src, otf))
    cmap, gs, hmtx, k = font.getBestCmap(), font.getGlyphSet(), font['hmtx'], 1000 / font['head'].unitsPerEm
    meta = json.load(open(os.path.join(src, metafile)))
    anchors = meta.get('glyphsWithAnchors', {})
    out = {}
    for name, cp in GLYPHS.items():
        gname = cmap[cp]
        pen, box = PathPen(gs), BoundsPen(gs)
        gs[gname].draw(pen)
        gs[gname].draw(box)
        x0, y0, x1, y1 = box.bounds
        rec = {'w': round(max(hmtx[gname][0], x1) * k), 'b': [round(v * k) for v in (x0, y0, x1, y1)], 'd': ''.join(pen.out)}
        an = anchors.get(name) or {}
        keep = {a: [round(v * 250) for v in an[a]] for a in ('stemUpSE', 'stemDownNW', 'stemUpNW', 'stemDownSW') if a in an}
        if keep:
            rec['a'] = keep
        out[name] = rec
    os.makedirs(f'{ROOT}/js/engrave/zeichen', exist_ok=True)
    lines = ',\n'.join(f'  {n}: {json.dumps(v, separators=(",", ":"))}' for n, v in out.items())
    with open(f'{ROOT}/js/engrave/zeichen/{style}.js', 'w') as f:
        f.write('// Erzeugt von tools/build-assets.py. Nicht von Hand ändern.\n'
                f'// Umrisse der Notenzeichen aus der Schrift {credit},\n'
                '// SIL Open Font License 1.1 (siehe lizenzen/).\n'
                '// Einheit: 250 = ein Zwischenraum im Notensystem; y zeigt nach oben.\n'
                '// w = Breite, b = Rahmen [x0, y0, x1, y1], d = Umriss, a = Ansatzpunkte für den Hals.\n'
                'export default {\n' + lines + '\n};\n')
    print('Notenzeichen', style, len(out), os.path.getsize(f'{ROOT}/js/engrave/zeichen/{style}.js') // 1024, 'KB')


LATIN = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x1E9E] +
         [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2032, 0x2033,
          0x2039, 0x203A, 0x20AC, 0x2116, 0x2122, 0x2212, 0x00D7, 0x2190, 0x2192, 0x266D, 0x266E, 0x266F])


def to_truetype(font):
    """Wandelt CFF-Umrisse in TrueType-Umrisse um, weil der PDF-Export nur solche einbettet."""
    if 'glyf' in font:
        return
    order, gs, upm = font.getGlyphOrder(), font.getGlyphSet(), font['head'].unitsPerEm
    glyphs = {}
    for n in order:
        pen = TTGlyphPen(gs)
        gs[n].draw(Cu2QuPen(pen, upm / 1000, reverse_direction=True))
        glyphs[n] = pen.glyph()
    font['loca'] = newTable('loca')
    font['glyf'] = glyf = newTable('glyf')
    glyf.glyphOrder, glyf.glyphs = order, glyphs
    del font['CFF ']
    glyf.compile(font)
    maxp = font['maxp']
    maxp.tableVersion = 0x00010000
    for k in ('maxTwilightPoints', 'maxStorage', 'maxFunctionDefs', 'maxInstructionDefs', 'maxStackElements', 'maxSizeOfInstructions', 'maxComponentElements'):
        setattr(maxp, k, 0)
    maxp.maxZones = 1
    font['post'].formatType = 2.0
    font['post'].extraNames, font['post'].mapping = [], {}
    font.sfntVersion = '\x00\x01\x00\x00'


def thinner(font, d):
    """Nimmt den Strichen einer Schrift ringsum d Tausendstel weg, damit sie zur dünnen Feder der Skizze passt."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from shapely.geometry import MultiPolygon, Polygon
    from shapely.ops import unary_union
    gs, k = font.getGlyphSet(), font['head'].unitsPerEm / 1000

    def rings(name):
        rec, out, cur = DecomposingRecordingPen(gs), [], []
        gs[name].draw(rec)
        for op, a in rec.value:
            if op == 'moveTo':
                cur = [a[0]]
            elif op == 'lineTo':
                cur.append(a[0])
            elif op == 'qCurveTo':
                pts = list(a)
                if pts[-1] is None:  # Umriss ohne Punkt auf der Kurve
                    pts = pts[:-1]
                    cur = [((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)]
                    pts.append(cur[0])
                for i in range(len(pts) - 1):
                    p0, c = cur[-1], pts[i]
                    p1 = pts[i + 1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                    cur += [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * p1[1]) for t in (.25, .5, .75, 1)]
            elif op in ('closePath', 'endPath') and len(cur) > 2:
                out.append(cur)
        return out
    area = lambda r: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) / 2
    done = {}
    for name in font.getGlyphOrder():
        rs = rings(name)
        if not rs:
            continue
        shape = unary_union([Polygon(r).buffer(0) for r in rs if area(r) < 0])
        for r in rs:
            if area(r) > 0:
                shape = shape.difference(Polygon(r).buffer(0))
        slim = shape.buffer(-d * k).simplify(0.9 * k)
        done[name] = [slim] if isinstance(slim, Polygon) else list(getattr(slim, 'geoms', [])) if isinstance(slim, MultiPolygon) else []
    for name, polys in done.items():
        pen = TTGlyphPen(None)
        for poly in polys:
            if poly.is_empty or poly.area < 30 * k * k:
                continue
            for ring, sign in [(poly.exterior, -1), *((h, 1) for h in poly.interiors)]:
                pts = [(round(x), round(y)) for x, y in list(ring.coords)[:-1]]
                if area(pts) * sign < 0:
                    pts.reverse()
                pen.moveTo(pts[0])
                for q in pts[1:]:
                    pen.lineTo(q)
                pen.closePath()
        font['glyf'][name] = pen.glyph()


def sub(src, dst, flavor, family, slim=0):
    font = TTFont(src, recalcTimestamp=False)
    to_truetype(font)
    if slim:
        thinner(font, slim)
    opt = subset.Options()
    opt.hinting = False
    opt.layout_features = ['kern', 'liga', 'lnum', 'tnum', 'mark', 'mkmk', 'ccmp', 'locl']
    opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    opt.notdef_outline = True
    s = subset.Subsetter(opt)
    s.populate(unicodes=LATIN)
    s.subset(font)
    for rec in font['name'].names:  # veränderte Fassung, eigener Name (OFL)
        if rec.nameID in (1, 3, 4, 6, 16):
            rec.string = family.replace(' ', '') if rec.nameID == 6 else family
    font.flavor = flavor
    font.save(dst)


def build_fonts(src, only=None):
    faces = {
        'serif': ('oldstd/package/400Regular/OldStandardTT_400Regular.ttf', 'OldStandard-Regular'),
        'serifItalic': ('oldstd/package/400Regular_Italic/OldStandardTT_400Regular_Italic.ttf', 'OldStandard-Italic'),
        'serifBold': ('oldstd/package/700Bold/OldStandardTT_700Bold.ttf', 'OldStandard-Bold'),
        'sans': ('fira/package/400Regular/FiraSans_400Regular.ttf', 'FiraSans-Regular'),
        'sansMedium': ('fira/package/500Medium/FiraSans_500Medium.ttf', 'FiraSans-Medium'),
        'sansSemi': ('fira/package/600SemiBold/FiraSans_600SemiBold.ttf', 'FiraSans-SemiBold'),
        'jazz': ('vf/musejazztext/package/musejazztext.otf', 'NB-Jazz'),
        'hand': ('hand/reenie-beanie/package/400Regular/ReenieBeanie_400Regular.ttf', 'NB-Hand'),
    }
    data = {}
    for key, (path, name) in faces.items():
        if only and key not in only:
            continue
        ttf = f'{ROOT}/assets/fonts/{name}.ttf'
        slim = 8 if key == 'hand' else 0
        sub(f'{src}/{path}', ttf, None, name, slim)
        sub(f'{src}/{path}', ttf.replace('.ttf', '.woff2'), 'woff2', name, slim)
        f = TTFont(ttf)
        upm, cmap, hmtx = f['head'].unitsPerEm, f.getBestCmap(), f['hmtx']
        gs, box = f.getGlyphSet(), BoundsPen(f.getGlyphSet())
        gs[cmap[ord('H')]].draw(box)
        data[key] = {
            'file': name, 'cap': round(box.bounds[3] / upm, 3),
            'w': {chr(c): round(hmtx[g][0] * 1000 / upm) for c, g in sorted(cmap.items())},
        }
        missing = [c for c in 'ÄÖÜäöüßéèàçñ„“–’' if ord(c) not in cmap]
        print(name, os.path.getsize(ttf) // 1024, 'KB ttf,', os.path.getsize(ttf.replace('.ttf', '.woff2')) // 1024, 'KB woff2', 'fehlt: ' + ''.join(missing) if missing else '')
    if only:
        return
    with open(f'{ROOT}/js/engrave/fontdata.js', 'w') as f:
        f.write('// Erzeugt von tools/build-assets.py. Nicht von Hand ändern.\n'
                '// Breiten in Tausendstel der Schriftgröße; cap = Versalhöhe.\n'
                'export const FONTS = {\n' +
                ',\n'.join(f'  {k}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in data.items()) + '\n};\n')


def build_piano(src):
    names = []
    for octv in range(1, 8):
        for n in ('C', 'D#', 'F#', 'A'):
            midi = 12 * (octv + 1) + {'C': 0, 'D#': 3, 'F#': 6, 'A': 9}[n]
            if not 33 <= midi <= 99:
                continue
            names.append((n, octv, midi))
    for n, octv, midi in names:
        dur = 7.0 if midi < 48 else 6.0 if midi < 60 else 5.0 if midi < 72 else 3.6 if midi < 84 else 2.4
        out = f'{ROOT}/assets/piano/{midi}.mp3'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{src}/{n}{octv}v8.mp3', '-t', str(dur),
                        '-af', f'afade=t=out:st={dur - 1.2}:d=1.2:curve=qsin', '-ac', '2', '-ar', '44100',  # stereo: in Mono löschen sich die beiden Mikrofone aus
                        '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '96k', out], check=True, stdin=subprocess.DEVNULL)
    total = sum(os.path.getsize(f'{ROOT}/assets/piano/{f}') for f in os.listdir(f'{ROOT}/assets/piano'))
    print('Klavier:', len(names), 'Töne,', total // 1024, 'KB')


if __name__ == '__main__':
    quellen = sys.argv[1]
    for stil in QUELLEN:
        build_glyphs(quellen, stil)
    build_fonts(quellen)
    if '--ohne-klavier' not in sys.argv:
        build_piano(f'{quellen}/piano/package/audio')
