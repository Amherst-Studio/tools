"""Small subset of Barlow SemiBold outlines for the original raised signs.
Font source and SIL OFL license are in the game credits. No raster signage.
"""
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from shapely import Polygon,constrained_delaunay_triangles,orient_polygons
font=TTFont('Unity/Assets/Resources/barlow600.ttf')
glyphs=font.getGlyphSet()
class Pen(BasePen):
    def __init__(self):
        super().__init__(glyphs)
        self.poly=Polygon()
    def _moveTo(self,p):self.path=[p]
    def _lineTo(self,p):self.path.append(p)
    def _qCurveToOne(self,mid,end):
        start=self.path[-1]
        for t in (.25,.5,.75,1):
            self.path.append(tuple(round(a*(1-t)**2+2*t*(1-t)*b+t*t*c) for a,b,c in zip(start,mid,end)))
    def _closePath(self):
        self.poly=self.poly.symmetric_difference(Polygon(self.path).buffer(0))
shapes={}
for ch in sorted(set('WILDWOOD AMHERST REGIONAL HIGH SCHOOL PELHAM LEVERETT SHUTESBURY DISTRICT OFFICES MIDDLE SCHOOL HAMPSHIRE MALL JCPenney DICK\'S SPORTING GOODS PETSMART TARGET CINEMARK TRADER JOE\'S')):
    p=Pen()
    glyph=glyphs[font.getBestCmap()[ord(ch)]]
    glyph.draw(p)
    tris=[]
    for face in constrained_delaunay_triangles(p.poly.simplify(3)).geoms:
        tris.append([round(t) for pair in list(orient_polygons(face).exterior.coords)[:3] for t in pair])
    shapes[ch]=[glyph.width,tris]
Path('src/school-letters.json').write_text(json.dumps({'cap':font['OS/2'].sCapHeight,'glyphs':shapes},separators=(',',':'))+'\n')
