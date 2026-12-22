// Integration test with an isolated profile. Leave real system shortcuts untouched.
const {app, BrowserWindow, globalShortcut, clipboard}=require("electron");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const tmp=fs.mkdtempSync(path.join(app.getPath("temp"),"aster-shortcut-"));
app.setPath("userData",tmp);
process.argv.push("--tray");
fs.writeFileSync(path.join(tmp,"settings.json"),JSON.stringify({appearance:{muted:true,colorFlow:0,homeLayout:"list"}}));
const keys=new Map();
let occupied=true;
globalShortcut.register=(key,fn)=>{
  if(keys.has(key) || (occupied && key==="Alt+Space"))return false;
  keys.set(key,fn);return true;
};
globalShortcut.unregister=key=>keys.delete(key);
globalShortcut.isRegistered=key=>keys.has(key);
clipboard.readText=async()=>"";
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function check(condition,label){
  for(let i=0;i<120;i++){
    if(await condition())return;
    await wait(50);
  }
  throw Error(label);
}
setTimeout(()=>app.exit(1),50000);
app.once("browser-window-created",(_,win)=>win.webContents.once("did-finish-load",async()=>{
  try{
    const run=code=>win.webContents.executeJavaScript(code);
    const focused=()=>win.isVisible() && !win.isMinimized() && win.isFocused();
    const ready=()=>run('document.activeElement===document.querySelector(".search-row input") && document.activeElement.value===""');
    await check(()=>run('!!document.querySelector(".search-row input")'),"UI load");
    assert(!win.isVisible());
    keys.get("Ctrl+Shift+Space")();
    await check(focused,"fallback focus");
    occupied=false;
    await check(()=>keys.has("Alt+Space"),"automatic re-registration");
    assert(!keys.has("Ctrl+Shift+Space"));
    const hotkey=keys.get("Alt+Space");
    const other=new BrowserWindow({width:340,height:180,alwaysOnTop:true,title:"AsterCast focus test"});
    other.show();other.focus();
    await check(()=>other.isFocused() && win.isVisible(),"visible but background");
    hotkey();
    await check(focused,"focus from other topmost window");
    await check(ready,"search focus");
    await win.webContents.insertText("teste");
    await wait(200);
    hotkey();hotkey();hotkey();
    await check(ready,"reset while visible");
    assert(focused());
    win.minimize();
    await check(()=>win.isMinimized(),"minimize");
    hotkey();
    await check(focused,"restore");
    await run("window.aster.setPinned(false)");
    other.focus();
    await check(()=>!win.isVisible(),"unpinned hide");
    hotkey();
    await check(focused,"unpinned activation");
    assert(!win.isAlwaysOnTop());
    assert(await run('window.aster.setShortcut("Ctrl+Shift+K")'));
    assert(!keys.has("Alt+Space"));
    win.hide();
    keys.get("Ctrl+Shift+K")();
    await check(focused,"custom accelerator");
    await check(ready,"custom search focus");
    console.log("PASS fallback, recovery, foreground, search, repeat, restore, unpinned, custom");
    app.exit(0);
  }catch(e){console.error(e);app.exit(1)}
}));
require("../dist-electron/main.js");
