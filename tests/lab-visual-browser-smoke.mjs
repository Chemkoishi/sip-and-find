import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {dragTool,enterTool} from './lab-tool-gestures.mjs';
import {VESSEL_FRAME} from '../web/lab/glass-view.mjs';
import recipes from '../web/data/recipes.mjs';
import {commonRecipeBank} from '../web/lab/recipe-bank.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN'});
const page=await context.newPage();
const passed=[],errors=[],external=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());return route.abort();
});
const click=selector=>page.locator(selector).first().click();
const get=selector=>page.locator(selector).first();
const canvas=get('#lab-canvas');
const action=key=>click(`[data-lab-action="${key}"]`);
const verify=async(name,run)=>{await run();passed.push(name);console.log('PASS '+name);};
const openLab=async()=>{await click('#navigation [data-view="lab"]');await canvas.waitFor();};
async function pour(category,id,quantity){
  await click(`[data-lab-category="${category}"]`);
  const target=`[data-lab-material="${id}"]`;
  if(!await page.locator(target).count())await get('#lab-search').fill(id.replaceAll('-',' '));
  await click(target);
  await get('#lab-quantity').fill(String(quantity));
  await click('#lab-pour');
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.getAttribute('aria-busy')==='false');
}
const whenStill=()=>page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='idle');
const shade=(x,y)=>canvas.evaluate((node,{x,y,frame})=>{
  const left=Math.round((frame.x+x*frame.scale)*node.width/360);
  const top=Math.round((frame.y+y*frame.scale)*node.height/252);
  const data=node.getContext('2d').getImageData(left,top,6,4).data;
  const sum=[0,0,0,0];
  for(let offset=0;offset<data.length;offset+=4)for(let channel=0;channel<4;channel++)sum[channel]+=data[offset+channel];
  return sum.map(total=>total/(data.length/4));
},{x,y,frame:VESSEL_FRAME});

await mkdir('test-output',{recursive:true});
try{
  await page.goto(origin+'/');await openLab();
  await verify('酒液画面体现清澈基酒与深色烈酒的透光差异',async()=>{
    await pour('base','rum-white',135);await whenStill();
    const white=await shade(155,196);
    assert.ok(white[3]<100);
    assert.equal(await canvas.getAttribute('data-bubbles'),'0');
    await action('reset');await pour('base','rum-dark',135);await whenStill();
    const dark=await shade(155,196);
    assert.ok(dark[3]>white[3]+35);
    assert.ok(dark[0]>dark[2]+20);
  });
  await verify('气泡水倒入后持续有上浮气泡，清空时气泡消失',async()=>{
    await action('reset');await pour('other','soda',130);
    await page.waitForFunction(()=>Number(document.querySelector('#lab-canvas')?.dataset.bubbles)>=4);
    await page.waitForTimeout(1700);
    assert.ok(Number(await canvas.getAttribute('data-bubbles'))>=4);
    assert.equal(await canvas.getAttribute('data-motion'),'active');
    assert.equal(await canvas.getAttribute('data-foam'),'none');
    await page.screenshot({path:'test-output/v4.4-sparkling-bubbles.png',fullPage:true});
    await action('reset');
    assert.equal(await canvas.getAttribute('data-bubbles'),'0');
    await whenStill();
    assert.equal(await canvas.getAttribute('data-motion'),'idle');
  });
  await verify('蛋清先保持半透明，摇和后出现肉眼可见的浅色泡沫',async()=>{
    await pour('base','bourbon',45);
    await pour('juice','lemon-juice',25);
    await pour('other','syrup',20);
    await pour('other','egg-white',20);
    await whenStill();
    assert.equal(await canvas.getAttribute('data-foam'),'none');
    await enterTool(page,'stir');await dragTool(page,'stir');await whenStill();
    assert.equal(await canvas.getAttribute('data-foam'),'none');
    await enterTool(page,'shake');
    assert.equal(await canvas.getAttribute('data-foam'),'none');
    await dragTool(page,'shake');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.foam==='protein');
    await whenStill();
    await enterTool(page,'cup');
    const surface=Number(await canvas.getAttribute('data-liquid-level'));
    const cap=await shade(155,surface-6),liquid=await shade(155,surface+27);
    assert.ok(cap[0]>218&&cap[1]>201&&cap[2]>175,`Foam pixel: ${cap.join(',')}`);
    assert.ok(cap[2]>liquid[2]+30);
    await page.screenshot({path:'test-output/v4.4-egg-white-foam.png',fullPage:true});
    await click('#navigation [data-view="library"]');await openLab();
    assert.equal(await canvas.getAttribute('data-foam'),'protein');
  });
  await verify('评分界面显示独立常见配方库并可按原方识别',async()=>{
    await action('reset');
    await get('#lab-glass').selectOption('rocks');
    await pour('base','gin',30);await pour('liqueur','campari',30);await pour('other','sweet-vermouth',30);
    assert.ok((await get('#lab-score-hint').innerText()).includes(`从 ${commonRecipeBank(recipes).length} 份常见配方`));
    await action('score');
    assert.match(await get('#lab-results').innerText(),/尼格罗尼[\s\S]*100/);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.ok(await canvas.evaluate(node=>node.width*node.height*4)<=650_000);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-visual-browser-results.json',JSON.stringify({engine:browser.version(),passed,failed:0},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-visual-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}
