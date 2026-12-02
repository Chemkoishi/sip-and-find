import assert from 'node:assert/strict';
import {STAGE} from '../web/lab/glass-shapes.mjs';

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
  return (x,y)=>[box.x+(box.width-STAGE.width*scale)/2+x*scale,box.y+(box.height-STAGE.height*scale)/2+y*scale];
}

export async function dragTool(page,mode){
  const point=await sceneCoordinates(page);
  const strokes=mode==='stir'?[[180,33],[226,48],[144,52],[205,39]]
    :[[180,126],[225,158],[128,79],[232,159],[155,112]];
  await page.mouse.move(...point(...strokes[0]));
  await page.mouse.down();
  assert.equal(await page.locator('#lab-canvas').getAttribute('data-drag-action'),mode);
  try{
    for(const stroke of strokes.slice(1))await page.mouse.move(...point(...stroke),{steps:6});
  }finally{
    await page.mouse.up();
  }
}
