import {inventoryType} from './catalog.mjs';
import {referenceMeasure,displayDose,formatNumber} from './units.mjs';
import {stockLevels,withAmounts} from './stock.mjs';
import {matchRecipe} from './matching.mjs';

export const glassesFor=(party,row)=>row.count*(row.each?party.guests:1);
export function addDrink(party,recipe){
  if(party.drinks.some(row=>row.id===recipe.id))return false;
  if(party.drinks.length>=100)throw Error('每份酒单最多 100 款。');
  party.drinks.push({id:recipe.id,each:true,count:1,yield:recipe.servings||1});
  return true;
}
export function partyPlan(party,lookup,profile,materials,implicitBasics=false){
  const available=new Set(profile.materials);
  if(implicitBasics){available.add('ice');available.add('water');}
  const levels=stockLevels(profile,available);
  const lines=[],optional=[],required=[],unknown=[];
  let cups=0;
  for(const row of party.drinks){
    const recipe=lookup(row.id);
    if(!recipe){unknown.push(row.id);continue;}
    const n=glassesFor(party,row),factor=n/row.yield;
    cups+=n;
    lines.push({recipe,row,n,factor});
    for(const i of recipe.ingredients){
      if(i.optional){optional.push({name:recipe.name,item:i,n});continue;}
      const ref=referenceMeasure(i.amount);
      // Plan enough for the upper end of a range. Do not invent a scale
      // for ratios, "top up", or text with no reliable unit.
      const exact=ref&&ref.kind!=='ratio';
      const quantity=exact?ref.high*factor:null;
      required.push({...i,amount:exact?displayDose(quantity,ref.kind):i.amount,
        kind:exact?ref.kind:null,quantity,recipe:recipe.name,n,range:exact&&ref.high!==ref.low});
    }
    for(const item of recipe.garnishes??[])optional.push({name:recipe.name,item,n});
  }
  // Reserve each physical balance once, across all drinks on this menu.
  const match=withAmounts(matchRecipe({ingredients:required},available,materials),levels);
  const totals=new Map();
  for(const i of required){
    const status=match.materialStatus.get(i);
    const id=status.stockType??inventoryType(i.anyOf?.[0]??i.id);
    const key=id+'|'+(i.kind??i.amount);
    const line=totals.get(key)??{id,kind:i.kind,total:0,buy:0,check:false,needed:false,amount:i.amount,
      sources:new Set(),range:false,options:new Set()};
    line.sources.add(i.recipe);
    if(i.anyOf?.length>1)for(const choice of i.anyOf)line.options.add(inventoryType(choice));
    line.range||=Boolean(i.range);
    line.total+=i.quantity??0;
    if(status.kind==='missing'||status.balance==='short'){
      line.needed=true;
      line.buy+=status.kind==='missing'?i.quantity??0:Math.max(0,(i.quantity??0)-(status.reserved??0));
    }
    if(status.balance==='unknown'||!i.kind)line.check=true;
    totals.set(key,line);
  }
  const ingredients=[...totals.values()].map(line=>({...line,
    sources:[...line.sources],options:[...line.options],
    totalText:line.kind?displayDose(line.total,line.kind):line.amount,
    buyText:line.needed?(line.kind?displayDose(line.buy,line.kind):'按需购买'):''}));
  return {lines,cups,ingredients,optional,unknown,missing:ingredients.filter(i=>i.needed)};
}

// Top up an existing pending shopping item instead of adding the same plan
// a second time. Independent shopping notes and checked items are retained.
export function addPlanToShopping(list,party,plan){
  for(const line of plan.missing){
    let row=list.find(x=>!x.checked&&inventoryType(x.id)===line.id);
    if(!row){row={id:line.id,amounts:[],checked:false,notes:[]};list.push(row);}
    if(line.kind==='ml'){
      const a=row.amounts.find(x=>x.ml!==undefined);
      if(a)a.ml=Math.max(a.ml,line.buy);else row.amounts.push({ml:line.buy});
    }else{
      const a=line.kind&&row.amounts.find(x=>x.text&&referenceMeasure(x.text)?.kind===line.kind);
      if(a){if(referenceMeasure(a.text).low<line.buy)a.text=line.buyText;}
      else if(!row.amounts.some(x=>x.text===line.buyText))row.amounts.push({text:line.buyText});
    }
    const label='聚会 · '+party.name;
    if(!row.notes.includes(label))row.notes.push(label);
  }
}
export function partyText(party,plan,name,bar){
  const lines=[party.name,party.guests+' 人 · 共 '+plan.cups+' 杯','','酒单'];
  for(const {recipe,n,factor} of plan.lines)lines.push(recipe.name+' × '+n+' 杯 · '+recipe.source.name+' · 原方 × '+formatNumber(factor));
  lines.push('','备料合计 · '+bar);
  for(const i of plan.ingredients)lines.push([name(i.id),i.totalText,i.range?'按上限':'',i.needed?'需补 '+i.buyText:'',i.check?'需核对':''].filter(Boolean).join(' · '));
  if(plan.optional.length)lines.push('','可选材料与装饰',...plan.optional.map(o=>o.name+' × '+o.n+' 杯 · '+name(o.item.id)+' · 原方 '+o.item.amount));
  if(plan.unknown.length)lines.push('','未收录的配方不计入合计',...plan.unknown);
  return lines.join('\n');
}
