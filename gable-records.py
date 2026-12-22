"""Retrieve footprint features near the selected corridors. No parcels."""
import json, subprocess, collections
from pathlib import Path
from urllib.parse import urlencode
folder=Path('.cache/roof-scan/structures')
folder.mkdir(exist_ok=True,parents=True)
endpoint='https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0/query'
bounds={'pine':(-1330,-2910,842,-2120),'east':(-330,-1590,240,990),'school':(212,-60,810,1010)}
district={'northwest':(-1410,-3270,-180,-1960),'northeast':(-200,-3270,1140,-1960),
          'neighborhood':(-1410,-1980,1140,-730),'wildwood':(-1410,-750,1140,160),
          'college':(-1410,140,1140,1045)}
def features(block):
    x,z,X,Z=bounds[block] if block in bounds else district[block]
    path=folder/('gables-'+block+'.geojson')
    window=','.join(str(a) for a in [x/82350-72.515,42.39-Z/111090,X/82350-72.515,42.39-z/111090])
    args=dict(f='geojson',geometry=window,inSR=4326,geometryType='esriGeometryEnvelope',spatialRel='esriSpatialRelIntersects',
              where="AREA_SQ_FT >= 360 AND SOURCEDATA NOT LIKE '%GOOGLE%'",
              outFields='STRUCT_ID,SOURCE,SOURCETYPE,SOURCEDATE,SOURCEDATA,AREA_SQ_FT',outSR=4326,returnGeometry='true')
    url=endpoint+'?'+urlencode(args)
    def load(q):
        data=json.loads(subprocess.check_output(['curl','--max-time','50','--retry','2','-fsSL',q]))
        if 'error' in data or not data.get('features'):raise ValueError(data.get('error','empty response'))
        return data
    if not path.exists():
        page=load(url+'&orderByFields=STRUCT_ID')
        rows=[]
        while True:
            rows+=page['features']
            if not (page.get('exceededTransferLimit') or page.get('properties',{}).get('exceededTransferLimit')):break
            assert len(rows)<5000
            page=load(url+'&orderByFields=STRUCT_ID&resultOffset='+str(len(rows)))
        assert len({r['properties']['STRUCT_ID'] for r in rows})==len(rows)
        path.write_text(json.dumps(dict(type='FeatureCollection',features=rows),separators=(',',':')))
    return url,json.loads(path.read_text())['features']
if __name__=='__main__':
    for name in bounds:
        _,rows=features(name)
        print(name,len(rows),collections.Counter(r['properties']['SOURCEDATA'] for r in rows),flush=True)
