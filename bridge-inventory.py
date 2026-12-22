"""Refresh the local 2025 FHWA records for mapped grade-separated roads."""
from pathlib import Path
from json import load,dumps
from urllib.parse import urlencode
from urllib.request import urlopen
import sys
layer='https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Bridge_Inventory/FeatureServer/0'
ids={9226081:'N190190V2',29028941:'N1906510B',29028956:'N1906510A',29029016:'N1906410D',29029019:'N1906410C',
 29029075:'N19062106',29029080:'N19062107',29029161:'N19060BM4',29029165:'N19060BM5',29029192:'N19059BM3',
 29029201:'N19059BM2',29080668:'H1102612U',33761143:'H0101513A',33761252:'H0101713B',96189670:'N190560YY',
 96189791:'N190560YX',102808174:'N19061105',102808180:'N19061104',175366719:'W330190UA',175366725:'H110300U7',
 244567571:'H210400YT',244567572:'H210400YU',285904313:'W3301712X',292333780:'H1102813D',293902410:'H1102313C',
 301707836:'E05024B2A',301707839:'E05024B2B'}
fields='STRUCTURE_NUMBER_008 FACILITY_CARRIED_007 FEATURES_DESC_006A MAIN_UNIT_SPANS_045 STRUCTURE_LEN_MT_049 ROADWAY_WIDTH_MT_051 DECK_WIDTH_MT_052 VERT_CLR_UND_054B LEFT_CURB_MT_050A RIGHT_CURB_MT_050B DEGREES_SKEW_034 STRUCTURE_KIND_043A STRUCTURE_TYPE_043B YEAR_OF_IMP_097'.split()
query=urlencode(dict(geometry='-72.65,42.26,-72.38,42.46',geometryType='esriGeometryEnvelope',inSR=4326,outSR=4326,spatialRel='esriSpatialRelIntersects',where='1=1',outFields=','.join(fields),f='geojson'))
with (open(sys.argv[1]) if len(sys.argv)>1 else urlopen(layer+'/query?'+query,timeout=30)) as f:
 rows={g['properties'][fields[0]].strip()[:9]:g for g in load(f)['features']}
result={}
for way,number in ids.items():
 row=rows[number]; record=row['properties']
 obj={k:(record[v].strip() if isinstance(record[v],str) else record[v]) for k,v in zip('number carries crosses spans length carriageway width clearance left right skew material kind year'.split(),fields)}
 assert int(obj['year'])==2025 and obj['clearance']>2 and obj['width']>obj['carriageway'] and len(ids)==27,obj
 obj['point']=row['geometry']['coordinates'][:2]
 result[way]=obj
assert set(ids)<=set(load(open('src/bridges.json'))['ways'])
Path('src/road-bridges.json').write_text(dumps(dict(source=layer,units='m',records=result),indent=1)+'\n')
