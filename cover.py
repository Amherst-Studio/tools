"""Project NOAA 2016 C-CAP classes into the game's 1 m grid.
Run at project root with uv run --with numpy --with rasterio scripts/cover.py.
"""
from pathlib import Path
from contextlib import ExitStack
import subprocess, zlib, json, hashlib
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import Affine

cache=Path('.cache/landcover')
cache.mkdir(exist_ok=True,parents=True)
# Hampshire goes first so every original nonzero location remains unchanged.
# These four orthorectified county rasters are from the same statewide edition.
sources={
    'hampshire':'decb1153fbf36eca88408e337117aa9d1b7f6f7076ca1b54a6ba200ce1b6314d',
    'franklin':'f5274e59f1e0e065dd9f85e8194d72649b5c5a069b430dc44b19527b28da8ede',
    'worcester':'3ab6ff353d4ec34e96d9a41f41c8fd8d13d1ce73364e641a45868184a3ce4673',
    'hampden':'57a9e4584261eb4c6676f4e51f55d47a21f61bb5e576bded98f53a7d71c7c412',
}
def verified(county):
    path=cache/(county+'.tif')
    url=f'https://chs.coast.noaa.gov/htdata/raster1/landcover/bulkdownload/hires/ma/ma_{county}_2016_ccap_hires_land_cover_20190225.tif'
    if not path.exists():
        part=path.with_suffix('.partial')
        subprocess.run(['curl','-fsSL','--retry','2','-C','-',url,'-o',str(part)],check=True)
    else:
        part=path
    with part.open('rb') as data:
        digest=hashlib.file_digest(data,'sha256')
    if digest.hexdigest()!=sources[county]:
        raise ValueError(f'Unexpected {county} land cover. Check NOAA edition, metadata and source hash.')
    if part!=path:part.rename(path)
    return path

def main():
    index={}
    counts=np.zeros(256,dtype=np.uint64)
    contribution={name:0 for name in sources}
    dest=Path('native/data')
    dest.mkdir(parents=True,exist_ok=True)
    with ExitStack() as stack:
        rasters={name:stack.enter_context(rasterio.open(verified(name))) for name in sources}
        for f in rasters.values():
            assert f.count==1 and f.dtypes[0]=='uint8' and f.nodata==0 and f.crs.to_epsg()==5070
        out=stack.enter_context((dest/'cover.bin').open('wb'))
        strip=np.zeros((1440,218*144),dtype='uint8')
        page=np.zeros_like(strip)
        for j in range(-59,91,10):
            t=Affine(1/82350,0,-72.515-72*144/82350,0,-1/111090,42.39-j*144/111090)
            strip.fill(0)
            for name,f in rasters.items():
                if name!='hampshire' and not (strip==0).any():break
                page.fill(0)
                reproject(source=rasterio.band(f,1),destination=page,dst_transform=t,dst_crs='EPSG:4326',
                          src_nodata=0,dst_nodata=0,resampling=Resampling.nearest,num_threads=3)
                take=(strip==0)&(page!=0)
                contribution[name]+=int(np.count_nonzero(take))
                np.copyto(strip,page,where=take)
            for k in range(10):
                for i in range(-72,146):
                    tile=strip[k*144:(k+1)*144,(i+72)*144:(i+73)*144]
                    if not tile.any():continue
                    data=zlib.compress(tile.tobytes(),3)
                    index[f'{i},{j+k}']=[out.tell(),len(data)]
                    out.write(data)
            vals,freq=np.unique(strip,return_counts=True)
            counts[vals]+=freq.astype('uint64')
            print(j,len(index),out.tell(),contribution,flush=True)
    assert all(k in index for k in ('4,-8','1,1','-2,-20','-19,24','17,-28','110,-40'))
    (dest/'cover.json').write_text(json.dumps(index,separators=(',',':')))
    print('Unobserved area in square metres',counts[0])
    print('Class totals',[(k,int(v)) for k,v in enumerate(counts) if v])

if __name__=='__main__':main()
