"""Read-only town extract, east/south metres, generated from the project root."""
import json
import sys
import numpy as np
import shapely as sh

sys.path.insert(0, "scripts")
from amherst_2009 import read

frames={
    "10089":dict(origin=[612.865,1066.403],u=[.9918,.1277],v=[-.1277,.9918],reference=90.38),
    "10114":dict(origin=[616.503,1041.754],u=[.9943,.1066],v=[-.1066,.9943],reference=91.80)}
wanted={
    "STRUCTURES":{10089,10114,14162,14148},
    "DRIVEWAY":{2913,2928},
    "SWALK":{6313,6315,6360},
    "WALL":{4012},
    "FENCE":{5209}}
features={}
for layer,numbers in wanted.items():
    for fid,kind,geometry in read(layer,(590,1085,650,1028)):
        if fid not in numbers:
            continue
        owner="10114" if fid in (10114,2928,6360) else "10089"
        frame=frames[owner]
        basis=np.array([frame["u"],frame["v"]])
        xz=sh.get_coordinates(geometry)
        uv=(xz-frame["origin"])@np.linalg.inv(basis)
        features[str(fid)]=dict(owner=owner,layer=layer,kind=kind,
            xz=xz.round(4).tolist(),uv=uv.round(4).tolist())
if len(features)!=sum(map(len,wanted.values())):
    raise ValueError("Review town layers")
print(json.dumps(dict(frames=frames,features=features),separators=(',',':')))
