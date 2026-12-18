import {isServingGlass} from './glass-shapes.mjs';
import {MAX_GLASS_DEDUCTION,servingGlassOptions} from './serving-glass.mjs';

export const MAX_PRACTICE_ATTEMPTS=120;

export function practiceKey(recipe,multiplier){
  const ingredientsFor=items=>items.map(item=>[item.id,item.amount,Boolean(item.optional),item.anyOf??[]]);
  const reference=['practice-2',recipe.methods,recipe.id,recipe.source?.version,recipe.servings??1,multiplier,
    ingredientsFor(recipe.ingredients),ingredientsFor(recipe.garnishes??[])];
  const glasses=servingGlassOptions(recipe);
  if(glasses.length)reference.push(glasses,MAX_GLASS_DEDUCTION);
  const input=JSON.stringify(reference);
  let hash=2166136261;
  for(let n=0;n<input.length;n++)hash=Math.imul(hash^input.charCodeAt(n),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}

export function practiceAttempt(result,multiplier,label,id,at=new Date().toISOString()){
  const {recipe,typeScore,amountScore,score}=result;
  return {
    id,at,recipeId:recipe.id,key:practiceKey(recipe,multiplier),multiplier,
    name:recipe.name,source:[recipe.source?.name,recipe.variantLabel].filter(Boolean).join(' · ').slice(0,400),
    typeScore,amountScore,score,
    ...(result.technique?{technique:result.technique}:{}),
    ...(result.glassCount>1?{glassCount:result.glassCount}:{}),
    ...(result.servingGlass?{servingGlass:result.servingGlass}:{}),
    rows:result.rows.map(row=>({
      name:(row.addedId?label(row.addedId):[...new Set(row.options.map(label))].join(' / ')).slice(0,300),
      actual:row.actual.slice(0,400),expected:row.expected.slice(0,400),note:row.note,...row.shortfall?{shortfall:row.shortfall}:{}
    })),
    extras:result.extras.map(row=>({name:label(row.id).slice(0,300),actual:row.actual.slice(0,400)}))
  };
}

export function previousPractice(attempts,recipe,multiplier,excludeId){
  const key=practiceKey(recipe,multiplier);
  return attempts.find(item=>item.id!==excludeId&&item.recipeId===recipe.id&&item.key===key)??null;
}

export function practiceFocus(rows,extras){
  for(const note of ['缺少','单位待统一','用量偏多','用量偏少']){
    const row=rows.find(item=>item.note===note);
    if(row)return row;
  }
  return extras.length?{...extras[0],expected:'—',note:'多加'}:null;
}

export function validatePracticeAttempts(attempts){
  const problem=()=>{throw new Error('练习复盘格式不正确');};
  if(!Array.isArray(attempts)||attempts.length>MAX_PRACTICE_ATTEMPTS)problem();
  const ids=new Set();
  const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,160}$/u.test(value);
  const text=(value,max)=>typeof value==='string'&&value.length<=max;
  const points=value=>Number.isInteger(value)&&value>=0&&value<=100;
  for(const item of attempts){
    if(!item||!validId(item.id)||ids.has(item.id)||!validId(item.recipeId)||!text(item.key,8)||!/^[0-9a-f]{8}$/u.test(item.key)
      ||![0.5,1,2,4].includes(item.multiplier)||!text(item.name,160)||!item.name.trim()||!text(item.source,400)
      ||!text(item.at,48)||!Number.isFinite(Date.parse(item.at))||!points(item.typeScore)
      ||(item.amountScore!==null&&!points(item.amountScore))||(item.score!==null&&!points(item.score)))problem();
    if(!Array.isArray(item.rows)||item.rows.length>80||item.rows.some(row=>!row||!text(row.name,300)||!text(row.actual,400)
      ||!text(row.expected,400)||!text(row.note,30)))problem();
    if(!Array.isArray(item.extras)||item.extras.length>64||item.extras.some(row=>!row||!text(row.name,300)||!text(row.actual,400)))problem();
    if(item.glassCount!==undefined&&(!Number.isInteger(item.glassCount)||item.glassCount<2||item.glassCount>999))problem();
    const t=item.technique;
    if(t!==undefined&&(!t||(t.score!==null&&!points(t.score))||!Array.isArray(t.checks)||t.checks.length>12||
      t.checks.some(c=>!c||!text(c.label,50)||typeof c.pass!=='boolean'||!text(c.tip,150))||
      !Array.isArray(t.ungraded)||t.ungraded.length>20||!t.ungraded.every(x=>text(x,30))))problem();
    if(item.rows.some(r=>r.shortfall!==undefined&&!text(r.shortfall,80)))problem();
    const glass=item.servingGlass;
    if(glass!==undefined&&(!glass||!isServingGlass(glass.selected)||!Array.isArray(glass.expected)
      ||glass.expected.length>16||!glass.expected.every(isServingGlass)||!points(glass.deduction)
      ||glass.deduction>MAX_GLASS_DEDUCTION||((!glass.expected.length||glass.expected.includes(glass.selected))&&glass.deduction!==0)))problem();
    ids.add(item.id);
  }
  return attempts.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
