import {readFile,writeFile}from'node:fs/promises';
const names=JSON.parse(await readFile('web/data/drink-names.json','utf8'));
const csv=value=>'"'+String(value??'').replaceAll('"','""')+'"';
const labels={existing:'沿用中文名',reference:'参考译名','same-name':'同写编码名'};
const rows=[['名称组标识','中文名称','原文名称','原语种','译名类型','备注'],...Object.entries(names).map(([id,n])=>[id,n.chinese,n.original,n.originalLanguage,labels[n.status],n.note])];
await writeFile('database/drink-names.csv','\ufeff'+rows.map(r=>r.map(csv).join(',')).join('\r\n')+'\r\n');console.log('Name comparison CSV: '+Object.keys(names).length+' groups.');
