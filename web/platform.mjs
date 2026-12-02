import {Capacitor,MobileBridge} from './vendor/native-bridge.mjs';
export const isAndroid=Capacitor.getPlatform()==='android';
let saveQueue=Promise.resolve();
export async function readNativePersonalData(){if(!isAndroid)return null;return (await MobileBridge.loadPersonalData()).value??null;}
export function storeNativePersonalData(data){if(!isAndroid)return Promise.resolve();const snapshot=JSON.stringify(data);saveQueue=saveQueue.catch(()=>{}).then(()=>MobileBridge.storePersonalData({value:snapshot}));return saveQueue;}
export async function saveExport(filename,content,mime){
 if(isAndroid){const result=await MobileBridge.saveFile({filename,content,mime});return !result.cancelled;}
 if(globalThis.sipDesktop)return globalThis.sipDesktop.saveExport({filename,content});
 const url=URL.createObjectURL(new Blob([content],{type:mime})),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
export async function copyText(value){if(isAndroid)await MobileBridge.copyText({value});else await navigator.clipboard.writeText(value);}
export async function openExternal(url){if(isAndroid)await MobileBridge.openExternal({url});else window.open(url,'_blank','noopener,noreferrer');}
export async function exitAndroid(){if(isAndroid){await saveQueue.catch(()=>{});await MobileBridge.exit();}}
