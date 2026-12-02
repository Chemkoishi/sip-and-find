import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const passed=[],errors=[],external=[];
const visualViewport={width:390,height:844};

async function app(options={}){
  const context=await browser.newContext({viewport:visualViewport,hasTouch:true,isMobile:true,locale:'zh-CN',...options});
  await context.route('**/*',route=>{
    if(route.request().url().startsWith(origin+'/'))return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const get=selector=>page.locator(selector).first();
  const click=selector=>get(selector).click();
  await page.goto(origin+'/');
  await click('#navigation [data-view="lab"]');
  await get('#lab-canvas').waitFor();
  return {page,get,click};
}

async function negroni({page,get,click}){
  for(const [category,id] of [['base','gin'],['liqueur','campari'],['other','sweet-vermouth']]){
    await click(`[data-lab-category="${category}"]`);
    await click(`[data-lab-material="${id}"]`);
    await get('#lab-quantity').fill('30');
    await click('#lab-pour');
    await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
  }
  await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='idle');
  assert.equal(await get('#lab-volume').innerText(),'90 mL');
}

async function verify(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
const centerAlpha=node=>{
  const pixels=node.getContext('2d').getImageData(270,150,8,8).data;
  let sum=0;
  for(let index=3;index<pixels.length;index+=4)sum+=pixels[index];
  return sum/(pixels.length/4);
};
let phone;
await mkdir('test-output',{recursive:true});
try{
  phone=await app();
  const {page,get,click}=phone;
  const canvas=get('#lab-canvas');
  const results=get('#lab-results');
  await verify('手机成品进入视野，实际画布打光后才过渡到评分',async()=>{
    await negroni(phone);
    const before=await canvas.evaluate(centerAlpha);
    await click('[data-lab-action="score"]');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.presentation==='showcase');
    assert.equal(await results.getAttribute('data-reveal'),'waiting');
    assert.ok(await canvas.evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return rect.top>=0&&rect.bottom<=innerHeight;
    }));
    await page.waitForFunction(initial=>{
      const node=document.querySelector('#lab-canvas');
      const pixels=node.getContext('2d').getImageData(270,150,8,8).data;
      let sum=0;
      for(let i=3;i<pixels.length;i+=4)sum+=pixels[i];
      return sum/(pixels.length/4)>initial+20;
    },before);
    await page.screenshot({path:'test-output/v4.6-lab-showcase.png'});
    await page.waitForFunction(()=>document.querySelector('#lab-results')?.dataset.reveal==='enter');
    assert.equal(await results.getAttribute('inert'),null);
    assert.match(await results.innerText(),/尼格罗尼[\s\S]*100/);
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='idle');
    assert.equal(await canvas.getAttribute('data-presentation'),'lit');
  });
  await verify('换杯与清空会短暂淡入，清空时取消待显示的评分',async()=>{
    await get('#lab-glass').selectOption('rocks');
    assert.equal(await canvas.getAttribute('data-presentation'),'arrival');
    assert.equal(await get('#lab-volume').innerText(),'90 mL');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.presentation==='idle');
    await click('[data-lab-action="score"]');
    assert.equal(await results.getAttribute('data-reveal'),'waiting');
    await results.evaluate(node=>node.closest('.lab-layout').querySelector('[data-lab-action="reset"]').click());
    assert.equal(await canvas.getAttribute('data-presentation'),'arrival');
    assert.equal(await results.isVisible(),false);
    await page.waitForTimeout(1050);
    assert.equal(await results.getAttribute('data-reveal'),null);
    assert.equal(await results.isVisible(),false);
    assert.equal(await canvas.getAttribute('data-presentation'),'idle');
    assert.equal(await get('#lab-volume').innerText(),'0 mL');
  });
  await verify('玩家拖动或离开时解除等待，结果不会抢走控制',async()=>{
    await negroni(phone);
    await click('[data-lab-action="score"]');
    assert.equal(await results.getAttribute('data-reveal'),'waiting');
    await canvas.dispatchEvent('pointerdown',{pointerId:71,isPrimary:true,button:0,clientX:100,clientY:180});
    assert.equal(await results.getAttribute('data-reveal'),null);
    assert.equal(await results.getAttribute('inert'),null);
    await canvas.dispatchEvent('pointerup',{pointerId:71,isPrimary:true,button:0,clientX:100,clientY:180});
    await click('[data-lab-action="score"]');
    assert.equal(await results.getAttribute('data-reveal'),'waiting');
    const previous=await canvas.elementHandle();
    await click('#navigation [data-view="library"]');
    assert.equal(await previous.evaluate(node=>node.width),0);
    await page.waitForTimeout(1050);
    await click('#navigation [data-view="lab"]');
    await canvas.waitFor();
    assert.equal(await results.getAttribute('data-reveal'),null);
    assert.match(await results.innerText(),/尼格罗尼/);
  });
  await verify('减弱动效时评分立即可读，灯光保持静态',async()=>{
    const calm=await app({reducedMotion:'reduce'});
    await negroni(calm);
    await calm.click('[data-lab-action="score"]');
    assert.equal(await calm.get('#lab-results').getAttribute('data-reveal'),null);
    assert.match(await calm.get('#lab-results').innerText(),/尼格罗尼[\s\S]*100/);
    assert.equal(await calm.get('#lab-canvas').getAttribute('data-presentation'),'lit');
    assert.equal(await calm.get('#lab-canvas').getAttribute('data-motion'),'idle');
    await calm.get('#lab-glass').selectOption('rocks');
    assert.equal(await calm.get('#lab-canvas').getAttribute('data-presentation'),'idle');
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-studio-browser-results.json',JSON.stringify({
    engine:browser.version(),passed,failed:0
  },null,2)+'\n');
}catch(error){
  await phone?.page.screenshot({path:'test-output/lab-studio-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}
