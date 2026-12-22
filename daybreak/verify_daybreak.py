"""Verify the Daybreak UnityFS resource payloads against the measured inputs.
No game launch, extraction or asset modification. Requires local Homebrew lz4.
"""
from pathlib import Path
import os
import json, struct, ctypes,hashlib,zlib,sys
d=Path(os.environ.get('AMHERST_LOT_REPORT','output/daybreak-study'))
app=Path(sys.argv[1]if len(sys.argv)>1 else 'Amherst Daybreak.app')/'Contents/Resources/Data'
assert app.resolve().is_relative_to(Path.cwd())
pack=json.loads((d/'verified-pack.json').read_text())
hashes={**pack['resources'],'LoopPackets':pack['packets']['sha256']}
res=Path('Unity/Assets/Resources')
assets={k:(res/(k+('.json' if k=='LoopPlants' else '.bytes'))).read_bytes() for k in hashes}
for group,names in [('Afterhours/Cars',['GTTrim','Coupe','ParkedGT','Parked','Traffic']),
                    ('Afterhours/People',['poses0','poses1','poses2']),('', ['Places','SchoolDistance'])]:
    for k in names:
        assets[k]=(res/group/(k+'.bytes')).read_bytes()
        hashes[k]=hashlib.sha256(assets[k]).hexdigest()
for k,v in assets.items():assert hashlib.sha256(v).hexdigest()==hashes[k],k
lib=ctypes.CDLL('/opt/homebrew/opt/lz4/lib/liblz4.dylib')
def unpack(buf,size,mode):
    if mode==0:
        assert len(buf)==size
        return buf
    assert mode in (2,3) and 0<size<16*1024*1024
    result=ctypes.create_string_buffer(size)
    assert lib.LZ4_decompress_safe(buf,result,len(buf),size)==size
    return result.raw
def num(buf,i,spec):
    return struct.unpack_from('>'+spec,buf,i)
def align16(j):return (j+15)&~15
with (app/'data.unity3d').open('rb') as f:
    header=f.read(96)
    assert header[:8]==b'UnityFS\x00' and num(header,8,'I')[0]==9
    loc=header.index(b'\x00',header.index(b'\x00',12)+1)+1
    total,n,m,flags=num(header,loc,'QIII')
    assert flags==0x243 and total==f.seek(0,2)
    f.seek(align16(loc+20))
    b=unpack(f.read(n),m,flags&63)
    origin=align16(f.tell())
    count=num(b,16,'I')[0]
    blocks=[num(b,20+18*j,'IIHQ') for j in range(count)]
    pos=20+18*count
    files=num(b,pos,'I')[0]
    pos+=4
    index={}
    for i in range(files):
        offset,size,tag=num(b,pos,'QQI')
        stop=b.index(0,pos+20)
        name=b[pos+20:stop].decode()
        index[name]=(offset,size)
        pos=stop+1
    assert len(b)==pos
    begin,span=index['resources.assets']
    end=begin+span
    assert end<=sum(r[0] for r in blocks)
    location=0
    found={}
    window=b''
    for j,(n,m,mode,rel) in enumerate(blocks):
        stop=location+n
        if stop>begin and location<end:
            assert 0<=rel and origin+rel+m<=total
            f.seek(origin+rel)
            buf=unpack(f.read(m),n,mode&63)
            stream=window+buf
            for key,payload in assets.items():
                name=key.encode()
                marker=struct.pack('<I',len(name))+name+(b'\x00'*(-len(name)%4))+struct.pack('<I',len(payload))
                at=stream.find(marker+payload[:64])
                if at<0:continue
                at+=len(marker)
                addr=location-len(window)+at
                if addr<begin or addr+len(payload)>end:continue
                assert key not in found,(key,found[key],addr)
                # Confirm the reported TextAsset size before hashing its contents.
                assert at>=4 and int.from_bytes(stream[at-4:at],'little')==len(payload),(key,stream[at-12:at])
                q=stream[at:at+len(payload)]
                size=len(q)
                hasher=hashlib.sha256(q)
                for un,cn,k,off in blocks[j+1:]:
                    if size>=len(payload):break
                    assert 0<=off and origin+off+cn<=total
                    f.seek(origin+off)
                    add=unpack(f.read(cn),un,k&63)[:len(payload)-size]
                    hasher.update(add)
                    size+=len(add)
                assert size==len(payload) and hasher.hexdigest()==hashes[key],key
                found[key]=dict(bytes=size,assetOffset=addr-begin,sha256=hasher.hexdigest())
            window=buf[-80:]
        location=stop
    assert found.keys()==hashes.keys(),found.keys()
folder=app/'StreamingAssets/Amherst'
idx=json.loads((folder/'index.bin').read_bytes())
cell=pack['tile']['cell']
start,size,*_=idx[cell]
with (folder/'world.bin').open('rb') as f:
    assert start>=0 and size>0 and start+size<=f.seek(0,2)
    f.seek(start)
    digest=hashlib.sha256(f.read(size)).hexdigest()
    assert digest==pack['tile']['tileSha256']
result=dict(bundle=str(app),cell=cell,tileSha256=digest,assets=found)
(d/'verified-bundle.json').write_text(json.dumps(result,indent=2)+'\n')
print(cell,digest,[(k,v['bytes'])for k,v in found.items()])
