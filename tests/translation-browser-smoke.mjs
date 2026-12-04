import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import recipes from '../web/data/recipes.mjs';
import {recipeSteps} from '../web/core/recipe-text.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const errors=[],unexpected=[],requests=[],passed=[];
const negroni=recipeSteps(recipes.find(recipe=>recipe.id==='negroni'));
const get=(page,selector)=>page.locator(selector).first();
const click=(page,selector)=>get(page,selector).click();
const tab=(page,name)=>click(page,`[data-translate-tab="${name}"]`);
const action=(page,name)=>click(page,`[data-translate-action="${name}"]`);

async function makePage(options){
  const context=await browser.newContext({locale:'zh-CN',...options});
  await context.route('**/*',route=>{
    const address=new URL(route.request().url());
    if(address.origin===origin)return route.continue();
    if(address.origin==='https://api.mymemory.translated.net'&&address.pathname==='/get'){
      requests.push(address.searchParams.get('q'));
      const translatedText=address.searchParams.get('langpair').endsWith('zh-CN')?'译文 &lt;测试&gt;':'A dark green coaster.';
      return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{responseStatus:200,responseData:{translatedText}}});
    }
    unexpected.push(route.request().url());
    return route.abort();
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/');
  await get(page,'#translate-launcher').waitFor();
  return page;
}

async function verify(name,check){await check();passed.push(name);console.log('PASS '+name);}

await mkdir('test-output',{recursive:true});
let desktop,phone;
try{
  desktop=await makePage({viewport:{width:1440,height:960}});
  await verify('浮动入口可直接翻译鼠标划选的句子，主导航保留四项',async()=>{
    assert.equal(await desktop.locator('#navigation button').count(),4);
    assert.equal(await desktop.locator('#navigation [data-view="names"]').count(),0);
    await desktop.evaluate(()=>{
      const range=document.createRange();range.selectNodeContents(document.querySelector('#page-heading p'));
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    });
    await click(desktop,'#translate-launcher');
    assert.equal(await get(desktop,'#translate-output').innerText(),'Pick the ingredients you have and find your next drink.');
    assert.deepEqual(requests,[]);
    await desktop.screenshot({path:'test-output/translation-selected-desktop.png'});
  });

  await verify('整页翻译更新导航、筛选、材料、配方与弹窗，还原时保留选材',async()=>{
    await tab(desktop,'page');await action(desktop,'apply-page');await action(desktop,'close');
    assert.equal(await get(desktop,'#page-heading h1').innerText(),'Mix with what you have');
    assert.equal(await get(desktop,'[data-view="lab"] .nav-label').innerText(),'Cocktail Lab');
    assert.equal(await get(desktop,'#recipe-search').getAttribute('placeholder'),'Search by Chinese or original name');
    await click(desktop,'#category-list [data-material="gin"]');
    await desktop.waitForFunction(()=>document.querySelector('#selection-summary')?.textContent.includes('1 selected'));
    await click(desktop,'[data-view="lab"]');
    await desktop.waitForFunction(()=>document.querySelector('[data-lab-camera="top"]')?.textContent==='Top');
    assert.deepEqual(await desktop.locator('[data-lab-camera]').allTextContents(),['Bar','Side','Top']);
    assert.deepEqual(await desktop.locator('[data-lab-ice] span').allTextContents(),['Cubed','Sphere','Spear','Crushed','Small']);
    await click(desktop,'[data-view="library"]');
    await get(desktop,'#recipe-search').fill('Negroni');
    await click(desktop,'#result-list [data-open="negroni"]');
    await desktop.waitForFunction(()=>document.querySelector('#detail-title')?.textContent==='Negroni');
    assert.equal(await get(desktop,'#detail-dialog .recipe-steps li').innerText(),negroni.original[0]);
    await desktop.locator('#detail-dialog #translate-launcher').waitFor();
    await click(desktop,'#translate-launcher');await tab(desktop,'page');await action(desktop,'restore-page');
    assert.equal(await get(desktop,'#detail-title').innerText(),'尼格罗尼');
    await desktop.keyboard.press('Escape');
    assert.ok(await get(desktop,'#detail-dialog').isVisible());
    await click(desktop,'#detail-dialog [data-recipe-language="original"]');
    assert.equal(await get(desktop,'#detail-dialog .recipe-steps li').innerText(),negroni.original[0]);
    await click(desktop,'#translate-launcher');await tab(desktop,'page');
    await get(desktop,'#translate-page-target').selectOption('zh');
    await action(desktop,'apply-page');
    assert.equal(await get(desktop,'#detail-dialog .recipe-steps li').innerText(),negroni.chinese[0]);
    await action(desktop,'restore-page');await action(desktop,'close');
    await click(desktop,'#detail-dialog [data-recipe-language="zh"]');
    await get(desktop,'#detail-dialog [data-action="close-detail"]').first().click();
    await click(desktop,'[data-view="mix"]');
    assert.match(await get(desktop,'#selection-summary').innerText(),/已选 1 项/);
    assert.deepEqual(requests,[]);
  });

  await verify('自定义句子仅在点击联网翻译后发送，返回结果以纯文本显示',async()=>{
    const phrase='A stray note about an extra olive.';
    await click(desktop,'#translate-launcher');await tab(desktop,'sentence');
    await get(desktop,'#translate-source').fill(phrase);
    await click(desktop,'#translate-sentence-form [type="submit"]');
    assert.match(await get(desktop,'#translate-sentence-status').innerText(),/本地暂无/);
    assert.deepEqual(requests,[]);
    await click(desktop,'#translate-sentence-online');
    await desktop.waitForFunction(()=>document.querySelector('#translate-output')?.textContent==='译文 <测试>');
    assert.deepEqual(requests,[phrase]);
    assert.equal(await desktop.locator('#translate-output *').count(),0);
    await action(desktop,'close');
  });

  await verify('整页联网补译只处理当前弹窗中可见且未收录的段落',async()=>{
    await desktop.evaluate(()=>{
      const dialog=document.createElement('dialog');dialog.id='translation-fixture';
      const shown=document.createElement('p');shown.id='translation-visible';shown.textContent='杯垫的颜色可以换成深绿。';
      const hidden=document.createElement('p');hidden.hidden=true;hidden.textContent='这段隐藏文字不参与页面译文。';
      dialog.append(shown,hidden);document.body.append(dialog);dialog.showModal();
    });
    await desktop.locator('#translation-fixture #translate-launcher').waitFor();
    await click(desktop,'#translate-launcher');await tab(desktop,'page');
    await get(desktop,'#translate-page-target').selectOption('en');
    await action(desktop,'apply-page');
    await click(desktop,'#translate-page-online');
    await desktop.waitForFunction(()=>document.querySelector('#translation-visible')?.textContent==='A dark green coaster.');
    assert.deepEqual(requests.slice(1),['杯垫的颜色可以换成深绿。']);
    await action(desktop,'restore-page');
    assert.equal(await get(desktop,'#translation-visible').innerText(),'杯垫的颜色可以换成深绿。');
    await action(desktop,'close');
    await desktop.evaluate(()=>document.querySelector('#translation-fixture').close());
  });

  await verify('手机可在配方弹窗内点选一句，并在浮层继续互查酒名',async()=>{
    phone=await makePage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await phone.locator('[data-view="library"]').tap();
    await get(phone,'#recipe-search').fill('Negroni');
    await get(phone,'#result-list [data-open="negroni"]').tap();
    await phone.locator('#detail-dialog #translate-launcher').tap();
    await get(phone,'[data-translate-action="pick"]').tap();
    await get(phone,'#detail-dialog .recipe-steps li').tap();
    assert.equal(await get(phone,'#translate-output').innerText(),negroni.original[0]);
    await phone.screenshot({path:'test-output/translation-detail-mobile.png'});
    await get(phone,'[data-translate-tab="names"]').tap();
    await get(phone,'#name-query').fill('Mojito');
    assert.equal(await get(phone,'#name-results .translated-chinese').innerText(),'莫吉托');
    await phone.setViewportSize({width:320,height:740});
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.equal(await get(phone,'#translate-panel').evaluate(panel=>{
      const {left,right}=panel.getBoundingClientRect();
      return left>=0&&right<=innerWidth+1;
    }),true);
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
  });

  await verify('窄屏底栏只有四项，五个个人子页均可返回「我的」',async()=>{
    await get(phone,'[data-translate-action="close"]').tap();
    await get(phone,'#detail-dialog [data-action="close-detail"]').tap();
    assert.deepEqual(await phone.locator('#navigation .nav-short').allTextContents(),['选材','试调','酒谱','我的']);
    const mine=phone.locator('#navigation [data-view="mine"]');
    await mine.tap();
    assert.deepEqual(await phone.locator('#mine-menu strong').allTextContents(),['酒柜','收藏','历史记录','配方','清单']);
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await phone.screenshot({path:'test-output/my-navigation-mobile.png'});

    for(const [view,heading] of [['cabinet','我的酒柜'],['favorites','收藏与最近'],['history','调酒记录'],['custom','个人配方'],['shopping','补料清单']]){
      await phone.locator(`#mine-menu [data-view="${view}"]`).tap();
      assert.equal(await get(phone,'#page-heading h1').innerText(),heading);
      assert.equal(await mine.getAttribute('aria-current'),'page');
      await phone.locator('#mine-back').tap();
      await phone.locator('#mine-menu').waitFor();
    }
    await get(phone,'#translate-launcher').tap();
    await tab(phone,'page');
    await get(phone,'#translate-page-target').selectOption('en');
    await action(phone,'apply-page');
    assert.deepEqual(await phone.locator('#mine-menu strong').allTextContents(),['Bar','Saved','Mixing history','Recipe','List']);
    await action(phone,'restore-page');
    assert.deepEqual(await phone.locator('#mine-menu strong').allTextContents(),['酒柜','收藏','历史记录','配方','清单']);
  });
  await writeFile('test-output/translation-browser-results.json',JSON.stringify({passed,failed:0},null,2)+'\n');
}catch(error){
  await (phone??desktop)?.screenshot({path:'test-output/translation-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}
