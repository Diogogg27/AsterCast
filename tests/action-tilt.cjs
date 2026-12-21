// Build first, then run electron tests/action-tilt.cjs with optional TEST_OUTPUT.
const { app, globalShortcut, clipboard, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const temp = fs.mkdtempSync(path.join(app.getPath("temp"), "actionbar-"));
app.setPath("userData", temp);
app.setPath("appData", temp);
process.env.LOCALAPPDATA = temp;
globalShortcut.register = () => false;
let copied, opened;
clipboard.readText = async () => "";
clipboard.writeText = async value => { copied = value; };
shell.openExternal = async address => { opened = address; };
const catalog = require("../dist-electron/catalog.js");
catalog.desktopApps = catalog.storeApps = async () => [];
const folder = path.join(temp, "Microsoft/Edge/User Data/Default");
fs.mkdirSync(folder, {recursive:true});
fs.writeFileSync(path.join(folder, "Bookmarks"), JSON.stringify({
  roots:{bar:{children:[{name:"Design Studio",url:"https://example.org/"},{name:"Inspiração",url:"https://example.net/"}]}}
}));
const appearance = {cardDepth:"tilt",homeLayout:process.env.TEST_LAYOUT||"arc",muted:true,locked:false,
  colorFlow:0,tiltStrength:85,tiltGlare:55,accent:"#338aff",theme:"ink",cardStyle:"tint"};
fs.writeFileSync(path.join(temp, "settings.json"),JSON.stringify({appearance}));
global.fetch = async () => Response.json({
  current:{temperature_2m:24,weather_code:2,apparent_temperature:25,relative_humidity_2m:68,wind_speed_10m:9,is_day:1},
  daily:{time:["2026-12-20","2026-12-21","2026-12-22","2026-12-23"],weather_code:[2,0,63,3],
    temperature_2m_max:[26,30,23,26],temperature_2m_min:[17,20,16,18]}
});
setTimeout(()=>app.exit(1),65000);
app.on("browser-window-created",(_,win)=>win.webContents.once("did-finish-load",async()=>{
  const web=win.webContents;
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const run=expr=>web.executeJavaScript('(()=>{const q=s=>document.querySelector(s);return '+expr+'})()').catch(()=>{throw Error(expr)});
  const check=async expr=>{
    for(let i=0;i<40;i++){if(await run(expr))return;await wait(75);}
    throw Error(expr);
  };
  const point=async (selector,x=.5,y=.5)=>run('(()=>{const r=q('+JSON.stringify(selector)+').getBoundingClientRect();return {x:Math.round(r.x+r.width*'+x+'),y:Math.round(r.y+r.height*'+y+')}})()');
  const move=async (selector,x,y)=>{
    const coords=await point(selector,x,y);
    web.sendInputEvent({type:"mouseMove",...coords});await wait(450);
    return coords;
  };
  const click=async selector=>{
    if (selector.startsWith(".preferences") || selector.startsWith(".choice")) {
      await run('q('+JSON.stringify(selector)+').scrollIntoView({block:"nearest"})');
      await wait(200);
    }
    const coords=await move(selector);
    for(const type of ["mouseDown","mouseUp"])web.sendInputEvent({type,...coords,button:"left",clickCount:1});
    await wait(220);
  };
  const key=async keyCode=>{
    web.sendInputEvent({type:"keyDown",keyCode});
    if(keyCode==="Enter")web.sendInputEvent({type:"char",keyCode:"\r"});
    web.sendInputEvent({type:"keyUp",keyCode});
    await wait(155);
  };
  const shot=async name=>{
    if(process.env.TEST_OUTPUT)fs.writeFileSync(path.join(process.env.TEST_OUTPUT,name+".png"),(await web.capturePage()).toPNG());
  };
  try {
    await wait(1600);win.focus();await wait(300);
    const grid=appearance.homeLayout==="grid";
    if(!grid)await run('q(".widgets nav button").click()');
    const card=grid?".card-deck .tilt-card":".current-weather";
    await check('!!q("'+card+'")');
    const pin=await point("[data-action=pin]");
    await move("[data-action=lock]");
    await check('q(".expandable-bar").dataset.expanded==="true" && q(".action-label").textContent==="Ativar som"');
    assert.deepEqual(await point("[data-action=pin]"),pin);
    assert(await run('Array.from(document.querySelectorAll(".action-label")).every(s=>s.scrollWidth<=s.clientWidth)'));
    await click("[data-action=lock]");
    await check('q("[data-action=lock]").ariaPressed==="true"');
    await move(".search-row input");
    await check('!q(".action-label")');
    await run('q("[data-action=sound]").focus()');
    await key("Right");
    await check('document.activeElement.dataset.action==="lock"');
    await key("Enter");
    await check('q("[data-action=lock]").ariaPressed==="false"');
    await move(card,.15,.35);
    await check('parseFloat(q(".tilt-card[data-tracking]").style.getPropertyValue("--yaw"))>0');
    await move(card,.84,.25);
    await check('parseFloat(q(".tilt-card[data-tracking]").style.getPropertyValue("--yaw"))<0');
    await check('getComputedStyle(q(".tilt-card[data-tracking]")).transform.startsWith("matrix3d")');
    await check('parseFloat(getComputedStyle(q(".tilt-card[data-tracking]"),"::after").opacity)>.1');
    await check('getComputedStyle(q(".tilt-card[data-tracking] .tilt-layer")).translate.includes("px")');
    await shot("actions-"+appearance.homeLayout);
    await move(".search-row input");
    await check('!q("[data-tracking]")');
    await click(".settings-icon");
    await click(".preferences nav button:nth-child(3)");
    await check("q('[aria-label=\"Inclinação 3D\"]')?.value==='85'");
    await run('q(".card-preview").scrollIntoView({block:"nearest"})');
    await move(".card-preview .tilt-card",.72,.54);
    await shot("actions-settings");
    await click('.choice[aria-label="Profundidade"] button:first-child');
    await check('q("main").dataset.depth==="flat"');
    await run('q(".card-preview").scrollIntoView({block:"nearest"})');
    await move(".card-preview .tilt-card",.8,.4);
    await check('getComputedStyle(q(".card-preview .tilt-card")).transform==="none"');
    await click('.choice[aria-label="Profundidade"] button:last-child');
    await check('q("main").dataset.depth==="tilt"');
    await click(".preferences nav button:first-child");
    await click('.choice[aria-label="Movimento"] button:first-child');
    await check('q("main").dataset.motion==="off"');
    await click(".back-button");
    await move(card,.85,.4);
    await check('getComputedStyle(q("'+card+'")).transform==="none"');
    await run('q(".search-row input").focus()');
    await web.insertText("meus favoritos");
    await check('!!q(".command-search .selected")');
    await key("Enter");
    await check('!!q(".link-preview .expandable-bar")');
    await click("[data-action=link]");
    assert.equal(copied,"https://example.org/");
    await click("[data-action=save]");
    await check('q("[data-action=save]").ariaDisabled==="true"');
    await shot("actions-links");
    await click("[data-action=save]");
    assert.equal(JSON.parse(fs.readFileSync(path.join(temp,"favoritos.json"))).length,1);
    await click("[data-action=open]");
    assert.equal(opened,copied);
    await click(".back-button");
    await click(".settings-icon");
    await click('.choice[aria-label="Movimento"] button:nth-child(2)');
    await click(".back-button");
    await check('q("main").dataset.motion==="subtle"');
    await key("Enter");
    await check('!!q(".library")');
    await require("./favorite-folders.cjs")({web,run,move,click,check,key,shot,wait,folder,opened:()=>opened});
    console.log("passed",appearance.homeLayout);
    app.exit(0);
  } catch (error) {console.error(error); await shot("actions-debug"); app.exit(1);}
}));
require("../dist-electron/main.js");
