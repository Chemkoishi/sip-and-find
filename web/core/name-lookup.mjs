const hasChinese=value=>/\p{Script=Han}/u.test(value);
const valueOf=value=>typeof value==='string'?value.trim():'';
export const normalizeDrinkName=value=>valueOf(value).normalize('NFKC').toLocaleLowerCase('en').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]/gu,'');
export const languageLabel=code=>({en:'英语',fr:'法语',es:'西班牙语',it:'意大利语',pt:'葡萄牙语',de:'德语',sv:'瑞典语',hr:'克罗地亚语',ja:'日语',ru:'俄语'}[code]??'原文');
export function buildNameIndex(recipes){
 const groups=new Map();
 for(const recipe of recipes){
  const name=valueOf(recipe.name),original=valueOf(recipe.originalName??recipe.english),metadata=recipe.nameTranslation;
  if(!name&&!original)continue;
  const key=recipe.familyId??recipe.id??normalizeDrinkName(original||name);
  if(!groups.has(key))groups.set(key,{id:key,chinese:'',original:'',originalLanguage:'und',chineseAliases:[],originalAliases:[],recipeId:recipe.id,recipeIds:[],personal:false,isReference:false,order:groups.size});
  const entry=groups.get(key);entry.recipeIds.push(recipe.id);
  if(!entry.original&&original)entry.original=original;
  if(!entry.original&&!hasChinese(name))entry.original=name;
  const chinese=valueOf(metadata?.chinese??(hasChinese(name)?name:''));
  if(!entry.chinese&&chinese){entry.chinese=chinese;entry.recipeId=recipe.id;entry.personal=recipe.source?.id==='personal';entry.isReference=metadata?.status==='reference';entry.sameName=metadata?.status==='same-name';entry.originalLanguage=metadata?.originalLanguage??'und';}
  if(original)entry.originalAliases.push(original);
  if(chinese)entry.chineseAliases.push(chinese);
  for(const label of [name,...(Array.isArray(recipe.aliases)?recipe.aliases:[])].map(valueOf).filter(Boolean)){
   if(hasChinese(label)&&label!==original)entry.chineseAliases.push(label);else entry.originalAliases.push(label);
  }
 }
 return [...groups.values()].map(entry=>{
  if(!entry.chinese&&normalizeDrinkName(entry.original)==='b52'){entry.chinese='B-52';entry.chineseAliases.push('B-52');entry.sameName=true;}
  entry.chineseAliases=[...new Set(entry.chineseAliases)];entry.originalAliases=[...new Set(entry.originalAliases)];
  // Keep the old programmatic fields for consumers of v2 data; the UI says “原文”.
  entry.english=entry.original;entry.englishAliases=entry.originalAliases;
  entry.status=entry.chinese&&entry.original?'paired':entry.chinese?'missing-original':'missing-chinese';return entry;
 });
}
export function lookupDrinkNames(index,query='',direction='auto'){
 const normalized=normalizeDrinkName(query);if(!normalized)return valueOf(query)?[]:index.filter(x=>x.status==='paired');
 const chineseOnly=['zh-original','zh-en'].includes(direction),originalOnly=['original-zh','en-zh'].includes(direction),found=[];
 for(const entry of index){
  const names=chineseOnly?entry.chineseAliases:originalOnly?entry.originalAliases:[...entry.chineseAliases,...entry.originalAliases];
  const candidates=names.map(name=>({name,normalized:normalizeDrinkName(name)})).filter(x=>x.normalized.includes(normalized));if(!candidates.length)continue;
  candidates.sort((a,b)=>Number(b.normalized===normalized)-Number(a.normalized===normalized)||Number(b.normalized.startsWith(normalized))-Number(a.normalized.startsWith(normalized)));
  const candidate=candidates[0];found.push({...entry,matchedName:candidate.name,exact:candidate.normalized===normalized,rank:candidate.normalized===normalized?0:candidate.normalized.startsWith(normalized)?1:2});
 }
 return found.sort((a,b)=>a.rank-b.rank||Number(b.status==='paired')-Number(a.status==='paired')||a.order-b.order);
}
