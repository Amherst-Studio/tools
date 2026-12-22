using System;
using System.IO;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Amherst {
    public sealed partial class Neighborhood {
        // 4591 in packet 8. Keep only the signed top triangles, in the
        // original east/south frame, before render transfers split the lot.
        // The two surfaces crossing x=720 must not depend on LOD ownership.
        const int GableDrive=217,GablePath=46,GableCaps=22;
        const int PathAt=3*GableDrive,CapAt=PathAt+3*GablePath;
        readonly Vector3[] gableFloor=new Vector3[CapAt+3*GableCaps];
        struct GableLip {
            public float x,z,dx,dz,width,top;
        }
        readonly GableLip[] gableLips=new GableLip[GableCaps/2];
        void ReadGablesApproach(byte[] raw){
            var v=MemoryMarshal.Cast<byte,float>(raw.AsSpan());
            int half=v.Length/2,drive=0,path=0,caps=0;
            for(int k=0;k<half;k+=9){
                float tag=v[half+k];
                int at;
                if(tag==-2)at=drive++*3;
                else if(tag==-17)at=PathAt+path++*3;
                else if(tag==-30)at=CapAt+caps++*3;
                else continue;
                if(drive>GableDrive||path>GablePath||caps>GableCaps)
                    throw new InvalidDataException("Unexpected 4591 surface quantity");
                for(int j=k;j<k+9;j+=3){
                    if(v[half+j]!=tag||!(v[j]>=705&&v[j]<=735&&v[j+2]>=-1132&&v[j+2]<=-1094))
                        throw new InvalidDataException("Unexpected 4591 surface position");
                    gableFloor[at++]=new Vector3(v[j],v[j+1],v[j+2]);
                }
                if(tag!=-30||(caps&1)==0)continue;
                // Each cap is a pair. 7741 is ordered toe to upper landing.
                // Its leading edge is AB. The front stoop faces along BC.
                int n=caps/2;
                bool rear=n<10;
                var a=gableFloor[at-(rear?3:2)];
                var b=gableFloor[at-(rear?2:1)];
                float dx=b.x-a.x,dz=b.z-a.z,w=Mathf.Sqrt(dx*dx+dz*dz);
                if(k+9>=half||v[half+k+9]!=tag||a.y!=b.y||w<1.20f||w>1.41f||
                   Mathf.Abs(a.y-(rear?-21.304f+.186f*n:-19.57f))>.001f)
                    throw new InvalidDataException("Unexpected 4591 stair order");
                gableLips[n]=new GableLip{x=a.x,z=a.z,dx=dx/w,dz=dz/w,width=w,top=a.y};
            }
            if(drive!=GableDrive||path!=GablePath||caps!=GableCaps)
                throw new InvalidDataException("Incomplete 4591 paving or stairs");
        }

        float GablesSurface(Vector2 p,float ground,float top){
            if(p.x<705||p.x>735||p.y< -1132||p.y> -1094)return top;
            float paving=ground;
            // Cull the drive while climbing and the stairs at the curb.
            int first=p.x>724?CapAt:p.x>721?PathAt:0;
            int end=p.x<717?PathAt:p.x<722?CapAt:gableFloor.Length;
            for(int i=first;i<end;i+=3){
                var a=gableFloor[i];
                float x=p.x-a.x,z=p.y-a.z;
                if(Mathf.Abs(x)>3.01f||Mathf.Abs(z)>3.01f)continue;
                var b=gableFloor[i+1]-a;
                var c=gableFloor[i+2]-a;
                float d=b.x*c.z-b.z*c.x;
                if(Mathf.Abs(d)<1e-8f)continue;
                float u=(x*c.z-z*c.x)/d,v=(z*b.x-x*b.z)/d;
                if(u<-.0001f||v<-.0001f||u+v>1.0001f)continue;
                float y=a.y+u*b.y+v*c.y;
                if(y>top)top=y;
                if(i>=PathAt&&i<CapAt)paving=y;
            }
            if(p.x<722)return top;
            // Ease only the root over a 135 mm band centered on each
            // actual nose. Keep tread centers and both landings flat.
            for(int i=0;i<gableLips.Length;i++){
                var lip=gableLips[i];
                float x=p.x-lip.x,z=p.y-lip.z,along=x*lip.dx+z*lip.dz;
                if(along<0||along>lip.width)continue;
                float d=x*lip.dz-z*lip.dx;
                if(Mathf.Abs(d)>=.0675f)continue;
                if(i==10&&paving<=ground)continue;
                float lower=i==0?ground:i==10?paving:gableLips[i-1].top;
                if(Mathf.Abs(top-lower)>.002f&&Mathf.Abs(top-lip.top)>.002f)continue;
                return Mathf.Max(ground,Mathf.Lerp(lower,lip.top,.5f+d/.135f));
            }
            return top;
        }
    }
}
