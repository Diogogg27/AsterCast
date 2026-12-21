import { app, ipcMain, shell, type IpcMainInvokeEvent } from "electron";
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { createInterface } from "node:readline";

const run = promisify(execFile);
type Provider = "codex" | "opencode" | "gemini";
type Reply = { answer?: string; error?: string; auth?: boolean; searched?: boolean };
const bin = "node_modules/@opencode/cli/bin/opencode.exe";

const powershell = path.join(process.env.SystemRoot || "C:/Windows","System32/WindowsPowerShell/v1.0/powershell.exe");
async function executable(provider:Provider) {
  if(provider!=="codex"){
    const roots=(process.env.PATH||"").split(path.delimiter).map(x=>x.replace(/^"|"$/g,"")).filter(path.isAbsolute);
    if(provider==="gemini")return [...roots.map(root=>path.join(root,"agy.exe")),path.join(app.getPath("home"),"AppData/Local/agy/bin/agy.exe")].find(existsSync);
    return roots.flatMap(root=>[path.join(root,"opencode.exe"),path.join(root,bin)]).find(existsSync);
  }
  // The Store changes the installation directory on every Codex update.
  const pkg = await run(powershell,["-NoProfile","-NonInteractive","-Command",
    "(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation"],
    { windowsHide:true, timeout:10000 }).catch(()=>null);
  const root = pkg?.stdout.trim();
  const candidates = [root && path.join(root,"app/resources/codex.exe"),process.env.CODEX_APP_RUNTIME_CLI_PATH,
    path.join(app.getPath("home"),".local/bin/codex.exe")];
  return candidates.find((file):file is string=>!!file && path.isAbsolute(file) && path.basename(file)==="codex.exe" && existsSync(file));
}

function environment() {
  const env:NodeJS.ProcessEnv = {NO_COLOR:"1"};
  for (const [key,value] of Object.entries(process.env)) {
    if (/^(systemroot|windir|comspec|path|pathext|userprofile|username|userdomain|homedrive|homepath|home|appdata|localappdata|programdata|programfiles(\(x86\))?|temp|tmp|lang|codex_home|xdg_(config|data|state|cache)_home)$/i.test(key))
      env[key]=value;
  }
  return env;
}

const login = (provider:Provider):Reply => ({ auth:true, error: provider==="codex"
  ? "Entre com o ChatGPT no Codex para continuar." : provider==="gemini"?"Entre com sua conta Google no Antigravity CLI.":"Confira o login deste provedor no terminal OpenCode." });

async function prepare(provider: Provider, file:string, cwd:string, env:NodeJS.ProcessEnv) {
  const options = {cwd, env, windowsHide:true, timeout:15000};
  if (provider==="codex") {
    const status = await run(file,["login","status"],options);
    return /logged in using chatgpt/i.test(status.stdout + status.stderr);
  }
  if(provider==="gemini")return true;
  const deny = {action:"*",resource:"*",effect:"deny"};
  const agent = {mode:"primary",description:"Consulta do AsterCast",permissions:[deny]};
  const research = {...agent,permissions:[deny,{action:"websearch",resource:"*",effect:"allow"}]};
  await writeFile(path.join(cwd,"opencode.json"),JSON.stringify({agents:{astercast:agent,"astercast-web":research}}),"utf8");
  return true;
}

type Job = {abort:AbortController};
let running: Job | undefined;

async function ask(provider:Provider, text:string, web:boolean, job: Job, model:string):Promise<Reply> {
  const file = await executable(provider);
  if (!file) return {error:provider==="codex" ? "Codex não encontrado." : "CLI não encontrada."};
  const cwd=path.join(app.getPath("userData"),"Assistente",provider);
  await mkdir(cwd,{recursive:true});
  const env=environment();
  if (!await prepare(provider,file,cwd,env).catch(()=>false)) return login(provider);
  if (job.abort.signal.aborted) return {error:"Consulta cancelada."};
  const args=provider==="codex" ? [
    ...(web?["--search"]:["-c",'web_search="disabled"']),"-a","never","exec",
    ...(model?["--model",model]:[]),"--ignore-user-config","--ephemeral","--skip-git-repo-check","--sandbox","read-only",
    "--disable","shell_tool","--disable","apps","--disable","plugins","--disable","hooks",
    "--disable","memories","--no-subagents","--color","never","--json","-"
  ] : provider==="gemini" ? ["--input-format","stream-json","--output-format","stream-json","--print-timeout","210s","--disable-slash-commands",
    "--settings",JSON.stringify({permissions:{deny:["read_file(*)","write_file(*)","mcp(*)","command(*)","execute_url(*)","download_url(*)",...(web?[]:["read_url(*)"])]}}),
    "--model",model||"gemini-4-neon-low"] : ["run","--standalone","--format","json","--archived","--agent",web?"astercast-web":"astercast","--model",model];
  const header = "Responda em português do Brasil de forma direta e concisa em texto simples. Não acesse o computador. " +
    (web ? "Pesquise na web e inclua URLs das fontes consultadas. Avise se não puder pesquisar." : "Não use ferramentas ou a internet.");
  return new Promise(resolve=>{
    const child=spawn(file,args,{cwd,env,windowsHide:true,shell:false,signal:job.abort.signal,stdio:"pipe"});
    let answer="", searched=false, total=0;
    let failure:Reply|undefined;
    const timer=setTimeout(()=>{failure={error:"Tempo esgotado. Tente uma pergunta mais curta."};child.kill();},provider==="gemini"?225000:150000);
    child.stdin.on("error",()=>{});
    child.stderr.resume();
    child.stdout.on("data",chunk=>{
      total+=chunk.length;
      if(total>4_000_000){failure={error:"Resposta muito extensa."};child.kill();}
    });
    createInterface({input:child.stdout}).on("line",line=>{
      try {
        const event=JSON.parse(line);
        const item=event.item;
        if (event.type==="error" || event.type==="turn.failed") {
          const error=event.error;
          failure=error?.status===429?{error:"Cota do provedor atingida. Aguarde a renovação ou escolha outro modelo."}:error?.status===401 || /unauthorized|not authenticated|401/i.test(error?.message || event.message || "")
            ? login(provider) : {error:"A consulta falhou. Confira sua conexão e os limites do provedor."};
        }
        if (provider==="codex" && event.type==="item.completed") {
          if (item?.type==="web_search") searched=true;
          if (item?.type==="agent_message" && item.phase!=="commentary" && typeof item.text==="string") answer=item.text;
        } else if(provider==="gemini"){
          if(event.event==="result"){
            if(event.result?.status==="ERROR")failure={error:"Confira o login e a cota no terminal Antigravity."};
            else if(typeof event.result?.response==="string")answer=event.result.response;
          }
          if(event.event==="tool_use" && JSON.stringify(event.tool_use?.name||"").includes("search"))searched=true;
        } else if (provider==="opencode") {
          if (event.type==="text" && typeof event.part?.text==="string") answer+=event.part.text;
          if (event.part?.tool==="websearch" && event.part?.state?.status==="completed") searched=true;
        }
      } catch { /* Ignore non-protocol logs. */ }
    });
    child.on("error",()=>{failure={error:"Não foi possível iniciar o assistente."};});
    child.once("close",code=>{
      clearTimeout(timer);
      if(job.abort.signal.aborted) return resolve({error:"Consulta cancelada."});
      if(failure) return resolve(failure);
      resolve(code===0 && answer.trim() ? {answer:answer.trim(),searched} : {error:"O assistente não retornou uma resposta."});
    });
    const content=header+"\n\n"+text;
    child.stdin.end((provider==="gemini"?JSON.stringify({event:"user",message:{content}}):content)+"\n","utf8");
  });
}

function mainFrame(event:IpcMainInvokeEvent) {
  if (!event.senderFrame || event.senderFrame!==event.sender.mainFrame) throw Error("Origem inválida");
}

export function registerAssistant() {
  const answers = new Map<Provider,string>();
  ipcMain.handle("assistant:source",async(event,provider:Provider,address:string)=>{
    mainFrame(event);
    if (typeof address!=="string" || !answers.get(provider)?.includes(address) || !URL.canParse(address)) return false;
    const url=new URL(address);
    if (url.protocol!=="https:" || url.username || url.password || !address.startsWith("https://")) return false;
    await shell.openExternal(url.href);
    return true;
  });
  app.on("before-quit",()=>running?.abort.abort());
  const catalog:Record<Provider,string[]>={codex:[],opencode:[],gemini:[]};
  ipcMain.handle("assistant:models",async(event,provider:Provider)=>{
    mainFrame(event);
    if(provider!=="codex" && provider!=="opencode" && provider!=="gemini")return [];
    let names:string[];
    if(provider==="codex"){
      const home=process.env.CODEX_HOME || path.join(app.getPath("home"),".codex");
      const {models}=JSON.parse(await readFile(path.join(home,"models_cache.json"),"utf8"));
      names=models.filter((m:{visibility:string;supported_in_api:boolean})=>m.visibility==="list" && m.supported_in_api).map((m:{slug:string})=>m.slug);
    }else{
      const file=await executable(provider);
      if(!file)return [];
      const result=await run(file,["models"],{cwd:app.getPath("userData"),windowsHide:true,timeout:30000,env:environment()});
      const lines=result.stdout.split(/\r?\n/).map(line=>line.trim());
      names=provider==="gemini"?lines.map(line=>line.split("\t")[0]).filter(id=>id.startsWith("gemini-")):lines.filter(line=>/^[\w.-]+\/[\w.~/:+-]+$/.test(line));
    }
    return catalog[provider]=[...new Set(names.filter(name=>provider==="opencode" || /^[a-z0-9][a-z0-9._-]{0,90}$/i.test(name)))];
  });
  ipcMain.handle("assistant:ask", async (event, provider:Provider, text:string, web:boolean, model=""):Promise<Reply>=>{
    mainFrame(event);
    if (running) return {error:"Já existe uma consulta em andamento."};
    if ((provider!=="codex" && provider!=="opencode" && provider!=="gemini") || typeof text!=="string" || !text.trim() || text.length>90000 || (model!=="" && !catalog[provider].includes(model)) || typeof web!=="boolean")
      return {error:"Confira o texto da pergunta."};
    if(provider==="opencode" && !model)return {error:"Escolha um modelo do terminal."};
    running={abort:new AbortController()};
    try {
      answers.delete(provider);
      const result=await ask(provider,text,web,running,model);
      if(result.answer) answers.set(provider,result.answer);
      return result;
    }
    catch { return {error:"Não foi possível consultar o assistente."}; }
    finally { running=undefined; }
  });
  ipcMain.handle("assistant:cancel",event=>{mainFrame(event);running?.abort.abort();});
  ipcMain.handle("assistant:open",async(event,target:string)=>{
    mainFrame(event);
    if(target==="codex"){
      await run(powershell,["-NoProfile","-NonInteractive","-Command",
        "Start-Process -FilePath $env:ASTER_LOGIN_CLI -WindowStyle Normal -ArgumentList 'login'"],
        {windowsHide:true,timeout:10000,cwd:app.getPath("home"),env:{...environment(),ASTER_LOGIN_CLI:await executable("codex")}});
      return true;
    }
    return false;
  });
}
