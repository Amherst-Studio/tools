using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // Regional High School Drive, south traffic-calming point. OSM 6300399597,
        // checked against MassGIS spring 2025 tile 19/156541/193875. The light
        // returns are interrupted between eastings 290.24 and 291.34. No change
        // to vehicle grade, walk contact, signs, traffic logic or lane markings.
        Mesh schoolBand;
        void InitSchoolBand(){
            // The two surveyed spans are about .28 m across. Width variation,
            // worn edge chips and the neutral tonal steps are interpretations.
            // Facets are pre-cut on x, z and x+z multiples of 3, as on the road.
            // A single mesh carries the asphalt grain continuously across x=288.
            var band=new PaintData(246);
            int n=0;
            void Patch(int shade,params float[] xz){
                int color=shade+32*shade+1024*(shade-1);
                var uv=new Vector2(((color&255)+.5f)/256,((color>>8)+.5f)/128);
                void Add(int k){
                    var p=new Vector2(xz[k],xz[k+1]);
                    band.p[n]=Data.World(p,.012f); // RoadFurniture marking bias
                    band.uv[n]=uv;
                    band.grit[n]=(p-new Vector2(144,864))/WorldData.Size;
                    n++;
                }
                for(int j=4;j<xz.Length;j+=2){
                    Add(0);Add(j-2);Add(j);
                }
            }
            Patch(20, 286.043f,974.324f, 286.098f,974.277f, 286.098f,974.477f, 286.043f,974.444f);
            Patch(20, 286.098f,974.277f, 286.36f,974.296f, 286.36f,974.547f, 286.098f,974.477f);
            Patch(21, 286.36f,974.296f, 286.61f,974.287f, 286.61f,974.558f, 286.36f,974.547f);
            Patch(21, 286.61f,974.287f, 286.75f,974.339f, 286.75f,974.571f, 286.61f,974.558f);
            Patch(21, 286.75f,974.339f, 286.88f,974.319f, 286.88f,974.596f, 286.75f,974.571f);
            Patch(20, 286.88f,974.319f, 287.17f,974.348f, 287.17f,974.627f, 286.88f,974.596f);
            Patch(20, 287.17f,974.348f, 287.41f,974.383f, 287.41f,974.631f, 287.17f,974.627f);
            Patch(19, 287.41f,974.383f, 287.73f,974.408f, 287.73f,974.609f, 287.41f,974.631f);
            Patch(19, 287.73f,974.408f, 287.77f,974.408f, 287.77f,974.654f, 287.73f,974.609f);
            Patch(19, 287.77f,974.408f, 288f,974.4355f, 288f,974.6751f, 287.77f,974.654f);
            Patch(19, 288f,974.4355f, 288.13f,974.451f, 288.13f,974.687f, 288f,974.6751f);
            Patch(20, 288.13f,974.451f, 288.47f,974.468f, 288.47f,974.53f, 288.295f,974.705f, 288.13f,974.687f);
            Patch(20, 288.47f,974.53f, 288.47f,974.724f, 288.295f,974.705f);
            Patch(21, 288.47f,974.468f, 288.5343f,974.4657f, 288.47f,974.53f);
            Patch(21, 288.5343f,974.4657f, 288.61f,974.463f, 288.61f,974.733f, 288.47f,974.724f, 288.47f,974.53f);
            Patch(22, 288.61f,974.463f, 288.82f,974.477f, 288.82f,974.767f, 288.61f,974.733f);
            Patch(23, 288.82f,974.477f, 289.11f,974.497f, 289.11f,974.8f, 288.82f,974.767f);
            Patch(23, 289.11f,974.497f, 289.18f,974.538f, 289.18f,974.786f, 289.11f,974.8f);
            Patch(23, 289.18f,974.538f, 289.21f,974.511f, 289.21f,974.789f, 289.18f,974.786f);
            Patch(23, 289.21f,974.511f, 289.72f,974.534f, 289.72f,974.814f, 289.21f,974.789f);
            Patch(22, 289.72f,974.534f, 289.91f,974.576f, 289.91f,974.821f, 289.72f,974.814f);
            Patch(20, 289.91f,974.576f, 290.16f,974.614f, 290.16f,974.799f, 289.91f,974.821f);
            Patch(19, 290.16f,974.614f, 290.24f,974.696f, 290.24f,974.806f, 290.16f,974.799f);
            Patch(19, 291.344f,974.882f, 291.42f,974.878f, 291.42f,975f, 291.3891f,975f, 291.344f,974.949f);
            Patch(19, 291.42f,975f, 291.42f,975.035f, 291.3891f,975f);
            Patch(20, 291.42f,974.878f, 291.6f,974.852f, 291.6f,975f, 291.42f,975f);
            Patch(20, 291.6f,975f, 291.6f,975.101f, 291.42f,975.035f, 291.42f,975f);
            Patch(20, 291.6f,974.852f, 291.95f,974.876f, 291.95f,975f, 291.6f,975f);
            Patch(20, 291.95f,975f, 291.95f,975.105f, 291.6f,975.101f, 291.6f,975f);
            Patch(20, 291.95f,974.876f, 292.06f,974.881f, 292.06f,975f, 291.95f,975f);
            Patch(20, 292.06f,975f, 292.06f,975.157f, 291.95f,975.105f, 291.95f,975f);
            Patch(20, 292.06f,974.881f, 292.19f,974.918f, 292.19f,975f, 292.06f,975f);
            Patch(20, 292.19f,975f, 292.19f,975.172f, 292.06f,975.157f, 292.06f,975f);
            Patch(20, 292.19f,974.918f, 292.34f,974.911f, 292.34f,975f, 292.19f,975f);
            Patch(20, 292.34f,975f, 292.34f,975.166f, 292.19f,975.172f, 292.19f,975f);
            Patch(21, 292.34f,974.911f, 292.55f,974.941f, 292.55f,975f, 292.34f,975f);
            Patch(21, 292.55f,975f, 292.55f,975.185f, 292.34f,975.166f, 292.34f,975f);
            Patch(20, 292.55f,974.941f, 292.74f,974.953f, 292.74f,975f, 292.55f,975f);
            Patch(20, 292.74f,975f, 292.74f,975.182f, 292.55f,975.185f, 292.55f,975f);
            Patch(19, 292.74f,974.953f, 292.7672f,975f, 292.74f,975f);
            Patch(19, 292.7672f,975f, 292.78f,975.022f, 292.78f,975.105f, 292.74f,975.182f, 292.74f,975f);
            if(n!=band.p.Length)throw new System.InvalidOperationException("Regional drive paint extent");
            var mesh=new Mesh{name="Regional High School Drive, worn transverse strip"};
            mesh.SetVertices(band.p);
            mesh.SetUVs(0,band.uv);
            mesh.SetUVs(1,band.grit);
            mesh.SetTriangles(band.faces,0,true);
            mesh.RecalculateNormals();
            mesh.SetTangents(band.tangents);
            mesh.UploadMeshData(true);
            loopMeshes.Add(mesh);
            schoolBand=mesh;
        }
        void DrawSchoolBand(Vector3 eye,RenderParams args){
            var bounds=schoolBand.bounds;
            if(bounds.SqrDistance(eye)>148*148||!GeometryUtility.TestPlanesAABB(planes,bounds))return;
            if(!active.ContainsKey(new Vector2Int(1,6))||!active.ContainsKey(new Vector2Int(2,6)))return;
            args.material=stripeFinish;
            args.receiveShadows=true;
            Graphics.RenderMesh(args,schoolBand,0,Matrix4x4.identity);
        }
    }
}
