// Build first. TEST_GPT=1 additionally sends a public test question to the local ChatGPT login.
const {app,clipboard,globalShortcut}=require("electron");
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
let copied="",opened="";
clipboard.writeText=async text=>{copied=text};
require("electron").shell.openExternal=async address=>{opened=address};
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
  homeLayout:"arc",surface:"#090c11",accent:"#3973b9",colorFlow:0,muted:true,cardDepth:"tilt"
}}));
fs.writeFileSync(path.join(tmp,"widgets.json"),JSON.stringify({first:3,framed:true,tasks:[],notes:["Estudo de tipografia\n\nTestar pesos mais leves nos títulos e manter o contraste nos textos menores.","Identidade visual","Referências de UI","Ideia anterior"],noteDates:["2026-05-15","2026-05-14","2026-05-13"]}));
const pdf=path.join(tmp,"Guia.pdf");
const stream="BT /F1 14 Tf 50 720 Td (AsterCast - Guia de identidade visual) Tj ET";
const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"];
let body="%PDF-1.4\n",xref="xref\n0 6\n0000000000 65535 f \n";
objs.forEach((o,i)=>{xref+=String(body.length).padStart(10,"0")+" 00000 n \n";body+=(i+1)+" 0 obj\n"+o+"\nendobj\n"});
fs.writeFileSync(pdf,body+xref+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+body.length+"\n%%EOF");
const txt=path.join(tmp,"Briefing.md");
fs.writeFileSync(txt,"Estudo de cores");
require("electron").dialog.showOpenDialog=async()=>({filePaths:[pdf,txt],canceled:false});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(1),360000);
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
    await wait(1300);
    await shot("home19");
    assert(!await run('!!q(".widgets nav") || !!q(".arc-picker")'));
    await click('[aria-label="Tarefas"]');
    await check('!!q(".standalone form")');
    await click(".back-button");
    await click('[aria-label="Configurar início"]');
    await check('!!q(".widget-options")');
    await click(".back-button");
    await click('[aria-label="Notas"]');
    await shot("diario");
    await click('.journal-rail button:last-child');
    assert.equal(await run("q('.journal textarea').value"),"Ideia anterior");
    await click('[aria-label="Nova nota"]');
    await run("q('.journal textarea').focus()");
    await web.insertText("Teste");
    await wait(400);
    const data=JSON.parse(fs.readFileSync(path.join(tmp,"widgets.json")));
    assert.equal(data.notes[0],"Teste");
    assert.equal(data.notes.at(-1),"Ideia anterior");
    assert(data.noteDates[0] && !data.noteDates.at(-1));
    await click(".back-button");
    await command("codex");
    await check('!!q(".assistant textarea")');
    await click('[aria-label="Novo projeto"]');
    await web.insertText("Design System");
    await run('q(".project-list form").requestSubmit()');
    await wait(350);
    await click('[aria-label="Adicionar arquivos"]');
    await wait(1250);
    await shot("pdf");
    console.log(await run('q(".assistant-actions").innerText'));
    await check('q(".assistant-output").innerText.includes("Guia de identidade")');
    await click('.file-list input');
    await click('[aria-label="Fechar prévia"]');
    await run('q(".assistant-heading select").selectedIndex=1');
    await run('q(".assistant-heading select").dispatchEvent(new Event("change",{bubbles:true}))');
    await wait(350);
    console.log("GPT",await run('q(".assistant-heading select").length-1'));
    await shot("studio");
    assert(await run('q(".assistant-heading select").length>1'));
    assert(await run('window.aster.ask("codex","hello",false,"--bad").then(r=>!!r.error)'));
    if(process.env.TEST_GPT==="1"){
      await run('q(".assistant textarea").focus()');
      await web.insertText("Qual é o título da página 1? Responda só com o título.");
      await click(".ask");
      await check('!q(".assistant textarea").disabled',900);
      await shot("studio-response");
      assert(await run('q(".assistant-output").innerText.includes("Guia de identidade")'));
      console.log("GPT read PDF");
    }
    const free='[aria-label="Conta pessoal gratuita"]';
    await click(free);
    await click(".personal-web button");
    await shot("studio-free");
    await click(".ask");
    assert.equal(opened,"https://chatgpt.com/");
    assert(copied.startsWith("Resuma") && copied.includes("Guia de identidade") && !copied.includes("Estudo de cores"));
    await click(".assistant-heading button:nth-child(2)");
    await check('q(".assistant-heading select").length>1',350);

    await click('[aria-label="Buscar modelo"]');
    await web.insertText("gemini");
    await wait(300);
    await shot("studio-models");
    await click('[aria-label="Fechar painel"]');
    await click('[aria-label="Personalizar aba"]');
    await run('(()=>{let s=q(".tab-fields select");s.value="Tokyo Night";s.dispatchEvent(new Event("change",{bubbles:true}))})()');
    await wait(200);
    await shot("studio-theme");
    await click('[aria-label="Fechar painel"]');
    console.log("Gemini",await run('q(".assistant-heading select").length-1'));
    await click('[aria-label="Terminais"]');
    await shot("studio-terminal");
    await click('[aria-label="Fechar painel"]');
    if(process.env.TEST_CLI==="1"){
      console.log("Gemini",await run('window.aster.ask("gemini","Responda somente OK.",false,"gemini-4-neon-low").then(x=>x.answer?"Resposta OK":x.error)'));
    }
    assert.equal(await run('window.aster.terminal("invalid",false)'),false);
    assert.equal(await run('window.aster.ask("invalid","teste",false,"invalid/foo").then(x=>!!x.error)'),true);
    await click(free);
    await click(".personal-web button");
    await click(".ask");
    assert.equal(opened,"https://gemini.google.com/app");
    assert.equal(await run('window.aster.openExternal("https://chatgpt.com/?q=secret").then(()=>false,()=>true)'),true);
    await click(".back-button");
    web.reload();
    await wait(2200);
    win.focus();
    await click('[aria-label="Notas"]');
    await check('q(".journal textarea")?.value==="Teste"');
    await click(".back-button");
    await command("codex");
    await check('q(".project-list")?.innerText.includes("Design System")');
    assert.equal(await run('document.querySelectorAll(".file-list input").length'),2);
    assert.equal(await run('document.querySelectorAll(".file-list input:checked").length'),0);
    await check('!!q(".personal-web")');
    console.log("Journal, projects, both web accounts, clipboard and persistence OK");
    app.exit(0);
  } catch(error){console.error(error);app.exit(1);}
}));
require("../dist-electron/main.js");
