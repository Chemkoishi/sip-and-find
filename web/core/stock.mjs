import {canonicalMaterial,inventoryType,suppliesGenericType} from './catalog.mjs';
import {displayDose,referenceMeasure} from './units.mjs';

// A temporary selection has no implied quantity. Only bottles belonging to
// the active cabinet and the selected specifications contribute a balance.
export function stockLevels(profile,selection){
  const selected=new Set([...selection].map(inventoryType));
  const levels=new Map([...selected].map(type=>[type,[]]));
  for(const id of profile?.materials??[]){
    const type=inventoryType(id);
    if(!selected.has(type))continue;
    const q=profile.quantities?.[id];
    const unit=q&&referenceMeasure('1 '+q.unit);
    levels.get(type).push({kind:unit?.kind,value:unit?q.value*unit.low:q?.value===0?0:null});
  }
  return levels;
}

function supports(item,type){
  return (item.anyOf??[item.id]).some(id=>{
    const spec=inventoryType(id);
    return spec===type || (spec===canonicalMaterial(id)&&suppliesGenericType(type,spec));
  });
}

// Reserve the most specific items first. The balances are per recipe, never
// persisted, so viewing, comparing and practising cannot consume inventory.
export function withAmounts(match,levels,factor=1){
  const short=[],unknown=[],usage=new Map();
  const status=new Map(match.materialStatus);
  const items=match.available.map(item=>({item,types:[...levels.keys()].filter(t=>supports(item,t))}))
    .sort((a,b)=>a.types.length-b.types.length);
  for(const {item,types} of items){
    const ref=referenceMeasure(item.amount);
    const required=ref?.kind&&ref.kind!=='ratio'?ref.low*factor:null;
    const choices=types.map(type=>{
      const entries=levels.get(type);
      const open=!entries.length||entries.some(q=>q.value!==0&&(q.value==null||q.kind!==ref?.kind));
      const amount=entries.reduce((n,q)=>n+(q.kind===ref?.kind?q.value??0:0),0)-(usage.get(type)??0);
      const empty=entries.length&&entries.every(q=>q.value===0);
      let state='unknown';
      if(required!==null&&amount+1e-7>=required)state='enough';
      else if(empty||required!==null&&!open)state='short';
      else if(required===null&&['ice','water'].includes(item.id))state='present';
      return {type,state,amount:Math.max(0,amount)};
    });
    const rank={enough:0,present:1,unknown:2,short:3};
    choices.sort((a,b)=>rank[a.state]-rank[b.state]||b.amount-a.amount);
    const choice=choices[0]??{state:'unknown'};
    const detail={...status.get(item),balance:choice.state,stockType:choice.type};
    if(choice.type&&required!==null){
      detail.reserved=Math.min(choice.amount,required);
      usage.set(choice.type,(usage.get(choice.type)??0)+detail.reserved);
    }
    if(choice.state==='short'){
      const deficit=required===null?null:required-choice.amount;
      detail.gap=deficit===null?'已用完':'还差 '+displayDose(deficit,ref.kind);
      detail.left=required===null?'':displayDose(choice.amount,ref.kind);
      short.push({item,amount:deficit===null?null:displayDose(deficit,ref.kind),gap:detail.gap});
    }
    if(choice.state==='unknown')unknown.push(item);
    status.set(item,detail);
  }
  const gaps=match.missing.length+short.length;
  const readiness=gaps?'missing':unknown.length?'unknown':'enough';
  return {...match,materialStatus:status,short,unknown,gaps,readiness};
}

export function shoppingGaps(match){
  return [...match.missing.map(item=>({item,deficit:false})),...match.short.map(({item,amount})=>({
    item:amount?{...item,amount}:item,deficit:Boolean(amount)
  }))];
}

// A checked shopping item is credited once, when the user explicitly
// transfers it. A qualitative purchase cannot certify a numeric balance.
export function receivePurchase(profile,item){
  const id=profile.materials.find(k=>k===item.id)??profile.materials.find(k=>inventoryType(k)===inventoryType(item.id))??item.id;
  const existed=profile.materials.includes(id);
  if(!existed)profile.materials.push(id);
  const old=profile.quantities[id];
  const ref=old&&referenceMeasure('1 '+old.unit);
  const ml=item.amounts?.find(a=>Number.isFinite(a.ml)&&a.ml>0)?.ml;
  if(ml&&(!existed||ref?.kind==='ml')){
    profile.quantities[id]={value:(old?.value??0)+ml/(ref?.low??1),unit:old?.unit??'ml'};
    if(profile.quantities[id].value>1e9)delete profile.quantities[id];
  }else if(old&&!ml){
    // The purchase has no measured volume. Keep the recorded amount until
    // the user measures the new bottle.
    return {id,check:true};
  }
  return {id,check:existed&&ref?.kind!=='ml'};
}
