"""Regenerate the optional cartoon fonts with fonttools[woff].

Menu: python3 scripts/build-campus-font.py SmileySans-Oblique.ttf
Map and signs: python3 scripts/build-campus-font.py SmileySans-Oblique.ttf MaShanZheng-Regular.ttf
Sources: github.com/atelier-anchor/smiley-sans/releases/tag/v2.0.1
         github.com/google/fonts/tree/main/ofl/mashanzheng
The WOFF2 files are checked in. Vite needs no Python tools or network.
"""

from hashlib import sha256
from math import hypot
from pathlib import Path
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

root = Path(__file__).resolve().parents[1]
campus = root / 'src/binhai3d'
source = Path(sys.argv[1])
if sha256(source.read_bytes()).hexdigest() != 'b447d7e781f08bc95c4c9f23ba71ed2b8ebb639aa7184485c71c4ca5afcd25c4':
    raise SystemExit('Expected SmileySans-Oblique.ttf from v2.0.1')


def extract(path, letters, hinting=True):
    font = TTFont(path, recalcTimestamp=False)
    cmap = font.getBestCmap()
    missing = sorted(c for c in letters if ord(c) not in cmap)
    if missing:
        print('System fallback:', ''.join(missing))
    subset_font = subset.Subsetter(options=subset.Options(hinting=hinting))
    subset_font.populate(unicodes=set(map(ord, letters)))
    subset_font.subset(font)
    return font


def save(font, family, version, description, license_path, filename):
    # Keep the credits and license with every renamed subset.
    names = font['name']
    postscript = family.replace(' ', '') + '-Regular'
    for index, value in {
        1: family, 2: 'Regular', 3: version + ';' + postscript, 4: family, 6: postscript,
        10: description, 13: (root / 'public/game' / license_path).read_text(encoding='utf-8'),
    }.items():
        names.removeNames(nameID=index)
        names.setName(value, index, 3, 1, 0x409)
    font.flavor = 'woff2'
    font.save(campus / filename)


def round_tips(glyph):
    """Soften exposed straight-line corners, leaving all counters and curves open."""
    coords, flags, ends = GlyphCoordinates(), bytearray(), []
    start = 0
    for end in glyph.endPtsOfContours:
        points = glyph.coordinates[start:end + 1]
        on_curve = glyph.flags[start:end + 1]
        start = end + 1
        for i, (x, y) in enumerate(points):
            j = (i + 1) % len(points)
            if all(on_curve[k] & 1 for k in (i - 1, i, j)):
                a, b = points[i - 1]
                c, d = points[j]
                u, v, l, m = a - x, b - y, c - x, d - y
                if u * m > v * l:
                    # Quadratic fillet, never consuming an entire short edge.
                    p = min(.42, 40 / hypot(u, v))
                    q = min(.42, 40 / hypot(l, m))
                    coords.extend([(x + p * u, y + p * v), (x, y), (x + q * l, y + q * m)])
                    flags.extend([1, 0, 1])
                    continue
            coords.append((x, y))
            flags.append(on_curve[i])
        ends.append(len(coords) - 1)
    coords.toInt()
    glyph.coordinates, glyph.flags, glyph.endPtsOfContours = coords, flags, ends


def map_lettering(font):
    # The source uses different slants for Latin and Chinese. Straighten around
    # the optical middle. A 0.94em advance leaves room for outlines at 14px.
    glyphs = font['glyf']
    digits = {font.getBestCmap()[ord(c)] for c in '0123456789'}
    for name in font.getGlyphOrder():
        glyph = glyphs[name]
        width, _ = font['hmtx'][name]
        if not glyph.numberOfContours:
            continue
        lean = .105 if width >= 760 else .14
        advance = 552 if name in digits else round(width * 1.175)
        glyph.coordinates.translate((-width / 2, -410))
        glyph.coordinates.transform(((1.175, 0), (-1.175 * lean, 1)))
        glyph.coordinates.translate((advance / 2, 410))
        round_tips(glyph)
        glyph.recalcBounds(glyphs)
        font['hmtx'][name] = (advance, glyph.xMin)
    font['OS/2'].fsSelection = 64
    font['head'].macStyle = 0
    font['post'].italicAngle = 0
    font['hhea'].caretSlopeRise, font['hhea'].caretSlopeRun = 1, 0


def chinese(text):
    return set(re.findall(r'[\u3400-\u9fff]', text))


letters = set('·＋Ⅱ') | set(map(chr, range(32, 127)))
license_file = 'fonts/CampusDisplay-OFL.txt'
if len(sys.argv) == 2:
    # Menu and companion names use the original slanted display face.
    texts = [
        'TourMenu.vue', 'TourModes.vue', 'CampusMap.vue', '../campus/SceneSwitch.vue', '../pages/Binhai3D.vue',
        'tour.ts', 'routes.ts', '../machang3d/layout.ts', 'plush.ts', 'companions.ts',
    ]
    for path in texts:
        letters.update(chinese((campus / path).read_text(encoding='utf-8')))
    save(extract(source, letters), 'Campus Display SC', '2.0.1',
         'UI subset of Smiley Sans v2.0.1 by atelierAnchor.', license_file, 'campus-display.woff2')
    sys.exit()

brush = Path(sys.argv[2])
if sha256(brush.read_bytes()).hexdigest() != '6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb':
    raise SystemExit('Expected MaShanZheng-Regular.ttf')

# Wayfinding shares one face across the plan, the overview and painted
# signs. Include shop and road names from the underlying campus data.
city = campus.parent / 'machang3d'
shared = campus.parent / 'campus'
paths = [
    *campus.glob('*.ts'), *city.glob('*.ts'), campus / 'CampusMap.vue', campus / 'PlanBase.vue',
    city / 'CityPlan.vue', shared / 'binhaiPlan.ts', shared / 'services.ts',
]
for path in paths:
    letters.update(chinese(path.read_text(encoding='utf-8')))
for street in re.findall(r"road\(\s*'([^']+)'", (shared / 'maps.ts').read_text(encoding='utf-8')):
    letters.update(chinese(street))
letters.discard('語')  # Japanese on the multilingual facade uses its original font.
atlas = extract(source, letters | set('前往，。…↗↖←↑→↓É'), hinting=False)
map_lettering(atlas)
save(atlas, 'Campus Atlas SC', '1.0',
     'Upright, softened map lettering derived from Smiley Sans v2.0.1 by atelierAnchor.',
     license_file, 'campus-atlas.woff2')

inscription = set('天津外国语大学滨海外事学院图书馆校史德业竞进中外求索北疆博物区体育国际交流中心逸夫教学楼')
save(extract(brush, inscription), 'Campus Inscription SC', '1.0',
     'Campus inscriptions from Ma Shan Zheng by The Ma Shan Zheng Project Authors.',
     'real/mashanzheng-OFL.txt', 'campus-inscription.woff2')
