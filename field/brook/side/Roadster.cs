using UnityEngine;
using System.Collections.Generic;
using System.IO;
using UnityEngine.Rendering;

namespace Amherst
{
    static class ImportMesh
    {
        public static IEnumerable<(int id,Mesh mesh)> Read(string name){
            var file=Resources.Load<TextAsset>(name);
            using(var reader=new BinaryReader(new MemoryStream(file.bytes))){
                int parts=reader.ReadInt32();
                for(int part=0;part<parts;part++){
                    int id=reader.ReadInt32(),count=reader.ReadInt32(),n=reader.ReadInt32();
                    var pos=new Vector3[count];var norm=new Vector3[count];var uv=new Vector2[count];
                    var indices=new int[n];
                    Vector3 Get()=>new Vector3(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
                    for(int i=0;i<count;i++){
                        pos[i]=Get();norm[i]=Get();
                        uv[i]=new Vector2(reader.ReadSingle(),reader.ReadSingle());
                    }
                    System.Buffer.BlockCopy(reader.ReadBytes(n*4),0,indices,0,n*4);
                    var mesh=new Mesh{name=name+" "+id,indexFormat=count>65535?IndexFormat.UInt32:IndexFormat.UInt16,vertices=pos,normals=norm,uv=uv,triangles=indices};
                    mesh.RecalculateBounds();mesh.RecalculateTangents();
                    yield return (id,mesh);
                }
            }
            Resources.UnloadAsset(file);
        }
    }
    public sealed partial class Homecoming
    {
        readonly Transform[] rims=new Transform[4];
        readonly Transform[] gtCarriers=new Transform[4];
        readonly Dictionary<int,Material> finish=new Dictionary<int,Material>();
        Material CarFinish(int key){
            if(finish.TryGetValue(key,out var cached))return cached;
            Material Paint(float r,float g,float b,float metal,float clear){
                var mat=new Material(Resources.Load<Material>("TownSurface"));
                mat.SetColor("_BaseColor",new Color(r,g,b));mat.SetFloat("_Metallic",metal);
                mat.SetFloat("_Smoothness",clear);
                return mat;
            }
            Material m;
            switch(key){
                case 1:
                    m=windshield=new Material(Resources.Load<Material>("AutoGlass"));
                    m.SetFloat("_Cabin",1);break;
                case 2:case 4:m=Paint(.142f,.15f,.154f,.025f,.28f);break;
                case 3:case 7:case 28:m=Paint(.258f,.233f,.205f,.04f,.38f);break;
                case 5:m=Paint(.42f,.445f,.461f,.66f,.67f);break;
                case 6:m=Paint(.45f,.256f,.177f,.05f,.42f);break;
                case 8:m=Paint(.16f,.207f,.234f,.18f,.55f);break;
                case 9:m=Paint(.84f,.8f,.71f,.28f,.42f);break;
                case 10:m=Paint(.236f,.251f,.263f,.48f,.815f);break;
                case 11:m=Paint(.634f,.144f,.088f,.53f,.868f);break;
                case 12:case 13:m=Paint(.84f,.035f,.015f,.42f,.88f);break;
                // Opaque, nonmetallic red enamel covers the brake castings.
                // Retain diffuse colour under the wheel arch without emission.
                case 16:m=Paint(.935f,.122f,.068f,0,.65f);break;
                case 14:case 15:case 20:m=Paint(.75f,.78f,.82f,.94f,.94f);break;
                case 17:m=Paint(.34f,.34f,.351f,.65f,.67f);break;
                case 21:m=Paint(.48f,.512f,.559f,.74f,.74f);break;
                case 18:case 19:m=Paint(.081f,.079f,.073f,0,.24f);break;
                default:m=Paint(.075f,.081f,.089f,.3f,.57f);break;
            }
            if(key==13)m.SetColor("_EmissiveColor",new Color(1250,5,1));
            if(key==14)m.SetColor("_EmissiveColor",new Color(1310,1240,1100));
            finish[key]=m;return m;
        }
        Transform BuildRoadster(){
            var root=new GameObject("Valley GT").transform;
            for(int i=0;i<4;i++){
                var t=rims[i]=new GameObject("Wheel "+i).transform;t.SetParent(root,false);
                t.localPosition=Original(i);
                gtCarriers[i]=GarageNode("GT caliper "+i,root);
                gtCarriers[i].localPosition=t.localPosition;
            }
            foreach(var part in DriverReadyRoadster()){
                int key=part.id%100,assembly=part.id/100;
                var obj=new GameObject(part.mesh.name);
                obj.layer=8;
                obj.AddComponent<MeshFilter>().sharedMesh=part.mesh;
                obj.AddComponent<MeshRenderer>().sharedMaterial=CarSurface(part.mesh,assembly,key,true,CarFinish(key));
                obj.transform.SetParent(root,false);
                // Only the red calipers (116, 216, 316, 416) hang from the
                // steering knuckle. Leave the discs and hubs on the rolling axle.
                if(assembly>=1&&assembly<=4&&key==16)obj.transform.SetParent(gtCarriers[assembly-1],true);
                else if(assembly!=0)obj.transform.SetParent(assembly==5?gtRim:rims[assembly-1],true);
                part.mesh.UploadMeshData(true);fascia.Add(part.mesh);
            }
            town.Plate(root);CabinSky();
            return root;
        }
        void Wheels(float dt){
            CabinPose();MotorPose(dt);
            if(touring)return;
            wheelAngle=(wheelAngle+speed*dt*151)%360;
            for(int i=0;i<4;i++){
                // The source car has a turned front axle in its presentation pose.
                var rest=Quaternion.Euler(0,i<2?30:0,0);
                if(motoring){
                    tires[i].GetWorldPose(out var wheel,out var rotation);
                    rims[i].SetPositionAndRotation(wheel,rotation*rest);
                    // Roll around the axle leaves its right vector unchanged.
                    // Recover the actual steered frame relative to chassis up.
                    var up=car.up;
                    var forward=Vector3.Cross(rotation*Vector3.right,up);
                    gtCarriers[i].SetPositionAndRotation(wheel,Quaternion.LookRotation(forward,up)*rest);
                    continue;
                }
                var steer=Quaternion.Euler(0,i<2?steering*22:0,0);
                rims[i].SetLocalPositionAndRotation(Original(i),steer*Quaternion.AngleAxis(wheelAngle,Vector3.right)*rest);
                gtCarriers[i].SetLocalPositionAndRotation(Original(i),steer*rest);
            }
            float tail=braking?12000:1390;
            reverse.SetColor("_EmissiveColor",speed<-.18f?new Color(4200,4100,3800):Color.black);
            finish[13].SetColor("_EmissiveColor",new Color(tail,tail*.004f,tail*.001f));
        }
    }
}
