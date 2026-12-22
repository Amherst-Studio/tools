"""Bake a georeferenced bare-earth height field for the native game.
Run from project root with NumPy and tifffile. See CREDITS.md for source.
"""
from pathlib import Path
from urllib.parse import urlencode
from concurrent.futures import ThreadPoolExecutor
import subprocess
import numpy as np
import tifffile

server = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
cache = Path('.cache/bare-earth')
cache.mkdir(parents=True, exist_ok=True)
width, height = 1375, 1300
step = 6
grid = np.zeros((height * 3, width * 4), np.float32)
def lon(i):
    return (-10800 + (i - .5) * step) / 82350 - 72.515

def lat(j):
    return 42.39 - (-9300 + (j - .5) * step) / 111090

def get_tile(ij):
    i,j=ij
    left,top=i*width,j*height
    bounds=(lon(left),lat(top+height),lon(left+width),lat(top))
    url = server+'?'+urlencode(dict(bbox=','.join(f'{v:.12f}' for v in bounds),bboxSR=4326,imageSR=4326,
        size=f'{width},{height}',pixelType='F32',format='tiff',interpolation='RSP_BilinearInterpolation',
        adjustAspectRatio='false',renderingRule='{"rasterFunction":"None"}',f='image'))
    dest=cache/f'{i}-{j}.tif'
    if not dest.exists():
        tmp=dest.with_suffix('.part')
        subprocess.run(['curl','--max-time','120','--retry','2','--retry-all-errors','-fsSL',url,'-o',str(tmp)],check=True)
        if tmp.read_bytes()[:2] not in [b'II',b'MM']:
            raise RuntimeError(str(tmp)+' is not a GeoTIFF')
        tmp.replace(dest)
    with tifffile.TiffFile(dest) as f:
        a=f.asarray()
        meta=f.geotiff_metadata
        assert meta['GeographicTypeGeoKey']==4326
        assert np.allclose(meta['ModelTiepoint'][3:5],[bounds[0],bounds[3]],atol=1e-8,rtol=0)
        assert np.allclose(meta['ModelPixelScale'][:2],[step/82350,step/111090],atol=1e-9,rtol=0)
    print(i,j,a.shape,a.min(),a.max(),flush=True)
    assert a.shape==(height,width) and np.isfinite(a).all() and a.min()>-60 and a.max()<900
    grid[top:top+height,left:left+width]=a

with ThreadPoolExecutor(2) as pool:
    list(pool.map(get_tile, [(i,j) for i in [1,2,3,0] for j in range(3)]))
# One signed unit is 5 cm. Raw values are elevations, without a vertical multiplier.
packed=np.rint(grid*20).astype('<i2')
packed.tofile('native/data/survey.bin')
print(packed.shape,packed.nbytes,flush=True)
