import { registerAssistant } from "./assistant";
import { registerWidgets } from "./widgets";
import { registerRecents, remember } from "./recents";
import { registerLibrary } from "./library";
import { registerFiles } from "./files";
import { registerMedia, choosingMedia } from "./media";
import { defaults, restoreAppearance } from "./appearance";
import { app, BrowserWindow, clipboard, globalShortcut, ipcMain, shell, Menu, Tray } from "electron";
import { mkdirSync } from "node:fs";
import { desktopApps, storeApps, openProgram, type Program } from "./catalog";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

let tray: Tray | undefined;
if (app.isPackaged) {
  const data=path.join(app.getPath("appData"),"AsterCast");
  mkdirSync(data,{recursive:true});
  app.setPath("userData",data);
  app.setPath("sessionData",data);
  app.setAppUserModelId("studio.dscreative.astercast");
}
let paletteWindow: BrowserWindow | undefined;
let palettePinned=true;
let isQuitting = false;
const clipboardHistory: ClipboardEntry[] = [];
const clipboardHistoryLimit = 50;
let previousClipboardText = "";
const snippets: Snippet[] = [];
let applications:Promise<Program[]> | undefined;
let packaged:Program[]=[];
let revision=0;

type ClipboardEntry = {
  id: string;
  text: string;
  copiedAt: string;
};

type Snippet = {
  id: string;
  name: string;
  content: string;
  createdAt: string;
};



type AppSettings = {
  clipboardEnabled:boolean;
  shortcut: string;
  appearance: typeof defaults;
  providers: {
    chatgpt: { enabled: boolean; connectionMode: "official-web" | "api-key" };
    gemini: { enabled: boolean; connectionMode: "official-web" | "api-key" };
  };
};

const defaultSettings: AppSettings = {
  clipboardEnabled:!app.isPackaged,
  shortcut: "Alt+Space",
  appearance: defaults,
  providers: {
    chatgpt: { enabled: true, connectionMode: "official-web" },
    gemini: { enabled: true, connectionMode: "official-web" }
  }
};

let appSettings: AppSettings = defaultSettings;

function clipboardHistoryPath() {
  return path.join(app.getPath("userData"), "clipboard-history.json");
}

function snippetsPath() {
  return path.join(app.getPath("userData"), "snippets.json");
}

function settingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

async function loadClipboardHistory() {
  try {
    const storedHistory = JSON.parse(await readFile(clipboardHistoryPath(), "utf8")) as ClipboardEntry[];
    clipboardHistory.splice(0, clipboardHistory.length, ...storedHistory.filter((entry) => entry.text).slice(0, clipboardHistoryLimit));
    previousClipboardText = clipboardHistory[0]?.text ?? "";
  } catch {
    clipboardHistory.splice(0, clipboardHistory.length);
  }
}

let queue = Promise.resolve();
function enqueue(work: () => Promise<void>) {
  const task = queue.then(work);
  queue = task.catch(() => {});
  return task;
}

async function removeItem(items: Array<{ id: string }>, id: string, file: string) {
  const next = items.filter(item => item.id !== id);
  if (next.length === items.length) return;
  await writeFile(file, JSON.stringify(next), "utf8");
  items.splice(0, items.length, ...next);
}

async function saveClipboardHistory() {
  await writeFile(clipboardHistoryPath(), JSON.stringify(clipboardHistory), "utf8");
}

async function loadSnippets() {
  try {
    const storedSnippets = JSON.parse(await readFile(snippetsPath(), "utf8")) as Snippet[];
    snippets.splice(0, snippets.length, ...storedSnippets.filter((snippet) => snippet.name.trim() && snippet.content));
  } catch {
    snippets.splice(0, snippets.length);
  }
}

async function saveSnippets() {
  await writeFile(snippetsPath(), JSON.stringify(snippets), "utf8");
}

async function loadSettings() {
  try {
    const storedSettings = JSON.parse(await readFile(settingsPath(), "utf8")) as unknown;
    if (storedSettings && typeof storedSettings === "object" && "appearance" in storedSettings) {
      const saved = Reflect.get(storedSettings,"shortcut");
      appSettings = { ...defaultSettings, clipboardEnabled:"clipboardEnabled" in storedSettings ? storedSettings.clipboardEnabled===true : defaultSettings.clipboardEnabled, shortcut: validKey(saved) ? saved : defaultSettings.shortcut, appearance: restoreAppearance(storedSettings.appearance) };
    }
  } catch {
    appSettings = defaultSettings;
  }
}

let pendingSave = Promise.resolve();
function saveSettings(patch: Partial<AppSettings>) {
  const write = pendingSave.then(async () => {
    const settings = {...appSettings,...patch};
    await writeFile(settingsPath(), JSON.stringify(settings), "utf8");
    appSettings = settings;
  });
  pendingSave = write.catch(() => {});
  return write;
}

async function recordClipboardText(text: string) {
  if(!appSettings.clipboardEnabled)return;
  const normalizedText = text.trim();
  if (!normalizedText || normalizedText === previousClipboardText) return;

  previousClipboardText = normalizedText;
  const duplicateIndex = clipboardHistory.findIndex((entry) => entry.text === normalizedText);
  const id = duplicateIndex >= 0 ? clipboardHistory.splice(duplicateIndex, 1)[0].id : crypto.randomUUID();
  clipboardHistory.unshift({ id, text: normalizedText, copiedAt: new Date().toISOString() });
  clipboardHistory.splice(clipboardHistoryLimit);
  await saveClipboardHistory();
}

function monitorClipboard() {
  if(!appSettings.clipboardEnabled)return;
  void enqueue(async () => recordClipboardText(await clipboard.readText())).catch(() => console.warn("Falha ao salvar histórico"));
}

async function getApplications() {
  if(!applications){
    applications=desktopApps();
    const current=++revision;
    void storeApps().then(rows=>{
      if(current!==revision)return;
      packaged=rows;
      paletteWindow?.webContents.send("applications:updated");
    }).catch(()=>console.warn("Catálogo da Store indisponível"));
  }
  const desktop=await applications;
  const names=new Set(desktop.map(row=>row.name.toLowerCase()));
  return [...desktop,...packaged.filter(row=>!names.has(row.name.toLowerCase()))].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
}

async function createPalette() {
  paletteWindow = new BrowserWindow({
    title: "AsterCast",
    width: 808,
    height: 568,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: palettePinned,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.js")
    }
  });

  await registerMedia(paletteWindow);
  paletteWindow.webContents.setWindowOpenHandler(()=>({action:"deny"}));
  paletteWindow.webContents.on("will-navigate",event=>event.preventDefault());
  const devServerUrl = !app.isPackaged && process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void paletteWindow.loadURL(devServerUrl);
  } else {
    void paletteWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  paletteWindow.once("ready-to-show", () => {
    paletteWindow?.center();
    if (process.argv.includes("--tray")) return;
    revealPalette();
  });
  paletteWindow.on("blur", () => {
    if (!choosingMedia && !palettePinned) paletteWindow?.hide();
  });
  paletteWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      paletteWindow?.hide();
    }
  });
}

let focusRetry:ReturnType<typeof setTimeout>|undefined;
let lastActivation=-Infinity;
function revealPalette() {
  const win=paletteWindow;
  if(!win || win.isDestroyed() || choosingMedia)return;
  const visible=win.isVisible() && !win.isMinimized();
  const now=performance.now();
  // Key repeat must not tear down the search field while the user starts typing.
  if(visible && win.isFocused() && now-lastActivation<120)return;
  lastActivation=now;
  clearTimeout(focusRetry);
  if(win.isMinimized())win.restore();
  if(!visible && !appSettings.appearance.locked)win.center();
  const raise=()=>{
    win.setAlwaysOnTop(true);
    try{
      win.show();
      win.moveTop();
      win.focus();
      win.webContents.focus();
    }finally{
      if(!palettePinned)win.setAlwaysOnTop(false);
    }
  };
  raise();
  win.webContents.send("palette:shown");
  // A restoring window can lose the first focus request to the previous app.
  if(!win.isFocused())focusRetry=setTimeout(()=>{
    if(!win.isDestroyed() && win.isVisible() && !win.isMinimized() && !choosingMedia && !win.isFocused())raise();
  },65);
}

function togglePalette() {
  if(paletteWindow?.isVisible() && !paletteWindow.isMinimized())paletteWindow.hide();
  else revealPalette();
}

let fallbackActive=false;
const fallbackKey="Ctrl+Shift+Space";
function registerPaletteShortcut(){
  const preferred=appSettings.shortcut;
  if(globalShortcut.register(preferred,revealPalette))return;
  fallbackActive=preferred!==fallbackKey && globalShortcut.register(fallbackKey,revealPalette);
  // Windows startup utilities can briefly own the accelerator. Keep the user's preference.
  const retry=setInterval(()=>{
    if(appSettings.shortcut!==preferred || globalShortcut.isRegistered(preferred)){
      clearInterval(retry);
      return;
    }
    if(!globalShortcut.register(preferred,revealPalette))return;
    clearInterval(retry);
    if(fallbackActive)globalShortcut.unregister(fallbackKey);
    fallbackActive=false;
    updateTray();
  },5000);
  retry.unref();
}

function validKey(key:unknown):key is string {
  return typeof key==="string" && /^(?=Ctrl\+|Alt\+)(Ctrl\+)?(Alt\+)?(Shift\+)?(Space|[A-Z0-9]|F[1-9]|F1[0-2])$/.test(key) && key!=="Alt+F4";
}
function updateTray() {
  if (!tray) return;
  const key=fallbackActive?fallbackKey:appSettings.shortcut;
  const label=key.replace("Space","Espaço").split("+").join(" + ");
  const status=label+(globalShortcut.isRegistered(key)?" ativo":" indisponível");
  tray.setToolTip("AsterCast · "+status);
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:"Mostrar ou ocultar AsterCast",click:togglePalette},
    {label:status,enabled:false},
    {label:"Salvar histórico local da área de transferência",type:"checkbox",checked:appSettings.clipboardEnabled,
      click:async item=>{
        previousClipboardText=item.checked?(await clipboard.readText().catch(()=>"")).trim():"";
        try{await saveSettings({clipboardEnabled:item.checked})}finally{updateTray()}
      }},
    {type:"separator"},
    {label:"Sair do AsterCast",click:()=>app.quit()}
  ]));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
app.on("second-instance",(_,args)=>{
  if(args.includes("--tray"))return;
  revealPalette();
});
app.whenReady().then(async () => {
  await loadClipboardHistory();
  await loadSnippets();
  await loadSettings();
  if(appSettings.clipboardEnabled)previousClipboardText = (await clipboard.readText().catch(()=>"")).trim();
  setInterval(monitorClipboard, 1000);
  registerWidgets();
  registerLibrary();
  registerAssistant();
  registerFiles();
  await createPalette();
  registerPaletteShortcut();
  if (app.isPackaged) {
    tray=new Tray(path.join(process.resourcesPath,"astercast.ico"));
    tray.on("click",togglePalette);
    updateTray();
  }
  ipcMain.handle("shortcut:get",()=>({key:appSettings.shortcut,active:globalShortcut.isRegistered(appSettings.shortcut),fallback:fallbackActive?fallbackKey:undefined}));
  ipcMain.handle("shortcut:set",async (_,key:unknown)=>{
    if (!validKey(key)) return false;
    const old=appSettings.shortcut;
    if (old===key && globalShortcut.isRegistered(key))return true;
    const reuse=fallbackActive && key===fallbackKey;
    if (!reuse && !globalShortcut.register(key,revealPalette))return false;
    try { await saveSettings({shortcut:key}); }
    catch(error){if(!reuse)globalShortcut.unregister(key);throw error;}
    if(fallbackActive && !reuse)globalShortcut.unregister(fallbackKey);
    fallbackActive=false;
    if (old!==key)globalShortcut.unregister(old);
    updateTray();
    return true;
  });
  ipcMain.handle("palette:hide", () => paletteWindow?.hide());
  ipcMain.handle("palette:set-pinned", (_event, pinned: boolean) => {
    palettePinned=pinned===true;
    paletteWindow?.setAlwaysOnTop(palettePinned);
  });
  ipcMain.handle("clipboard:get-history", () => clipboardHistory);
  ipcMain.handle("clipboard:copy", async (_event, text: string) => {
    await clipboard.writeText(text);
    await enqueue(() => recordClipboardText(text));
  });
  ipcMain.handle("snippets:get", () => snippets);
  ipcMain.handle("snippets:save", async (_event, name: string, content: string) => {
    const normalizedName = name.trim();
    if (!normalizedName || !content.trim() || normalizedName.length > 120 || content.length > 10000) {
      throw new Error("O snippet informado não é válido.");
    }
    const snippet = { id: crypto.randomUUID(), name: normalizedName, content, createdAt: new Date().toISOString() };
    await enqueue(async () => {
      snippets.unshift(snippet);
      try { await saveSnippets(); } catch (error) { snippets.shift(); throw error; }
    });
    return snippet;
  });
  ipcMain.handle("snippets:copy", async (_event, content: string) => {
    await clipboard.writeText(content);
    return enqueue(() => recordClipboardText(content));
  });
  ipcMain.handle("applications:get", (_, refresh) => {
    if (refresh === true) applications = undefined;
    return getApplications();
  });
  ipcMain.handle("clipboard:delete", (_, id: string) => enqueue(() => removeItem(clipboardHistory, id, clipboardHistoryPath())));
  ipcMain.handle("snippets:delete", (_, id: string) => enqueue(() => removeItem(snippets, id, snippetsPath())));
  async function launch(id: string) {
    const application = (await getApplications()).find((entry) => entry.id === id);
    if (!application) throw new Error("Aplicativo não encontrado.");
    await openProgram(application);
    await remember(id).catch(() => console.warn("Falha ao registrar lançamento"));
    paletteWindow?.hide();
  }
  ipcMain.handle("applications:open", (_, id: string) => launch(id));
  registerRecents(getApplications, launch);
  ipcMain.handle("settings:get", () => appSettings);
  ipcMain.handle("settings:save", async (_event, settings: unknown) => {
    if (!settings || typeof settings !== "object" || !("appearance" in settings)) throw new Error("Aparência inválida");
    await saveSettings({ appearance: restoreAppearance(settings.appearance) });
    return appSettings;
  });
  ipcMain.handle("cloud:local", async () => {
    const folder = process.env.OneDrive;
    if (!folder || await shell.openPath(folder)) throw new Error("Pasta OneDrive indisponível");
  });
  ipcMain.handle("cloud:open", (_, provider: string) => {
    if (provider === "google") return shell.openExternal("https://drive.google.com/drive/my-drive");
    if (provider === "microsoft") return shell.openExternal("https://onedrive.live.com/");
    throw new Error("Serviço desconhecido");
  });
  ipcMain.handle("external:open", async (_event, address: string) => {
    const url = new URL(address);
    if (!["https://chatgpt.com/", "https://gemini.google.com/app"].includes(url.href)) {
      throw new Error("O endereço solicitado não é permitido.");
    }
    await shell.openExternal(url.toString());
  });
});

}
app.on("will-quit", () => {clearTimeout(focusRetry);globalShortcut.unregisterAll();});
app.on("before-quit", () => {
  isQuitting = true;
});
