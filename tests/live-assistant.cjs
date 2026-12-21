// Build first. TEST_GPT=1 additionally sends a public test question to the local ChatGPT login.
const {app,clipboard,globalShortcut}=require("electron");
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
const tmp=fs.mkdtempSync(path.join(app.getPath("temp"),"live-"));
app.setPath("userData",tmp);
process.env.LOCALAPPDATA=tmp;
const folder=path.join(tmp,"Google/Chrome/User Data/Default");
fs.mkdirSync(folder,{recursive:true});
function save(file, category, names) {
  const data={roots:{bar:{name:"Barra",children:[{name:category, children:names.map(name=>({name,url:"https://example.org/"+name}))}]}}};
  const dest=path.join(folder,file);
  fs.writeFileSync(dest+".tmp",JSON.stringify(data));
  fs.renameSync(dest+".tmp",dest);
}
save("Bookmarks","Pessoal",["Local"]);
save("AccountBookmarks","GitHub",["Projeto"]);
globalShortcut.register=()=>false;
clipboard.readText=async()=>"";
const catalog=require("../dist-electron/catalog.js");
catalog.desktopApps=catalog.storeApps=async()=>[];
fs.writeFileSync(path.join(tmp,"settings.json"),JSON.stringify({appearance:{
  homeLayout:"grid",surface:"#090c11",accent:"#3973b9",colorFlow:0,muted:true,cardDepth:"tilt"
}}));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(1),130000);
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
  async function command(name){
    await run('q(".search-row input").select()');
    await web.insertText(name);
    await check('!!q(".command-search .selected")');
    await click(".command-search .selected");
  }
  try {
    await wait(1750);
    win.focus();
    await command("codex");
    await check('!!q(".assistant textarea")');
    await shot("gpt-start");
    assert.ok(await run('window.aster.ask("bad","x",false).then(x=>!!x.error)'));
    if(process.env.TEST_GPT==="1") {
      await web.insertText("Pesquise na web a página oficial da CLI do OpenCode. Dê um resumo curto e a URL da fonte.");
      await click(".ask");
      await check('!q(".assistant textarea").disabled',900);
      await shot("gpt-answer");
      if (!await run('!!q(".assistant-answer")')) throw Error(await run('q(".assistant-output").innerText'));
      assert(await run('q(".assistant-answer").innerText.includes("opencode.ai")'));
      await check('!!q(".assistant-sources button")');
      assert.equal(await run('window.aster.openSource("codex","file:///invalid")'),false);
      console.log("GPT returned source, web event",await run('q(".assistant-output small").innerText.startsWith("Pesquisa na web")'));
      await click(".assistant-actions button:nth-child(2)");
      await click(".assistant-actions button:nth-child(3)");
      await click(".assistant-actions form button:last-child");
      const data=JSON.parse(fs.readFileSync(path.join(tmp,"widgets.json")));
      assert(data.notes[0].includes("opencode.ai") && data.tasks[0].text.includes("OpenCode"));
    }
    await click(".assistant-heading button:nth-child(2)");
    await check('q(".assistant-heading select").length>1');
    await shot("opencode-start");
    if(process.env.TEST_OPENCODE==="1") {
      await run('(()=>{const s=q(".assistant-heading select");s.value="opencode/deepseek-v4.1-flash-free";s.dispatchEvent(new Event("change",{bubbles:true}));q(".assistant textarea").focus()})()');
      await web.insertText("Responda apenas OK, sem ferramentas.");
      await click(".ask");
      await check('!q(".assistant textarea").disabled',700);
      console.log("OpenCode",await run('q(".assistant-answer") ? "response received" : q(".assistant-center").innerText'));
    }
    await click(".back-button");
    await command("meus favoritos");
    await check('!!q(".favorite-card")');
    await run('Array.from(document.querySelectorAll(".library nav button")).find(b=>b.innerText==="Chrome").click()');
    await check('document.querySelectorAll(".favorite-card").length===2');
    save("AccountBookmarks","GitHub",["Projeto","React"]);
    await check('q(".link-list").innerText.includes("React")');
    await click(".live-links");
    save("AccountBookmarks","Figma",["Interface"]);
    await wait(3450);
    assert(await run('q(".link-list").innerText.includes("React")'));
    await click(".live-links");
    await check('q(".link-list").innerText.includes("Figma") && !q(".link-list").innerText.includes("React")');
    assert(await run('q(".library nav button[aria-pressed=true]").innerText==="Chrome"'));
    save("AccountBookmarks","Figma",[]);
    await check('document.querySelectorAll(".favorite-card").length===1');
    console.log("Live add, pause, resume, move, delete passed");
    app.exit(0);
  } catch(error){console.error(error);app.exit(1);}
}));
require("../dist-electron/main.js");
