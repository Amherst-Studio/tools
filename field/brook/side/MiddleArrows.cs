using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // Town 2009 TOA09_PAVE_MARK rings at the Amherst Regional Middle School bus loop.
        // One translation to the 2025 MassGIS frame (+.276 m east, -.935 m south).
        // The surface wear is estimated. Direction follows the existing one-way lanes.
        Mesh middleArrows;
        void InitMiddleArrows(){
            var marks=new PaintData(228);
            int n=0;
            void Place(int value,float[] points,int[] triangles){
                // UV0 is one of the existing pale pavement swatches. UV1 carries
                // the ground texture in the same metre frame as RoadFurniture.
                int color=value+32*value+1024*(value-1);
                var uv=new Vector2(((color&255)+.5f)/256,((color>>8)+.5f)/128);
                foreach(int i in triangles){
                    var p=new Vector2(points[2*i],points[2*i+1]);
                    marks.p[n]=Data.World(p,.012f);
                    marks.grit[n]=(p-new Vector2(144,576))/WorldData.Size;
                    marks.uv[n]=uv;
                    n++;
                }
            }
            // Clipped on the three axes of the 3 m triangular ground grid.
            // Town feature 20246
            Place(24,new float[]{
                307.3216f,594.0f, 307.2312f,593.4159f, 307.7836f,594.0f, 307.7845f,594.8268f,
                307.488f,595.075f, 308.1014f,594.8986f, 307.9068f,595.0932f, 308.3749f,594.6251f,
                308.3568f,594.6432f, 308.0114f,594.7279f, 306.2673f,596.0663f, 306.9308f,595.095f,
                307.1195f,595.5652f, 307.456f,595.544f, 306.7718f,596.2282f, 307.2679f,595.9886f,
                307.5215f,596.4688f, 309.0f,596.8584f, 308.8639f,596.9278f, 309.0f,596.6031f,
                308.2019f,595.7367f, 307.4901f,595.5418f, 307.5939f,595.9719f, 308.6912f,596.5997f,
                308.4787f,596.3517f, 307.8568f,595.5999f, 308.2156f,596.1583f, 307.9154f,596.0295f,
                308.3853f,594.6362f, 309.1061f,596.8044f,
            },new int[]{
                0,1,2,3,4,0,5,6,3,7,8,9,0,2,3,5,3,9,7,9,2,9,3,2,
                10,11,12,13,14,12,10,12,14,15,16,14,17,18,19,5,19,20,20,6,5,21,22,13,
                14,13,15,23,19,18,20,19,24,15,13,22,23,24,19,25,22,21,20,24,26,22,25,27,
                20,26,27,20,27,25,7,28,8,19,29,17,
            });
            // Town feature 20247
            Place(26,new float[]{
                262.7583f,593.6272f, 264.0f,593.1652f, 263.9637f,594.0f, 264.0f,594.0f,
                263.9914f,594.0086f, 264.0f,594.0112f, 264.186f,593.096f, 264.142f,593.1465f,
                264.0826f,593.9145f, 264.0837f,593.9163f, 264.5514f,593.4486f, 264.2581f,593.7419f,
                264.0059f,593.4529f, 264.1031f,593.2015f, 264.0527f,593.8535f, 264.0166f,593.7439f,
                264.0698f,593.2601f, 264.0288f,593.7899f, 264.0424f,593.322f, 264.0209f,593.3865f,
                264.1182f,593.9719f, 264.1396f,594.0f, 265.5923f,593.4405f, 265.5948f,593.7311f,
                264.205f,594.0746f, 264.1591f,594.0256f,
            },new int[]{
                0,1,2,3,2,1,4,2,3,5,4,3,1,6,7,8,9,3,10,11,12,1,7,13,
                14,8,3,15,12,11,1,13,16,17,14,3,1,16,18,15,17,3,1,18,19,12,15,3,
                1,19,12,12,3,1,20,21,3,3,9,20,22,23,10,11,10,23,24,5,25,3,21,5,
                25,5,21,
            });
            // Town feature 20248
            Place(20,new float[]{
                275.3119f,603.0f, 275.911f,601.8869f, 276.0f,602.3351f, 275.6423f,603.0f,
                276.0f,601.9348f, 274.926f,603.0f, 274.9327f,602.9545f, 274.9495f,603.0f,
                275.5329f,603.4357f, 275.5629f,603.4371f, 274.7419f,604.2581f, 275.4193f,603.4146f,
                274.9559f,603.0174f, 275.4655f,603.426f, 275.159f,603.284f, 274.9854f,603.0778f,
                275.0209f,603.1353f, 275.1081f,603.2389f, 275.0619f,603.1891f, 275.7999f,603.4083f,
                274.7121f,604.4618f, 275.7349f,603.425f, 275.6006f,603.4388f, 275.6682f,603.4352f,
                276.167f,602.0246f,
            },new int[]{
                0,1,2,2,3,0,4,2,1,5,6,7,8,9,10,0,3,11,5,7,12,13,8,10,
                14,0,11,5,12,15,11,13,10,5,15,16,14,11,10,10,5,16,17,14,10,10,16,18,
                18,17,10,19,20,21,10,9,22,21,20,23,10,22,23,10,23,20,4,24,2,
            });
            if(n!=marks.p.Length)throw new System.InvalidOperationException("Middle School arrows");
            var mesh=new Mesh{name="Middle School bus loop arrows"};
            mesh.SetVertices(marks.p);mesh.SetUVs(0,marks.uv);mesh.SetUVs(1,marks.grit);
            mesh.SetTriangles(marks.faces,0,true);
            mesh.RecalculateNormals();mesh.SetTangents(marks.tangents);
            mesh.UploadMeshData(true);
            loopMeshes.Add(mesh);
            middleArrows=mesh;
        }
        void DrawMiddleArrows(Vector3 eye,RenderParams args){
            var bounds=middleArrows.bounds;
            if(bounds.SqrDistance(eye)>148*148||!GeometryUtility.TestPlanesAABB(planes,bounds))return;
            if(!active.ContainsKey(new Vector2Int(1,4))||!active.ContainsKey(new Vector2Int(2,4)))return;
            args.material=stripeFinish;
            args.receiveShadows=true;
            Graphics.RenderMesh(args,middleArrows,0,Matrix4x4.identity);
        }
    }
}
