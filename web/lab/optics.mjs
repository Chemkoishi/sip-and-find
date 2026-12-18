const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));
const toLinear=value=>{
  const srgb=value/255;
  return srgb<=0.04045?srgb/12.92:((srgb+0.055)/1.055)**2.4;
};
const toSrgb=value=>{
  const linear=clamp(value,0,1);
  return Math.round(255*(linear<=0.0031308?12.92*linear:1.055*linear**(1/2.4)-0.055));
};

export function opticForColor(rgb,haze=0) {
  const linear=rgb.map(toLinear);
  return {
    absorption:linear.map(light=>-Math.log(Math.max(0.004,light))),
    scatter:linear.map(light=>light*haze),
    haze
  };
}

export function blendOptics(from,to,fraction) {
  const mix=(a,b)=>a+(b-a)*fraction;
  return {
    absorption:from.absorption.map((value,index)=>mix(value,to.absorption[index])),
    scatter:from.scatter.map((value,index)=>mix(value,to.scatter[index])),
    haze:mix(from.haze,to.haze)
  };
}

export function opticalSample(optics,path=1) {
  const scatterStrength=0.75;
  const mean=optics.absorption.reduce((sum,value)=>sum+value,0)/3;
  const alpha=0.055+0.59*(1-Math.exp(-0.75*mean*path))+0.50*optics.haze;
  const rgb=optics.absorption.map((depth,channel)=>toSrgb(
    Math.exp(-depth*path)*(1-optics.haze*scatterStrength)+optics.scatter[channel]*scatterStrength
  ));
  return {rgb,alpha:clamp(alpha,0.055,0.97)};
}

const appearance=(color,haze=0,{gas=0,style='water',head=0,protein=0}={})=>({
  optics:opticForColor(color,haze),gas,style,head,protein
});

// Reference tints for the virtual bar lighting, including opacity and
// pigment absorption separately so clear mixers dilute a coloured drink.
const looks={
  clear:appearance([253,253,251],0.004),
  soda:appearance([254,255,254],0.004,{gas:1,style:'water'}),
  tonic:appearance([252,254,252],0.007,{gas:0.93,style:'water'}),
  paleGold:appearance([245,217,153],0.018),
  dryVermouth:appearance([246,233,199],0.026),
  goldenRum:appearance([219,156,61],0.022),
  darkRum:appearance([128,61,25],0.035),
  blackstrap:appearance([79,39,21],0.058),
  whiskey:appearance([196,105,35],0.022),
  cognac:appearance([177,90,35],0.018),
  campari:appearance([224,35,30],0.03),
  aperol:appearance([249,108,24],0.03),
  vermouth:appearance([134,53,33],0.046),
  burgundy:appearance([112,36,47],0.058),
  blue:appearance([44,130,218],0.025),
  herbal:appearance([198,211,106],0.05),
  purple:appearance([152,83,177],0.085),
  grenadine:appearance([164,24,41],0.087),
  redFruit:appearance([191,49,67],0.21),
  lime:appearance([226,225,166],0.47),
  lemon:appearance([248,224,171],0.47),
  orange:appearance([250,160,49],0.68),
  pineapple:appearance([247,210,112],0.54),
  peach:appearance([249,181,126],0.65),
  apple:appearance([236,184,83],0.24),
  grape:appearance([132,53,89],0.28),
  green:appearance([188,207,103],0.39),
  watermelon:appearance([239,93,99],0.47),
  grapefruit:appearance([249,183,158],0.59),
  tomato:appearance([204,78,54],0.87),
  coffee:appearance([88,48,28],0.61),
  coffeeLiqueur:appearance([102,57,35],0.11),
  cream:appearance([249,235,211],0.88),
  egg:appearance([249,242,211],0.15,{protein:1}),
  aquafaba:appearance([240,225,189],0.17,{protein:0.82}),
  syrup:appearance([251,245,227],0.025),
  honey:appearance([211,133,38],0.09),
  orgeat:appearance([247,224,183],0.72),
  gingerBeer:appearance([232,197,128],0.27,{gas:0.82,style:'soda',head:0.028}),
  gingerAle:appearance([236,189,100],0.026,{gas:0.9,style:'soda',head:0.016}),
  cola:appearance([89,46,32],0.07,{gas:0.9,style:'cola',head:0.046}),
  citrusSoda:appearance([250,225,176],0.12,{gas:0.88,style:'soda',head:0.012}),
  orangeSoda:appearance([246,138,48],0.075,{gas:0.85,style:'soda',head:0.014}),
  redSoda:appearance([222,81,97],0.06,{gas:0.87,style:'soda',head:0.014}),
  sparklingWine:appearance([247,222,158],0.026,{gas:1.06,style:'wine',head:0.012}),
  cider:appearance([234,189,111],0.055,{gas:0.86,style:'wine',head:0.025}),
  lager:appearance([227,150,54],0.065,{gas:0.8,style:'beer',head:0.12}),
  stout:appearance([63,34,24],0.49,{gas:0.66,style:'stout',head:0.18})
};

// Evaluate the specific products and base styles before broader flavour terms.
const namedLooks=[
  ['egg',/(?:^|-)egg-whites?(?:$|-)/],['aquafaba',/aquafaba/],
  ['gingerBeer',/ginger-beer/],['gingerAle',/ginger-ale/],['cola',/(?:^|-)cola(?:$|-)|root-beer/],
  ['stout',/stout|guinness/],['lager',/(?:^|-)(?:beer|lager|pilsner|ale)(?:$|-)/],
  ['sparklingWine',/prosecco|champagne|sparkling-wine|(?:^|-)cava(?:$|-)/],['cider',/sparkling-(?:apple-)?cider/],
  ['tonic',/tonic|quinine/],['soda',/^(?:soda|extra-soda|extra-seltzer|extra-sparkling-mineral-water)$/],
  ['clear',/baking-soda/],
  ['orangeSoda',/orange-soda/],['redSoda',/(?:red|grape|strawberry)-soda|pink-grapefruit-soda/],
  ['citrusSoda',/soda(?!-powder)|sparkling-lemonade/],
  ['campari',/(?:^|-)campari(?:$|-)/],['aperol',/(?:^|-)aperol(?:$|-)/],['blue',/blue-curacao|uv-blue/],
  ['dryVermouth',/dry-vermouth|vermouth-bianco|lillet-blanc/],['vermouth',/vermouth|punt-e-mes/],
  ['blackstrap',/blackstrap/],['darkRum',/rum-dark|dark-rum|goslings|navy-rum/],
  ['goldenRum',/gold-rum|aged-rum|rum-amber|demerara-rum|reposado/],
  ['whiskey',/bourbon|whisk(?:e)?y|scotch|(?:^|-)rye(?:$|-)|anejo/],['cognac',/brandy|cognac|amaro|fernet/],
  ['clear',/^(?:gin|vodka|rum-white|tequila|orange-triple-sec|orange-cointreau|maraschino|extra-tequila-blanco|cacao-white|extra-white-creme-de-menthe|coconut-liqueur|extra-absinthe|extra-mezcal)$/],
  ['cream',/cream|coconut-milk|milk|yogurt/],['coffeeLiqueur',/coffee-liqueur|kahlua|tia-maria/],['coffee',/espresso|coffee|cacao-brown|chocolate/],
  ['grenadine',/grenadine/],['burgundy',/red-wine|malbec|port-wine/],['purple',/violette|blueberry|lavender|blackberry|blackcurrant|creme-de-cassis/],
  ['redFruit',/cranberry|raspberry|strawberry|cherry|pomegranate|watermelon/],
  ['lime',/lime-juice/],['lemon',/lemon-juice|limoncello/],['grapefruit',/grapefruit/],
  ['tomato',/tomato-juice|clamato/],['orgeat',/orgeat/],['honey',/honey|agave|maple-syrup/],['syrup',/syrup/],
  ['orange',/orange-juice|carrot/],['pineapple',/pineapple|mango|passion/],['peach',/peach/],
  ['herbal',/chartreuse|(?:^|-)midori(?:$|-)|mint-liqueur/],['paleGold',/yellow|sherry|bitters/]
].map(([look,pattern])=>[looks[look],pattern]);

const juices={
  apple:looks.apple,grape:looks.grape,beet:looks.burgundy,carrot:looks.orange,green:looks.green,watermelon:looks.watermelon,
  lime:looks.lime,lemon:looks.lemon,grapefruit:looks.grapefruit,berry:looks.redFruit,
  tomato:looks.tomato,orange:looks.orange,pineapple:looks.pineapple,peach:looks.peach,tropical:looks.pineapple
};
export function liquidAppearance(id,source) {
  if(source?.juice)return juices[source.key]??looks.pineapple;
  return namedLooks.find(([,pattern])=>pattern.test(id))?.[0]??looks.clear;
}
