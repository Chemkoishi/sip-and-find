import {readFile, writeFile} from 'node:fs/promises';
import {catalog, classByMaterial, stockClasses} from '../web/core/catalog.mjs';
import {classicSeries} from '../web/core/classics.mjs';
import {recipeSteps} from '../web/core/recipe-text.mjs';
import {syncData} from './sync-data.mjs';
import {validateNameCoverage} from './validate-name-coverage.mjs';

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const writeJson = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + '\n');
const {version: appVersion} = await readJson('package.json');
const recipes = await readJson('web/data/recipes.json');
const manifest = await readJson('database/source-manifest.json');
const allowedSources = new Set(['iba', 'barassistant', 'opendrinks', 'published']);
const reviewedSources = new Set(['iba', 'published']);
const manifestIds = new Set(manifest.sources.map(source => source.id));
const names = {};
const familyCounts = new Map();
const stepCounts = {edited: 0, reference: 0, source: 0};
const countsBySource = new Map();
const sourceRecords = [];

for (const recipe of recipes) {
  const sourceId = recipe.source?.id;
  for (const source of [recipe.source, ...(recipe.additionalSources ?? [])]) {
    if (!allowedSources.has(source?.id) || !manifestIds.has(source.id)) {
      throw new Error(`配方来源未纳入公开版：${recipe.id}`);
    }
    if (reviewedSources.has(source.id) && source.stepTextType !== 'summary') {
      throw new Error(`请用独立整理的中英文步骤收录此配方：${recipe.id}`);
    }
  }

  const text = recipeSteps(recipe);
  const name = recipe.nameTranslation;
  const state = recipe.stepTranslation?.status;
  if (!text.original.length || !text.chinese.length || text.chinese.length !== text.availableCount || !Object.hasOwn(stepCounts, state)) {
    throw new Error(`配方需要完整且已标注来源的中外文步骤：${recipe.id}`);
  }
  if (!recipe.familyId || !name?.chinese || !name.original || !name.originalLanguage || !name.status) {
    throw new Error(`配方需要名称组和中外文名称信息：${recipe.id}`);
  }
  names[recipe.familyId] ??= name;
  familyCounts.set(recipe.familyId, (familyCounts.get(recipe.familyId) ?? 0) + 1);
  stepCounts[state]++;
  countsBySource.set(sourceId, (countsBySource.get(sourceId) ?? 0) + 1);
  sourceRecords.push({source: sourceId, id: recipe.id, raw: recipe.source});
}

const curation = {
  date: manifest.reviewedAt,
  chineseIbaRecipes: countsBySource.get('iba') ?? 0,
  recipeCount: recipes.length,
  actuallyTasted: false
};
const completeCount = recipes.filter(recipe => recipe.dataQuality.status === 'complete').length;
const report = {
  edition: 'public',
  collectedAt: manifest.collectedAt,
  sourceRecordCount: sourceRecords.length,
  recipeCount: recipes.length,
  drinkCount: familyCounts.size,
  completeCount,
  incompleteCount: recipes.length - completeCount,
  materialCount: catalog.length,
  alcoholicCount: recipes.filter(recipe => recipe.alcoholic === 'alcoholic').length,
  nonAlcoholicCount: recipes.filter(recipe => recipe.alcoholic === 'non-alcoholic').length,
  skipped: [],
  sources: manifest.sources.flatMap(source => {
    const count = countsBySource.get(source.id);
    return count ? [{...source, collected: count, imported: count, merged: 0}] : [];
  })
};
const coverage = {
  date: manifest.reviewedAt,
  publishedVersions: countsBySource.get('published') ?? 0,
  stepCounts,
  selectionCounts: Object.fromEntries(['base', 'liqueur', 'juice', 'garnish', 'other'].map(category => {
    const materials = catalog.filter(item => item.category === category && !item.inventoryOnly);
    const groups = stockClasses.filter(item => item.category === category);
    const ungrouped = materials.filter(item => !classByMaterial.has(item.id));
    return [category, {exact: materials.length, choices: groups.length + ungrouped.length}];
  })),
  series: classicSeries.map(({id, name, members}) => ({
    id, name,
    families: members.filter(member => familyCounts.has(member)).length,
    versions: members.reduce((total, member) => total + (familyCounts.get(member) ?? 0), 0)
  }))
};
const sortedNames = Object.fromEntries(Object.entries(names).sort(([a], [b]) => a.localeCompare(b, 'en')));
const nameCounts = {};
for (const name of Object.values(sortedNames)) nameCounts[name.status] = (nameCounts[name.status] ?? 0) + 1;

await syncData();
await Promise.all([
  writeJson('web/data/drink-names.json', sortedNames),
  writeJson('database/import-report.json', report),
  writeJson('database/source-records.json', sourceRecords),
  writeJson('database/curation-report.json', curation),
  writeJson('database/v4-coverage.json', coverage),
  writeJson('database/name-translation-report.json', {groups: familyCounts.size, statuses: nameCounts}),
  writeFile('web/data/library-meta.mjs', `export default ${JSON.stringify({...report, appVersion, v4: coverage}, null, 2)};\n`)
]);
await validateNameCoverage();
await import('./export-name-list.mjs');
