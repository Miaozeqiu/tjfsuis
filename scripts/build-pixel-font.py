"""Subset Ark Pixel for the campus UI. Requires fonttools[woff].

Pass ark-pixel-12px-proportional-zh_hans.ttf.woff2 from
https://github.com/TakWolf/ark-pixel-font/releases/tag/2026.11.10
The WOFF2 and OFL ship with the site. No download is required at build time.
"""
from hashlib import sha256
from pathlib import Path
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
if sha256(source.read_bytes()).hexdigest() != 'a66965d980c26e4c66a374a8ad445b305f35ba744b0e7b39ee1f8a6b67249fa1':
    raise SystemExit('Expected Ark Pixel 12px proportional Simplified Chinese 2026.11.10')

campus = root / 'src/campus'
files = [root / 'src/pages/PixelWalkPage.vue', *campus.glob('**/*.vue'),
         *(campus / name for name in ('maps.ts', 'binhaiLayout.ts', 'directions.ts', 'views.ts'))]
characters = set('·＋−，。！、（）↑↓←→×…↗')
for path in files:
    characters.update(re.findall(r'[\u3400-\u9fff]', path.read_text(encoding='utf-8')))
font = TTFont(source, recalcTimestamp=False)
subset_font = subset.Subsetter()
subset_font.populate(unicodes=set(range(32, 127)) | set(map(ord, characters)))
subset_font.subset(font)
names = font['name']
for key, value in {
    1: 'Campus Pixel SC', 2: 'Regular', 3: '2026.11.10;CampusPixelSC-Regular',
    4: 'Campus Pixel SC', 6: 'CampusPixelSC-Regular',
    10: 'UI subset of Ark Pixel 12px proportional by TakWolf',
    13: (root / 'public/game/fonts/CampusPixel-OFL.txt').read_text(encoding='utf-8'),
}.items():
    names.removeNames(nameID=key)
    names.setName(value, key, 3, 1, 0x409)
font.flavor = 'woff2'
font.save(campus / 'pixel/walk-pixel.woff2')
