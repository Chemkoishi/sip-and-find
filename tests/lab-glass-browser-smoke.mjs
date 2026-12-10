import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {enterTool} from './lab-tool-gestures.mjs';
import {STAGE,glassById,glassRadius} from '../web/lab/glass-shapes.mjs';
import {VESSEL_FRAME} from '../web/lab/glass-view.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN'});
const page=await context.newPage();
const cdp=await context.newCDPSession(page);
const passed=[],errors=[],external=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());return route.abort();
});
const get=selector=>page.locator(selector).first();
const canvas=get('#lab-canvas');
const selector=get('#lab-glass');
const click=locator=>get(locator).click();
const verify=async(name,run)=>{await run();passed.push(name);console.log('PASS '+name);};
const volume=async()=>parseFloat(await get('#lab-volume').innerText());
async function openLab(){
  await click('#navigation [data-view="lab"]');
  await canvas.waitFor();
}
async function choose(category,id){
  await click(`[data-lab-category="${category}"]`);
  await click(`[data-lab-material="${id}"]`);
}
async function exact(quantity){
  await click('[data-lab-mode="fixed"]');
  await get('#lab-quantity').fill(String(quantity));
  await click('#lab-pour');
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
}

await mkdir('test-output',{recursive:true});
try{
  await page.goto(origin+'/');await openLab();
  await verify('手机可在吧台、侧看和俯看间切换，视角选中状态和画面同步',async()=>{
    const camera=id=>get(`[data-lab-camera="${id}"]`);
    assert.equal(await camera('bar').getAttribute('aria-pressed'),'true');
    const fromBar=await canvas.evaluate(node=>node.toDataURL());
    await camera('side').click();
    assert.equal(await canvas.getAttribute('data-view-angle'),'26');
    assert.equal(await camera('side').getAttribute('aria-pressed'),'true');
    await page.waitForFunction(original=>document.querySelector('#lab-canvas').toDataURL()!==original,fromBar);
    const fromSide=await canvas.evaluate(node=>node.toDataURL());
    await camera('top').click();
    assert.equal(await canvas.getAttribute('data-view-angle'),'35');
    assert.equal(await camera('top').getAttribute('aria-pressed'),'true');
    assert.equal(await camera('side').getAttribute('aria-pressed'),'false');
    await page.waitForFunction(original=>document.querySelector('#lab-canvas').toDataURL()!==original,fromSide);
    await get('.lab-station').screenshot({path:'test-output/lab-bar-camera-mobile.png'});
    await actionReset();
    assert.equal(await camera('bar').getAttribute('aria-pressed'),'true');
    assert.equal(await volume(),0);
  });
  await verify('十三种杯型可选，新杯型轮廓和容量随选择切换',async()=>{
    assert.equal(await selector.locator('option').count(),13);
    assert.equal(await canvas.getAttribute('data-glass'),'highball');
    const original=await canvas.evaluate(node=>node.toDataURL());
    for(const [id,capacity] of [['collins',320],['wine',420],['hurricane',470],['mule-mug',440],
      ['tiki',450],['shot',65],['margarita',310],['snifter',340]]){
      await selector.selectOption(id);
      assert.equal(await canvas.getAttribute('data-glass'),id);
      assert.match(await get('#lab-capacity-note').innerText(),new RegExp(capacity+' mL'));
    }
    await selector.selectOption('martini');
    assert.equal(await canvas.getAttribute('data-glass'),'martini');
    assert.match(await get('#lab-capacity-note').innerText(),/180 mL/);
    assert.notEqual(await canvas.evaluate(node=>node.toDataURL()),original);
  });
  await verify('换杯保留实倒用量，较小杯型容量会拦住溢出',async()=>{
    await choose('other','tonic');
    await exact(179);
    assert.equal(await volume(),179);
    await click('[data-lab-mode="hold"]');
    const hold=get('#lab-hold');
    await hold.scrollIntoViewIfNeeded();
    const point=await hold.boundingBox();
    assert.ok(point);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x+point.width/2,y:point.y+point.height/2}]});
    await page.waitForFunction(()=>document.querySelector('#lab-status')?.textContent.includes('杯满，已停止'));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await volume(),180);
    assert.match(await get('#lab-poured-ml').innerText(),/^1 mL$/);
    const recipe=await get('#lab-pours').innerText();
    await selector.selectOption('rocks');
    assert.equal(await volume(),180);
    assert.equal(await get('#lab-pours').innerText(),recipe);
    await exact(25);
    await selector.selectOption('martini');
    assert.equal(await selector.inputValue(),'rocks');
    assert.match(await get('#lab-glass-warning').innerText(),/205 mL/);
    assert.equal(await volume(),205);
  });
  await verify('手机双向拖动画面，斜拖也会停在45度并可复位',async()=>{
    await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();
    assert.ok(box);
    const x=box.x+box.width*0.35,y=box.y+box.height*0.67;
    const before=await canvas.evaluate(node=>node.toDataURL());
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+32,y:y-24}]});
    await page.waitForFunction(()=>Number(document.querySelector('#lab-canvas')?.dataset.viewAngle)>0);
    assert.ok(Number(await canvas.getAttribute('data-view-angle'))<45);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+168,y:y-107}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await canvas.getAttribute('data-view-angle'),'45');
    assert.match(await get('#lab-view-angle').innerText(),/^45° \/ 45°$/);
    assert.equal(await page.locator('[data-lab-camera][aria-pressed="true"]').count(),0);
    assert.notEqual(await canvas.evaluate(node=>node.toDataURL()),before);
    await page.screenshot({path:'test-output/v4.5-glass-angled.png'});
    await click('#navigation [data-view="library"]');await openLab();
    assert.equal(await selector.inputValue(),'rocks');
    assert.equal(await volume(),205);
    assert.equal(await canvas.getAttribute('data-view-angle'),'45');
    await actionReset();
    assert.equal(await canvas.getAttribute('data-view-angle'),'0');
  });
  await verify('方向键与窄屏布局可操作',async()=>{
    await page.setViewportSize({width:320,height:844});
    await canvas.focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowRight');
    assert.ok(Number(await canvas.getAttribute('data-view-angle'))>0);
    await page.keyboard.press('Home');
    assert.equal(await canvas.getAttribute('data-view-angle'),'0');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await verify('一块方冰接近古典杯底宽，冰球正视为圆形',async()=>{
    await page.emulateMedia({reducedMotion:'reduce'});
    await click('[data-lab-action="reset"]');
    const rocks=glassById('rocks');
    await selector.selectOption(rocks.id);
    const expectedWidth=2*glassRadius(rocks,rocks.floor-22)*VESSEL_FRAME.scale/STAGE.width;
    async function footprint(shape){
      await click(`[data-lab-ice="${shape}"]`);
      await canvas.evaluate(node=>{node.iceBaseline=node.getContext('2d').getImageData(0,0,node.width,node.height).data;});
      await click('[data-lab-action="ice"]');
      return canvas.evaluate(node=>{
        const before=node.iceBaseline;
        delete node.iceBaseline;
        const after=node.getContext('2d').getImageData(0,0,node.width,node.height).data;
        let left=node.width,right=-1,top=node.height,bottom=-1;
        for(let i=0;i<after.length;i+=4){
          const change=Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2]);
          if(change<65)continue;
          const x=(i/4)%node.width,y=Math.floor(i/4/node.width);
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        return {width:(right-left+1)/node.width,shapeRatio:(right-left+1)/(bottom-top+1)};
      });
    }
    const cube=await footprint('cube');
    assert.ok(cube.width>expectedWidth*0.8,`Square ice footprint: ${cube.width} of ${expectedWidth}`);
    await get('.lab-station').screenshot({path:'test-output/lab-rocks-large-cube-mobile.png'});
    const oneCube=await get('#lab-pours').innerText();
    await click('[data-lab-action="ice"]');
    assert.match(await get('#lab-glass-warning').innerText(),/放不下更多大冰/);
    assert.equal(await get('#lab-pours').innerText(),oneCube);
    await click('[data-lab-action="reset"]');
    const sphere=await footprint('sphere');
    assert.ok(sphere.width>expectedWidth*0.69);
    assert.ok(Math.abs(sphere.shapeRatio-1)<0.12,`Sphere aspect ratio: ${sphere.shapeRatio}`);
  });
  await verify('五种冰可选，小冰与长条冰可混用并可随器具转移',async()=>{
    await page.emulateMedia({reducedMotion:'reduce'});
    await click('[data-lab-action="reset"]');
    await selector.selectOption('collins');
    assert.equal(await get('#lab-ice-guide').innerText(),'长条冰');
    const empty=await canvas.evaluate(node=>node.toDataURL());
    await click('[data-lab-ice="spear"]');
    assert.equal(await get('[data-lab-ice="spear"]').getAttribute('aria-pressed'),'true');
    assert.match(await get('#lab-pours').innerText(),/杯子还是空的/);
    await click('[data-lab-action="ice"]');
    assert.notEqual(await canvas.evaluate(node=>node.toDataURL()),empty);
    await selector.selectOption('hurricane');
    assert.equal(await get('#lab-ice-guide').innerText(),'碎冰');
    assert.equal(await get('[data-lab-ice="spear"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[data-lab-ice]').count(),5);
    for(const id of ['crushed','small']){
      await click(`[data-lab-ice="${id}"]`);
      await click('[data-lab-action="ice"]');
    }
    const ledger=await get('#lab-pours').innerText();
    assert.match(ledger,/长条冰\s*1 块/);
    assert.match(ledger,/碎冰\s*1 份/);
    assert.match(ledger,/小冰块\s*3 块/);
    assert.equal(await volume(),0);
    await enterTool(page,'shake');
    await enterTool(page,'cup');
    assert.equal(await get('#lab-pours').innerText(),ledger);
    await click('#navigation [data-view="library"]');await openLab();
    assert.equal(await get('#lab-pours').innerText(),ledger);
    assert.equal(await get('[data-lab-ice="small"]').getAttribute('aria-pressed'),'true');
    await get('.lab-station').screenshot({path:'test-output/lab-ice-shapes-mobile.png'});
    await click('[data-lab-action="undo"]');
    assert.doesNotMatch(await get('#lab-pours').innerText(),/小冰块/);
    assert.match(await get('#lab-pours').innerText(),/长条冰[\s\S]*碎冰/);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-glass-browser-results.json',JSON.stringify({passed,failed:0,engine:browser.version()},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-glass-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}

function actionReset(){return click('[data-lab-camera="bar"]');}
