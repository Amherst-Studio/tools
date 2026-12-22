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
                // Current 117164_906002 + 7741 only. Refit 4591 as a
                // single interval by setting deck=after=end, no old deck.
                8=>(7237,-11261,33,11464,3183,6604,8564),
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
            var dst=new SurfaceBuffers{vertexCount=n,vertices=new Vector3[n],
                normals=new Vector3[n],uv=new Vector2[n],groups=new List<int>[src.groupCount]};
            CopyBendLeafRange(src,0,dst,0,a);
            if(c>b)CopyBendLeafRange(src,b,dst,a,c-b);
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
