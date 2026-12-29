// Amherst Central Business District NRHP 91001859, 2015 USGS roof returns,
// OSM polygons and shop nodes. Materials, tenant mix and individual doors
// are a period blend. Shop names identify fronts and may be historical.
// [center x, z, principal roof y or null for existing survey, floor count,
// masonry, exterior faces keyed by source polygon edge]. Positive edge u
// always runs from viewer's left to right. Datum is 95 m.
export const blocks=[
 [-376.6,1571.2,15.84,3,'cherry',{
    0:['cook',10,['Subway','Amherst Books','8 Main'],[.33,.45,.22]],
    1:['return',5,['2 Main','Subway'],[.364,.636]]}],
 [-359.5,1564.6,14.65,3,'milk',{0:['holland',3,["Russell’s"]]}],
 [-353.3,1569.5,13.8,3,'umber',{2:['marsh',3,['Pasta e Basta']]}],
 [-339.6,1567.1,null,3,'milk',{0:['nash',8,['Insomnia Cookies','Clay’s','Crazy Noodles']]}],
 [-319.7,1558.8,11.1,3,'cherry',{5:['lincoln',9,['Amethyst Gems','40 Main','LimeRed'],[.42,.16,.42]]}],
 [-291.1,1556.1,3.05,1,'umber',{3:['plain',4,['Formosa']],5:['plain',3,['Main Street']]}],
 [-376.2,1547.6,13.69,3,'kiln',{1:['thompson',11,['The Taste','MoMo','Kwench','Asian Taste'],[.238,.25,.253,.259]]}],
 [-380,1532,5.28,1,'cherry',{0:['plain',1,["Antonio’s Pizza"]]}],
 [-378.2,1524.4,null,2,'umber',{1:['cap',4,['North Pleasant']]}],
 [-378.3,1517.4,5.54,1,'milk',{0:['plain',1,['Pleasant']]}],
 [-378.7,1499.4,6.64,2,'cherry',{0:['hood',5,['Amherst Oyster Bar']],2:['cap',4,['Stackers Pub']]}],
 [-378.3,1477,null,2,'kiln',{6:['cap',4,['Bistro 63']]}],
 [-374.3,1467.6,6.75,2,'milk',{0:['hood',3,['Moge Tee']]}],
 [-362.6,1422.3,null,1,'umber',{4:['plain',4,['Pita Pockets','Panda East']],5:['plain',1,['Café']]}],
 [-383.4,1278.9,-.68,1,'kiln',{0:['arcade',14,['Toy Box','Lili’s','Amherst Optical','Botanica','Zanna'],[.18,.13,.13,.17,.39]]}],
 [-432.9,1296.5,2.21,2,'milk',{6:['cap',2,['Share Coffee']]}],
 [-437.9,1302.4,-.28,1,'cherry',{11:['plain',2,['Buttercup']]}],
 [-434.6,1309.2,-.33,1,'milk',{1:['plain',1,['Floral Affairs']]}],
 [-436.6,1321.2,.14,1,'umber',{0:['plain',3,['Bruegger’s Bagels']]}],
 [-438.6,1412,2.34,1,'milk',{4:['plain',3,['UMass Downtown']]}],
 [-436.5,1428.3,2.48,1,'kiln',{1:['plain',2,['La Veracruzana']],3:['plain',4,['Sandy’s','Miss Saigon']]}],
 [-449.5,1455.8,4.42,1,'umber',{12:['arcade',7,['CVS Pharmacy']]}],
 [-442,1475.3,10.43,2,'cherry',{8:['station',5,[]]}],
 [-434.9,1506.3,null,3,'kiln',{1:['hood',2,['Ten One']],3:['hood',2,['The Works']],5:['hood',2,['48 Pleasant']]}],
 [-431.6,1539.8,null,1,'umber',{4:['plain',2,['The Drake']],6:['plain',5,['DP Dough','McMurphy’s']]}],
 [-432.8,1551.3,null,2,'cherry',{0:['stone',3,[]],1:['bank',5,['AmherstWorks']]}],
 [-421.1,1603,null,2,'umber',Object.fromEntries([0,2,3,4,5,6,7,8,9,10,11].map(i=>[i,['modern',2,i===5?['Bank of America']:[]]]))],
 [-424.9,1627.6,15.69,3,'cherry',{1:['savings',5,['Savings Bank','Antiques']]}],
 [-421.7,1645.2,null,3,'kiln',{1:['williams',10,['Fresh Side','35 Pleasant','31 Pleasant'],[.406,.29,.304]]}],
 [-433.1,1664.2,15.22,3,'milk',{1:['cutler',8,['A. J. Hastings']]}],
 [-422.1,1676.6,10.17,2,'timber',{0:['bookshop',4,['Jeffery Amherst Bookshop']]}],
 [-431.7,1696.3,16.14,4,'cherry',{5:['hunt',12,['Collective Copies','La Veracruzana'],[.43,.57]]}],
 [-459.5,1624,12.23,2,'kiln',{16:['cap',5,['Amherst Coffee']],18:['plain',1,['Cinema']]}],
 [-362.3,1361.1,3.81,1,'cherry',{2:['postSide',2,[]],4:['post',3,[]],6:['postSide',2,[]]}],
 [-361.6,1396.4,2.99,2,'shingle',{0:['meeting',3,[]]}]
]
export const facades=new Map(blocks.map(([x,z,y,levels,brick,faces])=>[[x,z].join(),{y,levels,brick,faces}]))
// Punctuation and lettering are original. Some shopfronts deliberately
// recall older Amherst, including the bookshop on South Pleasant.
export const styles={
 'Amherst Books':[0,0,2],'Subway':[3,1,2],'8 Main':[0,0,0],'Russell’s':[1,0,0],
 'Pasta e Basta':[2,2,1],'Clay’s':[0,2,0],'Crazy Noodles':[3,1,1],
 'Amherst Oyster Bar':[0,0,0],'The Works':[2,1,1],'Insomnia Cookies':[4,1,0],
 'A. J. Hastings':[0,0,3],'Jeffery Amherst Bookshop':[1,0,4],'Fresh Side':[3,2,1],
 'Laughing Dog':[3,1,5],'Collective Copies':[0,0,0],'Toy Box':[1,1,0],
 'Lili’s':[3,2,0],'Share Coffee':[3,1,0],'Bank of America':[4,1,0],
 'Cinema':[1,1,0],'Antonio’s Pizza':[1,1,0],'Stackers Pub':[3,0,1],
 'US Post Office':[3,0,0],'Amherst Fire Department':[0,0,0],
 'AMHERST   •   MASSACHUSETTS':[4,0,0],'Cook’s Block   1881':[2,0,0],
 'Marsh Block':[2,0,0],'Hunt Block':[2,0,0],'Unitarian Meetinghouse':[2,0,0],
 'Amherst Cinema':[0,0,0],'Pleasant':[3,0,0]
}
// Keep the baked atlas and door keys stable. The Hunt restaurant uses the
// existing La Veracruzana lettering, leaving the old tenant's slot reserved.
export const signs=[...new Set([...blocks.flatMap(([, , , , ,faces])=>Object.values(faces).flatMap(
 ([kind,,names])=>kind==='hunt'?[names[0],'Laughing Dog']:names
)),...Object.keys(styles)])]
export const paint=[['#24201d','#ebd3a6'],['#762d29','#fff1cf'],['#e7d9bd','#26322b'],['#20453c','#ffefcf'],['#20334b','#f5deb3'],['#574534','#e9e0bd']]
export function swatch(name){
 const index=signs.indexOf(name)
 if(index<0)throw Error('Unknown front '+name)
 const [p,f,a]=styles[name]??[index%paint.length,index%3,(index+4)%3]
 return {index,p,f,a,background:paint[p][0],letter:paint[p][1]}
}

// Axis of the division, position of the roof break and rear elevation.
// Negative x means the principal elevation is west of the step.
export const steps=new Map([
 [-442,['x',-441.5,4.28]],[-422.1,['x',-423.4,7.07]],
 [-431.7,['x',-436.9,8.37]],[-424.9,['x',-428.5,8.16]],
 [-433.1,['x',-436.7,12.44]],[-376.2,['-x',373.31,6.46]],
 [-359.5,['z',1565.8,9.81]],[-353.3,['z',1565.2,9.76]],
 [-291.1,['z',1558.4,5.93]]
])
export const shelfFronts=['Amherst Books','A. J. Hastings','Jeffery Amherst Bookshop','Toy Box','Amethyst Gems']
