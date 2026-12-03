import assert from 'node:assert/strict';
import {STAGE} from '../web/lab/glass-shapes.mjs';
import {VESSEL_FRAME} from '../web/lab/glass-view.mjs';

export async function enterTool(page,tool){
  await page.locator(`[data-lab-action="${tool==='cup'?'return':tool}"]`).click();
  await page.waitForFunction(mode=>{
    const canvas=document.querySelector('#lab-canvas');
    return canvas?.dataset.tool===mode&&!canvas.dataset.transfer;
  },tool);
}

export async function sceneCoordinates(page){
  const canvas=page.locator('#lab-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  assert.ok(box);
  const scale=Math.min(box.width/STAGE.width,box.height/STAGE.height);
  const left=box.x+(box.width-STAGE.width*scale)/2;
  const top=box.y+(box.height-STAGE.height*scale)/2;
  return (x,y)=>[
    left+(VESSEL_FRAME.x+x*VESSEL_FRAME.scale)*scale,
    top+(VESSEL_FRAME.y+y*VESSEL_FRAME.scale)*scale
  ];
}

export async function dragTool(page,mode){
  const point=await sceneCoordinates(page);
  const strokes=mode==='stir'?[[180,41],[212,36],[226,26],[211,15],[180,11],[147,16],[136,26],[149,37],[180,41]]
    :[[180,126],[220,74],[140,184],[227,66],[136,192],[155,112]];
  await page.mouse.move(...point(...strokes[0]));
  await page.mouse.down();
  assert.equal(await page.locator('#lab-canvas').getAttribute('data-drag-action'),mode);
  try{
    for(const stroke of strokes.slice(1)){
      await page.mouse.move(...point(...stroke),{steps:5});
      if(mode==='shake')await page.waitForTimeout(47);
    }
  }finally{
    await page.mouse.up();
  }
}
