from network import *
def array(name,file):
 s=(Path(__file__).resolve().parents[2]/(file+'.mjs')).read_text(encoding='utf-8-sig').split('export const '+name+'=')[1].split('\n]')[0]+']'
 return json.loads(s)
def protects():
 # Survey road holes at actual overlaps, checked on the map. No blocks, ponds or parking lots.
 # Old Triangle alignment is superseded by the surveyed rotary and its five refuges below.
 for k,q in surveyholes():
  # Full-width lane stripes intersect 79, 244 and 273. 172 has paint
  # at its narrow return. Keep their safe cores outside the road, but
  # none is a blanket exemption for overlap with the actual lanes.
  if k in {'3.77','3.181'}:
   assert q.area<2400
   # Require a genuine divider between lanes. 2009 holes 3.256-259 lie across
   # the present University/Fearing roundabout lane axes and fail this test.
   assert all(not (q & ribbon(j,min(H[j])-.05)).area for j in nearby(q.bounds[:2],q.bounds[2:]) if roads[R[j]][1]>0)
   yield k,q
 for i,ring in enumerate(array('islands','triangle-plan')):
  yield 'Triangle '+str(i),poly((np.array(ring)-560)/11+[-354.35,937.5]).buffer(.025)
 a=np.arange(88)*2*np.pi/88
 yield 'Triangle truck apron',poly(np.stack([np.cos(a),np.sin(a)],1)*9.72+np.array([9,5])/11+[-354.35,937.5]).buffer(.005)
 for name in ['high','middle']:
  x,y,a=read(w/'school-survey.json')[name]['origin']
  c,s=np.cos(a),np.sin(a)
  yield name+' school divider',poly(np.array(array(name+'Divider','school-drives'))@[[c,s],[-s,c]]+[x,y]).buffer(.10)
protected=dict(protects())
bounds=np.array([q.bounds for q in protected.values()])
def localislands(lo,hi):
 return [g for g,(x,y,u,v) in zip(protected.values(),bounds) if x<=hi[0] and y<=hi[1] and u>=lo[0] and v>=lo[1]]
@lru_cache(None)
def pavement(j,inset=.4):
 g=ribbon(j,inset)
 for q in localislands(lower[j]-.1,upper[j]+.1):g=g-q
 return g
def carriageway(i):
 # Unnamed type-zero service drives enter parking, lots and private aprons.
 # Keep through roads such as the named Regional High School Drive.
 return i not in omit and (roads[i][1]>0 or bool(roads[i][0]))
