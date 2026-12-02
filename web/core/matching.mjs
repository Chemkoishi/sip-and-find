import {byId,canonicalMaterial,inventoryType,suppliesGenericType} from './catalog.mjs';
const basics=new Set(['ice','water']);
const weight=(id,map)=>basics.has(id)?.2:({base:5,liqueur:3,juice:2}[map[id]?.category]??1.5);
function indexStock(materials) {
  const exact = new Set([...materials].map(canonicalMaterial));
  const types = new Set([...exact].map(inventoryType));
  return {exact,types};
}

function matchInventory(recipe,{exact,types},materialMap) {
  const required = recipe.ingredients.filter(i=>!i.optional);
  const materialStatus = new Map(required.map(ingredient => {
    const ids = (ingredient.anyOf ?? [ingredient.id]).map(canonicalMaterial);
    const exactIds = ids.filter(id=>exact.has(id));
    const present = exactIds.find(id=>!basics.has(id)) ?? exactIds[0];
    if (present) return [ingredient,{kind:'exact',id:present}];
    const identical = ids.map(inventoryType).find(id=>types.has(id));
    if (identical) return [ingredient,{kind:'group',id:identical}];
    // Only a generic requirement accepts a more specific type. A brand-specific
    // requirement still needs the same specification or an explicit alternative.
    const generic = [...types].find(type=>ids.some(id=>inventoryType(id)===id && suppliesGenericType(type,id)));
    return [ingredient,generic ? {kind:'group',id:generic} : {kind:'missing'}];
  }));
  const available = required.filter(i=>materialStatus.get(i).kind!=='missing');
  const groupMatched = available.filter(i=>materialStatus.get(i).kind==='group');
  const missing = required.filter(i=>materialStatus.get(i).kind==='missing');
  const w=i=>Math.max(...(i.anyOf??[i.id]).map(id=>weight(id,materialMap)));
  const totalWeight=required.reduce((n,i)=>n+w(i),0);
  const baseMissing=missing.filter(i=>(i.anyOf??[i.id]).some(id=>materialMap[id]?.category==='base'));
  return { recipe, available, missing, groupMatched, materialStatus, total: required.length, ratio: required.length ? available.length/required.length : 1, complete: missing.length===0,
    weightedRatio:totalWeight?available.reduce((n,i)=>n+w(i),0)/totalWeight:1,baseMissing,baseReady:baseMissing.length===0,
    coreOverlap:available.some(i=>!basics.has(materialStatus.get(i).id)) };
}
/** Match the specific recipe requirements against the actual recorded stock. */
export function matchRecipe(recipe,selectedMaterials,materialMap=byId) {
  return matchInventory(recipe,indexStock(selectedMaterials),materialMap);
}
export const toolCatalog=[{id:'shaker',name:'摇酒壶'},{id:'strainer',name:'滤冰器'},{id:'mixing-glass',name:'搅拌杯'},{id:'barspoon',name:'吧匙'},{id:'blender',name:'搅拌机'},{id:'muddler',name:'捣棒'},{id:'stove',name:'加热设备'}];
export function requiredTools(recipe){
 const map={shake:['shaker','strainer'],stir:['mixing-glass','barspoon','strainer'],build:['barspoon'],blend:['blender'],layer:['barspoon'],muddle:['muddler'],heat:['stove'],swizzle:['barspoon'],'other-method':['unknown']};
 return [...new Set(recipe.methods.flatMap(id=>map[id]??['unknown']))];
}
export function findRecipes(recipes, { materials=[], methods=[], mode='fuzzy', query='', browse=false,source='',alcohol='',quality='',smart=false,maxMissing=null,hideZero=false,implicitBasics=false,tools=null,materialMap=byId }={}) {
  const selected = new Set(materials.length&&implicitBasics?[...materials,'ice','water']:materials);
  const methodSet = new Set(methods);
  const text = query.trim().toLocaleLowerCase();
  const hasInventory = selected.size > 0;
  const stock=indexStock(selected);
  const found = recipes.filter(r=>
    (!source || r.source?.id===source) &&
    (!alcohol || r.alcoholic===alcohol) &&
    (!quality || r.dataQuality?.status===quality) &&
    (!tools || requiredTools(r).every(id=>tools.includes(id))) &&
    (browse || methodSet.size===0 || r.methods.some(id=>methodSet.has(id))) &&
    (!text || [r.name,r.originalName,r.english,...(r.aliases??[])].some(s=>s?.toLocaleLowerCase().includes(text)))
  ).map(r=>({ ...matchInventory(r,stock,materialMap), unrestricted: browse || !hasInventory }));
  return found.filter(r=>(browse || !hasInventory || mode!=='strict' || r.complete)&&
    (browse||!hasInventory||!hideZero||r.coreOverlap)&&(browse||!hasInventory||maxMissing===null||r.missing.length<=Number(maxMissing)))
    .sort((a,b)=>{
      if(browse || !hasInventory) return a.recipe.order-b.recipe.order;
      if(smart)return Number(b.complete)-Number(a.complete)||Number(b.baseReady)-Number(a.baseReady)||b.weightedRatio-a.weightedRatio||a.missing.length-b.missing.length||a.groupMatched.length-b.groupMatched.length||(a.recipe.order??1e6)-(b.recipe.order??1e6);
      return b.ratio-a.ratio || a.missing.length-b.missing.length || a.recipe.order-b.recipe.order;
    });
}
export function groupMatches(matches){
 const groups=new Map();
 for(const match of matches){const key=match.recipe.familyId??match.recipe.id;if(!groups.has(key))groups.set(key,{...match,versions:[]});groups.get(key).versions.push(match);}
 return [...groups.values()];
}
