"""Fetch individual CC0 files from Poly Haven's public asset API and verify checksums."""
import hashlib, subprocess, json, pathlib
def get(url):
    return subprocess.check_output(['curl','--max-time','240','--retry','2','-fsSL','-A','AmherstDrive-Personal/1.0',url])
for name,kind,res,fmt in [('leafy_grass','Diffuse','1k','jpg'),('clean_asphalt','Diffuse','1k','jpg'),('qwantani_sunset_puresky','hdri','2k','hdr')]:
    record=json.loads(get('https://api.polyhaven.com/files/'+name))[kind][res][fmt]
    filename=pathlib.Path('Unity/Assets/Resources')/(name+'.'+fmt)
    print(filename,record['size'],flush=True)
    buf=get(record['url'])
    assert len(buf)==record['size'] and hashlib.md5(buf).hexdigest()==record['md5']
    filename.write_bytes(buf)
