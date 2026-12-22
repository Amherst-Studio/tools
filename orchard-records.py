"""Select measured outdoor structures and planting from the Amherst 2009 landbase.
Use the same projected frame and archive digest as the street and apron survey.
"""
from amherst_2009 import Path, read, s, np
import json

bounds=(565,-990,763,-1169)
# Deck to adjoining structure, west to east. The freestanding deck is by
# the garden shed. The porch house has a separate fitted gallery and rails.
links={6016:(4582,586.6,[7733]),6023:(4594,609.9,[7744,8931]),
       6014:(4576,616.1,[7727]),6022:(4593,651.4,[7743]),
       6010:(4572,662,[7725]),6021:(4592,687.9,[7742]),
       6009:(4571,705.4,[]),6015:(4579,742.5,[7732]),6025:(7032,None,[])}
land={}
for layer in ['STRUCTURES','WALL','INFRA','TREE','FENCE']:
    rows={}
    for i,t,p in read(layer,bounds):
        if layer=='FENCE' and i not in (2189,3386,3798,3799): continue
        vertices=s.get_coordinates(p).round(4).tolist()
        if vertices[0]==vertices[-1] and len(vertices)>1: vertices.pop()
        rows[i]=[t,vertices]
    land[layer]=rows
def rings(i):
    return s.Polygon(land['STRUCTURES'][i][1])
for i,(parent,x,stairs) in links.items():
    assert land['STRUCTURES'][i][0]=='DECK' and rings(i).distance(rings(parent))<.34
    for k in stairs:
        assert land['STRUCTURES'][k][0]=='STAIR' and rings(k).distance(rings(i))<.46
# Use classified returns around each mapped trunk to distinguish lawn
# trees from power poles and calculate a robust height over local ground.
root=json.loads(Path('src/loop-roofs.json').read_bytes())
cloud=np.load(Path('.cache/roof-scan')/root['project']/'orchard.npy',mmap_mode='r')
x,z=cloud[:,0],cloud[:,1]
mask=(x>560)&(x<770)&(z>-1175)&(z<-980)
x,z,y,c,_=cloud[mask].T
evidence={}
for i,(t,[(u,v)]) in land['TREE'].items():
    r=(x-u)**2+(z-v)**2
    bark=y[(c==1)&(r<2.2**2)]
    ground=y[(c==2)&(r<3**2)]
    if len(bark)<16 or len(ground)<6:continue
    evidence[i]=[round(float(np.percentile(bark,94)-np.median(ground)),2),len(bark),len(ground)]
land.update(crowns=evidence,project=root['project'])
land.update(links=links,source='TOA09_ 8ac63f8b93674729b2c7c0a3bb53ac39',frame='east/south metres')
Path('src/orchard-records.json').write_text(json.dumps(land,separators=(',',':'))+'\n')
print({k:len(v) for k,v in land.items() if isinstance(v,dict)})
