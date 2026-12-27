"""Reject open islands, orphan walks, paint shoulders and stripe conflicts on readback."""
from stripe3 import *
from verify3 import *
import shutil,flat5
def groups(events):
 result=[]
 bykind=defaultdict(list)
 for kind,pt,*_ in events:bykind[kind].append(pt)
 for kind,pts in sorted(bykind.items()):
  parent=list(range(len(pts)));grid0=defaultdict(list)
  def find(i):
   while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
   return i
  for i,p in enumerate(pts):
   x,y=np.floor(p/5).astype(int)
   for u in range(x-1,x+2):
    for v in range(y-1,y+2):
     for j in grid0[u,v]:
      if math.dist(p,pts[j])<=5:parent[find(j)]=find(i)
   grid0[x,y].append(i)
  grouped=defaultdict(list)
  for i,p in enumerate(pts):grouped[find(i)].append(p)
  for cluster in grouped.values():
   p=np.mean(cluster,0)
   js=nearby(p,p,12)
   if len(js):
    def distance(j):
     return np.linalg.norm(p-A[j]-np.clip((p-A[j])@U[j],0,L[j])*U[j])
    road=R[min(js,key=distance)]
    name=roads[road][0] or '#'+str(road)
   else:name=''
   result.append((kind,round(p[0],3),round(p[1],3),name,len(cluster)))
 return sorted(result)
def record_places(events,filename):
 rows=groups(events)
 with open(filename,'w',encoding='utf8',newline='')as f:
  cw=csv.writer(f);cw.writerow(['number','kind','x_m','y_m','road','witnesses'])
  for i,row in enumerate(rows):cw.writerow([i+1,*row])
 print(filename,dict(Counter(r[0]for r in rows)),flush=True)
 return rows
def check(src):
 args=panels(src)
 mesh=list(checkworld(args))
 paint=list(scan3(src));special=list(focal(src))
 return args,mesh,paint,special
def pass3(src,dst,only=False,views=False):
 src=Path(src).resolve();dst=Path(dst).resolve()
 args,mesh,paint,special=check(src)
 if only:
  flat,graphics=flat5.audit_flat(src)
  paint.extend(flat)
  special.extend(graphics)
 rows=record_places(mesh+paint+special,'places-before.csv' if not only else 'places-check.csv')
 if only:
  if rows:raise SystemExit(f'Rejected {len(rows)} places')
  return
 dst.mkdir(exist_ok=True)
 if dst!=src:
  for name in ['RoadRules.json','NightLamps.txt']:
   shutil.copyfile((src if (src/name).exists() else g/'Resources')/name,dst/name)
 for i in range(4):
  if not mesh and i:break
  repack(src if i==0 else dst,dst,plans(args,mesh))
  args=panels(dst)
  mesh=list(checkworld(args))
 replace_paint(src,dst,paint,special)
 for i in range(4):
  paint=list(scan3(dst))
  if not paint:break
  if i<3:replace_paint(dst,dst,paint,[])
 flat5.finish_flat(dst)
 flat,graphics=flat5.audit_flat(dst)
 residual=record_places(mesh+paint+list(focal(dst))+flat+graphics,'places-after.csv')
 if residual:raise SystemExit('Unresolved carriageway details')
 protect()
 if src!=dst:verify_stage(src,dst)
 if views:
  from plates3 import render
  render(dst,Path('views'))
if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser()
 parser.add_argument('archive',type=Path)
 parser.add_argument('--out',type=Path,default=Path('fixed'))
 parser.add_argument('--check-only',action='store_true')
 parser.add_argument('--views',action='store_true')
 opt=parser.parse_args()
 pass3(opt.archive,opt.out,opt.check_only,opt.views)
