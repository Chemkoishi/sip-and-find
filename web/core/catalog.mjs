import extraMaterials from '../data/extra-materials.mjs';
import {materialAliases,materialNames} from '../data/curation.mjs';
import {exactMaterials,legacyStockIds,stockCategoryOverrides,stockGroups} from '../data/stock-groups.mjs';
export const categories = [
  { id: 'base', name: '基酒', english: 'THE FOUNDATION', icon: 'bottle', hint: '从喜欢的酒种开始', color: 'mint', limit: 8 },
  { id: 'liqueur', name: '利口酒', english: 'A LITTLE CHARACTER', icon: 'wine', hint: '添一点香气与层次', color: 'rose', limit: 7 },
  { id: 'juice', name: '果汁', english: 'FRESH & FRUITY', icon: 'citrus', hint: '新鲜果味，恰好的酸甜', color: 'yellow', limit: 7 },
  { id: 'garnish', name: '装饰', english: 'THE FINISHING TOUCH', icon: 'leaf', hint: '装饰可省略；配方中用作主料时仍需具备', color: 'sage', limit: 6 },
  { id: 'other', name: '其他材料', english: 'THE LITTLE EXTRAS', icon: 'sparkles', hint: '别忘了冰块和调味材料', color: 'lilac', limit: 9 },
  { id: 'method', name: '做法', english: 'SHAKE, STIR & MORE', icon: 'shaker', hint: '可多选；不选则不限做法', color: 'blue', limit: 6 }
];
const entries = {
  base: [
    ['gin','金酒','Gin',['杜松子酒']], ['vodka','伏特加','Vodka',[]],
    ['rum-white','白朗姆酒','White rum',['白兰姆酒']], ['tequila','龙舌兰','100% agave tequila',['特基拉']],
    ['bourbon','波本威士忌','Bourbon whiskey',['波本']], ['cognac','白兰地（干邑）','Cognac',['干邑']],
    ['rye','黑麦威士忌','Rye whiskey',[]], ['scotch','苏格兰威士忌','Scotch whisky',[]],
    ['vodka-citron','柠檬伏特加','Citron vodka',[]], ['rum-amber','牙买加琥珀朗姆酒','Jamaican amber rum',[]],
    ['rum-martinique','马提尼克糖蜜朗姆酒','Martinique molasses rum',[]]
  ],
  liqueur: [
    ['orange-liqueur','橙味利口酒','Orange liqueur',['橙皮酒']],
    ['coffee-liqueur','咖啡利口酒','Coffee liqueur',['甘露','Kahlúa']], ['peach-liqueur','蜜桃利口酒','Peach schnapps',[]],
    ['campari','金巴利','Campari',[]], ['aperol','阿佩罗','Aperol',[]],
    ['coconut-liqueur','椰子利口酒','Coconut liqueur',[]], ['cream-liqueur','奶油利口酒','Cream liqueur',['百利甜']],
    ['raspberry-liqueur','覆盆子利口酒','Raspberry liqueur',[]], ['cherry-liqueur','樱桃利口酒','Cherry Sangue Morlacco',[]],
    ['benedictine','廊酒','DOM Bénédictine',['本笃会利口酒']], ['maraschino','黑樱桃利口酒','Maraschino Luxardo',['Maraschino']],
    ['violet-liqueur','紫罗兰利口酒','Crème de Violette',[]], ['blackberry-liqueur','黑莓利口酒','Crème de Mûre',[]],
    ['cacao-brown','棕可可利口酒','Crème de Cacao (Brown)',[]], ['cacao-white','白可可利口酒','Crème de Cacao (White)',[]],
    ['mint-liqueur','绿薄荷利口酒','Crème de Menthe (Green)',[]], ['drambuie','杜林标利口酒','Drambuie',[]]
  ],
  juice: [
    ['lemon-juice','柠檬汁','Fresh lemon juice',[]], ['lime-juice','青柠汁','Fresh lime juice',[]],
    ['orange-juice','橙汁','Fresh orange juice',[]], ['pineapple-juice','菠萝汁','Fresh pineapple juice',['凤梨汁']],
    ['cranberry-juice','蔓越莓汁','Cranberry juice',[]], ['grapefruit-juice','西柚汁','Grapefruit juice',[]],
    ['tomato-juice','番茄汁','Tomato juice',[]], ['peach-puree','白桃果泥','White peach purée',[]]
  ],
  garnish: [
    ['lemon-slice','柠檬片','Lemon slice',[]], ['lime-wedge','青柠角 / 片','Lime wedge / slice',[]],
    ['orange-peel','橙皮','Orange zest',[]], ['mint','薄荷叶 / 枝','Mint',[]],
    ['cocktail-cherry','鸡尾酒樱桃','Cocktail cherry',[]], ['orange-slice','橙片','Orange slice',[]],
    ['lemon-peel','柠檬皮','Lemon zest',[]], ['lime-peel','青柠皮','Lime peel',[]],
    ['pineapple-slice','菠萝片','Pineapple slice',[]], ['olive','绿橄榄','Green olive',[]],
    ['coffee-beans','咖啡豆','Coffee beans',[]], ['celery','芹菜','Celery',[]],
    ['nutmeg','肉豆蔻粉','Ground nutmeg',[]], ['blackberries','黑莓','Blackberries',[]]
  ],
  other: [
    ['syrup','原味糖浆','Simple syrup',['糖浆','Sugar Syrup']], ['grenadine','红石榴糖浆','Grenadine',[]],
    ['soda','苏打水','Soda water',[]], ['tonic','汤力水','Tonic water',[]], ['cola','可乐','Cola',[]],
    ['cream','奶油','Fresh cream',[]], ['salt','盐','Salt',[]], ['ice','冰块','Ice',[]],
    ['sugar','细砂糖','Superfine sugar',[]], ['sugar-cube','方糖','Sugar cube',[]],
    ['water','饮用水','Plain water',[]], ['egg-white','蛋清','Egg white',[]],
    ['sweet-vermouth','甜红味美思','Sweet red vermouth',[]], ['dry-vermouth','干味美思','Dry vermouth',[]],
    ['bitters','安格式苦精','Angostura bitters',[]], ['ginger-beer','姜汁啤酒','Ginger beer',[]],
    ['espresso','浓缩咖啡','Espresso',[]], ['coconut-cream','椰子奶油','Coconut cream',['椰浆膏']],
    ['orgeat','杏仁糖浆','Orgeat',[]], ['prosecco','普罗塞克起泡酒','Prosecco',[]],
    ['worcestershire','伍斯特酱','Worcestershire sauce',['辣酱油']], ['tabasco','塔巴斯科辣椒汁','Tabasco',[]],
    ['celery-salt','芹菜盐','Celery salt',[]], ['pepper','黑胡椒','Pepper',[]]
  ],
  method: [ ['shake','摇和','Shake',[]], ['stir','搅拌','Stir',[]], ['build','兑和','Build',[]], ['blend','搅打','Blend',[]], ['layer','分层','Layer',[]], ['muddle','捣压','Muddle',[]], ['heat','热调','Heat',[]], ['swizzle','旋搅','Swizzle',[]], ['other-method','未分类','Unclassified',[]] ]
};
export const baseCatalog = Object.entries(entries).flatMap(([category,items])=>items.map(([id,name,english,aliases])=>({id,name,english,aliases,category})));
const allMaterials=[...baseCatalog,...extraMaterials,...exactMaterials].map(item=>({
  ...item,
  category:stockCategoryOverrides[item.id]??item.category,
  name:materialNames[item.id]??item.name,
  aliases:[...item.aliases,...(materialNames[item.id]?[item.name]:[])]
}));
for(const [alias,target] of Object.entries(materialAliases)){
 const previous=allMaterials.find(m=>m.id===alias),canonical=allMaterials.find(m=>m.id===target);
 if(previous&&canonical)canonical.aliases=[...new Set([...canonical.aliases,previous.name,previous.english,...previous.aliases,alias])];
}
export const catalog = allMaterials.filter(item=>!materialAliases[item.id]);
export const canonicalMaterial=id=>materialAliases[id]??id;
const materialById = Object.fromEntries(allMaterials.map(item=>[item.id,item]));
export const stockClasses = stockGroups.map(spec => {
  const representative=materialById[spec.id];
  if (!representative) throw new Error('Unknown stock specification '+spec.id);
  const members = spec.members.map(id=>materialById[canonicalMaterial(id)]).filter(Boolean);
  if (members.some(item=>item.category!==representative.category)) throw new Error('Stock category mismatch '+spec.id+' '+members.filter(item=>item.category!==representative.category).map(item=>item.id));
  return {
    ...representative,...spec,
    members:[...new Set(members.map(item=>item.id))],
    generic:spec.id,
    aliases:[...new Set([...spec.aliases,...members.flatMap(item=>[item.name,item.english,...item.aliases])])]
  };
});
export const stockById = new Map(stockClasses.map(item=>[item.id,item]));
const legacy = new Map(Object.entries(legacyStockIds).map(([key,id])=>['stock-'+key,id]));
export const byId = {...materialById};
for (const [oldId,id] of legacy) {
  const representative=stockById.get(id)??materialById[id];
  byId[oldId]={...representative,id:oldId,inventoryOnly:true};
}
export const classByMaterial = new Map(stockClasses.flatMap(group => group.members.map(id => [id,group])));
export function inventoryType(id) {
  const material=legacy.get(id)??canonicalMaterial(id);
  return classByMaterial.get(material)?.id??material;
}
export function inventoryLabel(id) {
  const type=inventoryType(id);
  return stockById.get(type)?.name??byId[type]?.name;
}
export function inventoryParents(id) {
  const parents = new Set();
  function add(type) {
    for (const parent of stockById.get(type)?.parents??[]) {
      if (parents.has(parent)) continue;
      parents.add(parent);
      add(parent);
    }
  }
  add(id);
  return parents;
}
const parentTypes = new Map(stockClasses.map(group=>[group.id,inventoryParents(group.id)]));
export const suppliesGenericType = (type,target) => parentTypes.get(type)?.has(target)??false;
export const legacyStockSelection = id => legacy.has(id);
export const normalizeName = name => {
  const value=String(name).trim().toLocaleLowerCase();
  const exact = catalog.find(item=>[item.id,item.name,item.english].some(label=>label.toLocaleLowerCase()===value));
  return exact?.id ?? catalog.find(item=>item.aliases.some(label=>label.toLocaleLowerCase()===value))?.id ?? null;
};
