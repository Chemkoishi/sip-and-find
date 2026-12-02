import test from 'node:test';
import assert from 'node:assert/strict';
import recipes from '../web/data/recipes.mjs';
import {catalog,stockClasses} from '../web/core/catalog.mjs';
import {createTranslationCatalog,remoteSegments,sentenceAt,translateOnline} from '../web/core/translation.mjs';
import {recipeSteps} from '../web/core/recipe-text.mjs';

const lookup=createTranslationCatalog({recipes,materials:[...catalog,...stockClasses]});

test('离线译文覆盖界面标签、动态数量、酒名及逐句配对的调制步骤',()=>{
  assert.equal(lookup('用量字段完整','en'),'Measures provided');
  assert.equal(lookup('2 款 · 3 个版本','en'),'2 drinks · 3 versions');
  assert.equal(lookup('Mojito','zh'),'莫吉托');
  assert.equal(lookup('Gin','zh'),'金酒');
  const steps=recipeSteps(recipes.find(recipe=>recipe.id==='negroni'));
  assert.equal(lookup(steps.chinese[0],'en'),steps.original[0]);
  assert.equal(lookup(steps.original[0],'zh'),steps.chinese[0]);
  assert.equal(lookup('这个自定义段落没有预设译文。','en'),null);
});

test('点击段落可选中单句，联网分段保留 Unicode 并遵守接口字节上限',()=>{
  const paragraph='第一杯加冰。第二杯摇和。';
  assert.equal(sentenceAt(paragraph,8),'第二杯摇和。');
  const text='🍋青柠汁'.repeat(94);
  const pieces=remoteSegments(text);
  assert.ok(pieces.length>1);
  assert.equal(pieces.join(''),text);
  for(const piece of pieces)assert.ok(new TextEncoder().encode(piece).length<=500);
});

test('联网请求仅发送所选句子，服务译文作为纯文本使用',async()=>{
  const calls=[];
  const fetcher=async(address,options)=>{
    calls.push({address,options});
    return {ok:true,status:200,json:async()=>({responseStatus:200,responseData:{translatedText:'译文 &lt;注&gt;'}})};
  };
  assert.equal(await translateOnline('Mix this sentence.','zh',{fetcher}),'译文 <注>');
  assert.equal(calls.length,1);
  assert.equal(calls[0].address.origin,'https://api.mymemory.translated.net');
  assert.equal(calls[0].address.searchParams.get('q'),'Mix this sentence.');
  assert.equal(calls[0].address.searchParams.get('langpair'),'en|zh-CN');
  assert.equal(calls[0].options.credentials,'omit');
  assert.equal(calls[0].options.referrerPolicy,'no-referrer');
  assert.equal(await translateOnline('Already English.','en',{fetcher}),'Already English.');
  assert.equal(calls.length,1);
});
