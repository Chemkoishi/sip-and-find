import classicSeries from '../data/classic-series.mjs';

export const seriesById = new Map(classicSeries.map(series => [series.id, series]));
const membership = new Map(classicSeries.flatMap(series => series.members.map(id => [id,series])));
export const recipeSeries = recipe => membership.get(recipe.familyId ?? recipe.id);

export function sameNameVersions(recipe, recipes) {
  return recipes.filter(candidate => (candidate.familyId ?? candidate.id) === (recipe.familyId ?? recipe.id))
    .sort((a,b) => preferred(a)-preferred(b) || a.order-b.order);
}

function preferred(recipe) {
  if (recipe.source.id==='iba') return 0;
  if (recipe.source.id==='published') return 1;
  return recipe.dataQuality?.status==='complete' ? 2 : 3;
}

export function seriesRepresentatives(recipe, recipes) {
  const series = recipeSeries(recipe);
  const current = recipe.familyId ?? recipe.id;
  if (!series) return [];
  return series.members.filter(id => id!==current).flatMap(id => {
    const versions = sameNameVersions({familyId:id},recipes);
    return versions.length ? [{recipe:versions[0],count:versions.length}] : [];
  });
}

export {classicSeries};
