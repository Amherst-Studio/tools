"""Structure geometry only, no parcel or resident information."""
from urllib.parse import urlencode
from pathlib import Path
import json,subprocess,collections,sys
north="--north" in sys.argv
layer='https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0'
query=layer+'/query?'+urlencode(dict(
    f='geojson',geometry='-72.5195,42.4037,-72.5120,42.4155' if north else '-72.5158,42.3970,-72.5033,42.4062',inSR=4326,
    geometryType='esriGeometryEnvelope',spatialRel='esriSpatialRelIntersects',
    where="AREA_SQ_FT >= 410 AND SOURCEDATA NOT LIKE '%GOOGLE%'",
    outFields='STRUCT_ID,SOURCE,SOURCETYPE,SOURCEDATE,SOURCEDATA,AREA_SQ_FT',outSR=4326,returnGeometry='true'))
cache=Path('.cache/roof-scan/structures')
cache.mkdir(exist_ok=True,parents=True)
file=cache/('north-road.geojson' if north else 'orchard-north.geojson')
if not file.exists():
    raw=subprocess.check_output(['curl','--max-time','40','--retry','2','-fsSL',query])
    loaded=json.loads(raw)
    assert loaded.get('features') and not loaded.get('properties',{}).get('exceededTransferLimit') and not loaded.get('exceededTransferLimit'),str(loaded.get('error','incomplete'))
    file.write_bytes(raw)
rows=json.loads(file.read_bytes())['features']
if __name__=='__main__':print(len(rows),collections.Counter(r['properties']['SOURCEDATA'] for r in rows))
