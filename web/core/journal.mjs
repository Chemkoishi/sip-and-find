import {scaleAmount} from './units.mjs';
import {familyKey} from './collection.mjs';

// Keep the data necessary to reproduce a drink, independent of the live
// recipe. Do not copy photos or the whole source record into each revision.
export function recipeSnapshot(r){
  const items=[...r.ingredients,...(r.garnishes??[]).map(i=>({...i,optional:true}))];
  return {id:r.id,familyId:familyKey(r),parentId:r.parentId||undefined,name:r.name,
    english:r.originalName||r.english||'',glass:r.glass??'',servings:r.servings||1,
    methods:[...r.methods],steps:[...r.steps],notes:[r.notes,r.garnishText].filter(Boolean).join('\n'),
    ingredients:items.map(i=>({id:i.id,amount:i.amount,optional:Boolean(i.optional),
      ...(i.anyOf?.length?{anyOf:[...i.anyOf]}:{})}))};
}

export function logSnapshot(r,servings){
  const result=recipeSnapshot(r);
  const factor=servings/result.servings;
  if(factor!==1)for(const i of result.ingredients)i.amount=scaleAmount(i,factor).text;
  result.servings=servings;
  return result;
}
export function revisionsFor(guide,id){
  return guide.versions.filter(v=>v.recipe.id===id);
}
export function addRevision(guide,previous,recipe,review,rating,newId){
  if(previous&&!guide.versions.some(v=>v.recipe.id===previous.id)){
    guide.versions.push({id:newId(),recipe:recipeSnapshot(previous),review:'原有个人配方',rating:0,at:previous.updatedAt||new Date().toISOString()});
  }
  const version={id:newId(),at:new Date().toISOString(),recipe:recipeSnapshot(recipe),review,rating};
  guide.versions.push(version);
  return version;
}

export function compareSnapshots(before,after,name){
  const diffs=[];
  const fields={name:'酒名',english:'原名',glass:'杯型',servings:'份数',notes:'备注'};
  for(const [key,title] of Object.entries(fields)){
    if(before[key]!==after[key])diffs.push([title,before[key],after[key]]);
  }
  const lines=x=>{
    const m=new Map();
    for(const row of x.ingredients){
      const label=[row.amount,row.optional?'可选':'',row.anyOf?.length?'可替代 '+row.anyOf.map(name).join('、'):''].filter(Boolean).join(' · ');
      m.set(row.id,[m.get(row.id),label].filter(Boolean).join(' + '));
    }
    return m;
  };
  const a=lines(before),b=lines(after);
  for(const id of new Set([...a.keys(),...b.keys()]))if(a.get(id)!==b.get(id))diffs.push([name(id),a.get(id),b.get(id)]);
  if(before.methods.join()!==after.methods.join())diffs.push(['手法',before.methods.map(name).join('、'),after.methods.map(name).join('、')]);
  for(let i=0;i<Math.max(before.steps.length,after.steps.length);i++)
    if(before.steps[i]!==after.steps[i])diffs.push(['步骤 '+(i+1),before.steps[i],after.steps[i]]);
  return diffs;
}
