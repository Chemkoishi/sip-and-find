const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('sipDesktop',{
  saveExport:request=>ipcRenderer.invoke('sip:save-export',request)
});
