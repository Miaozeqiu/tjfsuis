"""Build the lettering for the Xuefu gate and main entrance. Requires fontTools.
Inputs: ofl/mashanzheng/MaShanZheng-Regular.ttf and
ofl/librecaslontext/LibreCaslonText[wght].ttf from github.com/google/fonts.
License files are in public/game/real. No font files are fetched at runtime.
"""
import json
from pathlib import Path
from sys import argv
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


class Outline(BasePen):
    def __init__(self, glyphs, scale):
        super().__init__(glyphs)
        self.scale = scale
        self.parts = []

    def emit(self, operation, *points):
        self.parts.append(operation)
        self.parts.extend(str(round(c * self.scale)) for p in points for c in p)

    def _moveTo(self, pt):
        self.emit('m', pt)

    def _lineTo(self, pt):
        self.emit('l', pt)

    def _qCurveToOne(self, control, point):
        self.emit('q', point, control)

    def _curveToOne(self, c1, c2, point):
        self.emit('b', point, c1, c2)


def subset(path, text):
    font = TTFont(path)
    glyphs = font.getGlyphSet(location={'wght': 560} if 'fvar' in font else None)
    scale = 1024 / font['head'].unitsPerEm
    for c in sorted(set(text)):
        glyph = glyphs[font.getBestCmap()[ord(c)]]
        pen = Outline(glyphs, scale)
        glyph.draw(pen)
        width = round(glyph.width * scale)
        yield c, dict(o=' '.join(pen.parts), ha=width, x_min=0, x_max=width)


cn = dict(subset(argv[1], '天津外国语大学滨海校区外事学院'))
en = dict(subset(argv[2], 'Tianjin Foreign Studies University Binhai School of Foreign Affairs'))
data = dict(glyphs={**cn, **en}, familyName='Gate inscription', ascender=1024,
            descender=-256, underlinePosition=-120, underlineThickness=50,
            boundingBox=dict(xMin=-64, xMax=1120, yMin=-256, yMax=1024),
            resolution=1024, original_font_information={
                'Chinese': 'Ma Shan Zheng, SIL OFL 1.1',
                'Latin': 'Libre Caslon Text, SIL OFL 1.1',
            })
out = Path(__file__).resolve().parents[1] / 'src/real3d/gateType.json'
out.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
