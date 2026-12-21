import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { restoreAppearance } from "./appearance";
import { randomUUID } from "node:crypto";
import { shell, app, BrowserWindow, dialog, ipcMain, nativeImage, type OpenDialogOptions } from "electron";
import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const sounds = new Map<string, string>();
const formats: Record<string, string> = { ".mp3": "mpeg", ".wav": "wav", ".ogg": "ogg" };

export let choosingMedia = false;

async function pick(owner: BrowserWindow, options: OpenDialogOptions) {
  choosingMedia = true;
  try {
    return await dialog.showOpenDialog(owner, options);
  } finally {
    choosingMedia = false;
    owner.focus();
  }
}

export async function registerMedia(owner: BrowserWindow) {
  ipcMain.handle("assistant:terminal",async(event,target:string,chooseFolder:boolean)=>{
    if(event.sender!==owner.webContents || event.senderFrame!==owner.webContents.mainFrame)return false;
    const commands=new Map([["codex","codex.exe"],["gemini","agy.exe"],["gemini-cli","gemini.cmd"],["opencode","opencode.cmd"],["gcloud","gcloud.cmd --version"],["gsutil","gsutil.cmd version"],["bq","bq.cmd version"]]);
    const command=commands.get(target);
    if(!command)return false;
    const cwd=chooseFolder?(await pick(owner,{title:"Pasta de trabalho do terminal",properties:["openDirectory"]})).filePaths[0]:app.getPath("home");
    if(!cwd)return false;
    const ps=path.join(process.env.SystemRoot||"C:/Windows","System32/WindowsPowerShell/v1.0/powershell.exe");
    await promisify(execFile)(ps,["-NoProfile","-NonInteractive","-Command",
      "Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WorkingDirectory $env:ASTER_WORKDIR -WindowStyle Normal -ArgumentList '-NoExit','-Command','"+command+"'"],
      {env:{...process.env,ASTER_WORKDIR:cwd},windowsHide:true,timeout:10000});
    return true;
  });
  ipcMain.handle("assistant:files",async event=>{
    if(event.sender!==owner.webContents || event.senderFrame!==owner.webContents.mainFrame)throw Error("Origem inválida");
    const extensions="pdf txt md csv json html css js ts tsx jsx py rs sql xml yaml yml log".split(" ");
    const result=await pick(owner,{title:"Adicionar documentos ao projeto",properties:["openFile","multiSelections"],
      filters:[{name:"Texto, código e PDF",extensions}]});
    if(result.canceled)return [];
    let size=0;
    const files=[];
    for(const file of result.filePaths){
      const info=await stat(file);
      size+=info.size;
      if(!info.isFile() || !extensions.includes(path.extname(file).slice(1).toLowerCase()) || size>16*1024*1024 || files.length>=8)throw Error("Seleção inválida");
      files.push({name:path.basename(file),bytes:await readFile(file)});
    }
    return files;
  });
  ipcMain.handle("links:pick",async ()=>{
    const result=await pick(owner,{title:"Importar favoritos",properties:["openFile","multiSelections"],
      filters:[{name:"Favoritos",extensions:["html","htm","json","url","txt","lnk"]},{name:"Todos os arquivos",extensions:["*"]}]});
    if(result.canceled)return [];
    let total=0;
    const files=[];
    for(const file of result.filePaths){
      total+=(await stat(file)).size;
      if(total>32*1024*1024)throw Error("Limite de 32 MB");
      if(/\.lnk$/i.test(file)){
        const link=shell.readShortcutLink(file);
        const url=[link.target,link.args||""].join(" ").match(/https?:\/\/[^\s"<>]+/i)?.[0];
        files.push({name:path.basename(file,".lnk")+".url",content:"URL="+(url||"")});
        continue;
      }
      const bytes=await readFile(file);
      files.push({name:path.basename(file),content:bytes.toString(bytes[0]===255&&bytes[1]===254?"utf16le":"utf8").replace(/^\uFEFF/,"")});
    }
    return files;
  });
  ipcMain.handle("fonts:list", async () => {
    const powershell = path.join(process.env.SystemRoot ?? "C:/Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
    const { stdout } = await promisify(execFile)(powershell, [
      "-NoProfile", "-NonInteractive", "-Command",
      "[Console]::OutputEncoding = [Text.Encoding]::UTF8\nAdd-Type -AssemblyName System.Drawing\n[System.Drawing.Text.InstalledFontCollection]::new().Families.Name"
    ], { windowsHide: true, timeout: 12000 });
    const names = stdout.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
    return [...new Set(names)].sort((left, right) => left.localeCompare(right, "pt-BR"));
  });

  const storage = app.getPath("userData");
  const shortcuts = path.join(storage, "local-cards.json");
  type Card = {id:string; title:string; path:string; folder:boolean};
  async function readCards():Promise<Card[]> {
    try { return JSON.parse(await readFile(shortcuts,"utf8")); }
    catch(error) { if((error as NodeJS.ErrnoException).code==="ENOENT")return []; throw error; }
  }
  ipcMain.handle("cards:list",readCards);
  ipcMain.handle("cards:add", async (_,folder:boolean)=>{
    const result=await pick(owner,{title:"Adicionar ao acesso rápido",properties:[folder?"openDirectory":"openFile"]});
    const cards=await readCards();
    const file=result.filePaths[0];
    if(result.canceled || !file || cards.some(c=>c.path.toLowerCase()===file.toLowerCase()))return cards;
    cards.unshift({id:"local:"+randomUUID(),title:path.basename(file)||file,path:file,folder});
    await writeFile(shortcuts,JSON.stringify(cards));
    return cards;
  });
  ipcMain.handle("cards:change",async (_,id:string,title:string|null)=>{
    const cards=await readCards();
    const index=cards.findIndex(c=>c.id===id);
    if(index<0)throw Error();
    if(title===null)cards.splice(index,1);
    else if(typeof title==="string" && title.trim())cards[index].title=title.trim().slice(0,80);
    else throw Error();
    await writeFile(shortcuts,JSON.stringify(cards));
    return cards;
  });
  ipcMain.handle("cards:open",async (_,id:string)=>{
    const card=(await readCards()).find(c=>c.id===id);
    if(!card || await shell.openPath(card.path))throw Error("Atalho indisponível");
  });
  const profile = path.join(storage, "profile.json");
  ipcMain.handle("profile:get", async () => {
    try { return JSON.parse(await readFile(profile, "utf8")); }
    catch { return { name: "Administrador", avatar: "" }; }
  });
  ipcMain.handle("profile:save", async (_, name: string, avatar: string) => {
    if (typeof name !== "string" || !name.trim() || name.length > 40 || typeof avatar !== "string" ||
      (avatar && (!avatar.startsWith("data:image/png;base64,") || avatar.length > 300000))) throw new Error("Perfil inválido");
    await writeFile(profile, JSON.stringify({ name: name.trim(), avatar }));
  });
  ipcMain.handle("profile:picture", async () => {
    const selected = await pick(owner, { properties: ["openFile"], filters: [{ name: "Avatar", extensions: ["png", "jpg", "jpeg"] }] });
    if (selected.canceled) return null;
    const image = nativeImage.createFromPath(selected.filePaths[0]);
    if (image.isEmpty()) throw new Error("Imagem inválida");
    const {width, height} = image.getSize();
    const side = Math.min(width, height);
    return image.crop({ x: Math.floor((width-side)/2), y: Math.floor((height-side)/2), width: side, height: side })
      .resize({width: 160, height: 160}).toDataURL();
  });
  const texture = path.join(storage, "background.png");
  const directory = path.join(storage, "sound-folder.txt");
  const effects = path.join(app.getPath("home"),".config","opencode","skills","brag","assets","sfx");
  const folders = new Map([
    ["OpenCode", path.join(app.getPath("home"), ".config", "opencode", "sounds")],
    ["Interface", path.join(effects, "interface")],
    ["Cliques", path.join(effects, "ui")],
    ["Teclado", path.join(effects, "keyboard")]
  ]);
  const local = await readFile(directory, "utf8").catch(() => "");
  if (local) folders.set("Local", local);

  async function catalog() {
    sounds.clear();
    for (const [group, folder] of folders) {
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        if (!entry.isFile() || !formats[path.extname(entry.name).toLowerCase()]) continue;
        sounds.set(group + "/" + entry.name, path.join(folder, entry.name));
      }
    }
    return Array.from(sounds.keys()).sort((left, right) => left.localeCompare(right, "pt", { numeric: true }));
  }

  ipcMain.handle("appearance:export", async (_, appearance: unknown) => {
    choosingMedia = true;
    try {
      const result = await dialog.showSaveDialog(owner, {
        defaultPath: path.join(app.getPath("downloads"), "AsterCast.json"),
        filters: [{ name: "Tema do AsterCast", extensions: ["json"] }]
      });
      if (result.canceled || !result.filePath) return false;
      const { muted, locked, favorites, hiddenCards, opening, navigation, action, volume, ...visual } = restoreAppearance(appearance);
      await writeFile(result.filePath, JSON.stringify(visual, null, 2), "utf8");
      return true;
    } finally {
      choosingMedia = false;
      owner.focus();
    }
  });

  ipcMain.handle("media:sounds", async (_, choose: boolean) => {
    if (choose) {
      const selection = await pick(owner, { title: "Pasta de efeitos sonoros", properties: ["openDirectory"] });
      if (!selection.canceled) {
        const folder = selection.filePaths[0];
        await writeFile(directory, folder);
        folders.set("Local", folder);
      }
    }
    return catalog();
  });
  ipcMain.handle("media:audio", async (_, id: string) => {
    const file = sounds.get(id);
    if (!file || (await stat(file)).size > 5 * 1024 * 1024) throw new Error("Efeito indisponível");
    return "data:audio/" + formats[path.extname(file).toLowerCase()] + ";base64," + (await readFile(file)).toString("base64");
  });
  ipcMain.handle("media:texture", async (_, choose: boolean) => {
    if (choose) {
      const selection = await pick(owner, {
        properties: ["openFile"], filters: [{ name: "Imagem", extensions: ["png", "jpg", "jpeg"] }]
      });
      if (selection.canceled) return null;
      const file = selection.filePaths[0];
      if ((await stat(file)).size > 12 * 1024 * 1024) throw new Error("Imagem muito grande");
      const image = nativeImage.createFromPath(file);
      if (image.isEmpty()) throw new Error("Imagem inválida");
      const { width, height } = image.getSize();
      const resized = Math.max(width, height) <= 1600 ? image : image.resize(width > height ? { width: 1600 } : { height: 1600 });
      await writeFile(texture, resized.toPNG());
    }
    const data = await readFile(texture).catch(() => null);
    return data ? "data:image/png;base64," + data.toString("base64") : null;
  });
}
