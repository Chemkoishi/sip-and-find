export const recipeLanguages = [
  ['zh', '中文'],
  ['original', '原文'],
  ['both', '中外文对照']
];

// Split at source paragraph boundaries. Keep fractions, abbreviations and punctuation intact.
export function sourceSteps(recipe) {
  const text = recipe.source?.originalSteps;
  const lines = Array.isArray(text) ? text : typeof text === 'string' ? text.split(/\r?\n+/) : [];
  return lines.map(line => String(line).replace(/^\s*\d+[.)]\s+/, '').trim()).filter(Boolean);
}

export function recipeName(recipe, language) {
  const original = recipe.originalName || recipe.english;
  return language === 'original' && original ? original : recipe.name;
}

export function secondaryRecipeName(recipe, language) {
  if (language !== 'both') return '';
  const original = recipe.originalName || recipe.english;
  return original && original !== recipe.name ? original : '';
}

export function recipeSteps(recipe) {
  const original = sourceSteps(recipe);
  const translations = recipe.stepTranslation;
  const missing = new Set(translations?.missing ?? []);
  const chinese = recipe.stepLanguage?.startsWith('zh') ? recipe.steps.map((line,index)=>missing.has(index)?null:line) : [];
  return {
    original: original.length ? original : chinese.length ? [] : recipe.steps,
    chinese,
    status: translations?.status ?? (chinese.length ? 'edited' : 'original'),
    aligned: translations?.aligned === true,
    availableCount: chinese.filter(Boolean).length,
    rewritten: recipe.source?.stepTextType === 'summary'
  };
}

export function languageButtons(language, scope) {
  return `<div class="recipe-language" role="group" aria-label="配方文字语言">
    ${recipeLanguages.map(([value,label]) => `<button type="button" data-recipe-language="${value}" data-language-scope="${scope}"
      aria-pressed="${value===language}">${label}</button>`).join('')}
  </div>`;
}

export function stepTranslationNote(text) {
  if (!text.original.length) return '此配方只有已填写的中文步骤。';
  if (!text.availableCount) return '此配方暂未收录中文步骤，已显示来源文字。';
  if (text.status==='reference') {
    return text.aligned && text.availableCount < text.original.length
      ? '中文为参考译文。暂缺或待校对的步骤直接显示原文。'
      : '中文步骤为参考译文，可切换原文核对。';
  }
  if (text.status==='source') return '中文步骤沿用来源译文，可切换原文核对。';
  return text.rewritten ? '中英文步骤均根据所列来源配方整理。' : '中文步骤依据来源整理。';
}

export function stepList(recipe, language, e) {
  const text = recipeSteps(recipe);
  const originalLabel = text.rewritten ? '英文整理' : '来源原文';
  const list = steps => `<ol class="recipe-steps">${steps.map(step => `<li>${e(step)}</li>`).join('')}</ol>`;
  const note = `<p class="help step-note">${stepTranslationNote(text)}</p>`;
  if (language === 'original' && text.original.length) return `${text.rewritten ? note : ''}${list(text.original)}`;
  if (!text.availableCount) return note + list(text.original);
  if (language === 'both' && text.original.length && !text.aligned) {
    return `${note}<div class="step-columns"><section><h4>中文</h4>${list(text.chinese)}</section>
      <section><h4>${originalLabel}</h4>${list(text.original)}</section></div>`;
  }
  const lines = text.aligned ? text.original : text.chinese;
  return `${note}<ol class="recipe-steps">${lines.map((line,index) => {
    const zh = text.chinese[index];
    return `<li>${e(zh || line)}${!zh ? '<small class="step-original">原文待校对</small>' : language==='both' && text.original[index] ? `<p class="step-original" lang="en">${e(text.original[index])}</p>` : ''}</li>`;
  }).join('')}</ol>`;
}

export function practiceSteps(recipe, language) {
  const text = recipeSteps(recipe);
  // Keep the checklist anchored to the source step positions during language switches.
  if (text.aligned || language==='original' || !text.availableCount) {
    return text.original.length ? text.original.map((original,index) => ({
      text: language === 'original' || !text.aligned ? original : text.chinese[index] || original,
      original: language==='both' && text.aligned && text.chinese[index] ? original : ''
    })) : text.chinese.map(value => ({text:value}));
  }
  return text.chinese.map(value => ({text:value}));
}
