const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

function fixture(folder) {
  const pages = (names, base) => names.map((name, i) => ({name, url:base+i}));
  const github = pages(["React", "Motion", "TypeScript", "Electron"], "https://github.com/example/");
  const design = pages(["Componentes", "Ícones", "Tipografia", "Design Systems"], "https://www.figma.com/example/");
  const guide = {name:"Aula de Figma", url:"https://example.com/tutorial"};
  const roots = {bar:{name:"Barra de favoritos",children:[
    {name:"GitHub",children:github},
    {name:"Figma",children:[...design,guide,{name:"UI / UX",children:[github[0]]}]},
    {name:"Referências",children:[guide,{name:"GitHub",children:[{name:"Outro projeto",url:"https://example.org/repo"}]}]},
    {name:"Arquivo",children:pages(Array.from({length:100},(_,i)=> "Link "+i), "https://example.org/archive/")}
  ]}};
  const file = path.join(folder, "Bookmarks");
  fs.writeFileSync(file, JSON.stringify({roots}));
  return fs.readFileSync(file,"utf8");
}

async function exercise({web,run,move,click,check,key,shot,wait,opened,folder}) {
  web.session.webRequest.onBeforeRequest({urls:["https://github.com/*","https://www.figma.com/*"]}, (_,done)=>done({cancel:true}));
  if(process.env.TEST_FAVICONS) fs.copyFileSync(process.env.TEST_FAVICONS, path.join(folder,"Favicons"));
  await click(".library nav button:last-child");
  const original = fixture(folder);
  await click('[aria-label="Atualizar favoritos"]');
  await check('q(".favorite-group h3 span").textContent==="GitHub"');
  const titles = () => run('Array.from(document.querySelectorAll(".favorite-title"),x=>x.textContent)');
  assert.equal((await titles()).length,80);
  await wait(200);
  await move(".favorite-card", .84, .31);
  await check('!!q(".favorite-card[data-tracking]") && !!q(".favorite-title")');
  await shot("favorite-cards");
  await check('q(".link-preview iframe")?.src==="https://github.com/example/0"');
  await click(".folder-trigger");
  await check('document.activeElement===q(".folder-popup input")');
  await web.insertText("github");
  await check('document.querySelectorAll(".folder-options button").length===2');
  await wait(250);
  await shot("favorite-picker");
  await key("Escape");
  await check('!q(".folder-popup") && !!q(".library")');
  await click(".folder-trigger");
  await web.insertText("figma");
  await key("Enter");
  await check('q(".folder-trigger span").textContent==="Figma"');
  assert.deepEqual(await titles(),["Componentes","Ícones","Tipografia","Design Systems","Aula de Figma","React"]);
  await click('[aria-label="Atualizar favoritos"]');
  await check('q(".folder-trigger span").textContent==="Figma" && q(".library-filters [role=status]").textContent==="6 links"');
  await click(".folder-trigger");
  await web.insertText("UI / UX");
  await key("Down");
  await key("Enter");
  await check('q(".folder-trigger span").textContent==="UI / UX"');
  assert.deepEqual(await titles(),["React"]);
  await click(".favorite-card");
  assert.equal(opened(),"https://github.com/example/0");
  await click(".folder-trigger");
  await web.insertText("referencias");
  await key("Enter");
  await wait(150);
  assert.deepEqual(await titles(),["Aula de Figma","Outro projeto"]);
  await click('[aria-label="Limpar filtro de pasta"]');
  await run('q(".link-list").scrollTop=10000');
  await check('document.querySelectorAll(".favorite-card").length>80');
  assert.equal(fs.readFileSync(path.join(folder,"Bookmarks"),"utf8"),original);
  console.log("folders passed");
}
module.exports = exercise;
