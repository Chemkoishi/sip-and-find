import {measureUnits,referenceMeasure,doseMeasure,displayDose} from '../core/units.mjs';
export {measureUnits,referenceMeasure,doseMeasure,displayDose};
import {byId,canonicalMaterial,inventoryType,suppliesGenericType} from '../core/catalog.mjs';
import {formatNumber} from '../core/units.mjs';
import {techniqueReview} from './technique.mjs';
import {assessServingGlass} from './serving-glass.mjs';

function preparedStock(doses) {
  const stock=new Map();
  for(const dose of doses) {
    const amount=doseMeasure(dose.quantity,dose.unit);
    if(!amount||!dose.id)continue;
    const type=inventoryType(dose.id);
    if(!stock.has(type))stock.set(type,{id:type,amounts:new Map(),display:new Map()});
    const row=stock.get(type);
    row.amounts.set(amount.kind,(row.amounts.get(amount.kind)??0)+amount.value);
    row.display.set(dose.unit,(row.display.get(dose.unit)??0)+dose.quantity);
  }
  return [...stock.values()];
}

function canUse(id,type) {
  const target=inventoryType(id);
  return target===type || (target===canonicalMaterial(id)&&suppliesGenericType(type,target));
}

const typeWeight = (id,materials) => ({base:3,liqueur:2,juice:1.6}[materials[id]?.category]??(id==='ice'?0.45:1));

function requirements(recipe,materials,multiplier=1) {
  const groups=new Map();
  const optional=[];
  const portions=typeof recipe.servings==='number'&&recipe.servings>0 ? recipe.servings : 1;
  for(const item of [...recipe.ingredients,...(recipe.garnishes??[]).map(item=>({...item,optional:true}))]) {
    const ids=[...new Set(item.anyOf?.length?item.anyOf:[item.id])];
    const measure=referenceMeasure(item.amount);
    if(item.optional || (item.id==='ice'&&!measure)) {
      optional.push(...ids);
      continue;
    }
    const key=[...new Set(ids.map(inventoryType))].sort().join('|');
    const target=groups.get(key)??{id:item.id,ids,weight:typeWeight(item.id,materials),parts:[],amounts:[]};
    const scale=measure?.kind==='ratio'?1:multiplier/portions;
    target.parts.push(measure?{...measure,low:measure.low*scale,high:measure.high*scale}:null);
    target.amounts.push(item.amount);
    groups.set(key,target);
  }
  return {
    optional,
    groups:[...groups.values()].map(group=>{
      const kind=group.parts[0]?.kind;
      const known=kind&&group.parts.every(part=>part?.kind===kind);
      const ref=known?{kind,low:group.parts.reduce((n,part)=>n+part.low,0),high:group.parts.reduce((n,part)=>n+part.high,0)}:null;
      return {...group,ref};
    })
  };
}

function amountFit(value,low,high,kind) {
  const tolerance=kind==='ml'?Math.max(0.15,low*0.018):0.0001;
  if(value>=low-tolerance&&value<=high+tolerance)return 1;
  return value<low ? value/low : high/value;
}

function directFit(group,stock) {
  const ref=group.ref;
  if(!ref||ref.kind==='ratio')return 0;
  const value=stock.amounts.get(ref.kind);
  return value ? amountFit(value,ref.low,ref.high,ref.kind) : 0;
}

// Give each required group at most one dose type. A single pour cannot
// fill two different specifications in a split-base recipe.
function pairTypes(groups,stock) {
  const edges=groups.map(group=>stock.map((row,index)=>({row,index})).filter(({row})=>group.ids.some(id=>canUse(id,row.id)))
    .sort((a,b)=>Number(group.ids.some(id=>inventoryType(id)===b.row.id))-Number(group.ids.some(id=>inventoryType(id)===a.row.id))
      ||directFit(group,b.row)-directFit(group,a.row)).map(edge=>edge.index));
  const order=groups.map((_,index)=>index).sort((a,b)=>edges[a].length-edges[b].length||groups[b].weight-groups[a].weight);
  const assigned=new Map();
  function add(group,seen) {
    for(const index of edges[group]){
      if(seen.has(index))continue;
      seen.add(index);
      if(!assigned.has(index)||add(assigned.get(index),seen)){
        assigned.set(index,group);
        return true;
      }
    }
    return false;
  }
  for(const index of order)add(index,new Set());
  return {pairs:new Map([...assigned].map(([index,group])=>[group,stock[index]])),
    unused:stock.filter((_,index)=>!assigned.has(index))};
}

function compareRatio(groups,pairs) {
  const refs=groups.flatMap((group,index)=>group.ref?.kind==='ratio'?[[index,group.ref]]:[]);
  if(refs.length<2)return {indices:new Set(),scale:0};
  const totalParts=refs.reduce((n,[,ref])=>n+(ref.low+ref.high)/2,0);
  const totalMl=refs.reduce((n,[index])=>n+(pairs.get(index)?.amounts.get('ml')??0),0);
  return {indices:new Set(refs.map(([index])=>index)),scale:totalMl/totalParts};
}

function presentDose(row) {
  return row?[...row.display].map(([unit,value])=>displayDose(value,unit)).join(' + '):'未加入';
}

function referenceLabel(group,portions,ref,multiplier) {
  if(!ref || ref.kind==='ratio' || (portions===1&&multiplier===1))return group.amounts.join(' + ');
  const low=formatNumber(ref.low),high=formatNumber(ref.high);
  const label=ref.kind==='ml'?'mL':measureUnits[ref.kind]?.label??ref.kind;
  return (low===high?low:low+'–'+high)+' '+label+(multiplier===1?'／份':'');
}

export function canPracticeRecipe(recipe,materials=byId){
  return Boolean(recipe&&requirements(recipe,materials).groups.filter(group=>group.id!=='ice').length>=2);
}

function evaluate(recipe,stock,materials,{practice=false,multiplier=1,glassId}={}) {
  const {groups,optional}=requirements(recipe,materials,multiplier);
  if(groups.filter(group=>group.id!=='ice').length<2)return null;
  const {pairs,unused}=pairTypes(groups,stock);
  const shared=[...pairs].filter(([i])=>groups[i].id!=='ice').length;
  if(!shared&&!practice)return null;
  const extras=unused.filter(row=>row.id!=='ice'&&!optional.some(id=>canUse(id,row.id)));
  const extraWeight=extras.reduce((n,row)=>n+typeWeight(row.id,materials),0);
  const requiredWeight=groups.reduce((n,group)=>n+group.weight,0);
  const matchedWeight=[...pairs.keys()].reduce((n,index)=>n+groups[index].weight,0);
  const types=matchedWeight?Math.round(100*(0.7*matchedWeight/requiredWeight+0.3*matchedWeight/(matchedWeight+extraWeight))):0;
  const ratio=compareRatio(groups,pairs);
  let worstFit=1,quantityWeight=0,quantityPoints=0,measurable=0,comparable=0;
  const portions=typeof recipe.servings==='number'&&recipe.servings>0 ? recipe.servings : 1;
  const rows=groups.map((group,index)=>{
    const added=pairs.get(index);
    const reference=group.ref;
    const ratioGroup=reference?.kind==='ratio' && ratio.indices.has(index);
    const graded=Boolean(reference&&(reference.kind!=='ratio'||ratioGroup));
    const reading=graded?added?.amounts.get(ratioGroup?'ml':reference.kind):undefined;
    let note=added?'材料相符':'缺少';
    if(graded){
      const scale=ratioGroup?ratio.scale:1;
      const fit=reading&&scale ? amountFit(reading,reference.low*scale,reference.high*scale,ratioGroup?'ml':reference.kind):0;
      worstFit=Math.min(worstFit,fit);
      quantityWeight+=group.weight;
      quantityPoints+=fit*group.weight;
      measurable++;
      if(added){
        if(!reading)note='单位待统一';
        else{
          comparable++;
          note=fit>=0.999?'用量相符':reading<reference.low*scale?'用量偏少':'用量偏多';
        }
      }
    }else if(added){
      note='按种类核对';
    }
    const row={id:group.id,options:group.ids,addedId:added?.id,actual:presentDose(added),
      expected:referenceLabel(group,portions,reference,multiplier),note,matched:Boolean(added)};
    if(graded&&!ratioGroup&&reading&&reading<reference.low&&note==='用量偏少')
      row.shortfall=displayDose(reference.low-reading,reference.kind);
    if(practice)row.measure=graded&&!ratioGroup?{...reference,reading:reading??null}:null;
    return row;
  });
  const matchedVolume=[...pairs.values()].reduce((total,row)=>total+(row.id==='ice'?0:row.amounts.get('ml')??0),0);
  const extraVolume=extras.reduce((total,row)=>total+(row.amounts.get('ml')??0),0);
  const comparesVolume=groups.some(group=>group.id!=='ice'&&group.ref?.kind==='ml')||ratio.indices.size>0;
  const volumePurity=comparesVolume&&extraVolume>0?matchedVolume/(matchedVolume+extraVolume):1;
  const amountScore=quantityWeight?Math.round(100*quantityPoints/quantityWeight*volumePurity):null;
  // A token splash of an essential ingredient must not receive full credit
  // for its presence. Cap similarity by the worst comparable dose.
  const recipeScore=amountScore===null?null:Math.min(Math.round(.45*types+.55*amountScore),Math.round(55+45*worstFit));
  const servingGlass=assessServingGlass(recipe,glassId,recipeScore??types);
  const score=recipeScore===null?null:recipeScore-(servingGlass?.deduction??0);
  return {recipe,typeScore:types,amountScore,score,servingGlass,shared,measurable,comparable,requiredCount:groups.length,
    ratioScored:ratio.indices.size>0,extras:extras.map(row=>({id:row.id,actual:presentDose(row)})),rows,
    rank:recipeScore??Math.round(0.65*types)};
}

export function totalPoints(result){
  return result.score??(result.typeScore-(result.servingGlass?.deduction??0));
}

export function pointsLabel(result){
  if(result.score!==null)return result.technique?.score!=null?'练习分':'配方匹配';
  return result.servingGlass?.expected.length?'选料与杯型':'选料分';
}

export function assessFormula(recipe,doses,materials=byId,multiplier=1,glassId){
  return evaluate(recipe,preparedStock(doses),materials,{practice:true,multiplier,glassId});
}

export function assessPractice(recipe,doses,materials=byId,multiplier=1,glassId,actions=[]){
  const result=assessFormula(recipe,doses,materials,multiplier,glassId);
  if(!result)return null;
  const technique=techniqueReview(recipe,doses,actions);
  if(result.score!==null&&technique.score!==null){
    // Missing operations can cost up to a quarter of the formula score.
    // Correct technique never compensates for wrong ingredients.
    const beforeGlass=Math.round(result.rank*(.75+.25*technique.score/100));
    result.servingGlass=assessServingGlass(recipe,glassId,beforeGlass);
    result.score=beforeGlass-(result.servingGlass?.deduction??0);
  }
  return {...result,technique};
}

export function matchesPracticeIngredient(id,options){
  const type=inventoryType(id);
  return options.some(option=>canUse(option,type));
}

export function rankCocktails(recipes,doses,materials=byId,{limit=3,glassId}={}) {
  const stock=preparedStock(doses);
  const mainTypes=stock.filter(row=>row.id!=='ice');
  if(mainTypes.length<2)return {status:'need-ingredients',matches:[]};
  const found=[];
  for(const recipe of recipes){
    if(!recipe.ingredients.some(item=>!item.optional&&item.id!=='ice'&&(item.anyOf??[item.id])
      .some(id=>mainTypes.some(row=>canUse(id,row.id)))))continue;
    const match=evaluate(recipe,stock,materials,{glassId});
    if(match)found.push(match);
  }
  // Once there's a recipe with two shared ingredients, one-ingredient
  // overlaps should no longer compete with it for the top result.
  const shortlist=found.some(match=>match.shared>=2)?found.filter(match=>match.shared>=2):found;
  // Identify the intended recipe independently from the stricter dosing grade.
  shortlist.sort((a,b)=>Number(b.typeScore===100)-Number(a.typeScore===100)||b.rank-a.rank||b.typeScore-a.typeScore||b.comparable-a.comparable||
    Number(b.recipe.source?.id==='iba')-Number(a.recipe.source?.id==='iba')||(a.recipe.order??0)-(b.recipe.order??0));
  const families=new Set(),matches=[];
  for(const row of shortlist){
    const family=row.recipe.familyId??row.recipe.id;
    if(families.has(family))continue;
    families.add(family);
    matches.push(row);
    if(matches.length>=limit)break;
  }
  return {status:matches.length?'matched':'no-match',matches};
}
