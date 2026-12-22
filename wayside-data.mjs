import records from '../src/wayside.json' with {type:'json'}
export const sites=new Map(records.sites.map(row=>[row[0],row]))
export const spans=records.spans
