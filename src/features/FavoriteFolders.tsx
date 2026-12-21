import { useEffect, useRef, useState } from "react";
import { ChevronDown, Folder, Folders, Check, X } from "lucide-react";
import { normalize } from "../core/commandSearch";
import type { FavoriteFolder } from "../core/favorites";

type Props = {
  options: FavoriteFolder[];
  selected?: FavoriteFolder;
  choose: (id: string) => void;
};

export function FavoriteFolders({options, selected, choose}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function select(id: string) {
    choose(id);
    close();
  }
  const term = normalize(query);
  function rank(folder: FavoriteFolder) {
    const name = normalize(folder.name);
    return name === term ? 0 : name.startsWith(term) ? 1 : name.includes(term) ? 2 : 3;
  }
  const matches = term ? options.filter(folder => normalize(folder.path).includes(term))
    .sort((a,b) => rank(a) - rank(b)) : options;
  return <div className="folder-filter" ref={root}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(".folder-popup input,.folder-popup button")];
        const index = controls.indexOf(event.target as HTMLElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        controls[(index + step + controls.length) % controls.length]?.focus();
      }
    }}>
    <button ref={trigger} className="folder-trigger" aria-expanded={open} aria-label="Filtrar por pasta"
      title={selected?.path ?? "Todas as pastas"} disabled={!options.length}
      onClick={() => { setQuery(""); setOpen(!open); }}>
      <Folders size={15}/><span>{selected?.name ?? "Todas as pastas"}</span><ChevronDown size={14}/>
    </button>
    {selected && <button aria-label="Limpar filtro de pasta" onClick={() => select("")}><X size={14}/></button>}
    {open && <div className="folder-popup">
      <input autoFocus placeholder="Buscar pasta…" aria-label="Buscar pasta" value={query}
        onChange={event => { setQuery(event.target.value); root.current?.querySelector(".folder-options")?.scrollTo(0,0); }}
        onKeyDown={event => {
          if (event.key === "Enter" && matches.length) select(term ? matches[0].id : "");
        }}/>
      <div className="folder-options">
        {!term && <button aria-pressed={!selected} onClick={() => select("")}><Folders size={15}/>Todas as pastas</button>}
        {matches.map(folder => <button key={folder.id} title={folder.path}
          aria-pressed={folder.id === selected?.id} onClick={() => select(folder.id)}>
          {folder.id === selected?.id ? <Check size={15}/> : <Folder size={15}/>}
          <span>{folder.name}<small>{folder.parent}</small></span>
          <small>{folder.count}</small>
        </button>)}
        {!matches.length && <p role="status">Nenhuma pasta encontrada.</p>}
      </div>
    </div>}
  </div>;
}
