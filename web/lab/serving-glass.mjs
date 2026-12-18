import {glassById,isServingGlass} from './glass-shapes.mjs';

export const MAX_GLASS_DEDUCTION=5;

const aliases=new Map([
  ['highball',['高球杯','海波杯','highball','highball glass']],
  ['rocks',['古典杯','岩石杯','双份古典杯','威士忌杯','rocks','rocks glass','rock glass',
    'old fashioned','old fashioned glass','double old fashioned glass','lowball','lowball glass']],
  ['collins',['柯林斯杯','细长平底杯','菲士杯','collins','collins glass','narrow tumbler','fizz glass']],
  ['martini',['马天尼杯','martini','martini glass','martini cocktail glass']],
  ['coupe',['碟形杯','碟形鸡尾酒杯','coupe','coupe glass','champagne coupe']],
  ['flute',['香槟笛形杯','笛形杯','香槟郁金香杯','flute','champagne flute','champagne tulip']],
  ['wine',['葡萄酒杯','红酒杯','wine','wine glass','red wine glass','white wine glass']],
  ['hurricane',['飓风杯','hurricane','hurricane glass']],
  ['mule-mug',['铜杯','铜马克杯','copper mug','copper cup','mule mug','moscow mule mug']],
  ['tiki',['提基杯','tiki','tiki mug','tiki glass']],
  ['shot',['烈酒杯','一口杯','shot','shot glass']],
  ['margarita',['玛格丽特杯','margarita','margarita glass']],
  ['snifter',['白兰地杯','brandy snifter','brandy glass','snifter']]
].flatMap(([id,names])=>names.map(name=>[name,[id]])));

// Generic stemware is a family. A named glass stays specific.
for(const name of ['鸡尾酒杯','大号鸡尾酒杯','cocktail','cocktail glass','large cocktail glass']){
  aliases.set(name,['coupe','martini']);
}

// A non-specific glass family admits several existing shapes. Where no
// equivalent is available (e.g. a heated mug), leave the cup ungraded.
aliases.set('高杯',['highball','collins']);
aliases.set('平底杯',['rocks','highball','collins']);
aliases.set('小平底杯',['rocks']);
aliases.set('大号香槟杯',['flute','coupe']);
aliases.set('高脚杯',['coupe','martini','wine','flute','margarita','snifter']);
aliases.set('大号高脚杯',['wine','hurricane','margarita','snifter']);
aliases.set('大号酒杯',['wine','hurricane','tiki','highball','collins','mule-mug','snifter','margarita']);

function matchGlasses(description){
  if(typeof description!=='string')return [];
  const names=description.normalize('NFKC').toLowerCase().split(/\s*(?:[/、]|或|\bor\b)\s*/u);
  return [...new Set(names.flatMap(name=>aliases.get(name.replace(/[-–—]/g,' ').trim())??[]))];
}

export function servingGlassOptions(recipe){
  const fromSource=matchGlasses(recipe.glassOriginal);
  return fromSource.length?fromSource:matchGlasses(recipe.glass);
}

export function assessServingGlass(recipe,selected,points){
  if(!isServingGlass(selected))return null;
  const expected=servingGlassOptions(recipe);
  const deduction=expected.length&&!expected.includes(selected)?Math.min(MAX_GLASS_DEDUCTION,points):0;
  return {selected,expected,deduction};
}

export function glassNames(ids){
  return ids.map(id=>glassById(id).name).join(' / ');
}
