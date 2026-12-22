const {app,clipboard,globalShortcut}=require("electron");
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
let copied="",opened="";
clipboard.writeText=async text=>{copied=text};
require("electron").shell.openExternal=async address=>{opened=address};
const tmp=fs.mkdtempSync(path.join(app.getPath("temp"),"live-"));
app.setPath("userData",tmp);
app.setPath("appData",tmp);
const {shell,ipcMain}=require("electron");
const folder=path.join(tmp,"Microsoft/Windows/Recent");
fs.mkdirSync(folder,{recursive:true});
const files={};
for(const name of ["Estúdio","Tipografia","Referências","Identidade"]){
  const base=path.join(tmp,name);
  fs.mkdirSync(base);
  for(let i=1;i<=15;i++){
    const file=path.join(base,name+" "+i+".pdf");
    const link=path.join(folder,name+i+".lnk");
    fs.writeFileSync(file,"");fs.writeFileSync(link,"");
    files[link]=file;
  }
}
shell.readShortcutLink=p=>({target:files[p]||""});
shell.showItemInFolder=p=>{opened=p};
const handle=ipcMain.handle.bind(ipcMain);
ipcMain.handle=(name,fn)=>handle(name,name==="widgets:news"?()=>"<rss><channel>"+Array.from({length:17},(_,i)=>"<item><title>Artigo "+i+"</title><link>https://example.org/"+i+"</link><pubDate>"+new Date().toUTCString()+"</pubDate></item>").join("")+"</channel></rss>":fn);

process.env.LOCALAPPDATA=tmp;
globalShortcut.register=()=>false;
clipboard.readText=async()=>"";
const catalog=require("../dist-electron/catalog.js");
catalog.storeApps=async()=>[];
catalog.desktopApps=async()=>Array.from({length:50},(_,i)=>({name:"Aplicativo "+i,id:"fake"+i,target:"",path:"fake"+i,icon:""}));
const mode=process.env.FIELD || "aurora";
const appearance={recentLayout:process.env.LAYOUT||"vertical",...(process.env.SQUARE?{cardBorder:"none",corners:"square",cardDepth:"tilt",cardShadow:"deep",cardStyle:"tint"}:{}),theme:"ink",surface:"#070809",accent:"#6499c8",family:"Zekton",font:"local",muted:true,colorFlow:Number(process.env.FLOW||0),signal:mode,motion:process.env.STATIC?"off":"subtle"};
fs.writeFileSync(path.join(tmp,"settings.json"),JSON.stringify({appearance}));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(1),180000);
app.once("browser-window-created",(_,win)=>win.webContents.once("did-finish-load",async()=>{
  const web=win.webContents;
  const run=expr=>web.executeJavaScript('(()=>{const q=s=>document.querySelector(s);return '+expr+'})()');
  const check=async(expr,attempts=65)=>{
    for(let i=0;i<attempts;i++){if(await run(expr))return;await wait(100);}
    throw Error(expr);
  };
  const click=async selector=>{
    await run("q("+JSON.stringify(selector)+").click()");
    await wait(230);
  };
  const shot=async name=>{
    if(process.env.TEST_OUTPUT)fs.writeFileSync(path.join(process.env.TEST_OUTPUT,name+".png"),(await web.capturePage()).toPNG());
  };
  try {
    await check('!!q(".day-home")');
    await check('document.querySelectorAll(".headline").length===6');
    await click('[aria-label="Outras manchetes"]');
    await check('q(".news-cards").scrollTop>50');
    for(let i=0;i<4;i++){
      await run('q(".news-cards").scrollTo(0,9999)');
      await wait(450);
    }
    await check('document.querySelectorAll(".headline").length===17');
    await click('[aria-label="Recentes"]');
    await check('!!q(".recent-list button")',150);
    await run('[...document.querySelectorAll(".recent .tools button")].find(b=>b.textContent==="Pastas").click()');
    await check('!!q(".related-files button")');
    await run('q(".recent-list button:nth-child(2)").focus()');
    await check('q(".related-body strong").textContent===q(".recent-list button:nth-child(2) span").firstChild.textContent');
    await wait(400);
    await shot("recent-"+appearance.recentLayout);
    await run('q(".related-files").scrollTo(0,9999)');
    await check('document.querySelectorAll(".related-files button").length===15');
    await click(".related-files button");
    assert(opened.endsWith(".pdf"));
    await click('a[href="#actions"]');
    await click(".related-actions button:last-child");
    assert(copied.startsWith(tmp));
    await click('a[href="#details"]');
    await check('!!q(".related-path")');
    await click('a[href="#files"]');
    await wait(300);
    await shot("recent-"+appearance.recentLayout);
    console.log("OK",appearance.recentLayout);
    app.exit(0);
  }catch(e){console.error(e);await shot("tree-debug");app.exit(1)}
}));
require("../dist-electron/main.js");
