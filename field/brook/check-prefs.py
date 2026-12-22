"""Read-only static PlayerPrefs contract. Run from the game root with python3 -IB."""
from pathlib import Path
from hashlib import sha256
from struct import unpack_from
import plistlib,re

KEY='amherst.puffers.skips.v1'
VERSIONS=(('Linden','native'),('LindenPond','pond'),('LindenBrook','brook'),('LindenBrookside','brook'))

def inspect_player(app,version):
    bundle=Path('Amherst '+app+'.app/Contents')
    assert not bundle.parent.is_symlink(), 'only active local builds'
    info=plistlib.loads((bundle/'Info.plist').read_bytes())
    assert info['CFBundleIdentifier']=='local.amherst.homecoming' and info['CFBundleExecutable']=='Amherst'
    serial='02' if app=='LindenBrookside' else '01'
    source=Path('.source-versions/linden-'+version+'-'+serial+'/Unity/Assets/Amherst')
    code=(source/'PondSkips.cs').read_text()
    assert 'const string SkipKey="'+KEY+'";' in code
    assert 'if(skipRecords<0)skipRecords=testing?0:PlayerPrefs.GetInt(SkipKey,0)&0x77;' in code
    assert 'if(newSkipBest&&!testing){PlayerPrefs.SetInt(SkipKey,skipRecords);PlayerPrefs.Save();}' in code
    assert 'static int RecordAt(int records,int shore)=>(records>>(shore*4))&7;' in code
    assert 'return (records&~(7<<shift))|(Mathf.Max(RecordAt(records,shore),score)<<shift);' in code
    assert 'int shift=shore*4;' in code and 'skipRecords=KeepRecord(old,beach-1,stone.count);' in code
    assert 'int shoreSide,skipRecords=-1;' in code
    assert 'if(testing||!ready)return;' in (source/'Homecoming.cs').read_text()

    # Resolve compiled call operands via the CLI metadata heaps in these players.
    # Deliberately fail on a new table/index format. Never load/exe the assembly.
    d=(bundle/'Resources/Data/Managed/Assembly-CSharp.dll').read_bytes()
    def n(i,size=2):return int.from_bytes(d[i:i+size],'little')
    root=d.index(b'BSJB')
    def stream(tag):return root+n(d.index(tag+b'\0',root,root+256)-8,4)
    us,strings,meta=map(stream,(b'#US',b'#Strings',b'#~'))
    valid=n(meta+8,8)
    ids=[k for k in range(64) if valid>>k&1]
    rows=dict(zip(ids,unpack_from('<'+'I'*len(ids),d,meta+24)))
    assert d[meta+6]==0 and max(rows.values())<8192 and not {3,5,7}&rows.keys()
    widths=[10,6,14,0,6,0,14,0,6,4,6]
    def table(i,row):
        assert 1<=row<=rows[i]
        return meta+24+4*len(ids)+sum(w*rows.get(j,0) for j,w in enumerate(widths[:i]))+(row-1)*widths[i]
    def label(i):return d[strings+n(i):].split(b'\0',1)[0].decode()
    def call(i):
        assert d[i]==0x28 and d[i+4]==0x0a
        row=table(10,n(i+1,3))
        parent=n(row)
        assert parent&7==1
        typ=table(1,parent>>3)
        return '.'.join([label(typ+4),label(typ+2),label(row+2)])
    literal=KEY.encode('utf-16-le')
    off=d.index(bytes([len(literal)+1])+literal,us)-us
    load=b'\x72'+(off|0x70000000).to_bytes(4,'little')
    read,write=[m.start() for m in re.finditer(re.escape(load),d)]
    # Both paths test the same flag. Loading a saved int masks to 0x77.
    assert d[read-8:read-6]==d[write-8:write-6]==b'\x02\x7b'
    assert d[read-6:read-2]==d[write-6:write-2]
    assert label(table(4,n(read-6,3))+2)=='testing'
    assert d[read-2:read]==b'\x2d\x10' and d[write-2:write]==b'\x2d\x15'
    assert d[read+5]==0x16 and d[read+11:read+14]==b'\x1f\x77\x5f'
    assert label(table(4,n(write+7,3))+2)=='skipRecords'
    actual=[call(read+6),call(write+11),call(write+16)]
    assert actual==['UnityEngine.PlayerPrefs.'+s for s in ('GetInt','SetInt','Save')],actual
    print(app,info['CFBundleIdentifier'],sha256(d).hexdigest()[:12],actual)

def update(raw,side,score):
    records=raw&0x77
    shift=4*side
    return (records&~(7<<shift))|(max((records>>shift)&7,score)<<shift)

if __name__=='__main__':
    if not __debug__:raise SystemExit('assertions must be enabled')
    for item in VERSIONS:inspect_player(*item)
    for raw in range(256):
        for side in (0,1):
            for score in range(8):
                pair=[raw&7,(raw>>4)&7]
                pair[side]=max(pair[side],score)
                assert update(raw,side,score)==pair[0]+16*pair[1]
    assert update(update(0,0,5),1,7)==0x75
    assert update(0,1,7)==0x70 # older in-memory snapshot after the other app scored five
    print('4,096 arithmetic cases passed. No preferences opened. Cross-process persistence remains untested.')
