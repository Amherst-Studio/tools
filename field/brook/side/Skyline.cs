using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static Amherst.WorldData;

namespace Amherst
{
    public sealed partial class Neighborhood
    {
        const int NearCells=3,FarCells=9;
        readonly Dictionary<Vector2Int,List<Matrix4x4>[]> skyline=new Dictionary<Vector2Int,List<Matrix4x4>[]>();
        const int SkyTypes=6;
        readonly List<Matrix4x4>[] distantBatch=new List<Matrix4x4>[SkyTypes];
        readonly Mesh[] silhouette=new Mesh[SkyTypes];
        readonly Dictionary<Vector2Int,int> stackedShops=new Dictionary<Vector2Int,int>();
        // A single tile can contain both residential and civic silhouettes.
        readonly List<(Vector2Int Key,Mesh Value)> ridgeBlocks=new List<(Vector2Int,Mesh)>();
        int firstRidgeLot,visibleRidgeLot;
        // The driveway and entrance walk remain strictly in the southwest
        // quarter of 3,-10. Each Horizon boundary lies on a half-cell.
        // Update only when the actual grid reaches the GPU. This cell has
        // no paint packet, so a road-marking lookup cannot locate the grid.
        void PublishRidgeLot(Vector2Int cell){
            static int Axis(int d)=>Mathf.Abs(d)<504?0:Mathf.Abs(d)<1296?1:2;
            visibleRidgeLot=Axis(473-(cell.x*144+72))+3*Axis(-1353-(cell.y*144+72));
            eastGrid=Axis(701-(cell.x*144+72))+3*Axis(-1024-(cell.y*144+72));
            foreach(var item in stroll)
                item.grid=Axis(item.x-(cell.x*144+72))+3*Axis(item.z-(cell.y*144+72));
        }
        Mesh Roof(bool pitched){
            var verts=new List<Vector3>();var uv=new List<Vector2>();var order=new List<int>();
            void Face(int color,params Vector3[] pts){
                int i=verts.Count;
                verts.AddRange(pts);
                foreach(var pt in pts)uv.Add(new Vector2(((color&255)+.5f)/256,((color>>8)+.5f)/128));
                for(int j=2;j<pts.Length;j++){order.Add(i);order.Add(i+j-1);order.Add(i+j);}
            }
            var lower=new Vector3[]{new(-.5f,-.49f,-.5f),new(-.5f,-.49f,.5f),new(.5f,-.49f,.5f),new(.5f,-.49f,-.5f)};
            var upper=System.Array.ConvertAll(lower,p=>p+Vector3.up*1.49f);
            int tint=pitched?22+32*21+1024*19:17+32*13+1024*11,roof=9+32*9+1024*9;
            for(int i=0;i<4;i++){
                int k=(i+1)%4;
                Face(tint,lower[i],lower[k],upper[k],upper[i]);
            }
            if(pitched){
                Vector3 a=new Vector3(-.5f,1.55f,0),b=new Vector3(.5f,1.55f,0);
                Face(tint,upper[0],upper[1],a);Face(tint,upper[2],upper[3],b);
                Face(roof,upper[1],upper[2],b,a);Face(roof,upper[3],upper[0],a,b);
            }else Face(roof,upper);
            var m=new Mesh();m.SetVertices(verts);m.SetUVs(0,uv);m.SetTriangles(order,0);
            m.RecalculateNormals();m.RecalculateBounds();m.UploadMeshData(true);return m;
        }
        void ReadRooflines(string resource,HashSet<Vector2Int> homes,bool textured=false){
            var file=Resources.Load<TextAsset>(resource);
            using(var reader=new System.IO.BinaryReader(new System.IO.MemoryStream(file.bytes))){
                int count=reader.ReadInt32();
                for(int i=0;i<count;i++)homes.Add(Address(reader.ReadSingle(),reader.ReadSingle()));
                while(reader.BaseStream.Position<reader.BaseStream.Length){
                    var k=new Vector2Int(reader.ReadInt32(),reader.ReadInt32());
                    ridgeBlocks.Add((k,ToMesh(reader.ReadBytes(reader.ReadInt32()),textured?-3:-1)));
                }
            }
            Resources.UnloadAsset(file);
        }
        readonly Dictionary<Vector2Int,Bounds> skylineBounds=new Dictionary<Vector2Int,Bounds>();
        void AddSilhouette(Vector2Int key,int type,Matrix4x4 pose){
            if(!skyline.TryGetValue(key,out var group))skyline[key]=group=new List<Matrix4x4>[SkyTypes];
            (group[type]??=new List<Matrix4x4>()).Add(pose);
        }
        void ReadStorefronts(HashSet<Vector2Int> homes){
            var asset=Resources.Load<TextAsset>("Storefronts");
            using(var r=new System.IO.BinaryReader(new System.IO.MemoryStream(asset.bytes))){
                if(r.ReadInt32()!=0x31504653)throw new System.IO.InvalidDataException("Storefront models");
                int n=r.ReadInt32(),used=0;
                for(int i=2;i<SkyTypes;i++)silhouette[i]=ToMesh(r.ReadBytes(r.ReadInt32()));
                for(int i=0;i<n;i++){
                    int code=(int)r.ReadSingle(),id=Mathf.Abs(code);
                    float x=r.ReadSingle(),y=r.ReadSingle(),z=r.ReadSingle(),yaw=r.ReadSingle();
                    var scale=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
                    var key=Address(x,z);
                    if(code<0)stackedShops.Add(key,id);
                    // Individually modelled sites take priority.
                    if(!homes.Add(key))continue;
                    AddSilhouette(Cell(new Vector2(x,z)),id-38,Matrix4x4.TRS(new Vector3(x,y,-z),
                        Quaternion.Euler(0,yaw*Mathf.Rad2Deg,0),scale));
                    used++;
                }
                if(r.BaseStream.Position!=r.BaseStream.Length)throw new System.IO.InvalidDataException("Storefront placements");
                if(checkGrid)Debug.Log($"AMHERST storefronts {used}/{n}, shared footprints {stackedShops.Count}");
            }
            Resources.UnloadAsset(asset);
        }
        void InitSkyline(){
            InitSchoolBand();
            InitMiddleArrows();
            for(int i=0;i<SkyTypes;i++)distantBatch[i]=new List<Matrix4x4>();
            var homes=new HashSet<Vector2Int>();
            ReadRooflines("Roofscape",homes);
            // Roofscape alone owns the address. The separate shell carries
            // the near material IDs without changing any neighboring mesh.
            int ridgeStart=ridgeBlocks.Count,ridgeAddresses=homes.Count;
            ReadRooflines("RidgeRoof",homes,true);
            if(!homes.Contains(Address(485.9f,-1345.3f))||homes.Count!=ridgeAddresses||
               ridgeBlocks.Count!=ridgeStart+1||ridgeBlocks[ridgeStart].Key!=new Vector2Int(3,-10))
                throw new System.IO.InvalidDataException("Cherry Lane roof registration");
            ridgeBlocks[ridgeStart].Value.name="Cherry Lane 4623";
            firstRidgeLot=ridgeBlocks.Count;
            ReadRooflines("RidgeLot",homes,true);
            if(homes.Count!=ridgeAddresses||ridgeBlocks.Count!=firstRidgeLot+9)
                throw new System.IO.InvalidDataException("Cherry Lane pavement registration");
            for(int i=0;i<9;i++){
                var part=ridgeBlocks[firstRidgeLot+i];
                if(part.Key!=new Vector2Int(3,-10)||part.Value.subMeshCount!=23||
                   part.Value.GetIndexCount(8)==0||part.Value.GetIndexCount(22)==0)
                    throw new System.IO.InvalidDataException("Cherry Lane pavement surfaces");
                part.Value.name="Cherry Lane 989 + 2047 grid "+i;
            }
            ReadRooflines("Hadley",homes);
            ReadRooflines("CivicRoof",homes,true);
            ReadRooflines("BranchRoof",homes);
            ReadRooflines("JonesRoof",homes);
            ReadRooflines("ShopRoof",homes);
            ReadRooflines("CollegeRow",homes);
            homes.Add(Address(-1081.8f,37.4f));
            homes.Add(Address(-1066.9f,113f));
            homes.Add(Address(-893.8f,184.2f));
            homes.Add(Address(-1159.7f,-137.6f));
            // Register all retired kit addresses before reading the ordinary
            // house list. Its duplicate guard also rejects a stale HSE1 packet.
            int whitneyRoof=ridgeBlocks.Count,previousCount=homes.Count;
            ReadRooflines("WhitneyRoof",homes,true);
            if(homes.Count!=previousCount+3||ridgeBlocks.Count!=whitneyRoof+1||
               ridgeBlocks[whitneyRoof].Key!=new Vector2Int(4,7))
                throw new System.IO.InvalidDataException("Harvard Avenue roof registration");
            ridgeBlocks[whitneyRoof].Value.name="Harvard Avenue";
            int junction=ridgeBlocks.Count;
            previousCount=homes.Count;
            ReadRooflines("JunctionHomes",homes,true);
            if(homes.Count!=previousCount+2||ridgeBlocks.Count!=junction+1||
               ridgeBlocks[junction].Key!=new Vector2Int(3,11)||
               !homes.Contains(Address(549.5f,1611.5f))||!homes.Contains(Address(506.6f,1607.2f)))
                throw new System.IO.InvalidDataException("Main Street roof registration");
            ridgeBlocks[junction].Value.name="South Whitney corners";
            ReadRooflines("JunctionRoof",homes,true);
            var owners=new[]{new Vector2Int(3,7),new Vector2Int(4,7),new Vector2Int(3,10),new Vector2Int(3,11)};
            if(homes.Count!=previousCount+2||ridgeBlocks.Count!=junction+5)
                throw new System.IO.InvalidDataException("Whitney utility count");
            for(int i=0;i<owners.Length;i++){
                if(ridgeBlocks[junction+i+1].Key!=owners[i])
                    throw new System.IO.InvalidDataException("Whitney utility registration");
                ridgeBlocks[junction+i+1].Value.name="Whitney poles "+owners[i];
            }
            ReadHomes(homes);
            // Reserve the original address before either shared silhouette
            // pass. A live tile owns the detailed building exclusively.
            var court=Address(124.9f,-474.8f);
            int firstCourt=ridgeBlocks.Count;
            if(homes.Contains(court))throw new System.IO.InvalidDataException("Duplicate court roof");
            ReadRooflines("CourtRoof",homes,true);
            if(!homes.Contains(court)||ridgeBlocks.Count!=firstCourt+1||ridgeBlocks[firstCourt].Key!=new Vector2Int(0,-4))
                throw new System.IO.InvalidDataException("Court roof registration");
            ridgeBlocks[firstCourt].Value.name="Court 3531";
            // The west wing crosses x=144. Its whole mesh switches with the
            // anchor tile (1,-4), independently of Court 3531 in (0,-4).
            var east=Address(152.4f,-461.4f);
            int eastRoof=ridgeBlocks.Count;
            if(homes.Contains(east))throw new System.IO.InvalidDataException("Duplicate east court roof");
            ReadRooflines("EastRoof",homes,true);
            if(!homes.Contains(east)||ridgeBlocks.Count!=eastRoof+1||ridgeBlocks[eastRoof].Key!=new Vector2Int(1,-4))
                throw new System.IO.InvalidDataException("East court roof registration");
            ridgeBlocks[eastRoof].Value.name="Court 3528";
            // 3515 straddles x=144. Keep the whole roof on its anchor cell
            // while the 1714 apron and 1703 path follow their own live tile.
            // DrawSkyline tests each mesh against its full world-space bounds.
            var grove=Address(141.8f,-406.5f);
            int groveRoof=ridgeBlocks.Count;
            if(homes.Contains(grove))throw new System.IO.InvalidDataException("Duplicate Grove roof");
            ReadRooflines("GroveRoof",homes,true);
            if(!homes.Contains(grove)||ridgeBlocks.Count!=groveRoof+2||
                ridgeBlocks[groveRoof].Key!=new Vector2Int(0,-3)||
                ridgeBlocks[groveRoof+1].Key!=new Vector2Int(1,-3))
                throw new System.IO.InvalidDataException("Grove roof registration");
            ridgeBlocks[groveRoof].Value.name="Court 3515";
            ridgeBlocks[groveRoof+1].Value.name="Grove approach";
            ReadStorefronts(homes);
            if(!porchSupport||!homes.Add(PorchAddress))
                throw new System.IO.InvalidDataException("175 ownership conflict");
            int porchRecords=0;
            var asset=Resources.Load<TextAsset>("Skyline");
            var bytes=asset.bytes;
            var f=new float[bytes.Length/4];System.Buffer.BlockCopy(bytes,0,f,0,bytes.Length);
            for(int i=0;i<f.Length;i+=8){
                var address=Address(f[i],f[i+2]);
                if(address==PorchAddress){
                    if(f[i]!=662f||f[i+2]!=-1016f||f[i+7]!=1f)
                        throw new System.IO.InvalidDataException("Unexpected 175 silhouette");
                    porchRecords++;
                }
                if(homes.Contains(address))continue;
                // Stepped campus silhouettes are managed with their close models.
                if((Mathf.Abs(f[i]-156.4f)<.1f&&Mathf.Abs(f[i+2]-299.5f)<.1f)||
                   (Mathf.Abs(f[i]-176.4f)<.1f&&Mathf.Abs(f[i+2]-1023.6f)<.1f)||
                   (Mathf.Abs(f[i]-369)<.1f&&Mathf.Abs(f[i+2]-598.5f)<.1f))continue;
                if(Data.landings.entries.TryGetValue(Address(f[i],f[i+2]),out var landing))f[i+1]=landing.datum;
                var k=Cell(new Vector2(f[i],f[i+2]));
                AddSilhouette(k,(int)f[i+7],Matrix4x4.TRS(new Vector3(f[i],f[i+1],-f[i+2]),
                    Quaternion.Euler(0,f[i+3]*Mathf.Rad2Deg,0),new Vector3(f[i+4],f[i+5],f[i+6])));
            }
            if(porchRecords!=1)throw new System.IO.InvalidDataException("175 silhouette count");
            foreach(var k in skyline.Keys)
                skylineBounds[k]=new Bounds(Data.World(Origin(k)+Vector2.one*72),new Vector3(290,260,290));
            Resources.UnloadAsset(asset);
            silhouette[0]=Roof(false);silhouette[1]=Roof(true);
        }
        void DrawSkyline(Vector3 eye){
            BeginHomes();
            foreach(var list in distantBatch)list.Clear();
            for(int j=-FarCells;j<=FarCells;j++)for(int i=-FarCells;i<=FarCells;i++){
                var k=previous+new Vector2Int(i,j);
                bool live=active.ContainsKey(k);
                GatherHomes(k,live,eye);
                if(live||!skyline.TryGetValue(k,out var group))continue;
                var bounds=skylineBounds[k];
                if(!GeometryUtility.TestPlanesAABB(planes,bounds))continue;
                for(int t=0;t<SkyTypes;t++){
                    if(group[t]==null)continue;
                    if(t==1&&cherry.activeSelf&&k.x>=3&&k.x<=5&&k.y>=-9&&k.y<=-7){
                        foreach(var pose in group[t])if(!loopHomes.Contains(Address(pose.m03,-pose.m23)))distantBatch[t].Add(pose);
                    }else distantBatch[t].AddRange(group[t]);
                }
            }
            DrawHomes();
            var args=new RenderParams(walls){shadowCastingMode=ShadowCastingMode.Off,receiveShadows=false};
            DrawApproachPaint(args);
            DrawSchoolBand(eye,args);
            DrawMiddleArrows(eye,args);
            DrawEastGround(args);
            DrawPorchGround(args);
            DrawStroll(args);
            DrawWalkMargins(eye,args);
            DrawBendLeaves(eye,args);
            int lotIndex=-firstRidgeLot;
            foreach(var block in ridgeBlocks){
                int variant=lotIndex++;
                if((uint)variant<9u&&variant!=visibleRidgeLot)continue;
                if(Distance(previous,block.Key)>FarCells||active.ContainsKey(block.Key))continue;
                if(!GeometryUtility.TestPlanesAABB(planes,block.Value.bounds))continue;
                // Textured landmarks, including Court 3531, share the near
                // material slots. All others use the first swatch batch.
                var settings=args;
                for(int k=0;k<block.Value.subMeshCount;k++){
                    if(block.Value.GetIndexCount(k)==0)continue;
                    if(k!=0)settings.material=fronts[k];
                    Graphics.RenderMesh(settings,block.Value,k,Matrix4x4.identity);
                }
            }
            for(int t=0;t<SkyTypes;t++){
                var list=distantBatch[t];
                for(int i=0;i<list.Count;i+=buffer.Length){
                    int n=Mathf.Min(buffer.Length,list.Count-i);
                    list.CopyTo(i,buffer,0,n);
                    Graphics.RenderMeshInstanced(args,silhouette[t],0,buffer,n);
                }
            }
        }
    }
}
