import {Progressive} from "./components/ui/infinite-scroll";
import { AssistantPanel, useAssistant } from "./features/ai/AssistantPanel";
import { Bot, ArrowRight, ListChecks, StickyNote } from "lucide-react";
import { TiltCard, TiltCardItem } from "./components/spectrumui/tilt-card";
import { ExpandableActionBar } from "./components/motion/expandable-action-bar";
import { CommandSearch } from "./components/spectrumui/command-search";
import { indexCommands, searchCommands } from "./core/commandSearch";
import { ListFilter, X } from "lucide-react";
import { ArcPicker } from "./features/ArcPicker";
import { Widgets } from "./features/Widgets";
import { CloudMenu, Pager, paging } from "./features/Layout";
import { Recent } from "./features/Recent";
import { History } from "lucide-react";
import { Avatar, Library, ProfileEditor, Translate } from "./features/Personal";
import { Languages, BookMarked } from "lucide-react";
import { calculate } from "./core/calculate";
import { Calculator, FileText } from "lucide-react";
import { Orb } from "./components/ui/Orb";
import { IconMetal } from "./components/ui/Metal";
import { lazy, Suspense } from "react";
import { useReducedMotion } from "motion/react";
import { colorStyle } from "./core/colors";
import { BookmarkButton, BackToTop, CopyButton } from "./components/ui/Actions";
import { PinIcon, DeleteButton } from "./components/ui/Interactions";
import { RefreshButton } from "./components/ui/RefreshButton";
import { MuteIcon } from "./components/ui/MuteToggle";
import { LockIcon } from "./components/ui/LockToggle";
import { useRef, type CSSProperties } from "react";
import { AppearancePanel } from "./features/settings/AppearancePanel";
import "@fontsource/oxanium/300.css";
import "@fontsource/rajdhani/300.css";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { AppWindow, ClipboardList, LayoutGrid, MessageCircle, Search, SlidersHorizontal, Sparkles, TextQuote } from "lucide-react";
import "@fontsource/oxanium/400.css";
import "@fontsource/oxanium/500.css";
import "@fontsource/rajdhani/400.css";
import "@fontsource/rajdhani/500.css";
import type { Command } from "./core/command";
import type { CommandView } from "./core/command";
import { defaultSettings } from "./core/settings";
import { FolderSearch, Folder as LocalFolder } from "lucide-react";
import { launcherCommands } from "./features";
import "./styles.css";
import "./features/layout.css";
import "./features/dashboard.css";
import "@fontsource-variable/inter/index.css";
import { SignalField } from "./features/SignalField";
import "./features/signal.css";
import "./features/calibration.css";

const BorderBeam = lazy(() => import("border-beam"));
const shortTitles: Record<string, string> = {
  codex: "GPT", chatgpt: "ChatGPT", gemini: "Gemini", applications: "Apps", links: "Favoritos",
  "clipboard-history": "Histórico", settings: "Ajustes"
};
const icons: Record<string, typeof Search> = {
  tasks:ListChecks, notes:StickyNote, dashboard:SlidersHorizontal, codex: Bot, recent: History, translate: Languages, links: BookMarked, chatgpt: MessageCircle, gemini: Sparkles, applications: LayoutGrid,
  "clipboard-history": ClipboardList, snippets: TextQuote, settings: SlidersHorizontal
};

function commandIcon(item: Command) {
  return item.icon === "folder" ? LocalFolder : item.icon === "file" ? FileText : icons[item.id] ?? AppWindow;
}

function App() {
  const [profile, setProfile] = useState({name:"Administrador", avatar:""});
  useEffect(() => { void window.aster.profile().then(setProfile); }, []);
  const assistant = useAssistant();
  const [opening,setOpening]=useState(0);
  const [quick,setQuick]=useState(false);
  const [browseCommands, setBrowseCommands] = useState(false);
  const [query, setQuery] = useState("");
  const [favoriteOrder, setFavoriteOrder] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pinned, setPinned] = useState(true);
  const [view, setView] = useState<CommandView | null>(null);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardEntry[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [isCreatingSnippet, setIsCreatingSnippet] = useState(false);
  const [snippetName, setSnippetName] = useState("");
  const [snippetContent, setSnippetContent] = useState("");
  const [loadingApps,setLoadingApps]=useState(true);
  const [applications, setApplications] = useState<ApplicationEntry[]>([]);
  const [applicationQuery, setApplicationQuery] = useState("");
  const [sounds, setSounds] = useState<string[]>([]);
  const [image, setImage] = useState("");
  const [player] = useState(() => new Audio());
  const request = useRef(0);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const look = settings.appearance;
  const [local,setLocal]=useState<LocalCard[]>([]);
  useEffect(()=>{void window.aster.localCards().then(setLocal,()=>setError("Falha ao ler atalhos."));},[]);
  const play = async (id: string) => {
    if (!id || !look.volume || look.muted) return;
    const token = ++request.current;
    const source = await window.aster.audio(id);
    if (token !== request.current) return;
    const audio = player;
    audio.pause();
    audio.src = source;
    audio.volume = look.volume / 100;
    await audio.play();
  };

  useEffect(() => {
    void window.aster.sounds().then(setSounds);
    void window.aster.texture().then(data => setImage(data ?? ""));
  }, []);
  useEffect(() => {
    if (look.muted) {
      request.current++;
      player.pause();
    }
    player.muted = look.muted;
    player.volume = look.volume / 100;
    return window.aster.onShown(() => {
      setView(null);
      setQuick(false);
      setBrowseCommands(false);
      setQuery("");
      setApplicationQuery("");
      setDrive("");
      setCopied("");
      setError("");
      setOpening(n=>n+1);
      setFavoriteOrder(look.favorites);
      setSelectedIndex(0);
      void play(look.opening).catch(() => {});
    });
  }, [look.opening, look.volume, look.muted, look.favorites]);

  const [matches, setMatches] = useState<{term: string; partial?:boolean; files: {name: string; path: string}[]}>();
  const [copied, setCopied] = useState("");
  const [drive,setDrive]=useState("");
  const [drives,setDrives]=useState<string[]>([]);
  const searchBox=useRef<HTMLInputElement>(null);
  useLayoutEffect(()=>{
    if(opening)searchBox.current?.focus({preventScroll:true});
  },[opening]);
  const fileMode = query.startsWith("/");
  useEffect(()=>{
    if(fileMode)void window.aster.fileDrives().then(items=>{setDrives(items);if(!items.includes(drive))setDrive("");},()=>setDrive(""));
  },[fileMode]);
  const term = fileMode ? query.slice(1).trim() : "";
  const searching = term.length >= 2 && (matches?.term !== term || matches.partial);
  const mathMode = query.startsWith("=") || /^\s*[-+(.\d][\d.,+*/^%×÷x()\s-]*[+*/^%×÷x-]/i.test(query);
  const commandMode = !fileMode && !mathMode && (browseCommands || !!query.trim());
  const catalog = useMemo(() => {
    const shortcuts: Command[] = local.map(card => ({
      id: card.id, title: card.title, subtitle: card.path, category: "Arquivo", keywords: [card.path],
      icon: card.folder ? "folder" : "file", action: () => window.aster.openCard(card.id)
    }));
    const programs: Command[] = applications.map(app => ({
      id: app.id, title: app.name, subtitle: app.path, category: "Aplicativo",
      keywords: [], icon: app.icon, action: () => window.aster.openApplication(app.id)
    }));
    const home = [...shortcuts, ...launcherCommands];
    return { home, programs, index: indexCommands([...launcherCommands, ...shortcuts, ...programs]) };
  }, [local, applications]);
  const results = useMemo(() => commandMode ? searchCommands(catalog.index, query) : null,
    [commandMode, catalog, query]);

  useEffect(() => {
    setMatches(undefined);
    if (term.length < 2) return;
    const unsubscribe=window.aster.fileUpdates((name,root,files)=>{if(name===term && root===drive)setMatches({term,files,partial:true});});
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const files = await window.aster.searchFiles(term,drive);
        if (active) setMatches({ term, files });
      } catch {
        if (active) {
          setMatches({term, files: []});
          setError("Falha ao pesquisar arquivos.");
        }
      }
    }, 220);
    return () => { active = false; clearTimeout(timer); unsubscribe(); window.aster.cancelFiles(); };
  }, [term,drive]);

  const filtered = useMemo<Command[]>(() => {
    if (fileMode) return matches?.term === term ? matches.files.map(file => ({
      id: file.path, title: file.name, subtitle: file.path, icon: "", category: "Arquivo", keywords: [],
      action: () => window.aster.revealFile(file.path)
    })) : [];
    if (mathMode) {
      const result = calculate(query.replace(/^=/, ""));
      if (result === null) return [];
      return [{
        id: "result", title: result, subtitle: "Copiar", icon: "", category: "Cálculo", keywords: [],
        action: async () => { await window.aster.copyToClipboard(result); setCopied(query); }
      }];
    }
    if (results) return results.items;
    const { home, programs } = catalog;
    const favorites = [...home, ...programs].filter(item => favoriteOrder.includes(item.id));
    return [...favorites, ...home.filter(item => !favoriteOrder.includes(item.id))].filter(item =>
      (look.homeLayout !== "arc" || item.id !== "settings") && !look.hiddenCards.includes(item.id));
  }, [query, catalog, results, favoriteOrder, look.hiddenCards, look.homeLayout, fileMode, term, matches, mathMode]);
  const [error, setError] = useState("");

  useEffect(() => {
    void refreshSettings();
    void refreshApplications();
    return window.aster.onAppsUpdated(()=>void refreshApplications());
  }, []);

  const pointerSelection = useRef<number | null>(null);
  useEffect(() => {
    const byPointer = pointerSelection.current === selectedIndex;
    pointerSelection.current = null;
    if (byPointer) return;
    const selected = document.querySelector(".launcher .command.selected");
    (selected?.closest(".launch-row") ?? selected)?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, filtered, view]);

  const layout = fileMode || mathMode || commandMode ? "list" : look.homeLayout;
  const landing=!view && !commandMode && !fileMode && !mathMode && !quick;
  const arc=layout==="arc" && filtered.length>0;
  const activeIndex = filtered[selectedIndex] ? selectedIndex : 0;
  const activeCommand = filtered[activeIndex];
  const page = paging(look, layout, selectedIndex, filtered.length);
  useEffect(() => setSelectedIndex(0), [query, layout, look.cardWidth, commandMode]);
  const resetSearch = (browse = false) => {
    setQuery("");
    setQuick(false);
    setBrowseCommands(browse);
    setFavoriteOrder(look.favorites);
    setSelectedIndex(0);
    setCopied("");
    setError("");
    searchBox.current?.focus();
  };
  const toggleFavorite = (item: Command) => {
    const ids = look.favorites;
    updateAppearance({ favorites: ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id] });
  };
  useEffect(() => setSelectedIndex(index => Math.max(0, Math.min(index, filtered.length - 1))), [filtered.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (view) {
        if (event.key === "Escape") setView(null);
        return;
      }
      if (event.target instanceof Element && event.target.closest(".widgets, .expandable-bar") && !(event.ctrlKey && event.key.toLowerCase()==="k")) {
        if (event.key === "Escape") document.querySelector<HTMLInputElement>(".search-row input")?.focus();
        return;
      }
      if (event.ctrlKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (commandMode) {
          setBrowseCommands(true);
          searchBox.current?.select();
        } else resetSearch(true);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        if (commandMode || query || quick) resetSearch();
        else window.close();
        return;
      }
      if (event.target instanceof HTMLSelectElement) return;
      if (commandMode && event.ctrlKey && event.key.toLowerCase() === "d" && activeCommand) {
        event.preventDefault();
        if (!event.repeat) toggleFavorite(activeCommand);
        return;
      }
      if (event.target instanceof HTMLButtonElement && event.key === "Enter") return;
      if(landing){
        if(event.key==="ArrowDown" || event.key==="Enter"){
          event.preventDefault();
          resetSearch(true);
        }
        return;
      }
      const editing = event.target instanceof HTMLInputElement && event.target.value.length > 0;
      const jump = commandMode ? 6 : page.size;
      const delta = event.key === "ArrowDown" ? page.columns : event.key === "ArrowUp" ? -page.columns :
        event.key === "PageDown" ? jump : event.key === "PageUp" ? -jump :
        !commandMode && !editing && event.key === "ArrowRight" ? 1 : !commandMode && !editing && event.key === "ArrowLeft" ? -1 : 0;
      if (delta && filtered.length) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>(".search-row input")?.focus();
        const next = arc || (commandMode && Math.abs(delta) === 1) ? (selectedIndex + delta + filtered.length)%filtered.length : Math.min(filtered.length - 1, Math.max(0, selectedIndex + delta));
        if (next !== selectedIndex) void play(look.navigation).catch(() => {});
        setSelectedIndex(next);
      }
      if (event.key === "Enter" && !event.repeat) void executeCommand(activeCommand);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [landing, quick, arc, commandMode, query, filtered, selectedIndex, view, page.size, page.columns, settings]);

  useEffect(() => {
    if (view === "clipboard") void refreshClipboardHistory();
    if (view === "snippets") void refreshSnippets();
    if (view === "applications") {setApplicationQuery("");void refreshApplications();}
  }, [view]);

  const executeCommand = async (command?: Command) => {
    if (!command) return;
    setError("");
    try {
      void play(look.action).catch(() => {});
      await command.action({ openView: setView });
    } catch {
      setError("Não foi possível abrir este item.");
    }
  };

  const refreshClipboardHistory = async () => {
    setClipboardHistory(await window.aster.getClipboardHistory());
  };

  const copyClipboardEntry = async (text: string) => {
    await window.aster.copyToClipboard(text);
    await refreshClipboardHistory();
  };

  const refreshSnippets = async () => {
    setSnippets(await window.aster.getSnippets());
  };

  const saveSnippet = async () => {
    await window.aster.saveSnippet(snippetName, snippetContent);
    setSnippetName("");
    setSnippetContent("");
    setIsCreatingSnippet(false);
    await refreshSnippets();
  };

  const copySnippet = async (content: string) => {
    await window.aster.copySnippet(content);
  };

  const refreshApplications = async (refresh = false) => {
    setLoadingApps(true);
    try{setApplications(await window.aster.getApplications(refresh));}
    catch{setError("Não foi possível consultar os aplicativos.");}
    finally{setLoadingApps(false);}
  };

  const openApplication = async (id: string) => {
    try {await window.aster.openApplication(id);}catch{setError("Aplicativo indisponível. Atualize a lista.");}
  };

  const refreshSettings = async () => {
    const saved = await window.aster.getSettings();
    setSettings(saved);
    setFavoriteOrder(saved.appearance.favorites);
  };

  const [saveError, setSaveError] = useState(false);
  const updateAppearance = (update: Partial<AppearanceSettings>) => {
    const nextSettings = { ...settings, appearance: { ...settings.appearance, ...update } };
    setSettings(nextSettings);
    void window.aster.saveSettings(nextSettings).then(() => setSaveError(false), () => setSaveError(true));
  };

  const filteredApplications = applications.filter((application) => application.name.toLocaleLowerCase().includes(applicationQuery.trim().toLocaleLowerCase()));

  const togglePinned = () => {
    const nextPinned = !pinned;
    setPinned(nextPinned);
    void window.aster.setPinned(nextPinned);
  };

  const reducedMotion = useReducedMotion();
  const enabled = look.motion !== "off" && !reducedMotion;
  const colors = colorStyle(look);
  const metalOn = look.metal !== "off" && look.metalStrength > 0;
  const appearanceStyle = {
    "--icon-halo": (look.metalGlow / 100 * look.metalStrength / 100),
    "--icon-power": look.metalStrength / 100,
    ...colors,
    "--signal-power":look.signalPower/100,
    "--signal-tabs":look.signalTabs/100,
    "--edge":look.edgeColor || "var(--accent-base)",
    "--power":look.edgePower/100,
    "--tilt-strength": look.tiltStrength / 100,
    "--tilt-glare": look.tiltGlare / 200,
    "--card-light":look.cardColor || "var(--accent-base)",
    "--line-tint":look.edgeColor || "var(--app-border)",
    "--light-level":look.cardLight+"%",
    "--local-font": CSS.escape(look.family),
    "--card-opacity-number":look.cardOpacity/100,
    "--glass-light":look.glassLight+"%",
    "--card-alpha": look.cardOpacity + "%",
    "--opacity": look.opacity + "%",
    "--zoom-inset": (100 - look.zoom) / 2 + "%",
    "--tile-width": 128 * look.tileScale / 100 + "px",
    "--strength": look.strength / 100,
    "--period": look.speed + "s",
    "--image": image ? "url(" + image + ")" : "none"
  } as CSSProperties;
  return (
    <>
    <main data-signal={look.signal} data-signal-position={look.signalPosition} data-landing={landing} data-icon-metal={metalOn} data-depth={look.cardDepth} data-card-shadow={look.cardShadow} data-card-border={look.cardBorder}
      data-finish={look.finish} data-card={look.cardStyle} data-corners={look.corners} data-locked={look.locked} className="palette" style={appearanceStyle} data-border={look.border} data-shadow={look.shadow} data-fit={look.fit} data-theme={look.theme} data-font={look.font} data-texture={look.texture}
      data-motion={look.motion} data-density={look.density} data-size={look.size} data-weight={look.weight}>
      {(landing || look.signalScope==="all") && look.signal !== "off" && look.signalPower > 0 &&
        <SignalField speed={look.signalSpeed} animate={enabled && (landing || look.signalTabs>0)} mode={look.signal} accent={colors["--app-accent"]} />}
      {enabled && look.colorFlow > 0 && <iframe className="colorflow-background"
        title="Colorflow" aria-hidden="true" tabIndex={-1} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
        style={{opacity:look.colorFlow/100}} src="https://colorflow-embed.b-cdn.net/embed.html#e=TmfVC4Oo" />}
      {metalOn && <IconMetal value={look} enabled={enabled}/>}
      {!look.locked && <div className="window-grip" aria-hidden="true"/>}
      <div className="search-row">
        {view ? <button className="back-button" type="button" onClick={() => setView(null)}>‹ Voltar</button> : <>
          {landing?<span className="home-prefix">astercast<span>/</span></span>:<Search size={18} aria-hidden />}
          <input ref={searchBox} autoFocus role="combobox" aria-autocomplete="list" aria-haspopup="grid"
            aria-expanded={commandMode} aria-controls={commandMode ? "command-results" : undefined}
            aria-activedescendant={commandMode && activeCommand ? "command-" + activeIndex : undefined}
            aria-keyshortcuts="Control+K" value={fileMode?query.slice(1):query}
            onKeyDown={e=>{if(fileMode && !term && e.key==="Backspace")setQuery("");}} onChange={event => {
            const text = (fileMode?"/":"")+event.target.value;
            if (!text.trim()) setFavoriteOrder(look.favorites);
            setCopied("");
            setSelectedIndex(0);
            setQuick(false);
            setQuery(text);
            setError("");
          }}
            aria-label={fileMode?"Buscar arquivos locais":"Buscar aplicativos e comandos"} placeholder={fileMode?"Nome do arquivo…":commandMode ? "Buscar comandos e aplicativos…" : "O que você procura?"} />
          {quick && <button className="command-toggle" aria-label="Voltar ao início" onClick={()=>resetSearch()}><X size={15}/></button>}
          {!fileMode && !landing && <button className="command-toggle" type="button" aria-pressed={commandMode}
            aria-label={commandMode ? "Fechar pesquisa por comando" : "Pesquisa por comando"}
            title={commandMode ? "Voltar ao início (Esc)" : "Pesquisa por comando (Ctrl+K)"}
            onClick={() => resetSearch(!commandMode)}>
            {commandMode ? <X size={15}/> : <><ListFilter size={15}/>{look.hints && "Ctrl K"}</>}
          </button>}
          {fileMode && <select className="drive-scope" aria-label="Pesquisar em" value={drive} onChange={e=>{setDrive(e.target.value);searchBox.current?.focus();}}>
            <option value="">Pastas pessoais</option>
            {drives.map(root=><option key={root} value={root}>{root.slice(0,2)}</option>)}
          </select>}
          <button className="file-mode" aria-label="Arquivos locais" aria-pressed={fileMode} title={fileMode?"Voltar à busca geral":"Pesquisar arquivos locais"}
            onClick={()=>{setQuick(false);setBrowseCommands(false);setQuery(fileMode?"":"/"+query);setError("");searchBox.current?.focus();}}>
            <FolderSearch size={17}/>{landing?null:fileMode?"Voltar":"Arquivos"}
          </button>
          {landing && <button type="button" className="home-go" title="Todos os comandos · Ctrl + K" aria-label="Pesquisa por comando" onClick={()=>resetSearch(true)}><ArrowRight size={20}/></button>}
        </>}
        <ExpandableActionBar label="Controles da janela" stacked enabled={enabled}
          items={[
            { id: "sound", label: look.muted ? "Ativar som" : "Silenciar", ariaLabel: "Silenciar AsterCast",
              icon: <MuteIcon muted={look.muted} enabled={enabled}/>, pressed: look.muted },
            { id: "lock", label: look.locked ? "Liberar" : "Bloquear", ariaLabel: "Bloquear posição",
              icon: <LockIcon locked={look.locked} enabled={enabled}/>, pressed: look.locked },
            { id: "pin", label: pinned ? "Desafixar" : "Fixar", ariaLabel: "Fixar janela",
              icon: <PinIcon checked={pinned} enabled={enabled}/>, pressed: pinned }
          ]}
          onAction={({ id }) => {
            if (id === "sound") updateAppearance({ muted: !look.muted });
            if (id === "lock") updateAppearance({ locked: !look.locked });
            if (id === "pin") togglePinned();
          }}/>
        {look.hints && !landing && <kbd>Esc</kbd>}
      </div>
      {landing ? <Widgets key={opening} mode="home" open={setView} quick={()=>{setQuick(true);searchBox.current?.focus()}}/> :
        view==="notes" || view==="tasks" || view==="dashboard" ? <Widgets mode={view} open={setView}/> :
        view === "codex" || view === "gemini" ?
        <AssistantPanel key={view} provider={view} choose={setView} assistant={assistant} look={look}/> :
        view === "recent" ? <Recent look={look}/> : view === "links" ? <Library enabled={enabled}/> : view === "translate" ? <Translate/> :
        view === "profile" ? <ProfileEditor profile={profile} save={next => { setProfile(next); setView(null); }}/> :
        view === "settings" ? (
        <AppearancePanel local={local} setLocal={setLocal} apps={applications} sounds={sounds} setSounds={setSounds} setImage={setImage} play={play} value={look} update={updateAppearance} />
      ) : view === "applications" ? (
        <section className="results applications-results" aria-label="Aplicativos do Windows">
          <div className="panel-heading"><span>Aplicativos · {applications.length}</span><RefreshButton appearance={look} enabled={enabled} onRefresh={() => refreshApplications(true)} /></div>
          <input className="panel-search" value={applicationQuery} onKeyDown={e=>{if(e.key==="Enter" && filteredApplications.length)void openApplication(filteredApplications[0].id);}} onChange={(event) => setApplicationQuery(event.target.value)} placeholder="Pesquisar aplicativos..." autoFocus />
          <Progressive items={filteredApplications} key={applicationQuery}>{application => <button className="clipboard-entry" key={application.id} onClick={() => void openApplication(application.id)}>{application.icon?<img src={application.icon} width={28} height={28} alt=""/>:<AppWindow size={28}/>}<span><strong>{application.name}</strong></span></button>}</Progressive>
          {!filteredApplications.length && <p className="empty">{loadingApps?"Consultando aplicativos…":"Nenhum aplicativo encontrado."}</p>}
        </section>
      ) : view === "clipboard" ? (
        <section className="results clipboard-results" aria-label="Histórico da área de transferência">
          <div className="panel-heading"><span>Histórico da área de transferência</span><RefreshButton appearance={look} enabled={enabled} onRefresh={refreshClipboardHistory} /></div>
          <Progressive items={clipboardHistory}>{(entry, index) => <div className="saved-row" key={entry.id}>
            <CopyButton enabled={enabled} copy={() => copyClipboardEntry(entry.text)}>{entry.text}</CopyButton>
            <DeleteButton label={"item " + (index + 1)} enabled={enabled} remove={() => window.aster.deleteEntry(entry.id)}
              finish={() => setClipboardHistory(items => items.filter(item => item.id !== entry.id))} />
          </div>}</Progressive>
          {!clipboardHistory.length && <p className="empty">Ainda não há itens salvos.</p>}
        </section>
      ) : view === "snippets" ? (
        <section className="results snippets-results" aria-label="Snippets">
          <div className="panel-heading"><span>Snippets</span><button type="button" className="refresh-button" onClick={() => setIsCreatingSnippet(true)}>Novo</button></div>
          {isCreatingSnippet && <form className="snippet-form" onSubmit={(event) => { event.preventDefault(); void saveSnippet(); }}><input value={snippetName} onChange={(event) => setSnippetName(event.target.value)} placeholder="Nome do snippet" maxLength={120} autoFocus /><textarea value={snippetContent} onChange={(event) => setSnippetContent(event.target.value)} placeholder="Conteúdo para copiar" maxLength={10000} /><div><button className="refresh-button" type="button" onClick={() => setIsCreatingSnippet(false)}>Cancelar</button><button className="save-button" type="submit">Salvar</button></div></form>}
          {snippets.map(snippet => <div className="saved-row" key={snippet.id}>
            <CopyButton enabled={enabled} copy={() => copySnippet(snippet.content)}>
              <strong>{snippet.name}</strong><small>{snippet.content}</small>
            </CopyButton>
            <DeleteButton label={snippet.name} enabled={enabled} remove={() => window.aster.deleteSnippet(snippet.id)}
              finish={() => setSnippets(items => items.filter(item => item.id !== snippet.id))} />
          </div>)}
          {!snippets.length && !isCreatingSnippet && <p className="empty">Crie seu primeiro snippet.</p>}
        </section>
      ) : (
        <section key={opening} className="results launcher" aria-label="Aplicativos e comandos" data-layout={layout}>
          {results && <CommandSearch groups={results.groups} selected={activeIndex}
            look={look} enabled={enabled} loading={loadingApps} iconFor={commandIcon}
            select={(index, pointer) => {
              if (pointer) pointerSelection.current = index;
              setSelectedIndex(index);
            }} execute={executeCommand} toggle={toggleFavorite}/>}
          {arc && <ArcPicker look={look} items={filtered.map(item=>({id:item.id,label:shortTitles[item.id]??item.title,icon:item.icon}))}
            index={activeIndex} enabled={enabled}
            go={i=>{setSelectedIndex(i);void play(look.navigation).catch(()=>{});}}
            open={i=>void executeCommand(filtered[i])}>
            <BookmarkButton saved={look.favorites.includes(activeCommand.id)} enabled={enabled} name={activeCommand.title}
              toggle={() => toggleFavorite(activeCommand)}/>
          </ArcPicker>}
          {!arc && !results && <>
          {layout !== "list" && <Pager data={page} title={query ? "Resultados" : "Acesso rápido"} go={setSelectedIndex}/>}
          <div className="card-deck" style={{gridTemplateColumns: "repeat(" + page.columns + ", minmax(0,1fr))"}}>
          {!filtered.length && !query.trim() && <button className="customize" style={{gridColumn:"1/-1"}} onClick={()=>setView("settings")}>Ativar cards em Aparência → Cards</button>}
          {filtered.slice(page.start, page.start + page.size).map((command, offset) => {
            const index = page.start + offset;
            const Icon = fileMode ? FileText : mathMode ? Calculator : commandIcon(command);
            const saved = look.favorites.includes(command.id);
            return <TiltCard flat={layout === "list"} className="launch-row" key={command.id}><button className={`command ${index === selectedIndex ? "selected" : ""}`} key={command.id}
              onFocus={() => setSelectedIndex(index)} onClick={() => executeCommand(command)}>
              {look.icons && (command.icon.startsWith("data:image/")?<img width={18} height={18} src={command.icon} alt=""/>:<Icon size={18} aria-hidden />)}
              <TiltCardItem depth={16} title={fileMode ? command.subtitle : command.title}>{layout === "horizontal" ? shortTitles[command.id] ?? command.title : command.title}</TiltCardItem>
              {fileMode ? <small className="file-path">{command.subtitle}</small> :
                mathMode ? <small>{copied === query ? "Copiado" : "Enter · Copiar"}</small> :
                look.categories && <small>{command.category}</small>}
            </button>
            {!mathMode && !fileMode && <BookmarkButton saved={saved} enabled={enabled} name={command.title} toggle={() => {
              setSelectedIndex(index);
              toggleFavorite(command);
            }} />}</TiltCard>;
          })}
          </div>
          </>}
          {!results && !filtered.length && !!query.trim() && <div role="status" className="empty">
            {searching && look.indicator === "orb" && <Orb value={look} />}
            {fileMode ? term.length < 2 ? drive ? "Digite pelo menos dois caracteres para pesquisar em "+drive : "Área de Trabalho, Documentos e Downloads · Digite ao menos dois caracteres." :
              searching ? " Buscando arquivos…" : "Nenhum arquivo encontrado." :
              mathMode ? "Digite uma conta válida, como (12 + 8) × 3" : "Nenhum resultado encontrado."}
          </div>}
        </section>
      )}
      <footer>
        <button className="admin" title="Editar perfil" onClick={() => setView("profile")}>
          <Avatar profile={profile}/><span>{profile.name}<small>Administrador</small></span>
        </button>
        {!view && !query && !commandMode && look.footerOrb && !error && !saveError &&
          <div className="footer-orb" aria-hidden="true" style={{opacity:look.footerOrbOpacity/100,zoom:look.footerOrbSize/64}}>
            <Orb value={look} size={64}/>
          </div>}
        <BackToTop enabled={enabled} panel={view ?? "home"} reset={() => setSelectedIndex(0)} />
        {saveError ? <span role="alert">Falha ao salvar aparência</span> :
          error ? <span role="alert">{error}</span> :
          commandMode && !view ? <span role="status">{filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}
            {loadingApps ? "　 Carregando aplicativos…" : look.hints && !!filtered.length && "　 ↑ ↓ Navegar　 Enter · Abrir　 Ctrl+D · Favorito"}</span> :
          fileMode && !view ? <span>{searching?"Buscando… · ":""}Enter · Mostrar no Explorador</span> :
          look.hints && !landing && (view ? <span>Esc para voltar</span> : <span>↑ ↓ Navegar　 Enter · Abrir</span>)}
        <CloudMenu/>
        {view !== "settings" && <button className="customize settings-icon" title="Aparência" aria-label="Aparência" onClick={() => setView("settings")}>
          <SlidersHorizontal size={18} aria-hidden />
        </button>}
      </footer>
    </main>

    {look.border === "beam" && enabled && look.beamStrength > 0 &&
      <Suspense fallback={null}><div className="beam-layer" aria-hidden style={{filter:look.edgeColor?"url(#beam-tint)":undefined}}>
        {look.edgeColor && <svg width="0" height="0" style={{position:"absolute"}}><defs><filter id="beam-tint" colorInterpolationFilters="sRGB">
          <feColorMatrix type="luminanceToAlpha" result="brightness"/>
          <feComposite in="brightness" in2="SourceAlpha" operator="in" result="mask"/>
          <feFlood floodColor={look.edgeColor}/><feComposite in2="mask" operator="in"/>
        </filter></defs></svg>}
        <BorderBeam size={look.beamSize} colorVariant={look.edgeColor?"mono":look.beamColor}
          strength={look.beamStrength / 100} duration={look.speed} borderRadius={16}
          theme={look.beamTheme === "auto" ? (colors["--app-text"] === "#000000" ? "light" : "dark") : look.beamTheme}
          active={enabled} style={{ width: "100%", height: "100%" }}>
          <div className="beam-frame" />
        </BorderBeam>
      </div></Suspense>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
