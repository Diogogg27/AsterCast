import {execFile} from "node:child_process";
import {promisify} from "node:util";
import { app, ipcMain, shell } from "electron";
import { readdir } from "node:fs/promises";
import path from "node:path";

function normalize(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function registerFiles() {
  let revision = 0;
  let drives:string[]=[];
  ipcMain.handle("files:drives",async()=>{
    const ps=path.join(process.env.SystemRoot||"C:/Windows","System32/WindowsPowerShell/v1.0/powershell.exe");
    const {stdout}=await promisify(execFile)(ps,["-NoProfile","-NonInteractive","-Command",
      "[IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -in 'Fixed','Removable' -and $_.IsReady -and $_.VolumeLabel -ne 'Google Drive' } | ForEach-Object {$_.Name}"
    ],{windowsHide:true,timeout:5000});
    drives=stdout.trim().split(/\r?\n/).filter(name=>/^[A-Z]:\\$/i.test(name));
    return drives;
  });
  ipcMain.on("files:cancel",()=>{revision++;allowed.clear();});
  const allowed = new Set<string>();
  ipcMain.handle("files:search", async (event, query: string, drive:string) => {
    const current = ++revision;
    allowed.clear();
    if (typeof query !== "string" || query.trim().length < 2) return [];
    const term = normalize(query.trim());
    if(drive && !drives.includes(drive))return [];
    const queue = drive ? [drive] : [...new Set([app.getPath("desktop"), app.getPath("documents"), app.getPath("downloads")])];
    const results: { name: string; path: string }[] = [];
    let lastUpdate=0;
    let count=0;
    let batchSize=0;
    for(let index=0;index<queue.length;index+=batchSize) {
      const batch=await Promise.all(queue.slice(index,index+12).map(async folder=>({
        folder,entries:await readdir(folder,{withFileTypes:true}).catch(()=>[])
      })));
      batchSize=batch.length;
      if (revision !== current) return [];
      for(const {folder,entries} of batch){
      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.isSymbolicLink() || ["node_modules","$Recycle.Bin","System Volume Information"].includes(entry.name)) continue;
        const file = path.join(folder, entry.name);
        if (entry.isDirectory()) queue.push(file);
        if (!entry.isFile() || !normalize(entry.name).includes(term)) continue;
        results.push({ name: entry.name, path: file });
        allowed.add(file);
        if (results.length === 40) return results;
      }
      }
      if(results.length!==count && Date.now()-lastUpdate>180 && !event.sender.isDestroyed()){
        count=results.length;
        lastUpdate=Date.now();
        event.sender.send("files:partial",query,drive,results);
      }
    }
    return results;
  });
  ipcMain.handle("files:reveal", (_, file: string) => {
    if (!allowed.has(file)) throw new Error("Resultado expirado");
    shell.showItemInFolder(file);
  });
}
