#!/usr/bin/env python3
"""Erzeugt die Bestandteile, die Notenblatt aus freien Quellen übernimmt.

Aufruf:  python3 tools/build-assets.py <bravura-redist> <old-standard-dir> <fira-dir> <piano-mp3-dir>

  js/engrave/glyphs.js     Umrisse und Maße der Notenzeichen (aus Bravura, SIL OFL 1.1)
  js/engrave/fontdata.js   Zeichenbreiten der Textschriften, damit der Satz ohne Browser rechnen kann
  assets/fonts/*           Lateinische Teilmengen von Old Standard und Fira Sans (SIL OFL 1.1)
  assets/piano/*.mp3       Gekürzte Aufnahmen des Salamander Grand Piano (CC BY 3.0, Alexander Holm)
"""
import json, os, subprocess, sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

GLYPHS = {
    'brace': 0xE000, 'repeatDot': 0xE044, 'segno': 0xE047, 'coda': 0xE048,
    'gClef': 0xE050, 'gClef8vb': 0xE052, 'cClef': 0xE05C, 'fClef': 0xE062, 'fClef8vb': 0xE064,
    **{f'timeSig{i}': 0xE080 + i for i in range(10)},
    'timeSigCommon': 0xE08A, 'timeSigCutCommon': 0xE08B, 'timeSigPlus': 0xE08C,
    'noteheadWhole': 0xE0A2, 'noteheadHalf': 0xE0A3, 'noteheadBlack': 0xE0A4,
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
    'metNote32ndUp': 0xECAB, 'metNote64thUp': 0xECAD, 'metAugmentationDot': 0xECB7,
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


def build_glyphs(redist):
    font = TTFont(os.path.join(redist, 'otf', 'Bravura.otf'))
    cmap, gs, hmtx = font.getBestCmap(), font.getGlyphSet(), font['hmtx']
    meta = json.load(open(os.path.join(redist, 'Bravura.json')))
    out = {}
    for name, cp in GLYPHS.items():
        gname = cmap[cp]
        pen = PathPen(gs)
        gs[gname].draw(pen)
        bb = meta['glyphBBoxes'].get(name)
        assert bb, name
        rec = {'w': hmtx[gname][0], 'b': [round(v * 250) for v in (*bb['bBoxSW'], *bb['bBoxNE'])], 'd': ''.join(pen.out)}
        an = meta['glyphsWithAnchors'].get(name) or {}
        keep = {k: [round(v * 250) for v in an[k]] for k in ('stemUpSE', 'stemDownNW', 'stemUpNW', 'stemDownSW') if k in an}
        if keep:
            rec['a'] = keep
        out[name] = rec
    lines = ',\n'.join(f'  {k}: {json.dumps(v, separators=(",", ":"))}' for k, v in out.items())
    with open(os.path.join(ROOT, 'js/engrave/glyphs.js'), 'w') as f:
        f.write('// Erzeugt von tools/build-assets.py. Nicht von Hand ändern.\n'
                '// Umrisse der Notenzeichen aus der Schrift Bravura, © Steinberg Media Technologies GmbH,\n'
                '// SIL Open Font License 1.1 (siehe lizenzen/OFL-Bravura.txt).\n'
                '// Einheit: 250 = ein Zwischenraum im Notensystem; y zeigt nach oben.\n'
                '// w = Breite, b = Rahmen [x0, y0, x1, y1], d = Umriss, a = Ansatzpunkte für den Hals.\n'
                'export const GLYPHS = {\n' + lines + '\n};\n')
    print('glyphs.js', len(out), 'Zeichen')


LATIN = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x1E9E] +
         [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2032, 0x2033,
          0x2039, 0x203A, 0x20AC, 0x2116, 0x2122, 0x2212, 0x00D7, 0x2190, 0x2192, 0x266D, 0x266E, 0x266F])


def sub(src, dst, flavor=None, hint=False):
    font = TTFont(src)
    opt = subset.Options()
    opt.flavor = flavor
    opt.hinting = hint
    opt.layout_features = ['kern', 'liga', 'lnum', 'tnum', 'mark', 'mkmk', 'ccmp', 'locl']
    opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    opt.notdef_outline = True
    s = subset.Subsetter(opt)
    s.populate(unicodes=LATIN)
    s.subset(font)
    font.flavor = flavor
    font.save(dst)
    return font


def build_fonts(old, fira):
    faces = {
        'serif': (f'{old}/400Regular/OldStandardTT_400Regular.ttf', 'OldStandard-Regular'),
        'serifItalic': (f'{old}/400Regular_Italic/OldStandardTT_400Regular_Italic.ttf', 'OldStandard-Italic'),
        'serifBold': (f'{old}/700Bold/OldStandardTT_700Bold.ttf', 'OldStandard-Bold'),
        'sans': (f'{fira}/400Regular/FiraSans_400Regular.ttf', 'FiraSans-Regular'),
        'sansMedium': (f'{fira}/500Medium/FiraSans_500Medium.ttf', 'FiraSans-Medium'),
        'sansSemi': (f'{fira}/600SemiBold/FiraSans_600SemiBold.ttf', 'FiraSans-SemiBold'),
    }
    data = {}
    for key, (src, name) in faces.items():
        ttf = f'{ROOT}/assets/fonts/{name}.ttf'
        sub(src, ttf)
        sub(src, f'{ROOT}/assets/fonts/{name}.woff2', 'woff2')
        f = TTFont(ttf)
        upm, cmap, hmtx = f['head'].unitsPerEm, f.getBestCmap(), f['hmtx']
        os2 = f['OS/2']
        data[key] = {
            'file': name, 'cap': round(getattr(os2, 'sCapHeight', 0.7 * upm) / upm, 3),
            'asc': round(f['hhea'].ascent / upm, 3), 'desc': round(f['hhea'].descent / upm, 3),
            'w': {chr(c): round(hmtx[g][0] * 1000 / upm) for c, g in sorted(cmap.items())},
        }
        print(name, os.path.getsize(ttf) // 1024, 'KB ttf,', os.path.getsize(ttf.replace('.ttf', '.woff2')) // 1024, 'KB woff2')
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
                        '-af', f'afade=t=out:st={dur - 1.2}:d=1.2:curve=qsin', '-ac', '1', '-ar', '44100',
                        '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '64k', out], check=True)
    total = sum(os.path.getsize(f'{ROOT}/assets/piano/{f}') for f in os.listdir(f'{ROOT}/assets/piano'))
    print('Klavier:', len(names), 'Töne,', total // 1024, 'KB')


if __name__ == '__main__':
    redist, old, fira, piano = sys.argv[1:5]
    build_glyphs(redist)
    build_fonts(old, fira)
    build_piano(piano)
