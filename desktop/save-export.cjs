const {basename}=require('node:path');
const {writeFile}=require('node:fs/promises');

function registerSaveExport(ipcMain,chooseFile) {
  ipcMain.handle('sip:save-export',async (event,request) => {
    if (!event.senderFrame?.url.startsWith('file://')) throw new Error('Unsupported sender');
    const {filename,content}=request??{};
    if (typeof filename!=='string' || typeof content!=='string' || Buffer.byteLength(content)>10*1024*1024) {
      throw new Error('Invalid export');
    }
    const name=basename(filename);
    const extension=name.toLowerCase().endsWith('.json')?'json':'txt';
    const {canceled,filePath}=await chooseFile(event,{
      title:'保存微醺手册资料',
      defaultPath:name,
      filters:[{name:extension==='json'?'个人备份':'文本清单',extensions:[extension]}]
    });
    if(canceled||!filePath)return false;
    await writeFile(filePath,content,'utf8');
    return true;
  });
}

module.exports={registerSaveExport};
