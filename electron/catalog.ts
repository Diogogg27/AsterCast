import { app, shell, nativeImage } from "electron";
import { stat, readdir } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export type Program={id:string;path:string;name:string;icon:string;target:string;store?:boolean};
export async function programIcon(file:string){
  try {return (await app.getFileIcon(file,{size:"normal"})).toDataURL();} catch {return "";}
}

async function links(dir:string):Promise<string[]> {
  const files=await readdir(dir,{withFileTypes:true}).catch(()=>[]);
  return (await Promise.all(files.map(entry=>{
    const file=path.join(dir,entry.name);
    if(entry.isSymbolicLink() || /^startup$/i.test(entry.name))return [];
    if(entry.isDirectory())return links(file);
    return /\.lnk$/i.test(file)?[file]:[];
  }))).flat();
}

const extra=/\b(atualizador|app recovery|error reporter|notification manager|uninstall\w*|desinstala\w*|unins\d+|repair|reparo|manuais|manuals?|docs?|pydoc|help|ajuda|readme|setup|install|reset|skinned|troubleshoot|documentation|documentação|auto|safe mode|modo de segurança)\b/i;
const wrapper=/^(?:chrome_proxy|msedge_proxy|comet_proxy|rundll32|msiexec|wscript|cscript|hh|control|explorer|mshta|regsvr32|unins\d+|uninstall\w*|setup|astercast)\.exe$/i;
async function shortcutIcons(rows:Program[]){
  const code=String.raw`
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class ShortcutIcon {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 public struct Info {public IntPtr icon; public int index; public uint flags;
 [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)] public string display;
 [MarshalAs(UnmanagedType.ByValTStr, SizeConst=80)] public string type;}
 [DllImport("shell32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr SHGetFileInfo(string path,uint attrs,out Info info,uint size,uint flags);
 [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr icon);
}
'@
$paths=ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())))
foreach($file in $paths){
  $info=New-Object ShortcutIcon+Info
  $result="-"
  try{
    [void][ShortcutIcon]::SHGetFileInfo($file,0,[ref]$info,[Runtime.InteropServices.Marshal]::SizeOf($info),256)
    if($info.icon -ne [IntPtr]::Zero){
      $bitmap=[Drawing.Icon]::FromHandle($info.icon).ToBitmap()
      $stream=New-Object IO.MemoryStream
      $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
      $result=[Convert]::ToBase64String($stream.ToArray())
      $bitmap.Dispose();$stream.Dispose()
    }
  }catch{}finally{if($info.icon -ne [IntPtr]::Zero){[void][ShortcutIcon]::DestroyIcon($info.icon)}}
  [Console]::WriteLine($result)
}`;
  const process=promisify(execFile)(ps,["-NoProfile","-NonInteractive","-Command",code],{windowsHide:true,timeout:18000,maxBuffer:8*1024*1024});
  process.child.stdin?.on("error",()=>{}).end(Buffer.from(JSON.stringify(rows.map(row=>{const link=shell.readShortcutLink(row.path);return link.icon && /\.ico$/i.test(link.icon) && /^[a-z]:/i.test(link.icon) ? link.icon : row.target;}))).toString("base64"));
  const icons=(await process).stdout.trim().split(/\r?\n/);
  if(icons.length===rows.length)icons.forEach((data,i)=>{if(data.startsWith("iVBOR"))rows[i].icon="data:image/png;base64,"+data;});
}
export async function desktopApps(){
  const dirs=[app.getPath("appData"),process.env.ProgramData||"C:\\ProgramData"].map(root=>path.join(root,"Microsoft/Windows/Start Menu/Programs"));
  const paths=(await Promise.all(dirs.map(links))).flat();
  const found=new Map<string,Program>();
  for(const file of paths){
    const name=path.basename(file,path.extname(file));
    if(extra.test(name))continue;
    try{
      const {target,args=""}=shell.readShortcutLink(file);
      const exe=path.basename(target);
      if(!/^[a-z]:\\.*\.exe$/i.test(target)||wrapper.test(exe)||extra.test(exe))continue;
      if(/(?:https?:|file:|--app(?:-id)?[= ]|--uninstall|\/uninstall|--reset|--repair)/i.test(args))continue;
      if(/^(chrome|msedge|firefox|comet|brave|opera|cmd|powershell|pwsh)\.exe$/i.test(exe)&&args.trim())continue;
      if(!/^(idle|python \d)/i.test(name)&&/^pythonw?\.exe$/i.test(exe))continue;
      if(!(await stat(target)).isFile())continue;
      const key=target.toLowerCase();
      if(found.has(key))continue;
      found.set(key,{id:file,path:file,name,target,icon:""});
    }catch{continue;}
  }
  const rows=[...found.values()];
  await shortcutIcons(rows).catch(()=>{});
  for(let i=0;i<rows.length;i+=8)await Promise.all(rows.slice(i,i+8).map(async row=>{
    if(!row.icon)row.icon=await programIcon(row.target)||await programIcon(row.path);
  }));
  return rows;
}

const ps=path.join(process.env.SystemRoot||"C:/Windows","System32/WindowsPowerShell/v1.0/powershell.exe");
export async function storeApps():Promise<Program[]>{
 const {stdout}=await promisify(execFile)(ps,["-NoProfile","-NonInteractive","-Command",`
 [Console]::OutputEncoding=[Text.Encoding]::UTF8
 $packages=@{}
 Get-AppxPackage | Where-Object { !$_.IsFramework -and $_.InstallLocation -and $_.Name -notmatch '-[A-F0-9]{8}$' } | ForEach-Object { $packages[$_.PackageFamilyName]=$_ }
 $items=foreach($item in Get-StartApps){
   $pair=$item.AppID.Split('!')
   if($pair.Count -ne 2 -or !$packages.ContainsKey($pair[0])){continue}
   $pkg=$packages[$pair[0]]
   try{
     $entry=(Get-AppxPackageManifest -Package $pkg.PackageFullName -ErrorAction Stop).Package.Applications.Application | Where-Object { $_.Id -eq $pair[1] } | Select-Object -First 1
     if(!$entry.Executable -or $entry.StartPage -or $entry.Executable -match 'proxy.exe|pwahelper|msedge.exe'){continue}
     $target=Join-Path $pkg.InstallLocation $entry.Executable
     if(!(Test-Path -LiteralPath $target -PathType Leaf)){continue}
     $logo=Join-Path $pkg.InstallLocation $entry.VisualElements.Square44x44Logo
     if(!(Test-Path -LiteralPath $logo)){
       $filter=[IO.Path]::GetFileNameWithoutExtension($logo)+'.*.png'
       $logo=Get-ChildItem -LiteralPath (Split-Path $logo) -Filter $filter -ErrorAction SilentlyContinue | Sort-Object @{Expression={if($_.Name -match 'targetsize-(32|48)_altform-unplated'){0}elseif($_.Name -match 'scale-100'){1}else{2}}} | Select-Object -First 1 -ExpandProperty FullName
     }
     @{name=$item.Name; id=$item.AppID; target=$target; logo=$logo}
   }catch{continue}
 }
 ConvertTo-Json -InputObject @($items) -Compress`],{windowsHide:true,timeout:30000});
 const rows:{name:string;id:string;target:string;logo?:string}[]=JSON.parse(stdout);
 const results:Program[]=[];
 for(const row of rows){
   if(!/^[\w.-]+![\w.-]+$/.test(row.id)||extra.test(row.name)||!row.target.toLowerCase().endsWith(".exe"))continue;
   const id="shell:AppsFolder\\"+row.id;
   const logo=row.logo && nativeImage.createFromPath(row.logo);
   const icon=logo&&!logo.isEmpty()?logo.resize({width:40}).toDataURL():await programIcon(row.target);
   results.push({id,path:id,target:row.target,name:row.name,icon,store:true});
 }
 return results;
}
export async function openProgram(row:Program){
 if(!(await stat(row.target)).isFile())throw Error("Aplicativo removido");
 if(row.store){
   await promisify(execFile)(path.join(process.env.SystemRoot||"C:/Windows","explorer.exe"),[row.id]).catch(e=>{if(e.code!==1)throw e;});
 }else{
   if(shell.readShortcutLink(row.path).target!==row.target)throw Error("Atualize a lista");
   const error=await shell.openPath(row.path);
   if(error)throw Error(error);
 }
}
