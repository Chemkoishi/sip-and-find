// Duplicate public entries merged by the current importer. The target records
// retain these source links in additionalSources.
const recipes = new Map([
  ['ba-corpse-reviver-2','corpse-reviver-2'],
  ['cdb-11728','cdb-11005'],
  ['od-pink-gin','cdb-11936']
]);
const families = new Map(Object.entries({
  'corpse-reviver-no2':'corpse-reviver-2','corpse-reviver-no-2':'corpse-reviver-2',
  'the-last-word':'last-word','dark-and-stormy':'dark-n-stormy',
  'long-island-ice-tea':'long-island-iced-tea','long-island-tea':'long-island-iced-tea',
  'planter-s-punch':'planters-punch','pornstar-martini':'porn-star-martini',
  'southside':'south-side','whisky-sour':'whiskey-sour','classic-whiskey-sour':'whiskey-sour',
  'lemon-drop':'lemon-drop-martini','martini':'dry-martini',
  'gin-and-tonic':'gin-tonic','gin-tonica':'gin-tonic',
  'brandy-alexander':'alexander','sbagliato':'negroni-sbagliato',
  'basil-smash':'gin-basil-smash','whiskey-boulevardier':'boulevardier',
  'clover-club-cocktail':'clover-club','tuxedo-cocktail':'tuxedo',
  'pain-killer':'painkiller','the-salty-dog':'salty-dog',
  'vodka-and-tonic':'vodka-tonic','blackthorn-cocktail':'blackthorn',
  'english-garden-cocktail':'english-garden','jack-rose-cocktail':'jack-rose',
  'skeleton-key-cocktail':'skeleton-key','whisky-highball':'whiskey-highball',
  'lassi-mango':'mango-lassi','lassi-sweet':'sweet-lassi',
  '747-drink':'747','rum-and-coke':'cuba-libre'
}));

export const canonicalRecipeId = id => recipes.get(id)??id;
export const canonicalFamilyId = id => families.get(id)??id;
