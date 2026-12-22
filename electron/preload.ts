import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("aster", {
  localCards:()=>ipcRenderer.invoke("cards:list"),
  addCard:(folder:boolean)=>ipcRenderer.invoke("cards:add",folder),
  changeCard:(id:string,title:string|null)=>ipcRenderer.invoke("cards:change",id,title),
  openCard:(id:string)=>ipcRenderer.invoke("cards:open",id),
  exportAppearance: (value: unknown) => ipcRenderer.invoke("appearance:export", value),
  fileDrives:()=>ipcRenderer.invoke("files:drives"),
  fileUpdates:(callback:(term:string,drive:string,files:unknown)=>void)=>{
    const listener=(_:Electron.IpcRendererEvent,term:string,drive:string,files:unknown)=>callback(term,drive,files);
    ipcRenderer.on("files:partial",listener);
    return ()=>{ipcRenderer.removeListener("files:partial",listener);};
  },
  cancelFiles:()=>ipcRenderer.send("files:cancel"),
  searchFiles: (query: string,drive:string) => ipcRenderer.invoke("files:search", query,drive),
  revealFile: (file: string) => ipcRenderer.invoke("files:reveal", file),
  recents: () => ipcRenderer.invoke("recent:list"),
  revealRecent:(id:string,doc?:string)=>ipcRenderer.invoke("recent:reveal",id,doc),
  openRecent: (file: string) => ipcRenderer.invoke("recent:open", file),
  openCloud: (provider: string) => provider === "local" ? ipcRenderer.invoke("cloud:local") : ipcRenderer.invoke("cloud:open", provider),
  loadWidgets: () => ipcRenderer.invoke("widgets:load"),
  saveWidgets: (data: unknown) => ipcRenderer.invoke("widgets:save", data),
  cities: (name: string) => ipcRenderer.invoke("widgets:cities", name),
  weather: (lat: number, lon: number, refresh=false) => ipcRenderer.invoke("widgets:weather", lat, lon,refresh),
  news: (source: string, refresh=false) => ipcRenderer.invoke("widgets:news", source,refresh),
  article: (address: string) => ipcRenderer.invoke("widgets:article", address),
  linkIcons:(urls:string[])=>ipcRenderer.invoke("links:icons",urls),
  pickLinks:()=>ipcRenderer.invoke("links:pick"),
  importLinks:(rows:unknown)=>ipcRenderer.invoke("links:import",rows),
  terminal:(target:string,folder:boolean)=>ipcRenderer.invoke("assistant:terminal",target,folder),
  assistantFiles:()=>ipcRenderer.invoke("assistant:files"),
  models:(provider:string)=>ipcRenderer.invoke("assistant:models",provider),
  ask: (provider:string,text:string,web:boolean,model?:string)=>ipcRenderer.invoke("assistant:ask",provider,text,web,model),
  openSource: (provider:string,address:string)=>ipcRenderer.invoke("assistant:source",provider,address),
  cancelAsk: ()=>ipcRenderer.invoke("assistant:cancel"),
  openAssistant: (target:string)=>ipcRenderer.invoke("assistant:open",target),
  linkRevision: () => ipcRenderer.invoke("links:revision"),
  links: () => ipcRenderer.invoke("links:list"),
  openLink: (url: string) => ipcRenderer.invoke("links:open", url),
  translate: (text: string, from: string, to: string) => ipcRenderer.invoke("translate:run", text, from, to),
  profile: () => ipcRenderer.invoke("profile:get"),
  saveProfile: (name: string, avatar: string) => ipcRenderer.invoke("profile:save", name, avatar),
  picture: () => ipcRenderer.invoke("profile:picture"),
  listFonts: () => ipcRenderer.invoke("fonts:list"),
  sounds: (choose = false) => ipcRenderer.invoke("media:sounds", choose),
  audio: (id: string) => ipcRenderer.invoke("media:audio", id),
  texture: (choose = false) => ipcRenderer.invoke("media:texture", choose),
  onShown: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on("palette:shown", listener);
    return () => { ipcRenderer.removeListener("palette:shown", listener); };
  },
  openExternal: (address: string) => ipcRenderer.invoke("external:open", address),
  setPinned: (pinned: boolean) => ipcRenderer.invoke("palette:set-pinned", pinned),
  getClipboardHistory: () => ipcRenderer.invoke("clipboard:get-history"),
  copyToClipboard: (text: string) => ipcRenderer.invoke("clipboard:copy", text),
  getSnippets: () => ipcRenderer.invoke("snippets:get"),
  saveSnippet: (name: string, content: string) => ipcRenderer.invoke("snippets:save", name, content),
  copySnippet: (content: string) => ipcRenderer.invoke("snippets:copy", content),
  onAppsUpdated:(callback:()=>void)=>{
    const listener=()=>callback();
    ipcRenderer.on("applications:updated",listener);
    return ()=>{ipcRenderer.removeListener("applications:updated",listener);};
  },
  getApplications: (refresh = false) => ipcRenderer.invoke("applications:get", refresh),
  deleteEntry: (id: string) => ipcRenderer.invoke("clipboard:delete", id),
  deleteSnippet: (id: string) => ipcRenderer.invoke("snippets:delete", id),
  openApplication: (id: string) => ipcRenderer.invoke("applications:open", id),
  getSettings: () => ipcRenderer.invoke("settings:get"),
  shortcut: () => ipcRenderer.invoke("shortcut:get"),
  setShortcut: (key:string) => ipcRenderer.invoke("shortcut:set",key),
  saveSettings: (settings: unknown) => ipcRenderer.invoke("settings:save", settings)
});
