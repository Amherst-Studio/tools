"""Check that extending the 2016 survey did not change older samples."""
from pathlib import Path
import numpy as np
import json, sys, zlib

def load(path):
    folder=Path(path)
    index=json.loads((folder/'cover.json').read_text())
    raw=(folder/'cover.bin').read_bytes()
    def sample(key):
        i,n=index[key]
        a=np.frombuffer(zlib.decompress(raw[i:i+n]),dtype='u1')
        assert a.size==144*144
        return a
    return index,sample

old,source=load(sys.argv[1])
new,extended=load('native/data')
assert old.keys()<=new.keys()
kept=covered=0
for k in new:
    pixels=extended(k)
    covered+=np.count_nonzero(pixels)
    if k in old:
        prior=source(k)
        assert not np.any((prior>0)&(prior!=pixels)),k
        kept+=np.count_nonzero(prior)
print('Tiles',len(old),'to',len(new))
print('Old measurements retained',kept,'new observations',covered-kept,'missing',218*150*144*144-covered)
assert kept>400000000 and covered>675000000
