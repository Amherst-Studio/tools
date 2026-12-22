"""Compare rendered roof coverage with a public record omitted from the bake.
Cache only geometry and source metadata. No postal, owner or contact data.
"""
import json,struct,subprocess,sys
from pathlib import Path
from urllib.parse import urlencode
import numpy as np
from shapely import Polygon,union_all
from shapely.geometry import shape
from shapely.affinity import affine_transform
cache=Path('.cache/roof-scan/structures')
cache.mkdir(exist_ok=True,parents=True)
layer='https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0'
query=layer+'/query?'+urlencode(dict(
    f='geojson',geometry='-72.5153,42.3794,-72.5088,42.3889',inSR=4326,
    geometryType='esriGeometryEnvelope',spatialRel='esriSpatialRelIntersects',
    where="AREA_SQ_FT >= 10000 AND SOURCEDATA NOT LIKE '%GOOGLE%'",
    outFields='STRUCT_ID,SOURCE,SOURCETYPE,SOURCEDATE,SOURCEDATA,AREA_SQ_FT',outSR=4326,returnGeometry='true'))
file=cache/'large-school-area.geojson'
if not file.exists():
    raw=subprocess.check_output(['curl','--max-time','36','--retry','2','-fsSL',query])
    loaded=json.loads(raw)
    assert loaded.get('features') and not loaded.get('properties',{}).get('exceededTransferLimit'),str(loaded.get('error','incomplete'))
    file.write_bytes(raw)
rows=json.loads(file.read_bytes())['features']
district=[]
for row in rows:
    properties=row['properties']
    assert 'GOOGLE' not in properties['SOURCEDATA'].upper()
    roof=affine_transform(shape(row['geometry']),[82350,0,0,-111090,72.515*82350,42.39*111090])
    district.append((roof.buffer(0),properties))
def read_mesh(f):
    n=struct.unpack_from('<I',f.read(4))[0]
    return np.frombuffer(f.read(n),dtype='<f4',count=n//8).reshape(-1,3,3)
with open('Unity/Assets/Resources/Places.bytes','rb') as f:
    wild_mesh=read_mesh(f)
    meshes=[read_mesh(f),read_mesh(f)]
wild='--wildwood' in sys.argv
if wild:
    # Match the folded roof material, omitting the equipment in the rear yard.
    with open('Unity/Assets/Resources/Places.bytes','rb') as f:
        n=struct.unpack_from('<I',f.read(4))[0]
        f.seek(n//2,1)
        palette=np.frombuffer(f.read(n//2),dtype='<f4').reshape(-1,3,3)
    roof=(np.array([198,196,187])/255+.055)**2.4/1.055**2.4
    meshes=[wild_mesh[np.max(np.abs(palette-roof),axis=(1,2))<1.e-5]]
report=[]
shapes=[]
for name,mesh in zip(['wildwood'] if wild else ['middle','high'],meshes):
    # Project broad upward roof faces. Omit strips, small equipment, the
    # pavement and the undersides of box solids.
    a,b,c=mesh.astype('f8').transpose(1,0,2)
    area=np.cross(b-a,c-a)[:,1]/2
    large=(area>(.0001 if wild else 5))&(a[:,1]>-1)&(b[:,1]>-1)&(c[:,1]>-1)
    game=union_all([Polygon(t[:,[0,2]]) for t in mesh[large]],grid_size=.01)
    overlap=[(p,info) for p,info in district if p.intersection(game).area>p.area*.35]
    assert overlap, name+' school has no matching structure in supplied data'
    reference=union_all([p for p,info in overlap])
    shared=game.intersection(reference).area
    paired={'school':name,'source_records':[info for p,info in overlap],
            'model_m2':round(game.area,1),'mapped_m2':round(reference.area,1),
            'intersection_m2':round(shared,1),'union_m2':round(game.union(reference).area,1),
            'intersection_over_union':round(shared/game.union(reference).area,4),
            'center_difference_m':round(reference.centroid.distance(game.centroid),2)}
    report.append(paired)
    shapes.append((reference,game))
    print(paired)
out=Path('output/wild-measure' if wild else 'output/school-study')
out.mkdir(exist_ok=True,parents=True)
(out/'outlines.json').write_text(json.dumps({'source':layer,'query':query,'results':report},indent=2)+'\n')

# Regional school plans share the same scale. Display each in its original heading.
def paths(p):
    if p.is_empty:return ''
    if p.geom_type=='Polygon':
        def ring(v):return 'M'+'L'.join(f'{x:.2f},{z:.2f}' for x,z in v.coords)+'Z'
        return ''.join(ring(r) for r in [p.exterior,*p.interiors])
    return ''.join(paths(g) for g in getattr(p,'geoms',[]))
parts=['''<svg xmlns="http://www.w3.org/2000/svg" width="1480" height="950" viewBox="0 0 1480 950">
<title>Amherst regional schools. Game roofs compared with MassGIS.</title>
<desc>Both plots face north and use the same scale. Teal indicates shared roof area, gold appears only in the game and coral only in the historical records.</desc>
<rect width="1480" height="950" fill="#102124"/>
<g font-family="-apple-system, Helvetica, sans-serif" fill="#f8f5ea">
<text x="55" y="52" font-size="17" letter-spacing="4" font-weight="700" fill="#ffcb83">THE LONG WAY HOME    /    AMHERST, MA</text>
<text x="53" y="110" font-family="Georgia,serif" font-size="47">The school roofs from above</text>
<text x="55" y="151" fill="#bed3cd" font-size="19">The overlap measures the area shared by both outlines divided by their combined area.</text>
<g font-size="19" fill="#e9efe9">
<rect x="55" y="183" width="18" height="18" fill="#56bba8"/><text x="84" y="199">Shared area</text>
<rect x="235" y="183" width="18" height="18" fill="#ffc259"/><text x="263" y="199">Game only</text>
<rect x="414" y="183" width="18" height="18" fill="#ff7968"/><text x="443" y="199">MassGIS only</text>
<path d="M1245 183v13h115v-13" fill="none" stroke="#bbd2cd" stroke-width="2"/>
<text x="1178" y="199">50 m</text>
<text x="1390" y="199">N ↑</text></g>''']
for i,(reference,game) in enumerate(shapes):
    title='Wildwood Elementary' if wild else ['Regional Middle School','Regional High School'][i]
    l,t,r,b=game.union(reference).bounds
    x=55+i*698
    scale=3.52 if wild else 2.3
    left=x+336-(l+r)*scale/2
    top=544-(t+b)*scale/2
    parts.append(f'''<rect x="{x}" y="234" width="671" height="603" rx="16" fill="#1b3235"/>
<text x="{x+26}" y="279" font-size="26" font-weight="700">{title}</text>
<text x="{x+644}" y="279" text-anchor="end" fill="#a5ecd7" font-size="22">{100*report[i]['intersection_over_union']:.1f}% overlap</text>
<g transform="translate({left:.3f} {top:.3f}) scale({scale})" fill-rule="evenodd" stroke-linejoin="round">''')
    for area,color in [(game.intersection(reference),'#56bba8'),(game.difference(reference),'#ffc259'),(reference.difference(game),'#ff7968')]:
        parts.append(f'<path d="{paths(area.simplify(.028))}" fill="{color}"/>')
    parts.append(f'''</g><text x="{x+26}" y="810" fill="#bed3cd" font-size="18">Game {game.area:,.0f} m²   ·   MassGIS {reference.area:,.0f} m²   ·   Shared {game.intersection(reference).area:,.0f} m²</text>''')
parts.append('''<text x="55" y="884" font-size="18">MassGIS, Commonwealth of Massachusetts, Building Structures (2-D), 2011 imagery. Game shapes use the detailed Unity meshes.</text>
<text x="55" y="917" font-size="17" fill="#bed3cd">The plans omit small roof features. Differences may reflect building changes, image alignment or modeling errors. © OpenStreetMap contributors</text></g></svg>''')
markup=''.join(parts)
if wild:
    markup=(markup.replace('1480','780',2).replace('Amherst regional schools','Wildwood Elementary')
        .replace('Both plots face north and use the same scale.','The plan faces north.')
        .replace('The school roofs from above','Wildwood from above')
        .replace('The overlap measures the area shared by both outlines divided by their combined area.','Roof area shared by both outlines divided by their combined area.')
        .replace('M1245 183v13h115v-13','M593 183v13h88v-13')
        .replace('x="1178" y="199"','x="612" y="178"').replace('x="1390"','x="698"').replace('>50 m<','>25 m<')
        .replace('MassGIS, Commonwealth of Massachusetts, Building Structures (2-D), 2011 imagery. Game shapes use the detailed Unity meshes.', 'MassGIS, Commonwealth of Massachusetts, Building Structures (2-D), 2011.')
        .replace('The plans omit small roof features. Differences may reflect building changes, image alignment or modeling errors. © OpenStreetMap contributors','Unity roof mesh projected in place. Map data © OpenStreetMap contributors.'))
(out/'roof-comparison.svg').write_text(markup)
