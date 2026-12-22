using UnityEngine;
using System.Collections.Generic;

namespace Amherst {
    public sealed partial class Homecoming {
        enum CarSkin { Brake, Sidewall, Hub, Rim, Hide }
        readonly Dictionary<CarSkin,Texture2D> carGrain=new();
        readonly Dictionary<int,Material> carTrim=new();

        // Paint each small surface once at garage construction. A circular
        // projection keeps radial details continuous without a seam. Mips
        // suppress shimmer as the tread edge moves across the screen.
        Texture2D SurfaceGrain(CarSkin type){
            if(carGrain.TryGetValue(type,out var map))return map;
            int size=type==CarSkin.Sidewall?512:type==CarSkin.Brake?256:128;
            var tex=new Texture2D(size,size,TextureFormat.RGBA32,true,false){
                name="Vehicle "+type,filterMode=FilterMode.Trilinear,anisoLevel=4,
                wrapMode=type==CarSkin.Hide?TextureWrapMode.Repeat:TextureWrapMode.Clamp
            };
            var pixels=new Color32[size*size];
            for(int i=0;i<pixels.Length;i++){
                int x=i%size,y=i/size;
                float u=(x+.5f)*2/size-1,v=(y+.5f)*2/size-1;
                float r=Mathf.Sqrt(u*u+v*v),a=Mathf.Atan2(v,u);
                float noise=(((x*37+y*199+x*y*43)^((x+97*y)*367))&31)-16;
                float tone;int blue=0;
                switch(type){
                    case CarSkin.Brake:
                        // Vent holes on three staggered swept tracks and a
                        // brushed friction band inside the outer chamfer.
                        tone=r<.55f?80:r<.57f?111:r>.968f?92:
                            158+8*Mathf.Sin(r*352)+7*Mathf.Sin(r*128)+noise*.44f;
                        if(r>.59f&&r<.94f){
                            float row=Mathf.Round((r-.641f)/.128f);
                            float dy=r-(.641f+row*.128f);
                            float dx=Mathf.Sin(15*a+row*.85f)*r/15;
                            float d=dx*dx+dy*dy;
                            if(d<.00053f)tone=d<.00029f?43:109;
                        }
                        blue=-4;
                        break;
                    case CarSkin.Sidewall:
                        tone=43+noise*.17f;
                        if(r>.815f&&r<.927f)tone=48+4*Mathf.Sin(112*a);
                        if(Mathf.Abs(r-.81f)<.005f||Mathf.Abs(r-.919f)<.006f)tone=61;
                        if(r>.935f)tone=Mathf.Sin(48*a+105*r)>.44f?29:45;
                        break;
                    case CarSkin.Hub:
                        tone=r>.925f?154:r>.82f?71:r>.74f?182:r<.36f?100:51;
                        break;
                    case CarSkin.Rim:
                        tone=r<.12f?100:r<.154f?170:r>.922f?248:224;
                        break;
                    default:
                        // Fine perforations and a subtle rubbed grain on the
                        // seats. Separate bolsters keep their original dyes.
                        float s=(x+((y/8)%2)*4)%8-3.5f,t=y%8-3.5f;
                        tone=s*s+t*t<2?142:243+noise*.58f;
                        break;
                }
                byte value=(byte)tone;
                pixels[i]=new Color32(value,value,(byte)(value+blue),255);
            }
            tex.SetPixels32(pixels);tex.Apply(true,true);
            carGrain.Add(type,tex);
            return tex;
        }

        Material CarSurface(Mesh mesh,int assembly,int key,bool gt,Material source){
            CarSkin skin;
            if(assembly>=1&&assembly<=4){
                if(key==(gt?17:18))skin=CarSkin.Brake;
                else if(key==(gt?18:8))skin=CarSkin.Sidewall;
                else if(!gt&&key==16)skin=CarSkin.Hub;
                else if(key==(gt?21:17))skin=CarSkin.Rim;
                else return source;
            }else if(assembly==0&&key==6)skin=CarSkin.Hide;
            else return source;
            var pos=mesh.vertices;
            var uv=new Vector2[pos.Length];
            var center=mesh.bounds.center;
            // The two front GT wheels were authored at -30 degrees.
            var right=gt&&assembly<=2?new Vector3(-.5f,0,.8660254f):Vector3.forward;
            for(int i=0;i<pos.Length;i++){
                var d=pos[i]-center;
                uv[i]=skin==CarSkin.Hide?new Vector2(d.x+.26f*d.z,d.y-.59f*d.z)/.118f:
                    new Vector2(Vector3.Dot(d,right),d.y)/mesh.bounds.size.y+Vector2.one*.5f;
            }
            mesh.uv=uv;
            mesh.RecalculateTangents();
            int index=(gt?100:0)+key;
            if(carTrim.TryGetValue(index,out var result))return result;
            result=new Material(source){name="Motor pool "+skin};
            result.SetTexture("_BaseColorMap",SurfaceGrain(skin));
            if(skin!=CarSkin.Hide){
                result.SetColor("_BaseColor",skin==CarSkin.Rim?new Color(.82f,.84f,.87f):Color.white);
                result.SetFloat("_Metallic",skin==CarSkin.Sidewall?0:skin==CarSkin.Brake?.61f:.77f);
                result.SetFloat("_Smoothness",skin==CarSkin.Sidewall?.31f:skin==CarSkin.Brake?.49f:.725f);
            }
            carTrim.Add(index,result);
            return result;
        }
        void ReleaseCarSurfaces(){
            foreach(var m in carTrim.Values)Destroy(m);
            foreach(var t in carGrain.Values)Destroy(t);
        }
    }
}
