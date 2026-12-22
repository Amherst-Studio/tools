"""Restore these CC0 files from the Poly Haven public API. No web requests in game."""
from pathlib import Path
import subprocess, hashlib, json
def get(url):
    return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','90','-A','AmherstDrive-Personal/1.0',url])
def fetch(name,sky=False):
    dest=Path('Unity/Assets/Resources')/(name+('.hdr' if sky else '.jpg'))
    files=json.loads(get('https://api.polyhaven.com/files/'+name))
    item=files['hdri']['2k']['hdr'] if sky else files['Diffuse']['1k']['jpg']
    raw=dest.read_bytes() if dest.exists() else get(item['url'])
    if hashlib.md5(raw).hexdigest()!=item['md5']:raise ValueError(name+' checksum failure')
    if not dest.exists(): dest.write_bytes(raw)
    print(name,len(raw),item['md5'],flush=True)
for sky in ['kloofendal_48d_partly_cloudy_puresky','kloofendal_overcast_puresky']:
    fetch(sky,True)
for wall in ['red_bricks_04','red_sandstone_wall','roof_slates_03']:
    fetch(wall)
