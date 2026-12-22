"""Additional low-speed acceptance after wheels.py. Give native detail and crawl folders."""
import csv
import sys
from pathlib import Path


def read(folder,file):
    with (folder/file).open() as f:
        return [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]


def require(ok,reason):
    if not ok:
        raise ValueError(reason)


def check(folder,kind):
    base=Path('output/brookside-release-'+kind)
    old=read(base,'controls.csv')
    keys=read(folder,'controls.csv')
    wheels=read(folder,'wheels.csv')
    log=(folder/'game.log').read_text()
    require(len(wheels)==len(keys)*4 and 'AMHERST wheel replay passed' in log and
            ('AMHERST wheel crawl entry' in log)==(kind=='crawl'),'incomplete or wrong replay')
    speed=[r['speed_mps'] for r in wheels[::4]]
    hot=[i for i,c in enumerate(keys) if c['gas_key']==-1 and not c['space']]
    first=next(i for i in hot if speed[i]<1.5)
    require(keys[:first]==old[:first],'changed approach')
    locked=[]
    hold=[]
    for i in hot:
        group=wheels[4*i:4*i+4]
        for j,r in enumerate(group):
            require(r['wheel']==j and r['update']==i+1 and r['hit']==r['grounded']==1,'wheel ordering or contact')
            if abs(r['rpm'])<1:
                (locked if speed[i]>.65 else hold).append((i+1,j,speed[i]))
            if 0<speed[i-1]<=.65:
                require(r['brake_nm']==1930,'unexpected direct S hold')
        if speed[i]>.65:
            require(speed[i]<=speed[i-1]+.05,'unexpected acceleration while braking')
    for i in range(len(keys)-24,len(keys)):
        require(keys[i]['space']==1 and abs(speed[i])<.25 and
                [r['brake_nm'] for r in wheels[4*i:4*i+4]]==[1200,1200,4300,4300],
                'Space did not hold to rest')
    distance=keys[-1]['progress_m']-old[-1]['progress_m']
    ticks=len(keys)-len(old)
    print(kind,'individual lock samples above .65 m/s',locked,'direct-hold locked samples',len(hold),
          'station change %.3f m, update count change %+d'%(distance,ticks))
    require(abs(distance)<=.04 and abs(ticks)<=3,'stop position or time changed')
    return not locked


if __name__=='__main__':
    if len(sys.argv)!=3:
        raise SystemExit(__doc__)
    if not all([check(Path(arg),tag) for arg,tag in zip(sys.argv[1:],('detail','crawl'))]):
        raise SystemExit('At least one measured individual lock before hold')
