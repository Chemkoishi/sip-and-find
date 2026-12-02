import {referenceMeasure} from './scoring.mjs';

// In addition to the IBA standards, keep representative versions of common
// bar classics, familiar variations and alcohol-free mixed drinks. This is a
// scoring bank, so only one version of a family and measure-ready rows enter.
const extraFamilies=new Set([
  // Highballs, aperitifs and brunch drinks.
  'gin-tonic','gin-rickey','vodka-tonic','vodka-soda','whiskey-highball',
  'japanese-highball','scotch-and-soda','ranch-water','cape-codder','madras','bay-breeze','greyhound',
  'salty-dog','screwdriver','harvey-wallbanger','bloody-caesar','red-snapper',
  'aperol-spritz','campari-spritz','hugo-spritz','limoncello-spritz','cynar-spritz',
  'pimm-s-cup','kir-royale','mimosa','peach-bellini','cranberry-mimosa','red-wine-spritzer','sangria',
  'white-wine-sangria','rebujito','tinto-de-verano','black-velvet','michelada','shandy',
  'radler','batanga','cantaritos','bourbon-mule','kentucky-mule','mexican-mule','mezcal-mule','gin-gin-mule',
  // Spirit-forward and savoury classics.
  'gimlet','french-gimlet','cucumber-gimlet','gibson','dirty-martini','vodka-martini','fifty-fifty-martini',
  'perfect-manhattan','dry-manhattan','black-manhattan','rob-roy','old-pal','red-hook',
  'toronto','bijou','alaska','adonis','affinity','turf-club','chrysanthemum','boothby',
  'blood-and-sand','brown-derby','jack-rose','pegu-club','pink-lady','gin-daisy','gin-sour','casino-royale',
  'scofflaw','ward-eight','white-negroni','mezcal-negroni','negroni-sbagliato','kingstone-negroni',
  'godfather','godmother','rusty-ringo','blackthorn','la-louisiane','el-presidente','rum-old-fashioned',
  'oaxaca-old-fashioned','wisconsin-old-fashioned','benton-s-old-fashioned','skeleton-key',
  // Sours and bright shaken drinks.
  'amaretto-sour','boston-sour','bourbon-stone-sour','scotch-sour','rum-sour','tequila-sour','mezcal-sour',
  'whiskey-smash','gold-rush','final-ward','bee-sting','floradora','jasmine',
  'cable-car','cognac-french-75','elderflower-french-75','clover-leaf','applecar','apple-amaretto-sour',
  'brandy-sour','frisco-sour','rattlesnake','stone-sour',
  'spicy-margarita','frozen-margarita','strawberry-margarita','mezcal-margarita',
  // Tropical and frozen classics.
  'hurricane','painkiller','navy-grog','blue-hawaii','blue-hawaiian-cocktail','blue-lagoon',
  'bahama-mama','barracuda','saturn','scorpion-bowl','pearl-diver',
  'queens-park-swizzle','diki-diki','el-diablo','frozen-pina-colada','cuban-zombie',
  'frozen-daiquiri','banana-daiquiri','strawberry-daiquiri','pineapple-daiquiri','mango-daiquiri',
  'strawberry-mojito','mango-mojito','maracuya-mojito','royal-mojito','pineapple-paloma',
  'surfer-on-acid','grog','ti-punch','hot-buttered-rum','hot-toddy','mulled-wine','eggnog',
  // Coffee, cream and after-dinner classics.
  'white-russian','mudslide','frozen-mudslide','flat-white-martini','carajillo',
  'cafe-martini','b-52','baby-guinness','golden-dream','keoke-coffee',
  // Familiar non-alcoholic mixed drinks.
  'shirley-temple','virgin-mojito','virgin-margarita','virgin-mary',
  'virgin-strawberry-colada','non-alc-hurricane','temperance-grapefruit-collins','cucumber-lemonade',
  'cucumber-lime-mint-agua-fresca','lemonade','mango-lassi'
]);

const sourceWeight={iba:5,published:4,barassistant:3,cocktaildb:2,opendrinks:1};

function readiness(recipe){
  const required=recipe.ingredients.filter(item=>!item.optional&&item.id!=='ice');
  const measured=required.filter(item=>referenceMeasure(item.amount)).length;
  if(required.length<2||measured<2)return null;
  return {
    rank:(sourceWeight[recipe.source?.id]??0)*20+
      (recipe.dataQuality?.status==='complete'?10:0)+Math.min(8,measured),
    recipe
  };
}

export function commonRecipeBank(recipes) {
  const families=new Set(extraFamilies);
  for(const recipe of recipes)if(recipe.source?.id==='iba')families.add(recipe.familyId??recipe.id);
  const candidates=new Map();
  for(const recipe of recipes){
    const family=recipe.familyId??recipe.id;
    if(recipe.source?.id==='personal'||!families.has(family))continue;
    const rated=readiness(recipe);
    if(!rated)continue;
    const previous=candidates.get(family);
    if(!previous||rated.rank>previous.rank)candidates.set(family,rated);
  }
  return [...candidates.values()].map(candidate=>candidate.recipe);
}
