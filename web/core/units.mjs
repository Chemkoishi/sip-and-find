export const numberValue=s=>s.trim().split(/\s+/).reduce((sum,x)=>sum+(x.includes('/')?Number(x.split('/')[0])/Number(x.split('/')[1]):Number(x)),0);
export const formatNumber=n=>Number(n.toFixed(2)).toString();
export const measureUnits = {
  ml:{label:'mL',kind:'ml',factor:1,aliases:['ml','毫升']},
  oz:{label:'美制盎司',kind:'ml',factor:29.5735295625,aliases:['oz','fl oz','ounce','ounces','盎司']},
  cl:{label:'cL',kind:'ml',factor:10,aliases:['cl','厘升']},
  liter:{label:'升',kind:'ml',factor:1000,aliases:['l','liter','liters','litre','litres','升']},
  tsp:{label:'茶匙',kind:'ml',factor:5,aliases:['tsp','tsps','teaspoon','teaspoons','茶匙']},
  tbsp:{label:'大匙',kind:'ml',factor:15,aliases:['tbsp','tbsps','tblsp','tablespoon','tablespoons','大匙','汤匙']},
  cup:{label:'美制量杯',kind:'ml',factor:236.5882365,aliases:['cup','cups','美制量杯']},
  barspoon:{label:'吧匙',kind:'barspoon',factor:1,aliases:['barspoon','barspoons','bar spoon','bar spoons','吧匙','匙']},
  g:{label:'克',kind:'g',factor:1,aliases:['g','gr','gram','grams','克']},
  drop:{label:'滴',kind:'drop',factor:1,aliases:['drop','drops','滴']},
  dash:{label:'dash',kind:'dash',factor:1,aliases:['dash','dashes']},
  pinch:{label:'撮',kind:'pinch',factor:1,aliases:['pinch','pinches','撮']},
  piece:{label:'个',kind:'piece',factor:1,aliases:['pcs','pc','piece','pieces','whole','wholes','枚','个','颗']},
  cube:{label:'块',kind:'cube',factor:1,aliases:['cube','cubes','块']},
  slice:{label:'片',kind:'slice',factor:1,aliases:['slice','slices','wheel','wheels','片']},
  wedge:{label:'角',kind:'wedge',factor:1,aliases:['wedge','wedges','角','瓣']},
  sprig:{label:'枝',kind:'sprig',factor:1,aliases:['sprig','sprigs','枝']},
  leaf:{label:'叶',kind:'leaf',factor:1,aliases:['leaf','leaves','片叶','叶']},
  shot:{label:'shot',kind:'shot',factor:1,aliases:['shot','shots']},
  serving:{label:'份',kind:'serving',factor:1,aliases:['份','serving','servings']}
};

const unitByAlias=new Map(Object.entries(measureUnits).flatMap(([key,value])=>value.aliases.map(alias=>[alias,key])));
const numeric=String.raw`(?:\d+\s+\d+/\d+|\d+/\d+|\d+(?:\.\d+)?)`;
const measurePattern=new RegExp(String.raw`^(${numeric})(?:\s*(?:[-–—~～]|至|到|to)\s*(${numeric}))?\s*(.+)$`,'i');
const knownParts=new Set(['part','parts','比例份']);

function measureText(text) {
  return String(text??'').replace(/(\d)(?=[¼½¾⅓⅔⅛⅜⅝⅞])/g,'$1 ')
    .normalize('NFKC').replace(/⁄/g,'/').trim().replace(/\s+/g,' ');
}

/** Only compare units explicitly expressed by the recipe. */
export function referenceMeasure(amount) {
  const match=measureText(amount).match(measurePattern);
  if(!match)return null;
  const [,first,second,token]=match;
  const alias=token.toLowerCase().replaceAll('.','').replace(/^floz$/, 'fl oz').trim();
  const unit=unitByAlias.get(alias);
  const kind=measureUnits[unit]?.kind??(knownParts.has(alias)?'ratio':null);
  if(!kind)return null;
  // "6/8 pcs" may be a range. Avoid scoring fractional counts as a precise target.
  if (['piece','leaf','sprig','slice','wedge','cube'].includes(kind)
      && [first,second].some(v=>v && /^\d+\/\d+$/.test(v) && Number(v.split('/')[0])>1))return null;
  const factor=measureUnits[unit]?.factor??1;
  const low=numberValue(first)*factor,high=second?numberValue(second)*factor:low;
  if(!Number.isFinite(low)||!Number.isFinite(high)||low<=0||high<low)return null;
  return {kind,unit,low,high};
}

export function doseMeasure(quantity,unit) {
  const definition=Object.hasOwn(measureUnits,unit)?measureUnits[unit]:null;
  if(!definition||typeof quantity!=='number'||!Number.isFinite(quantity)||quantity<=0)return null;
  const value=quantity*definition.factor;
  return Number.isFinite(value)?{kind:definition.kind,value}:null;
}

export function displayDose(quantity,unit) {
  return formatNumber(quantity)+' '+(measureUnits[unit]?.label??unit);
}


export function parseAmount(text){
  const ref=referenceMeasure(text);
  if(!ref||!ref.unit||ref.high!==ref.low)return null;
  const definition=measureUnits[ref.unit],volume=ref.kind==='ml';
  const unit=ref.unit==='liter'?'l':ref.unit;
  return {value:ref.low/definition.factor,unit,volume,...volume?{ml:ref.low}:{}};
}

export function scaleAmount(ingredient,factor=1,target='original'){
  const original=String(ingredient.amount??'来源未给出用量');
  if(ingredient.id==='ice'||ingredient.garnish||/适量|补满|按口味|top up|to taste|as needed|few|少许|少量/i.test(original))
    return {text:original,scaled:false,note:factor!==1?'按杯型、口味与实际需要调整':''};
  const ref=referenceMeasure(original);
  if(!ref?.unit)return {text:original,scaled:false,note:factor!==1?'用量或单位待确认，保留原值':''};
  const unit=ref.kind==='ml'&&['ml','oz','cl'].includes(target)?target:ref.unit;
  const label=({ml:'ml',cl:'cl',oz:'oz',liter:'l',g:'g',slice:'片',piece:'个',leaf:'片叶'})[unit]??measureUnits[unit].label;
  const amount=n=>formatNumber(n*factor/measureUnits[unit].factor);
  const range=ref.low===ref.high?amount(ref.low):amount(ref.low)+'–'+amount(ref.high);
  return {text:range+' '+label,scaled:true,note:unit==='oz'?'美制液体盎司':''};
}
