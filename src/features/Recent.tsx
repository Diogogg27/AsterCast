import { TiltCard, TiltCardItem } from "../components/spectrumui/tilt-card";
import { Pager, paging } from "./Layout";
import { useEffect, useState } from "react";
import { AppWindow, Folder, RefreshCw } from "lucide-react";

type Items = Awaited<ReturnType<typeof window.aster.recents>>;
const filters = { all: "Todos", app: "Aplicativos", folder: "Pastas" };
const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const date = new Intl.DateTimeFormat("pt-BR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" });

export function Recent({look}: {look: AppearanceSettings}) {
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
  const title = error || (busy ? "Consultando o Windows…" : visible.length + " itens · mais recentes primeiro");
  return <section data-layout={layout} className="results personal recent" aria-label="Recentes">
    <div className="tools">
      <input autoFocus aria-label="Buscar recentes" placeholder="Buscar recentes…" value={query}
        onChange={event => {setQuery(event.target.value); setIndex(0);}}
        onKeyDown={event => { if (event.key === "Enter" && visible.length) void open(visible[page.start].path); }} />
      {Object.entries(filters).map(([key,label]) => <button key={key} aria-pressed={filter === key} onClick={() => {setFilter(key); setIndex(0);}}>{label}</button>)}
      <button disabled={busy} onClick={refresh} aria-label="Atualizar recentes"><RefreshCw size={16}/></button>
    </div>
    {layout === "list" ? <small role="status">{title}</small> : <Pager title={title} data={page} go={setIndex}/>}
    <div className="recent-list card-deck" key={query+filter} style={{gridTemplateColumns: "repeat(" + page.columns + ", minmax(0,1fr))"}}>
      {visible.slice(page.start,page.start+page.size).map(item => {
        const Icon = item.kind === "folder" ? Folder : AppWindow;
        return <TiltCard as="button" flat={layout === "list"} key={item.path} title={item.path + " · " + item.source} onClick={() => open(item.path)}>
          {item.icon?<img className="recent-icon" alt="" width={20} height={20} src={item.icon}/>:<Icon className="recent-icon" size={18}/>}
          <TiltCardItem depth={18}>{item.name}<small>{item.path}</small></TiltCardItem>
          <TiltCardItem depth={8}>{date.format(item.time)}<small>{item.source}</small></TiltCardItem>
        </TiltCard>;
      })}
      {!busy && !visible.length && <p className="empty">Nenhum item recente encontrado.</p>}
    </div>
  </section>;
}
