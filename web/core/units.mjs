const numeric='(?:\\d+(?:\\.\\d+)?(?:\\s+\\d+/\\d+)?|\\d+/\\d+)';
const units={'ml':{unit:'ml',ml:1},'毫升':{unit:'ml',ml:1},'cl':{unit:'cl',ml:10},'厘升':{unit:'cl',ml:10},'l':{unit:'l',ml:1000},'升':{unit:'l',ml:1000},'oz':{unit:'oz',ml:29.5735295625},'fl oz':{unit:'oz',ml:29.5735295625},'盎司':{unit:'oz',ml:29.5735295625}};
export const numberValue=s=>s.trim().split(/\s+/).reduce((sum,x)=>sum+(x.includes('/')?Number(x.split('/')[0])/Number(x.split('/')[1]):Number(x)),0);
export const formatNumber=n=>Number(n.toFixed(2)).toString();
export function parseAmount(text){
 const value=String(text).trim();
 const volume=value.match(new RegExp(`^(${numeric})\\s*(fl\\s*oz|ml|cl|l|oz|毫升|厘升|升|盎司)$`,'i'));
 if(volume){const def=units[volume[2].toLowerCase().replace(/\s+/g,' ')];return {value:numberValue(volume[1]),unit:def.unit,ml:numberValue(volume[1])*def.ml,volume:true};}
 const count=value.match(new RegExp(`^(${numeric})\\s*(dash(?:es)?|drops?|吧匙|茶匙|tsp|tbsp|g|克|片|滴|枚|个|颗|枝|叶|瓣|块|匙|cup(?:s)?)$`,'i'));
 if(count)return {value:numberValue(count[1]),unit:count[2],volume:false};
 return null;
}
export function scaleAmount(ingredient,factor=1,target='original'){
 const original=String(ingredient.amount??'来源未给出用量');
 if(ingredient.id==='ice'||ingredient.garnish||/适量|补满|按口味|top up|to taste|as needed|few|少许|少量/i.test(original))return {text:original,scaled:false,note:factor!==1?'按杯型、口味与实际需要调整':''};
 const parsed=parseAmount(original);
 if(!parsed)return {text:original,scaled:false,note:factor!==1?'原文用量格式无法可靠换算，保留原值':''};
 if(parsed.volume&&target!=='original'){
  const d=units[target];if(d)return {text:`${formatNumber(parsed.ml*factor/d.ml)} ${target}`,scaled:true,note:target==='oz'?'美制液体盎司':''};
 }
 return {text:`${formatNumber(parsed.value*factor)} ${parsed.unit}`,scaled:true,note:''};
}
