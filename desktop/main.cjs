const {app,BrowserWindow,shell,Menu,dialog,ipcMain}=require('electron');
const path=require('node:path');
const {version}=require('../package.json');
const {registerSaveExport}=require('./save-export.cjs');
app.setName('微醺手册');
app.setAppUserModelId('com.sipandfind.desktop');
let mainWindow;
if(!app.requestSingleInstanceLock())app.quit();
else {
 app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus();}});
 app.whenReady().then(()=>{
   Menu.setApplicationMenu(null);
   registerSaveExport(ipcMain,(event,options)=>dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender),options));
   mainWindow=new BrowserWindow({width:1420,height:1020,minWidth:430,minHeight:620,title:'微醺手册 '+version+' · 鸡尾酒配方查找',backgroundColor:'#f7f1e8',show:false,autoHideMenuBar:true,icon:path.join(__dirname,'../web/assets/app.ico'),
     webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,preload:path.join(__dirname,'preload.cjs')}});
   mainWindow.webContents.setWindowOpenHandler(({url})=>{
     try{const target=new URL(url);if(target.protocol==='https:'&&['iba-world.com','www.thecocktaildb.com','github.com','www.liquor.com','www.campari.com','www.diffordsguide.com','www.arnaudsrestaurant.com','www.stgermainliqueur.com','www.baileys.com'].includes(target.hostname))shell.openExternal(url);}catch{}
     return {action:'deny'};
   });
   mainWindow.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('file://'))event.preventDefault();});
   mainWindow.on('page-title-updated',event=>event.preventDefault());
   mainWindow.once('ready-to-show',()=>mainWindow.show());
   mainWindow.loadFile(path.join(__dirname,'../web/index.html'));
   mainWindow.on('closed',()=>{mainWindow=null;});
 });
 app.on('window-all-closed',()=>app.quit());
}
