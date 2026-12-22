using System;
using System.IO;
using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // The 4591 far heads are mostly independent triangles smaller than
        // a pixel. Connect their outer florets to the stem and apex. All
        // positions come from the existing draped plant, so a grade change
        // cannot leave the centre floating above the original stem.
        static void FillHydrangeas4591(SurfaceBuffers part,int from){
            // In bed-plants.mjs each stem owns 8 stalk, 36 leaf and 42
            // petal triangles. Four runs in the compacted bed have 9,6,4,4.
            // Sort outer florets 13..20 around the stem by angle (2.4*i).
            int Outer(int i)=>i switch{0=>16,1=>19,2=>14,3=>17,4=>20,5=>15,6=>18,_=>13};
            var p=part.vertices;
            int next=from;
            void Vertex(Vector3 v,Vector3 normal,Vector2 tint){
                p[next]=v;part.normals[next]=normal;part.uv[next]=tint;
                part.order[next]=FlipIndex(next-next%3,next);
                next++;
            }
            void Run(int first,int count){
                for(int j=0;j<count;j++){
                    int stem=3*(first+86*j),petal=stem+3*44;
                    // Opposite points on the upper stem ring. The two
                    // vertices of the highest floret give the upper hub.
                    var foot=(p[stem+2]+p[stem+14])*.5f;
                    var apex=(p[petal]+p[petal+1])*.5f;
                    var tint=part.uv[petal+6];
                    Vector3 Rim(int i){
                        int index=petal+6*Outer(i);
                        var d=(p[index]+p[index+1])*.5f-foot;
                        d.y=0;
                        var point=p[index];
                        for(int k=1;k<6;k++)if(Vector3.Dot(p[index+k]-point,d)>0)point=p[index+k];
                        return point;
                    }
                    Vector3 Side(Vector3 q){
                        var d=q-foot;
                        d.y=.047f;
                        return d.normalized;
                    }
                    var a=Rim(7);
                    for(int i=0;i<8;i++){
                        var b=Rim(i);
                        Vertex(apex,Vector3.up,tint);Vertex(a,Side(a),tint);Vertex(b,Side(b),tint);
                        Vertex(foot,Vector3.down,tint);Vertex(b,Side(b),tint);Vertex(a,Side(a),tint);
                        a=b;
                    }
                }
            }
            Run(228,9);Run(1458,6);Run(1974,4);Run(2516,4);
            if(next!=part.vertexCount)throw new InvalidDataException("4591 flower count");
        }

        // Called immediately after TakeBendHouse, before material compression.
        // Here offsets are LOCAL triangle numbers after the leaf and house
        // passes. Nothing depends on the raw stream length of packet 8.
        void TransferGablesGarden(int packet,SurfaceBuffers b){
            int expected,hx,hz,count;
            (int first,int length)[] spans;
            switch(packet){
                case 4:
                    expected=12207;hx=8;hz=-15;count=5318;
                    spans=new[]{(2180,2514),(8623,516),(9919,2288)};
                    break;
                case 6:
                    expected=10551;hx=8;hz=-16;count=5672;
                    spans=new[]{(1944,3120),(7291,516),(8515,2036)};
                    break;
                case 7:
                    expected=8266;hx=10;hz=-15;count=816;
                    spans=new[]{(7048,816)}; // 1989 only. Do not include 1991.
                    break;
                case 8:
                    // 4591. Front border, 2454 hydrangea and front perennials.
                    // Exclude the mailbox beds and the hosta west of x=720.
                    expected=8231;hx=10;hz=-16;count=2992;
                    spans=new[]{(1963,1458),(6367,516),(7213,1018)};
                    break;
                default:return;
            }
            if(b.vertexCount!=3*expected)throw new InvalidDataException("Changed garden owner "+packet);
            int n=3*count,kept=0,next=0,start=0;
            var part=new SurfaceBuffers{vertices=new Vector3[n],normals=new Vector3[n],
                uv=new Vector2[n],order=new int[n],vertexCount=n};
            // Partition only the swatch faces. Relocate the complement
            // once, including dormant vertices used by the contact reader.
            foreach(var run in spans){
                TakeStrollRun(b.groups[0],run.first,run.length);
                int a=3*run.first,len=3*run.length;
                if(a<start||a+len>b.vertexCount)throw new InvalidDataException("Garden order");
                CopyBendLeafRange(b,a,part,next,len);
                if(start!=kept)CopyBendLeafRange(b,start,b,kept,a-start);
                next+=len;kept+=a-start;start=a+len;
            }
            if(next!=n||start-kept!=n)throw new InvalidDataException("Incomplete garden");
            CopyBendLeafRange(b,start,b,kept,b.vertexCount-start);
            b.vertexCount-=n;
            for(int group=0;group<b.groupCount;group++){
                var ids=b.groups[group];
                for(int j=0;j<ids.Count;j+=3){
                    int original=ids[j],offset=0;
                    if(original%3!=0||ids[j+1]!=original+2||ids[j+2]!=original+1)
                        throw new InvalidDataException("Garden winding");
                    foreach(var run in spans){
                        if(original<3*run.first)break;
                        if(original<3*(run.first+run.length))throw new InvalidDataException("Garden material");
                        offset+=3*run.length;
                    }
                    ids[j]-=offset;ids[j+1]-=offset;ids[j+2]-=offset;
                }
            }
            // A garden is wholly inside one 72 m patch. Near and far grids
            // share these elevation knots. No runtime lookup per vertex.
            int left=72*hx,top=72*hz;
            var knots=new float[625];
            for(int j=0;j<=24;j++)for(int i=0;i<=24;i++)
                knots[j*25+i]=Data.Height(new Vector2(left+3*i,top+3*j));
            float Grade(Vector3 v,int dx,int dz){
                float s=(v.x-left)/dx,t=(-v.z-top)/dz;
                int i=(int)s,j=(int)t;
                s-=i;t-=j;
                int step=dx/3,row=25*(dz/3),k=i*step+j*row;
                float a=knots[k+step],c=knots[k+row];
                return s+t<=1f?a*s+c*t+knots[k]*(1f-s-t):
                    a*(1f-t)+c*(1f-s)+knots[k+step+row]*(s+t-1f);
            }
            var lift=new float[n];
            for(int i=0;i<n;i++){
                var v=part.vertices[i];
                if(v.x<left||v.x>=left+72||-v.z<top||-v.z>=top+72)
                    throw new InvalidDataException("Garden outside half cell");
                part.order[i]=FlipIndex(i-i%3,i);
                lift[i]=v.y-Grade(v,3,3);
            }
            var item=new StrollPart{cell=new Vector2Int(hx>>1,hz>>1),x=left+36,z=top+36,layer=0};
            var close=UploadSurface(part,-3);
            strollMeshes.Add(close);
            item.close=Make(transform,"Cherry garden "+packet,close,fronts[0]);
            if(packet==8){
                if(n!=2992*3)throw new InvalidDataException("4591 garden source");
                int far=n+23*16*3;
                Array.Resize(ref part.vertices,far);
                Array.Resize(ref part.normals,far);
                Array.Resize(ref part.uv,far);
                Array.Resize(ref part.order,far);
                part.vertexCount=far;
            }
            // Preserve source colours, winding and near normals. Refit far
            // vertices to the same grade offsets and recompute plane normals.
            static int Step(int i)=>i==0?6:i==1?12:36;
            for(int g=0;g<9;g++){
                int dx=Step(g%3),dz=Step(g/3);
                var v=part.vertices;
                for(int i=0;i<n;i++)v[i].y=Grade(v[i],dx,dz)-.54f+lift[i];
                for(int i=0;i<n;i+=3){
                    var N=Vector3.Cross(v[i+2]-v[i],v[i+1]-v[i]);
                    float size=N.magnitude;
                    if(!(size>0))throw new InvalidDataException("Collapsed garden face");
                    part.normals[i]=part.normals[i+1]=part.normals[i+2]=N/size;
                }
                if(packet==8)FillHydrangeas4591(part,n);
                item.far[g]=UploadSurface(part,-3);
                strollMeshes.Add(item.far[g]);
            }
            stroll.Add(item);
        }
    }
}

