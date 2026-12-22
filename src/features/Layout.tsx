import {slide} from "./Glide";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Cloud, ExternalLink, Folder, HardDrive } from "lucide-react";
import { choices } from "../../electron/appearance";

export function paging(look: AppearanceSettings, layout: AppearanceSettings["homeLayout"], index: number, total: number) {
  const columns = layout === "horizontal" ? Number(choices.rowCount[look.rowCount]) : layout === "arc" || layout === "vertical" || layout === "list" ? 1 : Number(choices.cardWidth[look.cardWidth]);
  const size = layout === "list" ? Math.max(1,total) : layout === "vertical" ? 4 : columns * (layout === "grid" ? 3 : 1);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages - 1, Math.floor(index / size));
  return { columns, size, page, pages, start: page * size };
}

export function Pager({ data, go, title }: { data: ReturnType<typeof paging>; go: (index: number) => void; title: string }) {
  const controls = useRef<HTMLDivElement>(null);
  const gesture = useRef({ last: 0, distance: 0, direction: 0, fired: false });
  const previous = useRef(data.page);

  useLayoutEffect(() => {
    const panel = controls.current?.parentElement;
    if (!panel) return;
    const step = data.page - previous.current;
    previous.current = data.page;
    slide(panel.querySelector(".card-deck"),step,panel.dataset.layout==="vertical");

    function wheel(event: WheelEvent) {
      if (event.target instanceof Element && event.target.closest(".widgets,.recent-detail")) return;
      if (event.ctrlKey || event.metaKey || data.pages < 2) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const direction = Math.sign(delta);
      const state = gesture.current;
      const gap = event.timeStamp - state.last;
      if (gap > 140 || direction !== state.direction || (gap > 60 && Math.abs(delta) >= 80)) {
        state.distance = 0;
        state.fired = false;
      }
      state.last = event.timeStamp;
      state.direction = direction;
      if (state.fired) return;
      state.distance += event.deltaMode === 0 ? Math.abs(delta) : 36;
      if (state.distance < 36) return;
      state.fired = true;
      const next = data.page + direction;
      if (next >= 0 && next < data.pages) go(next * data.size);
    }
    panel.addEventListener("wheel", wheel, { passive: false });
    return () => panel.removeEventListener("wheel", wheel);
  }, [data.page, data.pages, data.size, go]);

  return <div ref={controls} className="page-controls">
    <span>{title}</span>
    <button aria-label="Página anterior" disabled={!data.page} onClick={() => go(data.start - data.size)}><ChevronLeft size={16}/></button>
    <small aria-live="polite">{data.page + 1} / {data.pages}</small>
    <button aria-label="Próxima página" disabled={data.page + 1 >= data.pages} onClick={() => go(data.start + data.size)}><ChevronRight size={16}/></button>
  </div>;
}

export function CloudMenu() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        setOpen(false);
        root.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  async function launch(provider: "google" | "microsoft" | "local") {
    try { await window.aster.openCloud(provider); setOpen(false); }
    catch { setError(true); }
  }
  return <div className="cloud-menu" ref={root}>
    <button className="customize" aria-label="Nuvem" aria-expanded={open} title="Nuvem"
      onClick={() => {setOpen(!open); setError(false);}}><Cloud size={20}/></button>
    {open && <section aria-label="Serviços de nuvem">
      <button onClick={() => launch("google")}><HardDrive size={16}/>Google Drive<ExternalLink size={14}/></button>
      <button onClick={() => launch("microsoft")}><Cloud size={16}/>OneDrive<ExternalLink size={14}/></button>
      <button onClick={() => launch("local")}><Folder size={16}/>OneDrive local</button>
      {error && <small role="alert">Não foi possível abrir o destino.</small>}
    </section>}
  </div>;
}
