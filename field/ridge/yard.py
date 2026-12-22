"""Project only the pre-Ridgeline landcover envelope. Do not use to
construct the visible house, walking surfaces, signs, cars or contacts."""
from pathlib import Path
import json
base=Path('.source-versions/hearth-release-01/src')
home=json.loads((base/'neighborhood-roofs.json').read_bytes())['homes'][63]
site=json.loads((base/'valley-lots.json').read_bytes())['63']
assert home['record']==site['record']=='116928_906223' and site['id']==989 and site['walk']['source']==2047
print(json.dumps(dict(record=home['record'],x=home['x'],z=home['z'],yaw=home['yaw'],near=home['near'],parts=[row[:4]for row in home['parts']],driveRing=site['ring'],walkRing=site['walk']['ring']),separators=(',',':')))
