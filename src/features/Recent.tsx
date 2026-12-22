import {TreeNav} from "../components/spectrumui/tree-nav";
import {Progressive} from "../components/ui/infinite-scroll";
import {FileText,FolderOpen,Copy,ArrowUpRight} from "lucide-react";
import "./recent-detail.css";
import { TiltCard, TiltCardItem } from "../components/spectrumui/tilt-card";
import { Pager, paging } from "./Layout";
import { useEffect, useRef, useState } from "react";
import { AppWindow, Folder, RefreshCw } from "lucide-react";

type Items = Awaited<ReturnType<typeof window.aster.recents>>;
const filters = { all: "Todos", app: "Aplicativos", folder: "Pastas" };
const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const date = new Intl.DateTimeFormat("pt-BR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" });

export function Recent({look}: {look: AppearanceSettings}) {
  const hover=useRef<number>();
  function cancelHover(){window.clearTimeout(hover.current)}
  useEffect(()=>cancelHover,[]);
  const [highlight,select]=useState("");
  const [index,setIndex] = useState(0);
  useEffect(() => setIndex(0), [look.recentLayout, look.cardWidth]);
  const [items, setItems] = useState<Items>([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  async function refresh() {
    setError("");
    setBusy(true);
    try { setItems(await window.aster.recents()); }
    catch { setError("Não foi possível consultar os recentes."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    void refresh();
    return window.aster.onShown(() => void refresh());
  }, []);
  async function open(file: string) {
    setError("");
    try { await window.aster.openRecent(file); }
    catch { setError("Item indisponível. Atualize a lista."); }
  }
  const term = normalize(query.trim());
  const visible = items.filter(item => (filter === "all" || filter === item.kind) && normalize(item.name + " " + item.path).includes(term));
  const layout = look.recentLayout;
  const page = paging(look, layout, index, visible.length);
  const rows=visible.slice(page.start,page.start+page.size);
  const active=rows.find(row=>row.path===highlight)??rows[0];
  const title = error || (busy ? "Consultando o Windows…" : visible.length + " itens · mais recentes primeiro");
  return <section data-layout={layout} className="results personal recent" aria-label="Recentes">
    <div className="tools">
      <input autoFocus aria-label="Buscar recentes" placeholder="Buscar recentes…" value={query}
        onChange={event => {setQuery(event.target.value); setIndex(0);}}
        onKeyDown={event => { if (event.key === "Enter" && visible.length) void open(active.path); }} />
      {Object.entries(filters).map(([key,label]) => <button key={key} aria-pressed={filter === key} onClick={() => {setFilter(key); setIndex(0);}}>{label}</button>)}
      <button disabled={busy} onClick={refresh} aria-label="Atualizar recentes"><RefreshCw size={16}/></button>
    </div>
    {layout === "list" ? <small role="status">{title}</small> : <Pager title={title} data={page} go={setIndex}/>}
    <div className="recent-list card-deck" key={JSON.stringify([query,filter,layout])} style={{gridTemplateColumns: "repeat(" + page.columns + ", minmax(0,1fr))"}}>
      <Progressive items={rows}>{item => {
        const Icon = item.kind === "folder" ? Folder : AppWindow;
        return <TiltCard as="button" flat={layout === "list"} key={item.path} aria-current={active===item} onMouseEnter={()=>{cancelHover();hover.current=window.setTimeout(()=>select(item.path),160)}} onMouseLeave={cancelHover} onFocus={()=>{cancelHover();select(item.path)}} title={item.path + " · " + item.source} onClick={() => open(item.path)}>
          {item.icon?<img className="recent-icon" alt="" width={20} height={20} src={item.icon}/>:<Icon className="recent-icon" size={18}/>}
          <TiltCardItem depth={18}>{item.name}<small>{item.path}</small></TiltCardItem>
          <TiltCardItem depth={8}>{date.format(item.time)}<small>{item.source}</small></TiltCardItem>
        </TiltCard>;
      }}</Progressive>
      {!busy && !visible.length && <p className="empty">Nenhum item recente encontrado.</p>}
    </div>
    {active && <Details item={active} key={active.path} open={open} still={look.motion==="off"}/>}
  </section>;
}
function Details({item,open,still}:{item:Items[number];open:(path:string)=>Promise<void>;still:boolean}){
  const docs=item.files??[];
  const [tab,setTab]=useState(item.kind==="folder"?"#files":"#details");
  const [status,notify]=useState("");
  const sections=[
    ...(item.kind==="folder"?[{label:"Arquivos",href:"#files",badge:String(docs.length)}]:[]),
    {label:"Detalhes",href:"#details"},{label:"Ações",href:"#actions"}
  ];
  async function reveal(path?:string){
    try{await window.aster.revealRecent(item.path,path)}
    catch{notify("Item indisponível. Atualize a lista.")}
  }
  const file=item.location??item.path;
  return <aside className="recent-detail" aria-label="Item em destaque">
    <TreeNav className="recent-tree" items={sections} staticMotion={still} activeHref={tab}
      onSelect={(section,event)=>{event.preventDefault();notify("");setTab(section.href)}}/>
    <div className="related-body">
      <strong title={file}>{item.name}</strong>
      {status && <small role="status">{status}</small>}
      {tab==="#files"? <div className="related-files">
        <Progressive items={docs} step={8}>{doc=>
          <button key={doc.path} title={"Mostrar no Explorador · "+doc.path} onClick={()=>reveal(doc.path)}>
            <FileText size={14}/><span>{doc.name}</span><small>{date.format(doc.time)}</small><ArrowUpRight size={13}/>
          </button>}
        </Progressive>
        {!docs.length && <small>Nenhum arquivo recente registrado nesta pasta.</small>}
      </div>:tab==="#details"?<>
        <small>{item.source} · {date.format(item.time)}{item.pid?" · PID "+item.pid:""}</small>
        <small className="related-path" title={file}>{file}</small>
      </>:<div className="related-actions">
        <button onClick={()=>open(item.path)}><FolderOpen size={14}/>{item.pid?"Ativar":"Abrir"}</button>
        {item.location && <button onClick={()=>reveal()}><ArrowUpRight size={14}/>Localizar</button>}
        <button onClick={()=>window.aster.copyToClipboard(file).then(()=>notify("Copiado"),()=>notify("Falha ao copiar"))}><Copy size={14}/>{item.location?"Copiar caminho":"Copiar ID"}</button>
      </div>}
    </div>
  </aside>
}
