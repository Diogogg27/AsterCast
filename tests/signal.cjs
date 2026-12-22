const {app,clipboard,globalShortcut}=require("electron");
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
let copied="",opened="";
clipboard.writeText=async text=>{copied=text};
require("electron").shell.openExternal=async address=>{opened=address};
const tmp=fs.mkdtempSync(path.join(app.getPath("temp"),"live-"));
app.setPath("userData",tmp);
process.env.LOCALAPPDATA=tmp;
globalShortcut.register=()=>false;
clipboard.readText=async()=>"";
const catalog=require("../dist-electron/catalog.js");
catalog.desktopApps=catalog.storeApps=async()=>[];
const mode=process.env.FIELD || "aurora";
const appearance={...(process.env.SQUARE?{cardBorder:"none",corners:"square",cardDepth:"tilt",cardShadow:"deep",cardStyle:"tint"}:{}),theme:"ink",surface:"#070809",accent:"#6499c8",family:"Zekton",font:"local",muted:true,colorFlow:Number(process.env.FLOW||0),signal:mode,motion:process.env.STATIC?"off":"subtle"};
fs.writeFileSync(path.join(tmp,"settings.json"),JSON.stringify({appearance}));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(1),30000);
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
    await wait(3700);
    if(mode!=="off" && !process.env.NO_GL) await check('!!q(".signal-field canvas[data-ready]")');
    if(mode==="off")assert(await run('!q(".signal-field")'));
    await shot("signal-"+mode+(process.env.FLOW?"-flow":""));
    console.log(await run('[q("main").dataset.signal,getComputedStyle(q(".home-go")).backgroundColor,q("main").offsetWidth,q("main").offsetHeight]'));
    assert(await run('q("main").dataset.finish==="glass"'));
    await web.insertText("teste");
    await check('q("main").dataset.landing==="false"');
    assert.equal(await run('!!q("main > .signal-field")'), mode!=="off");
    await wait(400);
    await shot("tabs-"+mode);
    await click(".settings-icon");
    await run('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Efeitos").click()');
    await check(`!!q('[aria-label="Signal Field"]')`);
    if(mode!=="off"){
      await run('q(".signal-preview").scrollIntoView({block:"center"})');
      await wait(950);
      await shot("effects-"+mode);
      await run('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Só início").click()');
      await check('!q("main > .signal-field")');
    }
    await run('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Cards").click()');
    await check(`!!q('[aria-label="Acabamento"]')`);
    await run('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Clássico").click()');
    await check('q("main").dataset.finish==="classic"');
    app.exit(0);
  } catch(error){console.error(error);app.exit(1);}
}));
require("../dist-electron/main.js");
