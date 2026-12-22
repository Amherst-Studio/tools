using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // One independent renderer per original address. Never parent these
        // to the 795 m prop group. The existing loopMeshes releases them.
        readonly Dictionary<Vector2Int,(int kit,Vector2Int owner,GameObject house)> bendHouses=new();

        // First-run offsets in faces, verified by rebuilding houseMesh and
        // boards. Transfer AFTER all contact, stone, front and leaf passes.
        // Neither the original surface decoder nor a second LOD copy is needed.
        void TakeBendHouse(int packet,int firstRun,byte[] raw,SurfaceBuffers src){
            (int x,int z,int kit,int parcel,int end,int deck,int after) s=packet switch{
                1=>(6879,-11338,36,13461,3178,7198,11678),
                3=>(6514,-11324,26,16160,3376,7727,12875),
                4=>(6161,-10511,29,16275,3555,8249,13369),
                5=>(6099,-11374,36,14363,3058,7487,12275),
                6=>(5866,-10829,28,13391,3050,8114,11164),
                7=>(7425,-10695,35,13400,2738,7318,11842),
                // 4591 includes its rear service flight in the shell.
                // No second 7741 landing or legacy post extensions.
                8=>(7237,-11261,33,35371,29130,29130,29130),
                _=>default
            };
            if(s.kit==0)return;
            var point=new Vector2(System.BitConverter.ToSingle(raw,4+8*packet),
                                  System.BitConverter.ToSingle(raw,8+8*packet));
            var key=Address(point.x,point.y);
            int a=3*s.end,b=3*s.deck,c=3*s.after,n=a+c-b;
            var runs=bendLeafRuns[packet];
            if((runs.Length!=0&&runs[0].first<s.after)||
               key!=new Vector2Int(s.x,s.z)||!loopHomes.Contains(key)||firstRun!=s.parcel||
               !(0<a&&a<=b&&b<=c&&c<=3*firstRun&&c<=src.vertexCount))
                throw new InvalidDataException("Stale Bend house "+packet);

            // Selected [0,a), [b,c) become one static mesh. Preserve every
            // remaining vertex, even unindexed triplets left by the earlier
            // paving transfers. In particular, never recreate an erased face.
            // Offsets from the start of boards() in each pack, audited
            // from the authored posts and stair toes. Omit old 7741 for 4591.
            int[] feet=packet switch{
                1=>new[]{572,620,668,716,1208,1256,1400,1448,1568,1616,1664,2160,2356},
                3=>new[]{596,644,692,740,788,1460,1508,1556,1892,1940,2108,2156,2520,2764},
                4=>new[]{700,748,796,844,892,1516,1564,1744,1792,2032,2080,2128,2176,2732,2856},
                5=>new[]{608,656,704,752,1304,1352,1532,1580,1712,1760,1808,2304,2476},
                6=>new[]{604,652,700,976,1024,1132,1180,1228,1588,1636,1684},
                7=>new[]{632,680,728,776,1340,1388,1640,1688,1736,2184,2284},
                _=>System.Array.Empty<int>()
            };
            int size=n+24*feet.Length;
            var dst=new SurfaceBuffers{vertexCount=size,vertices=new Vector3[size],
                normals=new Vector3[size],uv=new Vector2[size],groups=new List<int>[src.groupCount]};
            CopyBendLeafRange(src,0,dst,0,a);
            if(c>b)CopyBendLeafRange(src,b,dst,a,c-b);
            if(packet==8){
                // One clipped clapboard has a nonzero 4.73e-6 m² cross
                // product below Vector3.normalized's cutoff. Keep every
                // valid decoded normal. The vertices already reflect Z.
                for(int v=0;v<n;v+=3){
                    if(dst.normals[v].sqrMagnitude!=0f)continue;
                    var origin=dst.vertices[v];
                    var cross=Vector3.Cross(dst.vertices[v+2]-origin,dst.vertices[v+1]-origin);
                    float length=cross.magnitude;
                    if(!(length>1e-9f))throw new InvalidDataException("Degenerate 4591 face "+v/3);
                    dst.normals[v]=dst.normals[v+1]=dst.normals[v+2]=cross/length;
                }
            }
            var materials=new List<Material>();
            int selected=0;
            for(int i=0;i<src.groupCount;i++){
                var ids=src.groups[i];
                List<int> take=null;
                int keep=0;
                for(int j=0;j<ids.Count;j+=3){
                    int v=ids[j];
                    if(v%3!=0||ids[j+1]!=v+2||ids[j+2]!=v+1)
                        throw new InvalidDataException("Bend house winding "+packet);
                    if(v<a||(v>=b&&v<c)){
                        take??=new List<int>();
                        int q=v<a?v:v-b+a;
                        take.Add(q);take.Add(q+2);take.Add(q+1);
                    }else{
                        int q=v-(v<b?a:n);
                        ids[keep++]=q;ids[keep++]=q+2;ids[keep++]=q+1;
                    }
                }
                if(take==null)continue;
                ids.RemoveRange(keep,ids.Count-keep);
                dst.groups[dst.groupCount++]=take;
                selected+=take.Count;
                materials.Add(i==14?hearthGlass:fronts[i]);
            }
            if(selected!=n)throw new InvalidDataException("Incomplete Bend house "+packet);
            // Preserve the signed mesh. Four vertical faces continue each
            // post below its base, at least 91 mm below the close terrain.
            // Retain the existing 021 winding, normals and swatch UVs.
            int next=n,first=0;
            foreach(int foot in feet)for(int side=4;side<12;side+=2){
                int begin=b+3*(foot+side);
                var swatch=dst.groups[0];
                int q=begin-b+a;
                while(first<swatch.Count&&swatch[first]<q)first+=3;
                if(begin+6>c||first+6>swatch.Count||swatch[first]!=q||swatch[first+3]!=q+3)
                    throw new InvalidDataException("Bend footing tag "+packet);
                float baseY=src.vertices[begin].y;
                if(src.vertices[begin+1].y!=baseY||src.vertices[begin+2].y<=baseY||
                   src.vertices[begin+5].y!=baseY||Mathf.Abs(src.normals[begin].y)>.0001f)
                    throw new InvalidDataException("Bend footing shape "+packet);
                CopyBendLeafRange(src,begin,dst,next,6);
                for(int v=0;v<6;v++){
                    dst.vertices[next+v].y=v==0||v==1||v==5?baseY-1.66f:baseY;
                    dst.groups[0].Add(FlipIndex(next+3*(v/3),next+v));
                }
                next+=6;
            }
            // Array.Copy in CopyBendLeafRange handles overlapping spans.
            if(b>a)CopyBendLeafRange(src,a,src,0,b-a);
            CopyBendLeafRange(src,c,src,b-a,src.vertexCount-c);
            src.vertexCount-=n;
            var mesh=UploadSurface(dst,-3);
            loopMeshes.Add(mesh);
            var obj=Make(transform,"Cherry shell "+key,mesh,materials[0]);
            obj.GetComponent<MeshRenderer>().sharedMaterials=materials.ToArray();
            bendHouses.Add(key,(s.kit,WorldData.Cell(point),obj));
        }

        void UpdateBendHouses(){
            bool close=cherry.activeSelf;
            foreach(var pair in bendHouses){
                var item=pair.Value;
                bool show=close||(!testHideDistance&&Distance(previous,item.owner)<=FarCells);
                if(item.house.activeSelf!=show)item.house.SetActive(show);
            }
        }
    }
}
