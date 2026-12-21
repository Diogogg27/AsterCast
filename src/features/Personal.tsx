import { FavoriteFolders } from "./FavoriteFolders";
import { filterFavorites, indexFavorites } from "../core/favorites";
import { TiltCard, TiltCardItem } from "../components/spectrumui/tilt-card";
import { ExpandableActionBar } from "../components/motion/expandable-action-bar";
import {ImportLinks} from "./ImportLinks";
import { useEffect, useMemo, useRef, useState } from "react";
import { Radio, Folder, Link2, Bookmark, Check, Copy, RotateCcw, ArrowRightLeft, ExternalLink, RefreshCw } from "lucide-react";
import "./personal.css";

const languages = {pt:"Português", en:"Inglês", es:"Espanhol", fr:"Francês", it:"Italiano", de:"Alemão", ja:"Japonês", ko:"Coreano", "zh-CN":"Chinês"};
export function Translate() {
  const [text, setText] = useState("");
  const [from, setFrom] = useState("auto");
  const [to, setTo] = useState("pt");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const revision = useRef(0);
  function clearResult() {
    revision.current++;
    setBusy(false);
    setNotice("");
    setResult("");
  }
  async function translate() {
    if (!text.trim() || busy || from === to) return;
    clearResult();
    const current = revision.current;
    setBusy(true);
    try {
      const output = await window.aster.translate(text, from, to);
      if (current === revision.current) setResult(output);
    } catch {
      if (current === revision.current) setNotice("Tradução indisponível. Confira a conexão ou tente outro idioma.");
    } finally {
      if (current === revision.current) setBusy(false);
    }
  }
  async function copy() {
    const current = revision.current;
    try {
      await window.aster.copyToClipboard(result);
      if (current === revision.current) setNotice("Tradução copiada.");
    } catch {
      if (current === revision.current) setNotice("Não foi possível copiar.");
    }
  }
  const options = Object.entries(languages).map(([code, label]) => <option value={code} key={code}>{label}</option>);
  return <section className="results personal translator" aria-label="Tradutor">
    <div className="tools"><h2>Tradutor</h2>
      <button onClick={() => { clearResult(); setText(""); input.current?.focus(); }}><RotateCcw size={14}/> Recomeçar</button>
    </div>
    <div className="tools">
      <select aria-label="Idioma de origem" value={from} onChange={event => { clearResult(); setFrom(event.target.value); }}>
        <option value="auto">Detectar idioma</option>{options}
      </select>
      <button aria-label="Inverter idiomas" disabled={from === "auto"} onClick={() => {
        clearResult(); setTo(from); setFrom(to); if (result && result.length <= 1000) setText(result);
      }}><ArrowRightLeft size={16}/></button>
      <select aria-label="Idioma de destino" value={to} onChange={event => { clearResult(); setTo(event.target.value); }}>{options}</select>
    </div>
    <div className="translation-fields">
      <textarea ref={input} autoFocus aria-label="Texto original" maxLength={1000} placeholder="Digite ou cole o texto…" value={text}
        onChange={event => { clearResult(); setText(event.target.value); }}
        onKeyDown={event => { if(event.ctrlKey && event.key === "Enter") { event.preventDefault(); void translate(); } }} />
      <textarea aria-label="Tradução" readOnly value={result} placeholder={busy ? "Traduzindo…" : "A tradução aparece aqui"} />
    </div>
    <div className="tools"><small>{text.length}/1000 · Ctrl + Enter</small>
      <button disabled={!result} onClick={copy}><Copy size={14}/> Copiar</button>
      <button className="translate-now" disabled={!text.trim() || busy || from === to} onClick={translate}>{busy ? "Traduzindo…" : "Traduzir"}</button>
    </div>
    <small role="status">{notice || (from === to ? "Escolha idiomas diferentes." : "Ao traduzir, o texto é enviado ao MyMemory. Evite informações confidenciais.")}</small>
  </section>;
}

type Links = Awaited<ReturnType<typeof window.aster.links>>;
function FavoriteIcon({item}:{item:Links[number]}){
  const [broken,setBroken]=useState(false);
  return item.icon && !broken ? <TiltCardItem depth={35} className="favorite-icon">
    <img width={17} height={17} alt="" src={item.icon} onError={() => setBroken(true)}/>
  </TiltCardItem> : null;
}
function LinkActions({item, saved, enabled, save, open, fail}: {
  item: Links[number]; saved: boolean; enabled: boolean; save: () => Promise<void>; open: () => void; fail: (message: string) => void;
}) {
  const [state, setState] = useState<"idle" | "copied">("idle");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (state === "idle") return;
    const timeout = setTimeout(() => setState("idle"), 1900);
    return () => clearTimeout(timeout);
  }, [state]);
  return <ExpandableActionBar enabled={enabled} label="Ações do favorito"
    items={[
      { id: "open", label: "Abrir", ariaLabel: "Abrir no navegador", icon: <ExternalLink size={16}/> },
      { id: "link", label: state === "copied" ? "Copiado" : "Copiar link",
        icon: state === "copied" ? <Check size={16}/> : <Link2 size={16}/> },
      { id: "save", label: saved ? "Salvo" : saving ? "Salvando" : "Salvar",
        ariaLabel: saved ? "Salvo em Locais" : "Salvar em Locais", disabled: saved || saving,
        icon: <Bookmark size={16} fill={saved ? "currentColor" : "none"}/> }
    ]}
    onAction={async ({ id }) => {
      fail("");
      if (id === "open") return open();
      try {
        if (id === "link") {
          await window.aster.copyToClipboard(item.url);
          setState("copied");
        } else if (id === "save") {
          setSaving(true);
          try { await save(); } finally { setSaving(false); }
        }
      } catch { setState("idle"); fail(id === "link" ? "Falha ao copiar." : "Falha ao salvar."); }
    }}/>
}
export function Library({enabled}: {enabled: boolean}) {
  const [importing,setImporting]=useState(false);
  const [links, setLinks] = useState<Links>([]);
  const [live,setLive] = useState(() => localStorage.getItem("liveBookmarks") !== "off");
  const revision = useRef("");
  const loading = useRef(false);
  const [updated, setUpdated] = useState(false);
  const [tab, setTab] = useState("Todos");
  const [folderId, setFolderId] = useState("");
  const list = useRef<HTMLDivElement>(null);
  function selectFolder(id: string) {
    setFolderId(id);
    setHover(undefined);
    setLimit(80);
    list.current?.scrollTo(0,0);
  }
  const [term, setTerm] = useState("");
  const [icons,setIcons]=useState<Record<string,string>>({});
  const requested=useRef(new Set<string>());
  const [hover, setHover] = useState<Links[number]>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(80);
  async function reload(target="Todos", background=false) {
    if (loading.current) return;
    loading.current=true;
    if (!background) setBusy(true);
    setError("");
    try {
      const version = await window.aster.linkRevision();
      const next = await window.aster.links();
      revision.current = version;
      requested.current = new Set();
      if (!background) setIcons({});
      setLinks(next);
      if (background) {
        setUpdated(true);
        setTab(current => current !== "Todos" && !next.some(link => link.browser === current) ? "Todos" : current);
        return;
      }
      const source = next.some(item => item.browser === target) ? target : "Todos";
      setTab(source);
      selectFolder(source === tab ? folderId : "");
    }
    catch { setError("Falha ao ler favoritos."); }
    finally { loading.current=false; setBusy(false); }
  }
  useEffect(() => { void reload(); }, []);
  useEffect(() => {
    if (!updated) return;
    const timer = setTimeout(() => setUpdated(false), 2400);
    return () => clearTimeout(timer);
  }, [updated]);
  useEffect(() => {
    if (!live || importing) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      if (disposed || loading.current || document.hidden) return;
      const version = await window.aster.linkRevision().catch(() => null);
      if (disposed || version === null || version === revision.current) return;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        // Ignore temporary names and partial changes during a browser's atomic write.
        const stable = await window.aster.linkRevision().catch(() => null);
        if (!disposed && version === stable) void reload("Todos", true);
      }, 450);
    }
    void check();
    const interval = setInterval(check, 2500);
    window.addEventListener("focus", check);
    return () => { disposed=true; clearTimeout(timer); clearInterval(interval); window.removeEventListener("focus",check); };
  }, [live, importing]);
  const index = useMemo(() => indexFavorites(links, tab), [links, tab]);
  const selected = index.options.find(folder => folder.id === folderId);
  const {items:filtered, groups} = useMemo(() => filterFavorites(index, selected?.id ?? "", term), [index, selected, term]);
  const sources = useMemo(() => ["Todos", ...new Set(links.map(item => item.browser))], [links]);
  const locals = useMemo(() => new Set(links.filter(item => item.browser === "Locais").map(item => item.url)), [links]);
  useEffect(()=>{
    const cache = requested.current;
    const timer=setTimeout(async()=>{
      const batch=filtered.slice(0,limit).filter(item=>!item.icon&&!cache.has(item.url)).map(item=>item.url);
      for(let i=0;i<batch.length;i+=100){
        const urls=batch.slice(i,i+100);
        urls.forEach(url=>cache.add(url));
        const result=await window.aster.linkIcons(urls).catch(()=>({}));
        if (cache !== requested.current) return;
        if(Object.keys(result).length)setIcons(previous=>({...previous,...result}));
      }
    },100);
    return ()=>clearTimeout(timer);
  },[filtered,limit]);
  const active = (hover && filtered.find(item => item.url === hover.url)) || filtered[0];
  const url = active?.url;
  const saved = !!active && locals.has(active.url);
  async function saveLocal(item: Links[number]) {
    const copy = { ...item, browser: "Locais", icon: item.icon || icons[item.url] };
    await window.aster.importLinks([copy]);
    setLinks(previous => previous.some(link => link.browser === "Locais" && link.url === copy.url)
      ? previous : [...previous, copy]);
  }
  useEffect(() => {
    setPreview("");
    if (!hover || hover.url !== url || !url.startsWith("https://")) return;
    const timer = setTimeout(() => setPreview(url), 500);
    return () => clearTimeout(timer);
  }, [hover, url]);
  function open(link: Links[number]) {
    void window.aster.openLink(link.url).catch(() => setError("Atualize a lista e tente novamente."));
  }
  if(importing)return <ImportLinks links={links} back={()=>setImporting(false)} done={()=>{setImporting(false);setTerm("");setLimit(80);void reload("Locais");}}/>;
  return <section className="results personal library">
    <div className="tools">
      <input autoFocus aria-label="Buscar favoritos" placeholder="Buscar favoritos…" value={term}
        onChange={event => { setTerm(event.target.value); setHover(undefined); setLimit(80); }}
        onKeyDown={event => { if(event.key === "Enter" && active) open(active); }}/>
      <button className="live-links" aria-pressed={live} aria-label="Atualização automática"
        title={live ? "Atualização automática ativa · Pausar" : "Ativar atualização automática"}
        onClick={() => { localStorage.setItem("liveBookmarks",live ? "off" : "on"); setLive(!live); }}>
        <Radio size={16}/>{live ? "Ao vivo" : "Pausado"}
      </button>
      <button disabled={busy} aria-label="Atualizar favoritos" onClick={()=>void reload(tab)}><RefreshCw size={16}/></button>
      <button disabled={busy} onClick={()=>{setHover(undefined);setImporting(true);}}>Importar</button>
    </div>
    <div className="library-filters">
      <nav className="tools" aria-label="Origem dos favoritos">{sources.map(browser =>
        <button key={browser} aria-pressed={tab === browser} onClick={() => { setTab(browser); selectFolder(""); }}>{browser}</button>)}
      </nav>
      <small role="status">{error || (busy ? "Lendo…" : updated ? "Atualizado" : filtered.length + (filtered.length === 1 ? " link" : " links"))}</small>
      <FavoriteFolders options={index.options} selected={selected} choose={selectFolder}/>
    </div>
    <div className="link-grid">
      <div className="link-list" ref={list} key={JSON.stringify([tab,folderId,term])} onScroll={event => {
        const panel = event.currentTarget;
        if (panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 80 && limit < filtered.length) setLimit(limit+80);
      }}>
        {groups.map(({folder,start,count}) => start < limit && (
          <section key={folder.id} className="favorite-group" aria-label={folder.path}>
            <h3 title={folder.path}><Folder size={14}/><span>{folder.name}</span>
              <span className="folder-count">{count}</span>
              {tab === "Todos" && <span className="folder-source">{folder.browser}</span>}
            </h3>
            <div className="favorite-cards">
              {filtered.slice(start, Math.min(start+count,limit)).map(item => (
                <TiltCard as="button" key={item.url} title={item.title}
                  className={item === active ? "favorite-card current" : "favorite-card"}
                  onFocus={() => setHover(item)} onMouseEnter={() => setHover(item)} onClick={() => open(item)}>
                  <FavoriteIcon item={{...item,icon:item.icon||icons[item.url]}}/>
                  <TiltCardItem depth={14} className="favorite-title">{item.title}</TiltCardItem>
                </TiltCard>
              ))}
            </div>
          </section>
        ))}
        {!busy && !active && <p>Nenhum favorito encontrado.</p>}
      </div>
      <aside className="link-preview">
        {active ? <>
          <strong>{active.title}</strong>
          {preview && preview === url ? <iframe title="Prévia do favorito" src={preview} sandbox="" referrerPolicy="no-referrer" /> :
            <small>{url?.startsWith("https://")?"Passe o cursor sobre um favorito para visualizar.":"Visualização disponível apenas para HTTPS."}</small>}
          <LinkActions key={active.url} item={active} enabled={enabled} saved={saved}
            fail={setError} save={() => saveLocal(active)} open={() => open(active)}/>
        </> : <small>Prévia do favorito</small>}
      </aside>
    </div>
  </section>;
}

type Profile = { name: string; avatar: string };
export function Avatar({profile}: {profile: Profile}) {
  return profile.avatar ? <img className="avatar" alt="" src={profile.avatar}/> :
    <span className="avatar"><span>{profile.name.trim().split(/\s+/).map(word => word[0]).slice(0,2).join("").toUpperCase()}</span></span>;
}

export function ProfileEditor({profile, save}: { profile: Profile; save: (profile: Profile) => void }) {
  const [draft, setDraft] = useState(profile);
  const [error, setError] = useState("");
  return <section className="results personal">
    <h2>Perfil do administrador</h2>
    <div className="tools"><Avatar profile={draft}/>
      <button onClick={async () => {
        try { const avatar = await window.aster.picture(); if (avatar) setDraft({...draft,avatar}); }
        catch { setError("Não foi possível ler a imagem."); }
      }}>Escolher foto</button>
      {draft.avatar && <button onClick={() => setDraft({...draft,avatar:""})}>Usar iniciais</button>}
    </div>
    <div className="tools">
      <input aria-label="Nome do administrador" maxLength={40} value={draft.name} onChange={event => setDraft({...draft,name:event.target.value})}/>
      <button disabled={!draft.name.trim()} onClick={async () => {
        try { await window.aster.saveProfile(draft.name,draft.avatar); save({...draft,name:draft.name.trim()}); }
        catch { setError("Não foi possível salvar o perfil."); }
      }}>Salvar perfil</button>
    </div>
    <small>{error || "Perfil local do AsterCast. Não altera a conta do Windows."}</small>
  </section>;
}
