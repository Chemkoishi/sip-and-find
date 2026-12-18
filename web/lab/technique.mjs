import {inventoryType,suppliesGenericType} from '../core/catalog.mjs';

// Special sequencing is version-specific. Do not infer an order from the
// ingredients list or grade unobservable actions such as tasting or straining.
const protocols={
  negroni:{mode:'stir',iceFirst:true,direct:true},
  'ba-gin-tonic':{mode:'stir',iceFirst:true,direct:true},
  'od-gin-tonic':{mode:'stir',direct:true},
  'od-gin-sour':{mode:'shake',dry:true},
  'od-classic-whiskey-sour':{mode:'shake',dry:true},
  'ba-rattlesnake':{mode:'shake',dry:true},
  'ba-bee-sting':{mode:'shake',dry:true},
  'ba-amaretto-sour':{mode:'shake',eggDry:true},
  americano:{mode:'stir',iceFirst:true,direct:true},
  'long-island-iced-tea':{mode:'stir',iceFirst:true,direct:true},
  'moscow-mule':{mode:'stir',direct:true},
  'old-fashioned':{mode:'stir',direct:true},
  mojito:{mode:'stir',direct:true},
  'ba-b-52':{mode:'layer',ordered:['coffee-liqueur','liqueur-irish-cream','orange-brandy-liqueur']},
  'tequila-sunrise':{mode:'layer',iceFirst:true,last:'grenadine'},
  'gin-fizz':{mode:'shake',top:'soda'},
  daiquiri:{mode:'shake',first:'stir'},
  'bees-knees':{mode:'shake',first:'stir'}
};
// Only enforce details actually specified by this edition's directions.
const iceFirst=new Set(['black-russian','french-connection','horses-neck','john-collins','rusty-nail',
  'spritz','pub-aperol-spritz','pub-white-russian','ba-shirley-temple','ba-fernandito','od-cape-codder',
  'od-cynar-spritz','od-mexican-mule','od-the-salty-dog','od-whiskey-highball']);
const finishStir=new Set(['canchanchara','mimosa','paloma','rabo-de-galo','ba-batanga','ba-limoncello-spritz',
  'od-bourbon-mule','od-madras','od-ranch-water','od-shandy','od-strawberry-mojita','pub-st-germain-hugo-spritz']);
const crushed=new Set(['bramble','dons-special-daiquiri','missionarys-downfall','sherry-cobbler',
  'three-dots-and-a-dash','ba-bahama-mama','ba-blue-hawaii','ba-cucumber-gimlet','pub-painkiller',
  'ba-queens-park-swizzle','ba-saturn','od-royal-mojito','ba-parisien-mojito']);
const unsupported={muddle:'捣压',blend:'搅打',heat:'加热',swizzle:'旋搅','other-method':'其他手法'};

export function techniquePlan(recipe){
  const methods=recipe.methods??[];
  const special=Object.hasOwn(protocols,recipe.id)?protocols[recipe.id]:
    iceFirst.has(recipe.id)||finishStir.has(recipe.id)?{mode:'stir',direct:true,iceFirst:iceFirst.has(recipe.id)}:null;
  const mode=special?.mode??(methods.includes('shake')?'shake':methods.includes('stir')?'stir':
    methods.includes('layer')?'layer':null);
  const ice=recipe.ingredients.some(i=>!i.optional&&i.id==='ice');
  const ungraded=methods.map(m=>unsupported[m]).filter(Boolean);
  const cues=[];
  if(special?.dry)cues.push('先干摇');
  if(ice)cues.push(special?.iceFirst?'先加冰':'加冰');
  if(crushed.has(recipe.id))cues.push('使用碎冰');
  if(special?.first)cues.push('先搅拌再摇和');
  else if(mode==='stir')cues.push(special?.direct?'杯内轻搅':'加料后搅拌');
  else if(mode==='shake')cues.push('加料后摇和');
  else if(mode==='layer')cues.push(special?.last?'红石榴糖浆最后加，勿搅拌':'分层后勿搅拌');
  if(special?.top)cues.push('最后加苏打水');
  return {...special,mode,ice,cues,ungraded};
}

export function techniqueReview(recipe,doses,actions=[]){
  const p=techniquePlan(recipe);
  const checks=[];
  const check=(label,pass,tip)=>checks.push({label,pass:Boolean(pass),tip});
  const ice=doses.findIndex(d=>d.id==='ice');
  const firstPour=doses.findIndex(d=>d.id!=='ice');
  const valid=actions.filter(a=>a.after>0&&a.after<=doses.length&&firstPour>=0&&firstPour<a.after);
  if(p.ice)check('加冰',ice>=0,'缺少调制用冰');
  if(crushed.has(recipe.id))check('冰型',doses.some(d=>d.id==='ice'&&d.iceShape==='crushed'),'此版本需要碎冰');
  if(p.iceFirst)check('先冰后酒',ice>=0&&firstPour>ice,'先在杯中加冰，再倒入原料');
  if(p.mode==='stir'||p.mode==='shake'){
    const stir=p.mode==='stir',name=stir?'搅拌':'摇和';
    const used=valid.filter(a=>a.mode===p.mode);
    check(name,used.length&&(!p.direct||!valid.some(a=>a.mode==='shake')),stir?'加料后轻搅，或拖动搅拌棒':'加入原料后拖动摇酒壶往返摇和');
    // Never count moving the camera or merely picking up a tool as mixing.
    const mixed=used.at(-1);
    if(p.dry||(p.eggDry&&doses.some(d=>d.id==='egg-white'))){
      check('干摇后加冰',ice>=0&&used.some(a=>a.after<=ice)&&used.some(a=>a.after>ice),'先不加冰摇和，再加入冰块摇和一次');
    }
    if(p.first)check('搅拌后摇和',mixed&&valid.slice(0,valid.indexOf(mixed)).some(a=>a.mode===p.first),'先搅拌使糖溶解，再摇和');
    if(p.top)check('后加苏打水',mixed&&doses.findIndex(d=>d.id===p.top)>=mixed.after,'摇和结束后再加入苏打水');
    if(!recipe.methods?.includes('layer')){
      const needsMix=d=>d.id!=='ice'&&d.id!==p.top&&recipe.ingredients.some(i=>!i.optional&&(i.anyOf??[i.id])
        .some(id=>inventoryType(id)===inventoryType(d.id)||suppliesGenericType(inventoryType(d.id),id)));
      const hasOrder=p.direct||p.top||p.first||['manhattan','dry-martini','margarita','white-lady','whiskey-sour','espresso-martini','bellini'].includes(recipe.id);
      if(hasOrder)check('混合时机',mixed&&(!p.ice||(ice>=0&&ice<mixed.after))&&!doses.slice(mixed.after).some(needsMix),
        '按配方加入所需原料'+(p.ice?'和冰':'')+'后再'+name);
    }
  }else if(p.mode==='layer'){
    check('保持分层',!valid.length&&doses.filter(d=>d.id!=='ice').length>1,'按顺序加入至少两种原料，不要搅拌或摇和');
    if(p.ordered){
      const sequence=doses.filter(d=>d.id!=='ice').map(d=>inventoryType(d.id));
      const blocks=sequence.filter((id,i)=>id!==sequence[i-1]);
      check('加料顺序',blocks.join('|')===p.ordered.join('|'),'依次倒入咖啡、奶油、橙味白兰地利口酒');
    }
    if(p.last)check('加料顺序',doses.filter(d=>d.id!=='ice').at(-1)?.id===p.last,'最后加入红石榴糖浆');
  }
  return {checks,ungraded:p.ungraded,score:checks.length?Math.round(checks.filter(c=>c.pass).length*100/checks.length):null};
}

export function recordMix(actions,mode,after){
  if(!after||!['shake','stir'].includes(mode))return;
  if(actions.at(-1)?.mode===mode&&actions.at(-1).after===after)return;
  actions.push({mode,after});
  if(actions.length>128)actions.shift();
}
