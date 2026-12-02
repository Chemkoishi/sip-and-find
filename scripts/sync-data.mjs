import {readFile,writeFile} from 'node:fs/promises';
import {byId} from '../web/core/catalog.mjs';
export async function syncData(){
 const recipes=JSON.parse(await readFile('web/data/recipes.json','utf8'));
 const seen=new Set();
 if(!Array.isArray(recipes)||!recipes.length)throw new Error('配方库不能为空');
 for(const r of recipes){
  if(!r.id||seen.has(r.id))throw new Error(`配方 ID 缺失或重复：${r.id}`);seen.add(r.id);
  if(!r.name||!r.english||!r.glass||!r.steps?.length||!r.ingredients?.length)throw new Error(`配方字段不完整：${r.id}`);
  let sourceUrl;try{sourceUrl=new URL(r.source?.url);}catch{throw new Error(`请核对配方来源地址：${r.id}`);}
  if(sourceUrl.protocol!=='https:'||!['iba-world.com','www.thecocktaildb.com','github.com','www.liquor.com','www.campari.com','www.diffordsguide.com','www.arnaudsrestaurant.com','www.stgermainliqueur.com','www.baileys.com'].includes(sourceUrl.hostname))throw new Error(`配方来源不在允许列表：${r.id}`);
  for(const i of [...r.ingredients,...(r.garnishes??[])]){
   if(!byId[i.id]||byId[i.id].inventoryOnly||!i.amount)throw new Error(`材料或用量无效：${r.id}/${i.id}`);
   for(const id of i.anyOf??[])if(!byId[id])throw new Error(`替代材料无效：${id}`);
  }
  for(const id of r.methods??[])if(byId[id]?.category!=='method')throw new Error(`做法无效：${id}`);
 }
 await writeFile('web/data/recipes.mjs','// Generated from recipes.json; edit JSON, then run scripts/sync-data.mjs.\nexport default '+JSON.stringify(recipes,null,2)+';\n');
 console.log(`配方数据检查通过：${recipes.length} 款。`);
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/sync-data.mjs'))await syncData();
