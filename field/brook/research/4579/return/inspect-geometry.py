from pathlib import Path
import runpy
DIR=Path(__file__).resolve().parent
D=runpy.run_path(str(DIR.parent/'site.py'))
globals().update({k:v for k,v in D.items() if not k.startswith('_')})
old=(pcs[:2738,:,[0,2]]-origin)@turn(parcel['previousBearing'])
def spans(w,ur,vr,yr):
 for p,(l,r) in zip((old[:,:,0],old[:,:,1],alt[:2738]),(ur,vr,yr)):
  w=w[(p[w].min(1)<r)&(p[w].max(1)>l)]
 return w
def runs2(w):
 for seg in np.split(w,np.where((np.diff(w)!=1)|(np.diff(slots[w])!=0))[0]+1):
  z=old[seg].reshape(-1,2)
  print(f'{seg[0]}:{seg[-1]+1}',np.round(np.r_[z.min(0),z.max(0),alt[seg].min(),alt[seg].max(),slots[seg[0]]],3))
if __name__=='__main__':
 w=spans(np.arange(2738),[-3.4,-2.15],[3.4,6.54],[-4,4]);runs2(w)
