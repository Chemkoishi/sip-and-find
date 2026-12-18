// Generic silhouettes with three colour fields. No brand assets, labels or
// lettering. The tint of the glass must never change the drink's optics.
const bottle=(key,shape,body,band,trim)=>({kind:'bottle',key,shape,body,band,trim});
const base=[
  [/gin-london|gin-dry|navy-strength-gin/,bottle('dry-gin','column','#146645','#f2ecd4','#c64137')],
  [/old-tom|holland-gin/,bottle('malt-gin','flask','#505e51','#ded4b6','#bd8e4b')],
  [/gin/,bottle('gin','square','#2489b9','#ffe9ba','#163876')],
  [/citron|lime-vodka/,bottle('citrus-vodka','round','#bad7db','#f0d03c','#244f9f')],
  [/vodka|grain-alcohol|everclear/,bottle('vodka','round','#c1dfeb','#2359b6','#eaf7ff')],
  [/blackstrap|rum-dark|dark-(?:spiced-)?rum|navy-rum/,bottle('dark-rum','flask','#44241b','#1b2025','#e1a352')],
  [/gold-rum|barbados-rum|demerara|aged-rum/,bottle('gold-rum','classic','#bf681d','#ffe29f','#a53626')],
  [/spiced-rum|jamaican-rum|smith-cross/,bottle('spiced-rum','column','#7d391d','#efbb6a','#581c28')],
  [/agricole|martinique/,bottle('agricole','taper','#728b52','#f0e4be','#426546')],
  [/rum|rhum|cuban-aguardiente/,bottle('white-rum','classic','#b7c8bd','#f9f3e4','#cb2929')],
  [/bourbon/,bottle('bourbon','square','#a8531e','#ffe4b3','#c8322e')],
  [/rye/,bottle('rye','column','#a9682a','#305645','#f5d899')],
  [/tennessee/,bottle('tennessee','square','#934619','#171a1b','#f4e8cf')],
  [/irish-whiskey/,bottle('irish','classic','#375039','#f6e9c8','#aa2922')],
  [/scotch|single-malt/,bottle('scotch','taper','#91612e','#302628','#eec164')],
  [/whisk/,bottle('whisky','square','#aa5b20','#282427','#f2c786')],
  [/mezcal/,bottle('mezcal','column','#819a85','#e3c492','#a13823')],
  [/anejo|reposado/,bottle('aged-tequila','decanter','#ce9348','#382d29','#e7cd85')],
  [/tequila/,bottle('tequila','decanter','#c4dacd','#efe9cc','#388159')],
  [/cognac|brandy|calvados|applejack/,bottle('brandy','bell','#8b3e17','#211e21','#dda855')],
  [/absinthe/,bottle('absinthe','taper','#508454','#d2e7bb','#0b4139')],
  [/cachaca|aguardiente/,bottle('cane','classic','#c3cb97','#f3cd43','#28845d')],
  [/pisco|grappa|arrack|aquavit/,bottle('distillate','taper','#9ab7b2','#efdfb9','#324957')]
];
const liqueur=[
  [/campari|italian-red-bitter/,bottle('red-bitter','column','#bd1828','#173782','#fff0ce')],
  [/aperol/,bottle('orange-bitter','round','#ed5818','#16337c','#ffe3a5')],
  [/blue-curacao|blue-liquor/,bottle('blue','taper','#148cc2','#223875','#d6edf4')],
  [/orange-brandy|grand-marnier/,bottle('orange-brandy','bell','#784022','#d7b76e','#ae1938')],
  [/orange-(?:dry-)?curacao/,bottle('curacao','taper','#b5641a','#203660','#ffe1a1')],
  [/orange|curacao|triple-sec/,bottle('orange','flask','#943910','#fff0cc','#ee6b1b')],
  [/irish-cream|rum-cream|cream-liqueur/,bottle('cream','round','#242624','#8f2532','#f1c57e')],
  [/coffee|kahlua/,bottle('coffee','round','#42231b','#f5bd2c','#b82724')],
  [/coconut/,bottle('coconut','classic','#f3ebdc','#e9953c','#51423a')],
  [/peach|apricot|safari|passion|pumpkin/,bottle('peach','classic','#eda75a','#f9ebce','#d54944')],
  [/butterscotch/,bottle('butterscotch','flask','#eb973e','#36272e','#e9c076')],
  [/limoncello|banana/,bottle('lemon-liqueur','column','#eace30','#205a7f','#fcf3bf')],
  [/amaretto|hazelnut|walnut/,bottle('almond','flask','#75361b','#d9ab6c','#2a1f21')],
  [/maraschino/,bottle('maraschino','taper','#577954','#ddbf7f','#b72228')],
  [/elderflower|bergamotto|chamomile/,bottle('floral','ribbed','#edce7b','#174459','#e9ba58')],
  [/violet|blueberry|cassis|blackberry|sloe/,bottle('violet','ribbed','#533659','#dbbc87','#281e38')],
  [/cacao|chocolate|godiva/,bottle('cacao','bell','#532d20','#e8d0a8','#945732')],
  [/melon|kiwi|green-apple|menthe|mint/,bottle('melon','ribbed','#579332','#122d33','#e4de8e')],
  [/yellow-chartreuse|strega|licor-43|galliano|honey|vanilla|advocaat/,bottle('gold','taper','#dc9724','#ffe6b1','#682c29')],
  [/chartreuse|genepy|jagermeister|becherovka|benedictine|cynar/,bottle('herbs','square','#254934','#ebdfad','#e38b31')],
  [/cherry|berry|strawberry|sour-puss|rhubarb|ancho|pimm/,bottle('berry','bell','#881534','#efc779','#40243c')],
  [/sambuca|pastis|pernod|ouzo|anisette/,bottle('anise','classic','#cad4b6','#1c467b','#ddb448')],
  [/allspice|cinnamon|ginger-liqueur/,bottle('spice','ribbed','#bc7842','#f4e3bc','#8e2526')],
  [/falernum|swedish-punsch/,bottle('punch','classic','#d4a557','#fdeac2','#8e422e')],
  [/gentian|bigallet-china/,bottle('gentian','column','#d69820','#28374c','#faf2e0')],
  [/pamplemousse|pear-liqueur|apfelkorn|^extra-schnapps$/,bottle('fruit','column','#b9c59e','#f5e2b4','#aa6854')],
  [/southern-comfort/,bottle('whiskey-liqueur','classic','#a85924','#efd8ae','#292329')],
  [/amaro|amargo|fernet|pelinkovac|drambuie|ciociaro|ramazzotti|malort/,bottle('amaro','taper','#362d21','#b65d2c','#ecd49a')]
];
const defaultBase=bottle('spirit','classic','#8aaba7','#f3dfbe','#224055');
const defaultLiqueur=bottle('liqueur','flask','#965733','#ecce9a','#763144');
const drinks=[
  [/dry-vermouth|vermouth-bianco|lillet-blanc/,bottle('dry-vermouth','wine','#81946b','#f9f2ce','#235551')],
  [/vermouth|punt-e-mes/,bottle('vermouth','wine','#49392a','#ae292f','#e4c17e')],
  [/champagne|cava|prosecco|sparkling-wine/,bottle('sparkling','wine','#254735','#edd196','#c59643')],
  [/white-wine|sherry|manzanilla|riesling|chardonnay/,bottle('white-wine','wine','#90a359','#f4e2bd','#485d3b')],
  [/wine|burgundy|malbec|(?:^|-)port$/,bottle('wine','wine','#382633','#e7d3ac','#953041')],
  [/ron-.*havana-club/,bottle('aged-rum','classic','#723815','#ab2420','#ebd6a0')],
  [/bitters|tabasco/,bottle('bitters','mini','#6b3822','#f7e9c7','#dfad32')],
  [/beer|ginger-ale|stout|lager|pilsner/,bottle('beer','classic','#805026','#254737','#f7d07b')]
];
const press={kind:'press',key:'lemon',juice:true,body:'#f9c827',band:'#fff4aa',trim:'#d19911'};
const lime={kind:'press',key:'lime',juice:true,body:'#9fca3e',band:'#e1ed95',trim:'#4a812a'};
const fruitStyles=[
  [/beet-juice|甜菜/, 'beet','#963747','#671d39'],
  [/carrot|胡萝卜/,'carrot','#f38926','#6c833c'],
  [/watermelon|西瓜/, 'watermelon','#ee6661','#589258'],
  [/cranberry|cherry|raspberry|strawberry|pomegranate|蔓越莓|樱桃|莓|石榴/, 'berry','#c23853','#741e49'],
  [/pineapple|菠萝|凤梨/, 'pineapple','#f6c341','#188566'],
  [/grapefruit|blood-orange|西柚|葡萄柚/, 'grapefruit','#eb7571','#a13a50'],
  [/apple|苹果/, 'apple','#d6bd53','#779234'],
  [/grape|葡萄/, 'grape','#804675','#473555'],
  [/tomato|clamato|番茄/, 'tomato','#d8412b','#44713a'],
  [/orange|tangerine|橙/, 'orange','#ff932c','#cf5414'],
  [/melon|pickle|cane|lime|瓜|青柠/, 'green','#a9c568','#477951'],
  [/peach|apricot|桃|杏/, 'peach','#f9aa78','#ca5450'],
  [/lemon|yuzu|柠檬/, 'lemon','#f0ce4e','#6f974e']
];
const juicePacks=new Map();
function fruitContainer(id,name){
  const [,key,body,trim]=fruitStyles.find(([pattern])=>pattern.test(id+' '+name))??[null,'tropical','#f5aa38','#358476'];
  const kind=['orange','berry','apple','grape'].includes(key)&&!/puree|juiced/.test(id)?'carton':'pitcher';
  const code=kind+'-'+key;
  if(!juicePacks.has(code))juicePacks.set(code,{kind,key,body,trim,juice:true,band:'#fff4d5'});
  return juicePacks.get(code);
}
const mixer=(kind,key,body,trim)=>({kind,key,body,trim,band:'#f6eedc'});
const mixers=[
  [/cola|root-beer/,mixer('can','cola','#c33532','#671f22')],
  [/tonic/,mixer('can','tonic','#ddb447','#3e5a62')],
  [/ginger-(?:beer|ale)/,mixer('can','ginger','#408865','#f1ba63')],
  [/soda|sparkling-water|seltzer|7up|carbonated|lemon-lime-pop/,mixer('can','soda','#56a6b9','#244f77')],
  [/grenadine/,mixer('squeeze','grenadine','#ae203e','#dc3655')],
  [/syrup|honey|cordial|orgeat|nectar|agave/,mixer('squeeze','syrup','#d3a253','#cb8937')],
  [/milk|cream|half-and-half|yogurt/,mixer('pitcher','dairy','#ffefce','#bdc6cc')],
  [/espresso|coffee|tea/,mixer('pitcher','brew','#6f412b','#985733')],
  [/egg|aquafaba/,mixer('pitcher','protein','#ead8ac','#e8a937')]
];
const plain=mixer('pitcher','plain','#add2d7','#81a1ac');
const choose=(styles,id)=>styles.find(([rule])=>rule.test(id))?.[1];

export function pourSource({id,category,name=''}){
  if(category==='base')return choose(base,id)??defaultBase;
  if(category==='liqueur')return choose(liqueur,id)??defaultLiqueur;
  if(/^(?:lemon-juice|extra-juiced-lemon|extra-lemon-juiced)$/.test(id)||category==='juice'&&/^(?:鲜榨|新鲜|鲜)?(?:黄)?柠檬汁$/.test(name))return press;
  if(/^(?:lime-juice|extra-lime-(?:juiced|squeezed)|extra-half-lime-for-juice.*)$/.test(id)||category==='juice'&&/^(?:鲜榨|新鲜|鲜)?青柠汁$/.test(name))return lime;
  if(category==='juice'||/juiced|(?:^|-)juice(?:-|$)|limeade|lemonade/.test(id)||/(果汁|橙汁|番茄汁|西柚汁)$/.test(name))return fruitContainer(id,name);
  return choose(mixers,id)??choose(drinks,id)??plain;
}

// Lightweight matching colours on the ingredient rack. The only values
// inserted here are from the static palettes above, never a recipe's text.
export function sourceIcon(s){
  const {kind,body,band,trim,shape}=s;
  let path;
  if(kind==='press'){
    path=`<path fill="${body}" d="M2 12h10a5 5 0 0 1-10 0Z"/><path stroke="${trim}" stroke-width="2.6" d="M3 12l14-6M10 13l7 2"/><circle fill="${band}" cx="6" cy="11" r="2.5"/>`;
  }else if(kind==='carton'){
    path=`<path fill="${body}" d="M4 8l3-5h7l2 5v13H4Z"/><path fill="${band}" d="M4 8h12M7 3l3 5"/><circle fill="${trim}" cx="10" cy="14" r="3.4"/>`;
  }else if(kind==='pitcher'){
    path=`<path d="M12 8q10 1 1 9" stroke-width="2" fill="none"/><path d="M1 5h12l2 15H4V9Z" fill="#ebf6f5"/><path d="M5 10h7l1 9H5Z" fill="${body}" stroke="none"/>`;
  }else if(kind==='can'){
    path=`<rect x="4" y="4" width="12" height="17" rx="3" fill="${body}"/><path stroke="${trim}" stroke-width="3" d="M5 12h10"/><path d="M5 4h10M5 21h10"/>`;
  }else{
    const wide=['flask','decanter','bell'].includes(shape),top=wide?10:7;
    const left=wide?3:5,right=20-left;
    path=`<path fill="${body}" d="M8 3h4v${top-4}Q${right} ${top} ${right} ${top+3}V20l-1 1H${left+1}l-1-1V${top+3}Q${left} ${top} 8 ${top-1}Z"/>
      <path stroke="${trim}" stroke-width="2.6" d="M8 3h4"/><path stroke="${band}" stroke-width="5" d="M${left+1} 15H${right-1}"/><path stroke="${trim}" stroke-width="2" d="M${left+1} 17H${right-1}"/>`;
  }
  return `<svg class="lab-pack-icon" viewBox="0 0 20 24" stroke="#5a4b40" stroke-width=".85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
