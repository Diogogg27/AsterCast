import {programIcon} from "./catalog";
import { app, ipcMain, shell } from "electron";
import { execFile } from "node:child_process";
import { readdir, stat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

type Entry = { icon?:string; pid?: number; path: string; name: string; time: number; kind: "app" | "folder"; source: string };
type Program = { path: string; name: string };
const historyFile = () => path.join(app.getPath("userData"), "recent-launches.json");
const key = (file: string) => path.normalize(file).toLowerCase();
const local = (file: string) => /^[a-z]:\\/i.test(file);

async function launches(): Promise<[string, number][]> {
  try {
    const rows = JSON.parse(await readFile(historyFile(), "utf8"));
    return rows.filter((row: unknown) => Array.isArray(row) && typeof row[0] === "string" && Number.isFinite(row[1]));
  } catch { return []; }
}

export async function remember(file: string) {
  const rows = (await launches()).filter(([name]) => name !== file);
  rows.unshift([file, Date.now()]);
  await writeFile(historyFile(), JSON.stringify(rows.slice(0, 50)));
}

async function recentFolders() {
  const recent = path.join(app.getPath("appData"), "Microsoft/Windows/Recent");
  const names = await readdir(recent).catch(() => [] as string[]);
  const entries: Entry[] = [];
  for (const name of names.filter(name => name.toLowerCase().endsWith(".lnk"))) {
    try {
      const shortcut = path.join(recent, name);
      const target = shell.readShortcutLink(shortcut).target;
      if (!local(target)) continue;
      const [info, link] = await Promise.all([stat(target), stat(shortcut)]);
      const direct = info.isDirectory();
      const folder = direct ? target : path.dirname(target);
      entries.push({ path: folder, name: path.basename(folder) || folder, time: link.mtimeMs,
        kind: "folder", source: direct ? "Pasta recente" : "Arquivo usado nesta pasta" });
    } catch { continue; }
  }
  return entries;
}

const powershell = path.join(process.env.SystemRoot ?? "C:/Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
async function visiblePrograms(): Promise<{file: string; time: number; pid: number}[]> {
  const {stdout} = await promisify(execFile)(powershell, ["-NoProfile", "-NonInteractive", "-Command",
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8\n$rows=Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -and $_.StartTime } | ForEach-Object { @{pid=$_.Id;file=$_.Path;time=([DateTimeOffset]$_.StartTime).ToUnixTimeMilliseconds()} }\nConvertTo-Json -InputObject @($rows) -Compress"
  ], {windowsHide:true,timeout:6000});
  return JSON.parse(stdout);
}

export function registerRecents(programs: () => Promise<Program[]>, launch: (id: string) => Promise<void>) {
  let shown = new Map<string, Entry>();
  ipcMain.handle("recent:list", async () => {
    const [folders, apps, saved, running] = await Promise.all([
      recentFolders(), programs(), launches(), visiblePrograms().catch(() => [])
    ]);
    const all = new Map<string, Entry>();
    function add(entry: Entry, identity = key(entry.path)) {
      if ((all.get(identity)?.time ?? 0) < entry.time) all.set(identity, entry);
    }
    folders.forEach(folder => add(folder));
    const byId = new Map(apps.map(item => [item.path, item]));
    for (const [file, time] of saved) {
      const item = byId.get(file);
      if (item) add({ ...item, kind: "app", source: "Aberto pelo AsterCast", time });
      else if (local(file) && await stat(file).then(info => info.isDirectory(), () => false))
        add({ path:file, name:path.basename(file) || file, kind:"folder", source:"Aberta pelo AsterCast", time });
    }
    for (const process of running) {
      if (!local(process.file) || /\\(electron|applicationframehost|shellexperiencehost|systemsettings)\.exe$/i.test(process.file)) continue;
      const name = path.basename(process.file, path.extname(process.file));
      const savedApp = [...all.values()].find(item => item.kind === "app" && item.name.toLowerCase() === name.toLowerCase());
      const file = savedApp?.path ?? process.file;
      const current = all.get(key(file));
      if (current?.pid && current.time > process.time) continue;
      all.set(key(file), { icon:savedApp?.icon || await programIcon(process.file), path:file, name:savedApp?.name ?? name, pid:process.pid, kind:"app",
        source: "Em execução · início", time:process.time });
    }
    const entries = [...all.values()].sort((left,right) => right.time-left.time);
    shown = new Map(entries.map(item => [item.path,item]));
    return entries;
  });
  ipcMain.handle("recent:open", async (_, file: string) => {
    const item = shown.get(file);
    if (!item) throw new Error("Item indisponível");
    if (item.kind === "app") {
      if (item.pid && Number.isInteger(item.pid)) {
        const { stdout } = await promisify(execFile)(powershell, ["-NoProfile", "-NonInteractive", "-Command",
          "$app = Get-Process -Id " + item.pid + " -ErrorAction Stop\nif ($app.MainWindowHandle -ne 0 -and ([DateTimeOffset]$app.StartTime).ToUnixTimeMilliseconds() -eq " + item.time + ") { (New-Object -ComObject WScript.Shell).AppActivate($app.Id) }"
        ], {windowsHide:true,timeout:5000});
        if (stdout.trim() !== "True") throw new Error("Janela indisponível");
        return;
      }
      if ((await programs()).some(program => program.path === file)) return launch(file);
      throw new Error("Aplicativo indisponível");
    }
    if (!(await stat(file)).isDirectory() || await shell.openPath(file)) throw new Error("Pasta indisponível");
    await remember(file);
  });
}
