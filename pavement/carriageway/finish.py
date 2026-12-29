"""Run from workspace after valley-forest. Write only staged files until all gates pass."""
import argparse,os,sys,shutil
from pathlib import Path
def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--source',type=Path,default=Path.cwd())
 parser.add_argument('--game',type=Path)
 parser.add_argument('--work',type=Path)
 parser.add_argument('--install',action='store_true')
 parser.add_argument('--country-curbs',action='store_true',help='apply the road inventory to the repaired stage')
 parser.add_argument('--check-only',action='store_true')
 args=parser.parse_args()
 if not __debug__:raise RuntimeError('Run without Python -O')
 source=args.source.resolve()
 game=(args.game or source/'Unity').resolve()
 work=(args.work or source/'output/carriageway').resolve()
 work.mkdir(exist_ok=True,parents=True)
 os.environ.update(SOURCE=str(source),GAME=str(game))
 os.chdir(work)
 import audit,repair,place,complete3
 if args.check_only:
  complete3.pass3(audit.m,repair.fixed,only=True)
  complete3.protect()
 audit.extract()
 hits,places=audit.run()
 if args.check_only:
  if hits:raise SystemExit(f'{len(hits)} raised faces in {len(places)} places')
  return
 log=repair.rebuild(hits,places)
 repair.verify(log)
 place.apply()
 # The final archive is read back, including packet headers, the calculated
 # Kerb17 lift and each surviving upward-facing triangle, before publication.
 hits,places=audit.run(repair.fixed,True)
 if hits:raise SystemExit(f'Carriageway check failed: {len(hits)} raised faces in {len(places)} places')
 import cleanpaint
 cleanpaint.clean(list(cleanpaint.pieces()))
 shutil.copyfile(audit.m/'paint.bin',repair.fixed/'paint.bin')
 complete3.pass3(repair.fixed,repair.fixed)
 residual=(v for key,t,ids in complete3.streets(repair.fixed) for v in audit.checkmesh(key,t[:,t[1,:,0,0]<0],ids[t[1,:,0,0]<0]))
 if next(residual,None):raise SystemExit('Raised overlap introduced by finish pass')
 selected=repair.fixed
 if args.country_curbs:
  import country_curbs
  selected=work/'country'
  country_curbs.stage(repair.fixed,selected,source)
 if args.install:
  for name in ['world.bin','index.bin','paint.bin','paintfix.bin','RoadRules.json','NightLamps.txt']:
   folder=audit.m if name.endswith('.bin') else audit.g/'Resources'
   staged=folder/(name+'.carriageway.tmp')
   shutil.copyfile(selected/name,staged)
   os.replace(staged,folder/name)
 print('Carriageway checks passed',work)
if __name__=='__main__':main()
