export function addRoadSigns(names,signs){
    const required=new Set()
    for(const row of signs){
        for(const name of [row[6],row[7]]){
            if(typeof name==='string'&&name.trim())required.add(name)
        }
    }
    // Sort only the additions so existing atlas slots stay fixed.
    const labels=[...required].sort()
    for(const name of labels)names.add(name)
    if(names.size>1024)throw Error('Sign count '+names.size+' exceeds 1024')
    return labels
}

export function validateRoadSigns(index,labels){
    const missing=labels.filter(name=>!Object.hasOwn(index,name))
    if(missing.length)throw Error('Missing street signs: '+missing.join(', '))
}
