import {useState,type CSSProperties} from "react";
import {Bot,Palette,Sparkles,Terminal,X,FolderOpen,Search} from "lucide-react";
export type Provider="codex"|"gemini";
const names={codex:"GPT",gemini:"Gemini"};
const icons={codex:Bot,gemini:Sparkles};
const themes:Record<string,string[]>={
  AsterCast:[],Gemini:["#10141d","#8ab4f8","#e8eaed"],
  "Tokyo Night":["#1a1b26","#7aa2f7","#c0caf5"],Dracula:["#282a36","#bd93f9","#f8f8f2"],
  Nord:["#2e3440","#88c0d0","#eceff4"],"Catppuccin Mocha":["#1e1e2e","#cba6f7","#cdd6f4"],
  "GitHub Dark":["#0d1117","#58a6ff","#e6edf3"],"Solarized Dark":["#002b36","#2aa198","#eee8d5"],
  "Ayu Dark":["#0b0e14","#e6b450","#bfbdb6"],Vercel:["#000000","#aaaaff","#fafafa"],
  "Solarized Light":["#fdf6e3","#268bd2","#073642"],"GitHub Light":["#ffffff","#0969da","#24292f"]
};
const blank={browser:false,name:"",theme:"AsterCast",accent:"",bg:"",text:"",size:15,mono:false};
type Pref=typeof blank;
export function useTabs(provider:Provider){
  const [prefs,setPrefs]=useState<Partial<Record<Provider,Pref>>>(()=>JSON.parse(localStorage.getItem("aster.tabs")||"{}"));
  const currentPref=prefs[provider]||blank;
  const pref=Object.hasOwn(themes,currentPref.theme)?currentPref:{...currentPref,theme:"AsterCast"};
  function update(patch:Partial<Pref>){
    const next={codex:prefs.codex,gemini:prefs.gemini,[provider]:{...pref,...patch}};
    localStorage.setItem("aster.tabs",JSON.stringify(next));
    setPrefs(next);
  }
  const [bg,accent,text]=themes[pref.theme]||[];
  const style={"--app-surface":pref.bg||bg,"--app-accent":pref.accent||accent,"--app-text":pref.text||text,
    "--reply-size":pref.size+"px","--reply-font":pref.mono?"Consolas,monospace":"inherit",background:pref.bg||bg} as CSSProperties;
  return {pref,prefs,update,style};
}
export function Tabs({provider,choose,tabs,models,model,pick,reading,current,closePreview}:{
  provider:Provider;choose:(p:Provider)=>void;tabs:ReturnType<typeof useTabs>;models:string[];model:string;pick:(m:string)=>void;reading:boolean;current:boolean;closePreview:()=>void
}){
  const [menu,setMenu]=useState("");
  const [filter,filterBy]=useState("");
  const [status,report]=useState("");
  const {pref,prefs,update}=tabs;
  function toggle(id:string){setMenu(menu===id?"":id);filterBy("");report("");}
  async function open(target:string,folder=false){
    const ok=await window.aster.terminal(target,folder).catch(()=>false);
    report(ok?"Terminal iniciado.":"Abertura cancelada ou terminal indisponível.");
  }
  const matches=models.filter(m=>m.toLowerCase().includes(filter.trim().toLowerCase()));
  return <>
    {(Object.keys(names) as Provider[]).map(id=>{
      const Icon=icons[id];
      return <button key={id} title={names[id]} disabled={reading} aria-pressed={provider===id} onClick={()=>{setMenu("");choose(id)}}><Icon size={14}/>{prefs[id]?.name||names[id]}</button>
    })}
    <button aria-label="Conta pessoal gratuita" title="Usar conta pessoal no navegador" aria-pressed={!!pref.browser} disabled={current || reading} onClick={()=>{update({browser:!pref.browser});setMenu("");closePreview()}}>Grátis</button>
    {pref.browser?<small className="browser-label">Conta pessoal</small>:<><select aria-label="Modelo" title={model||"Modelo"} disabled={current} value={model} onChange={e=>pick(e.target.value)}>
      <option value="">Padrão</option>
      {models.map(m=><option key={m} value={m}>{m}</option>)}
    </select>
    <button aria-label="Buscar modelo" title="Buscar modelo" onClick={()=>toggle("models")}><Search size={14}/></button></>}
    <button aria-label="Terminais" title="Terminais e ferramentas" onClick={()=>toggle("terminal")}><Terminal size={15}/></button>
    <button aria-label="Personalizar aba" title="Personalizar aba" onClick={()=>toggle("theme")}><Palette size={15}/></button>
    {menu && <div className="tab-sheet" onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();setMenu("")}}}>
      <header>{menu==="theme"?"Aparência · "+names[provider]:menu==="models"?"Modelos · "+models.length:"Terminais locais"}
        <button aria-label="Fechar painel" onClick={()=>setMenu("")}><X size={15}/></button></header>
      {menu==="models"?<>
        <input autoFocus placeholder="Buscar modelo…" value={filter} onChange={e=>filterBy(e.target.value)}/>
        <div className="model-list">{matches.map(m=><button disabled={current} key={m} aria-pressed={model===m} onClick={()=>{pick(m);setMenu("");closePreview()}}>{m}</button>)}
        {!matches.length && <small>{models.length?"Nenhum resultado.":"Catálogo em carregamento ou indisponível."}</small>}</div>
      </>:menu==="theme"?<>
        <div className="tab-fields">
          <label>Nome<input value={pref.name} maxLength={8} placeholder={names[provider]} onChange={e=>update({name:e.target.value})}/></label>
          <label>Tema<select value={pref.theme} onChange={e=>update({theme:e.target.value,bg:"",accent:"",text:""})}>{Object.keys(themes).map(t=><option key={t}>{t}</option>)}</select></label>
        </div>
        <div className="tab-colors">
          {(["bg","accent","text"] as const).map((k,i)=><label key={k}>{["Fundo","Destaque","Texto"][i]}<input type="color" value={pref[k]||themes[pref.theme]?.[i]||["#10141d","#8ab4f8","#e8eaed"][i]} onChange={e=>update({[k]:e.target.value})}/></label>)}
        </div>
        <div className="tab-colors"><label>{pref.size}px<input type="range" min={12} max={20} value={pref.size} onChange={e=>update({size:+e.target.value})}/></label>
        <button aria-pressed={pref.mono} onClick={()=>update({mono:!pref.mono})}>Monoespaçada</button><button onClick={()=>update({...blank,browser:pref.browser})}>Restaurar</button></div>
        <div className="assistant-answer">Prévia da resposta em {names[provider]}</div>
      </>:<>
        <small>Abra uma sessão interativa com as permissões, ferramentas e conectores da sua CLI. A conversa e os anexos ficam aqui.</small>
        <div className="tab-colors"><button onClick={()=>open(provider)}><Terminal size={16}/>{provider==="gemini"?"Antigravity":names[provider]} · Terminal</button>
        <button onClick={()=>open(provider,true)}><FolderOpen size={16}/>Escolher pasta</button></div>
        <strong>Google CLI</strong>
        <div className="tab-colors">{["gemini-cli","gcloud","gsutil","bq"].map(t=><button key={t} onClick={()=>open(t)}>{t}</button>)}</div>
        <small>{status||"O Cloud tem cobrança própria. Para usar sua assinatura Google, escolha Gemini."}</small>
      </>}
    </div>}
  </>;
}
