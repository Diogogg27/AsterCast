import {useState} from "react";
import {FileUp,ArrowLeft,Link2} from "lucide-react";
type Link=Awaited<ReturnType<typeof window.aster.links>>[number];
type Row=Omit<Link,"browser">;

function parseFile(name:string,content:string){
  const result:Row[]=[];
  const add=(url:string,title="",folder=name,icon?:string)=>result.push({url,title,folder,icon});
  if(/\.url$/i.test(name)){
    const link=content.match(/^\s*URL\s*=\s*(.+)$/im)?.[1];
    if(link)add(link,name.slice(0,-4),"Atalhos");
  }else if(/\.html?$/i.test(name)||content.trimStart().startsWith("<")){
    // Template contents stay inert, including scripts, icons and external images.
    const template=document.createElement("template");
    template.innerHTML=content;
    for(const a of template.content.querySelectorAll("a[href]")){
      const folders:string[]=[];
      let dl=a.closest("dl");
      while(dl){
        const heading=dl.previousElementSibling;
        if(heading?.tagName==="H3")folders.unshift(heading.textContent?.trim()||"");
        dl=dl.parentElement?.closest("dl")??null;
      }
      add(a.getAttribute("href")||"",a.textContent?.trim(),folders.join(" / ")||name,a.getAttribute("icon")||undefined);
    }
  }else if(/^[\[{]/.test(content.trimStart())){
    type Node={name?:string;title?:string;children?:Node[];uri?:string;url?:string;folder?:string};
    const data=JSON.parse(content);
    function walk(node:Node|string,folder:string){
      if(typeof node==="string"){add(node,"",folder);return;}
      if(!node)return;
      const label=node.name||node.title||"";
      if(node.url||node.uri)add(node.url||node.uri||"",label,node.folder||folder);
      if(Array.isArray(node.children))for(const child of node.children)walk(child,[folder,label].filter(Boolean).join(" / "));
    }
    const roots:Node[]=data.roots?Object.values(data.roots):Array.isArray(data)?data:data.bookmarks||[data];
    for(const node of roots)walk(node,"");
  }else for(const line of content.split(/\r?\n/))if(line.trim())add(line.trim());
  return result;
}

export function ImportLinks({links,back,done}:{links:Link[];back:()=>void;done:(count:number)=>void}){
  const [items,setItems]=useState<Row[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [address,setAddress]=useState("");
  const [title,setTitle]=useState("");
  const sources=[...new Set(["Edge","Chrome","Comet","Brave","Vivaldi","Opera","Opera GX",...links.map(x=>x.browser)])]
    .filter(key=>key!=="Locais" && (["Edge","Chrome","Comet","Brave"].includes(key)||links.some(x=>x.browser===key)));
  function preview(rows:Row[]){
    const seen=new Set(links.filter(x=>x.browser==="Locais").map(x=>x.url));
    const fresh:Row[]=[];
    let duplicates=0;
    for(const row of rows){
      if(typeof row.url!=="string"||!URL.canParse(row.url))continue;
      const url=new URL(row.url);
      if(!["http:","https:"].includes(url.protocol)||url.username||url.password)continue;
      if(seen.has(url.href)){duplicates++;continue;}
      seen.add(url.href);
      const icon=row.icon && /^data:image\/(png|jpeg|gif|webp|x-icon);base64,/i.test(row.icon)&&row.icon.length<=90000?row.icon:undefined;
      fresh.push({folderPath:row.folderPath,icon,url:url.href,title:typeof row.title==="string"&&row.title.trim()?row.title.trim():url.hostname,folder:typeof row.folder==="string"?row.folder:""});
    }
    setItems(fresh);
    setMessage(fresh.length||duplicates?"Novos "+fresh.length+" · Repetidos "+duplicates+" · Inválidos "+(rows.length-fresh.length-duplicates):"Nenhum link HTTP ou HTTPS válido.");
  }
  async function pick(){
    setBusy(true);
    try{
      const files=await window.aster.pickLinks();
      if(files.length)preview(files.flatMap(file=>parseFile(file.name,file.content)));
    }catch{setItems([]);setMessage("Falha ao ler arquivos. Confira o formato e o limite total de 32 MB.");}
    finally{setBusy(false);}
  }
  async function save(){
    setBusy(true);
    try{done(await window.aster.importLinks(items));}
    catch{setMessage("Não foi possível salvar os favoritos.");setBusy(false);}
  }
  return <section className="results personal link-import">
    <div className="tools"><button disabled={busy} onClick={back}><ArrowLeft size={15}/> Favoritos</button>
      <strong>Importar para Locais</strong>
      <button disabled={busy} onClick={pick}><FileUp size={16}/>Arquivos do PC</button></div>
    <small>Atalhos .url ou .lnk com endereço web, HTML, JSON, TXT e Bookmarks. Até 32 MB.</small>
    <form className="tools" onSubmit={e=>{e.preventDefault();preview([{title,url:address.trim(),folder:"Links salvos"}]);}}>
      <input aria-label="Link" value={address} placeholder="https://…" onChange={e=>setAddress(e.target.value)}/>
      <input aria-label="Nome do link" value={title} placeholder="Nome opcional" onChange={e=>setTitle(e.target.value)}/>
      <button disabled={busy||!address.trim()}><Link2 size={14}/>Conferir</button>
    </form>
    <div className="sources">{sources.map(source=>{
      const rows=links.filter(x=>x.browser===source);
      return <button key={source} disabled={busy||!rows.length} title={rows.length?"Ver prévia":"Nenhum favorito disponível"} onClick={()=>preview(rows.map(x=>({...x,folderPath:[source,...(x.folderPath ?? [x.folder])],folder:[source,x.folder].filter(Boolean).join(" / ")})))}>{source} · {rows.length}</button>;
    })}</div>
    <div className="tools"><small role="status">{message||"Escolha uma origem para conferir os links."}</small>
      <button disabled={!items.length||busy} onClick={save}>Importar{items.length?" "+items.length:""}</button></div>
    <div className="import-preview">{items.slice(0,100).map(item=><div key={item.url} title={item.url}>{item.icon&&<img width={16} height={16} src={item.icon} alt=""/>}<span>{item.title}</span></div>)}
    {items.length>100&&<small>Prévia dos primeiros 100. A importação inclui todos os novos links.</small>}</div>
  </section>;
}
