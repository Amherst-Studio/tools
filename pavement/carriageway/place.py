"""Move stand-alone furniture only. Preserve all traffic control sites and vehicle logic."""
from fixtures import *
fixed=Path('fixed')
index=read(m/'index.bin')
@lru_cache(16)
def tile(key):
 o,n,u=index[key]
 with open(m/'world.bin','rb')as f:
  f.seek(o);head,t=decode(f.read(n),u)
 return np.frombuffer(head[-288**2*4:],'u1').reshape(288,288,4),json.loads(head[4:-288**2*4]),t
def site(q):
 x,y=np.floor(q/144).astype(int)
 field,meta,t=tile(f'{x},{y}')
 i,j=np.floor(q*2).astype(int)%288
 r,g0,b,a=map(int,field[j,i])
 if any(6<=id<24 and math.hypot(u-q[0],v-q[1])<1.05 for id,u,_,v,*_ in meta[0]):return
 for u,v,width,depth,angle,ring,*_ in meta[1]:
  if math.hypot(u-q[0],v-q[1])>.5*math.hypot(width,depth)+2:continue
  if ring and len(ring)>=6:
   if poly(np.array(ring).reshape(-1,2)).distance(poly([q,q+[.001,0],q+[0,.001]]))<.35:return
  elif np.all(abs((q-[u,v])@np.array([[math.cos(angle),-math.sin(angle)],[math.sin(angle),math.cos(angle)]]))<np.array([width,depth])*.5+.3):return
 p=t[0][:,:,[0,2]]
 sel=np.flatnonzero(np.isin(t[1,:,0,0],[-6,-7,-19,-28,-32])&((p.min(1)<=q)&(p.max(1)>=q)).all(1))
 for k in sel:
  if poly(p[k]).distance(poly([q,q+[.001,0],q+[0,.001]]))<.002:return 'walk'
 if g0>max(r,b) and g0>=100:return 'verge'
def target(p,r,others):
 # Project onto each exposed edge of the setback envelope, including corners.
 cover=merge(ribbon(j,-r) for j in nearby(p,p,8) if R[j] not in omit)
 options=[]
 for rings in cover.rings():
  for ring in rings:
   a=ring[:-1];v=np.diff(ring,axis=0)
   f=np.clip(((p-a)*v).sum(1)/np.maximum(1e-14,(v*v).sum(1)),0,1)
   for u,d,t in zip(a,v,f):
    if np.linalg.norm(p-u-d*t)>6:continue
    for s in [t,*np.linspace(0,1,2+int(np.linalg.norm(d)*12))]:
     q=u+s*d
     if np.linalg.norm(p-q)<=6:options.append(q)
 for q in sorted(options,key=lambda q:np.linalg.norm(q-p)):
  if np.min(np.linalg.norm(others-q,axis=1))<1.25 or edge(q,2)[0]<r-.003:continue
  k=site(q)
  if k:return q,k
 return None,'drop'
def plan():
 allitems=list(gather());others=[i[1] for i in allitems]
 changes=collections.defaultdict(list);posts0=[];rows=[];signals=[]
 for index0,(kind,p,key,i,n,ln,r) in enumerate(allitems):
  hit=inside(p)
  if not hit:continue
  d,road=hit
  if kind=='signal':
   signals.append([i,*p,d,roads[road][0]]);continue
  others[index0]=p+100
  q,where=target(p,r,np.array(others))
  if q is not None:others[index0]=q
  if n:changes[key].append((i,n,p,q))
  else:
   assert kind=='signs'
   posts0.append((i,q))
  src=f'world.bin mesh {key} / streetscape.mjs:{ln}' if n else f'Assets/Resources/RoadRules.json / RoadFurniture.cs:{ln}'
  rows.append([kind,src,i,n,*p,road,roads[road][0],d,where,*(['','','',''] if q is None else [*q,np.linalg.norm(p-q),edge(q,2)[0]])])
 for path,fields,vals in [('props','kind source first_record triangles x y road_id road depth_m action new_x new_y move_m setback_m',rows),('signals','bar x y depth_m road',signals)]:
  with open(path+'.csv','w',newline='')as f:
   w0=csv.writer(f);w0.writerow(fields.split());w0.writerows(vals)
 print('Checked',collections.Counter(row[0] for row in allitems),'changed',len(rows),flush=True)
 return changes,posts0
def sign_update(changes):
 import copy
 data=copy.deepcopy(rules)
 removed=0
 for i,q in reversed(changes):
  assert i<data['streetSurvey']['baseCount']
  if q is None:
   data['signs'].pop(i);removed+=1
  else:data['signs'][i][:2]=np.round(q,4).tolist()
 data['streetSurvey']['baseCount']-=removed
 data['stats']['namePosts']-=removed
 # Keep all unedited JSON tokens (including JS number formatting) verbatim.
 text=(g/'Resources/RoadRules.json').read_text(encoding='utf8')
 def splice(text,key,value):
  start=text.index('"'+key+'":')+len(key)+3
  old,end=json.JSONDecoder().raw_decode(text,start)
  return text[:start]+json.dumps(value,ensure_ascii=False,separators=(',',':'))+text[end:]
 text=splice(text,'signs',data['signs'])
 for k,u in [('stats','namePosts'),('streetSurvey','baseCount')]:text=splice(text,u,data[k][u])
 assert json.loads(text)==data
 (fixed/'RoadRules.json').write_bytes(text.encode('utf8'))
 return data
def update_night(plan):
 # NightLamps is a separate, older lens survey. Only touch an existing
 # matching light, or a lens we have already placed on a previous bake.
 lines=(g/'Resources/NightLamps.txt').read_bytes().splitlines(keepends=True)
 for key,items in plan.items():
  for i,n,p,q in items:
   if n not in (108,328):continue
   t=tile(key)[2][0,i:i+n].astype(float)
   head=(t[-12:] if n==108 else t[180:200]).mean((0,1))
   if q is not None:
    dst=head+shift(p,q)
   for j,b in enumerate(lines):
    if not b or b.startswith(b'#'):continue
    k,x,y,z=map(float,b.split(b','))
    if k!=(2 if n==108 else 0):continue
    if q is not None and np.linalg.norm(dst-[x,y,z])<.02:break
    if np.linalg.norm(head-[x,y,z])<2 and abs(head[1]-y)<.2:
     lines[j]=b'' if q is None else (str(int(k))+','+','.join('%.2f'%v for v in dst)).encode()+b[len(b.rstrip()):]
     break
 (fixed/'NightLamps.txt').write_bytes(b''.join(lines))
def shift(p,q):
 h=height(np.array([p,q]),False)
 return np.array([q[0]-p[0],h[1]-h[0],q[1]-p[1]])
def apply():
 changes,signs=plan()
 data=sign_update(signs);update_night(changes)
 # Use the already verified walk-only output. Match by original base
 # coordinates and verify the entire model before moving its vertices.
 out={};records={}
 with open(fixed/'next.bin','wb')as f:
  for key,b,size in tiles(fixed):
   if key in changes:
    head,t=decode(b,size);original=tile(key)[2]
    u=t.copy()
    records[key]=[]
    for old,n,p,q in changes[key]:
     i,=[i for _,base,_,i,num,*_ in furniture(key,t) if n==num and np.linalg.norm(base-p)<.001]
     assert np.array_equal(original[:,old:old+n],t[:,i:i+n])
     if q is not None:u[0,i:i+n]+=shift(p,q)
     records[key].append([int(i),n,None if q is None else shift(p,q).tolist()])
    deleted=np.ones(t.shape[1],bool)
    for i,n,v in records[key]:
     if v is None:deleted[i:i+n]=False
    raw=head+u[:,deleted].tobytes()
    b=zlib.compress(raw,3);size=len(raw)
   out[key]=[f.tell(),len(b),size];f.write(b)
 (fixed/'next.bin').replace(fixed/'world-props.bin')
 (fixed/'index-props.bin').write_text(json.dumps(out,separators=(',',':')))
 edits=read(Path('edits.json'))
 checked=kept=0
 with open(fixed/'world-props.bin','rb') as f:
  for (key,b,u),(k,old,size) in zip(tiles(fixed),tiles(),strict=True):
   off,n,z=out[key];assert off==f.tell() and key==k
   new=f.read(n)
   if key not in records:
    assert new==b and z==u
    if key not in edits:assert old==new and size==z;checked+=1
    continue
   h,t=decode(b,u);a,v=decode(new,z)
   assert h==a==decode(old,size)[0]
   mask=np.ones(t.shape[1],bool);expected=t.copy()
   for i,l,d in records[key]:
    if d is None:mask[i:i+l]=False
    else:expected[0,i:i+l]+=np.array(d)
   assert expected[:,mask].tobytes()==v.tobytes()
   kept+=t.shape[1]-sum(l for i,l,d in records[key])
 (fixed/'world-props.bin').replace(fixed/'world.bin')
 (fixed/'index-props.bin').replace(fixed/'index.bin')
 Path('prop-edits.json').write_text(json.dumps(records))
 assert not [row for row in gather(fixed) if row[2]!='RoadRules.json' and inside(row[1])]
 assert not [row for row in posts(read(fixed/'RoadRules.json')) if row[0]!='signal' and inside(row[1])]
 print(checked,'unchanged compressed packets;',len(records),'prop packets,',kept,'other triangles intact. No remaining fixture conflicts.')
