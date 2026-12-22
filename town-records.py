"""Retain only public geometry and road attributes from the town GIS portal."""
import json,subprocess,collections
from pathlib import Path
from urllib.parse import urlencode
from concurrent.futures import ThreadPoolExecutor
source='https://services.arcgis.com/fvEtUQQPvELjRlqy/ArcGIS/rest/services/'
records={'widths':('Amherst_PCI_2022',0,'FID,streetname,width_ft,pci,num_lanes'),
         'seats':('TrashCanAndBenchInventory',2,'OBJECTID,Type,Status'),
         'bins':('TrashCanAndBenchInventory',0,'OBJECTID,Type,Status'),
         'recycling':('TrashCanAndBenchInventory',1,'OBJECTID,Status'),
         'parking':('AmherstCenterParking',1,'OBJECTID,Category,HC,LotId,Label_angle'),
         'walks':('SidewalkPlowing',0,'OBJECTID')}
def retrieve(key):
    service,layer,fields=records[key]
    path=Path('.cache/town')/(key+'-official.geojson')
    path.parent.mkdir(parents=True,exist_ok=True)
    url=f'{source}{service}/FeatureServer/{layer}/query?'+urlencode(dict(where='1=1',outFields=fields,outSR=4326,f='geojson'))
    raw=path.read_bytes() if path.exists() else subprocess.check_output(['curl','--retry','2','--max-time','40','-fsSL',url])
    doc=json.loads(raw)
    if not doc.get('features') or doc.get('properties',{}).get('exceededTransferLimit') or doc.get('exceededTransferLimit'):
        raise ValueError((key,doc.get('error',{}).get('message','incomplete')))
    if not path.exists():path.write_bytes(raw)
    rows=doc['features']
    def pt(q):
        return [round((q[0]+72.515)*82350,2),round((42.39-q[1])*111090,2)]
    data=[]
    for row in rows:
        properties=row['properties']
        coords=row['geometry']['coordinates']
        if row['geometry']['type']=='Point':
            data.append([properties['OBJECTID'],*pt(coords),*[properties[k] for k in fields.split(',')[1:]]])
        elif row['geometry']['type']=='LineString':
            data.append([*[properties[k] for k in fields.split(',')],sum((pt(q) for q in coords),[])])
        else:raise ValueError('Unexpected '+key)
    print(key,len(data))
    return sorted(data,key=lambda a:a[0])
if __name__=='__main__':
    with ThreadPoolExecutor(4) as pool:layers=dict(zip(records,pool.map(retrieve,records)))
    layers['source']='Town of Amherst GIS, provided as is. See CREDITS.md.'
    Path('src/town-records.json').write_text(json.dumps(layers,separators=(',',':')))
