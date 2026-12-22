"""Restore the forest albedo maps. Check the reviewed files by digest."""
from pathlib import Path
import hashlib,subprocess
for name,file,digest in (
    ('forest_leaves_02','forest_leaves_02_diffuse_1k.jpg','13e9bfac07cb72ca143e153cc2f589a8'),
    ('forest_ground_04','forest_ground_04_diff_1k.jpg','6ad9df4d731a238299806f739a26af83'),
):
    dest=Path('Unity/Assets/Resources')/(name+'.jpg')
    url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'+name+'/'+file
    data=dest.read_bytes() if dest.exists() else subprocess.check_output([
        'curl','-fsSL','--retry','2','--max-time','90','-A','AmherstDrive-Personal/1.0',url])
    if hashlib.md5(data).hexdigest()!=digest:
        raise ValueError('Review file and checksum for '+name)
    if not dest.exists():dest.write_bytes(data)
    print('Verified',dest)
