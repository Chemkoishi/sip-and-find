import {inventoryType,inventoryLabel,stockById} from '../core/catalog.mjs';
import {pourSource} from './pour-sources.mjs';
import {doseMeasure} from './scoring.mjs';
import {liquidAppearance} from './optics.mjs';
import {iceShapeById} from './ice-shapes.mjs';

export const labCategories=[
  ['base','基酒'],['liqueur','利口酒'],['juice','果汁'],['other','其他'],['garnish','装饰']
];
export const normalizeSearch=(text)=>String(text).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
const common={
  base:['gin','gin-london-dry','vodka','vodka-citron','rum-white','extra-gold-rum','rum-dark','bourbon','rye','tequila','extra-tequila-blanco','cognac','extra-mezcal','scotch','extra-whiskey','extra-rum'],
  liqueur:['orange-triple-sec','campari','coffee-liqueur','aperol','orange-curacao','extra-blue-curacao','maraschino','peach-liqueur','coconut-liqueur','extra-amaretto','raspberry-liqueur','extra-green-chartreuse','extra-creme-de-cassis','elderflower-liqueur','liqueur-irish-cream'],
  juice:['lime-juice','lemon-juice','orange-juice','pineapple-juice','grapefruit-juice','cranberry-juice','cranberry-cocktail','tomato-juice','peach-puree'],
  other:['sweet-vermouth','dry-vermouth','syrup','soda','tonic','ginger-beer','cola','egg-white','ice','water','sugar','sugar-cube','bitters','grenadine','espresso','cream','extra-cream-of-coconut'],
  garnish:['mint','orange-peel','lemon-peel','lime-wedge','lemon-slice','orange-slice','cocktail-cherry','olive','pineapple-slice','coffee-beans']
};
const priority=new Map(Object.values(common).flatMap(list=>list.map((id,order)=>[id,order])));
const leafSet=new Set(['mint','extra-spearmint']);
const solidIds=/^(?:ice|sugar|sugar-cube|salt|pepper|egg|banana|apple|strawberries|raspberries|blueberries|orange|lime|lemon|coffee-beans|chocolate)$|(?:powder|crushed-ice|peel|wedge|sprig|slices?|baking-soda)(?:$|-)|(?:^|-)whole-(?:lime|lemon|egg|orange|fruit|banana|coffee-beans)/;

export function allowsContinuousPour(item) {
  return Boolean(item&&item.category!=='garnish'&&!solidIds.test(item.id));
}

function displayDensity(item) {
  const id=item.id;
  // Coarse visual bands let sugar-heavy components sink under lighter ones.
  // The game's score still uses its independent measurement ledger.
  if(/syrup|grenadine|orgeat|agave|condensed|sweetened-coconut|cream-of-coconut|honey/.test(id))return 1.25;
  if(/cream|milk/.test(id))return 1.035;
  if(item.category==='juice')return 1.055;
  if(item.category==='base')return 0.945;
  if(item.category==='liqueur')return 1.08;
  if(/vermouth|wine|prosecco/.test(id))return 1.012;
  return 1;
}
const colors=[
  [9,/cola|espresso|coffee|chocolate|coffee-kahlua|angostura|^bitters$/],
  [7,/blue-cura|uv-blue/],
  [5,/cranberry|grenadine|raspberry|strawberry|cherry|campari|red-wine|sweet-vermouth|pomegranate/],
  [4,/aperol|orange-juice|orange-curacao|carrot|sanguine/],
  [8,/lime|mint|melon|chartreuse/],
  [6,/violet|blueberry|lavender|blackberry|blackcurrant/],
  [13,/orange|pineapple|passion|mango|grapefruit|peach|lemon/],
  [12,/cream|coconut-milk|milk|egg-white|yogurt/],
  [3,/rum-dark|blackstrap|aged-rum|demerara|navy-rum/],
  [14,/brandy|cognac|amaro|fernet|old-tom/],
  [2,/bourbon|scotch|whisk|extra-gold-rum|^rye$|reposado|tequila-anejo/],
  [10,/honey|^syrup$|orgeat|agave|ginger-beer|prosecco|vermouth|sherry/]
];

export function ingredientTint(id) {
  return colors.find(([,pattern])=>pattern.test(id))?.[0]??(id==='ice'?1:0);
}

export function labIngredientIndex(materials,sourceAliases) {
  const index=new Map();
  for(const material of materials){
    if(material.legacyOnly||material.inventoryOnly||material.category==='method')continue;
    const id=inventoryType(material.id);
    if(index.has(id))continue;
    const specification=stockById.get(id)??material;
    const name=inventoryLabel(id)??material.name;
    const terms=[name,specification.english,...(specification.aliases??[]),...(sourceAliases.get(id)??[])];
    const source=pourSource({id,name,category:specification.category});
    index.set(id,{id,name,category:specification.category,color:ingredientTint(id),source,look:liquidAppearance(id,source),
      search:normalizeSearch(terms.join(' ')),priority:priority.get(id)??999});
  }
  return [...index.values()].sort((a,b)=>a.priority-b.priority||a.name.localeCompare(b.name,'zh-CN'));
}

export function suggestedMeasure(item) {
  const {id,category}=item;
  if(id==='ice'||id==='sugar-cube')return {unit:'cube',quantity:1};
  if(leafSet.has(id))return {unit:'sprig',quantity:1};
  if(/bitters|^tabasco$/.test(id))return {unit:'dash',quantity:1};
  if(/salt|^pepper$/.test(id))return {unit:'pinch',quantity:1};
  if(id==='sugar'||/powder|honey$/.test(id))return {unit:'tsp',quantity:1};
  if(/wedge/.test(id))return {unit:'wedge',quantity:1};
  if(/slice|peel/.test(id))return {unit:'slice',quantity:1};
  if(category==='garnish')return {unit:'piece',quantity:1};
  const quantity=category==='base'?30:/soda|tonic|ginger-beer|cola/.test(id)?60:15;
  return {unit:'ml',quantity};
}

export function visualDose(pour,item) {
  const amount=doseMeasure(pour.quantity,pour.unit);
  const source=item.source??pourSource(item);
  const look=item.look??liquidAppearance(item.id,source);
  if(item.id==='ice'){
    const shape=iceShapeById(pour.iceShape);
    const pieces=amount.kind==='ml'?amount.value/shape.pieceMl
      :amount.kind==='serving'?amount.value*shape.piecesPerPortion:pour.quantity;
    return {phase:'ice',iceShape:shape.id,color:1,size:Math.max(1,pieces),milliliters:0,visibleMl:0};
  }
  const countedProtein=look.protein&&['piece','serving','g'].includes(amount.kind);
  if(!allowsContinuousPour(item)||(!countedProtein&&['piece','cube','slice','wedge','leaf','sprig','g','pinch'].includes(amount.kind))){
    return {phase:'solid',color:item.color,size:Math.min(12,pour.quantity),milliliters:0,visibleMl:0};
  }
  const volumes={dash:0.8,drop:0.2,shot:28,serving:25,barspoon:4.5};
  const milliliters=amount.kind==='ml'?amount.value:0;
  const unitEstimate=countedProtein?(amount.kind==='g'?1:30):volumes[amount.kind]??3;
  const visibleMl=milliliters||Math.min(95,amount.value*unitEstimate);
  return {phase:'liquid',source,color:item.color,density:displayDensity(item),size:visibleMl,milliliters,visibleMl,look};
}
