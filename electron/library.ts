import { app, ipcMain, shell } from "electron";
import { readdir, readFile, writeFile, rename, stat } from "node:fs/promises";
import path from "node:path";

type Node = { name?: string; url?: string; children?: Node[] };
type Link = { folderPath?:string[]; icon?:string; title: string; folder: string; url: string; browser: string };

function safeIcon(value:unknown){
  return typeof value==="string" && value.length<=90000 && /^data:image\/(png|jpeg|gif|webp|x-icon);base64,[a-z0-9+/=]+$/i.test(value)?value:undefined;
}
// Chrome stores signed-in bookmarks separately from the local bookmark tree.
async function bookmarkFiles(local: string, roaming: string) {
  const sources = [
    ["Edge", path.join(local, "Microsoft/Edge/User Data")],
    ["Chrome", path.join(local, "Google/Chrome/User Data")],
    ["Comet",path.join(local,"Perplexity/Comet/User Data")],
    ["Brave", path.join(local, "BraveSoftware/Brave-Browser/User Data")],
    ["Vivaldi", path.join(local, "Vivaldi/User Data")],
    ["Opera", path.join(roaming, "Opera Software/Opera Stable")],
    ["Opera GX", path.join(roaming, "Opera Software/Opera GX Stable")]
  ];
  const files: {browser:string; profile:string; directory:string; file:string; revision:string}[] = [];
  await Promise.all(sources.map(async ([browser, base]) => {
    const names = await readdir(base).catch(() => [] as string[]);
    const profiles = names.filter(name => /^(Default|Profile \d+)$/.test(name));
    if (browser.startsWith("Opera")) profiles.push("");
    await Promise.all(profiles.map(async profile => {
      const directory = path.join(base, profile);
      for (const name of ["Bookmarks", "AccountBookmarks"]) {
        const file = path.join(directory, name);
        const info = await stat(file).catch(() => null);
        if (info?.isFile()) files.push({browser, profile, directory, file,
          revision: [browser,profile,name,info.mtimeMs,info.size,info.ino].join(":")});
      }
    }));
  }));
  return files.sort((a,b) => sources.findIndex(x=>x[0]===a.browser) - sources.findIndex(x=>x[0]===b.browser)
    || a.file.localeCompare(b.file));
}

export async function bookmarks(local: string, roaming: string, caches:string[]=[], previous = new Map<string,Link[]>()) {
  const result: Link[] = [];
  function visit(node: Node, browser: string, folderPath: string[]) {
    if (node.children) {
      const next = node.name ? [...folderPath, node.name] : folderPath;
      for (const child of node.children) visit(child, browser, next);
    } else if (node.url && /^https?:\/\//i.test(node.url) && URL.canParse(node.url)) {
      const url = new URL(node.url);
      if (!url.username && !url.password) result.push({ browser, folderPath, folder: folderPath.join(" / "), title: node.name || url.hostname, url: url.href });
    }
  }
  const inputs = await bookmarkFiles(local, roaming);
  for (const key of previous.keys()) if (!inputs.some(entry => entry.file === key)) previous.delete(key);
  for (const {browser, profile, directory, file} of inputs) {
    const start=result.length;
    try {
      const { roots } = JSON.parse(await readFile(file, "utf8"));
      const cache = path.join(directory, "Favicons");
      if (!caches.includes(cache)) caches.push(cache);
      for (const node of Object.values<Node>(roots)) visit(node, browser, profile === "Default" || !profile ? [] : [profile]);
      previous.set(file,result.slice(start));
    } catch {
      // A browser may still be writing a new snapshot. Retain the last valid tree.
      result.length=start;
      for (const item of previous.get(file) ?? []) result.push(item);
    }
  }
  return result;
}

export function registerLibrary() {
  const file=path.join(app.getPath("userData"),"favoritos.json");
  function sanitize(row:Partial<Link>):Link[] {
    if(typeof row?.url!=="string" || !URL.canParse(row.url))return [];
    const url=new URL(row.url);
    if(!["https:","http:"].includes(url.protocol)||url.username||url.password)return [];
    const folderPath = Array.isArray(row.folderPath) && row.folderPath.every(name => typeof name === "string")
      && row.folderPath.join(" / ") === row.folder ? row.folderPath : undefined;
    return [{folderPath,icon:safeIcon(row.icon),browser:"Locais",url:url.href,title:typeof row.title==="string"&&row.title.trim()?row.title.trim():url.hostname,folder:typeof row.folder==="string"?row.folder:""}];
  }
  async function local():Promise<Link[]>{
    try{return JSON.parse(await readFile(file,"utf8")).flatMap(sanitize);}
    catch(error){if((error as NodeJS.ErrnoException).code==="ENOENT")return [];throw error;}
  }
  let writing=false;
  ipcMain.handle("links:import",async (_,rows:Link[])=>{
    if(writing||!Array.isArray(rows))throw Error("Importação indisponível");
    writing=true;
    try{
      const saved=await local();
      const initial=saved.length;
      const seen=new Set(saved.map(item=>item.url));
      for(const item of rows.flatMap(sanitize)){
        if(seen.has(item.url))continue;
        seen.add(item.url);saved.push(item);
      }
      if(saved.length>initial){
        await writeFile(file+".tmp",JSON.stringify(saved),"utf8");
        await rename(file+".tmp",file);
      }
      return saved.length-initial;
    }finally{writing=false;}
  });
  const localRoot = process.env.LOCALAPPDATA || path.join(app.getPath("home"), "AppData/Local");
  const roamingRoot = app.getPath("appData");
  ipcMain.handle("links:revision", async () => (await bookmarkFiles(localRoot, roamingRoot))
    .map(entry => entry.revision).join("|"));
  let caches:string[]=[];
  ipcMain.handle("links:icons",async (_,urls:string[])=>{
    const icons:Record<string,string>={};
    if(!Array.isArray(urls)||urls.length>100)return icons;
    const remaining=new Set(urls.filter(url=>allowed.has(url)));
    const {DatabaseSync}=await import("node:sqlite");
    for(const file of caches){
      if(!remaining.size)break;
      let db:InstanceType<typeof DatabaseSync>|undefined;
      try{
        db=new DatabaseSync(file,{readOnly:true});
        const query=db.prepare("SELECT b.image_data AS data FROM icon_mapping m JOIN favicon_bitmaps b ON b.icon_id=m.icon_id WHERE m.page_url=? AND length(b.image_data) BETWEEN 8 AND 65000 ORDER BY abs(b.width-24) LIMIT 1");
        for(const url of remaining){
          const data=query.get(url)?.data;
          if(data instanceof Uint8Array){
            icons[url]="data:image/png;base64,"+Buffer.from(data).toString("base64");
            remaining.delete(url);
          }
        }
      }catch{continue;}finally{db?.close();}
    }
    return icons;
  });
  const previous = new Map<string,Link[]>();
  let allowed = new Set<string>();
  ipcMain.handle("links:list", async () => {
    const files:string[]=[];
    const links = await bookmarks(localRoot, roamingRoot, files, previous);
    caches=files;
    links.unshift(...await local());
    allowed = new Set(links.map(link => link.url));
    return links;
  });
  ipcMain.handle("links:open", (_, url: string) => {
    if (!allowed.has(url)) throw new Error("Favorito indisponível");
    return shell.openExternal(url);
  });
  ipcMain.handle("translate:run", async (_, text: string, from: string, to: string) => {
    const languages = ["pt", "en", "es", "fr", "it", "de", "ja", "ko", "zh-CN"];
    if (typeof text !== "string" || !text.trim() || text.length > 1000 ||
      !(from === "auto" || languages.includes(from)) || !languages.includes(to)) throw new Error("Tradução inválida");
    const locale = (code: string) => code === "pt" ? "pt-BR" : code === "auto" ? "Autodetect" : code;
    const parts: string[] = [];
    let part = "";
    for (const word of text.match(/\s+|\S+/gu) ?? []) {
      if (Buffer.byteLength(part + word) > 480) {
        parts.push(part);
        part = "";
      }
      for (const char of word) {
        if (Buffer.byteLength(part + char) > 480) {
          parts.push(part);
          part = "";
        }
        part += char;
      }
    }
    parts.push(part);
    const signal = AbortSignal.timeout(30000);
    let source = locale(from);
    let output = "";
    for (const chunk of parts) {
      const content = chunk.trim();
      if (!content) { output += chunk; continue; }
      const params = new URLSearchParams({ q: content, langpair: source + "|" + locale(to) });
      const response = await fetch("https://api.mymemory.translated.net/get?" + params, { signal, redirect: "error" });
      if (!response.ok) throw new Error("Serviço indisponível");
      const data = await response.json();
      const translated = data.responseData?.translatedText;
      if (Number(data.responseStatus) !== 200 || typeof translated !== "string" || !translated.trim())
        throw new Error("Tradução indisponível");
      if (from === "auto" && data.responseData.detectedLanguage) source = data.responseData.detectedLanguage;
      output += chunk.replace(content, () => translated);
    }
    return output;
  });
}
