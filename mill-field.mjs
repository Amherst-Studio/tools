import trail from '../Unity/Assets/Resources/MillSurvey.json' with {type:'json'}
const course=trail.mill280487388
export function riverZ(x){
 const i=x>=course[1][0]?1:x>=course[2][0]?2:x>=course[3][0]?3:4
 const [a,z]=course[i-1],[b,Z]=course[i]
 return z+(Z-z)*(x-a)/(b-a)
}
export const waterLevel=x=>-34.27+(x+395)*.016
export const span=x=>6.25+.65*Math.sin(x*.344)+.45*Math.sin(x*.923)+Math.max(0,Math.min(5,(-x-452)*.74))
export const reach=x=>span(x)+2.66+Math.max(0,Math.min(1,(-x-450)*.28))*2.05
export const pathX=z=>{let i=1,p=trail.beach545329497
 while(i<p.length-1&&z<p[i][1])i++
 const [a,y]=p[i-1],[b,Y]=p[i]
 return a+(b-a)*(z-y)/(Y-y)
}
