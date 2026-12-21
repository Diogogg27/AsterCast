import { ArrowUp, Copy, Download, Check } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { TextMorph } from "./TextMorph";
import { EASE_IN, EASE_OUT } from "./ease";

const RIBBON = "M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v15.5L12 16.5l-6.5 4V5A1.5 1.5 0 0 1 7 3.5z";
const CHECK = "M9 9.75l2.1 2.1L15 8";
const DROP = { type: "spring", stiffness: 520, damping: 26, mass: 0.7 } as const;
const LIFT = { duration: 0.2, ease: EASE_IN } as const;
const DRAW = { duration: 0.22, ease: EASE_OUT, delay: 0.16 } as const;
const UNDRAW = { duration: 0.1, ease: EASE_OUT } as const;

type MotionProps = { enabled: boolean };
export function BookmarkButton({ saved, toggle, name, enabled }: MotionProps & { saved: boolean; toggle: () => void; name: string }) {
  const reduce = useReducedMotion() || !enabled;
  const instant = { duration: 0 };
  return <button className="bookmark" onClick={toggle} aria-pressed={saved}
    aria-label={"Favorito · " + name} title={saved ? "Remover dos favoritos" : "Adicionar aos favoritos"}>
    
        <svg viewBox="0 0 24 24"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        width="16" height="16"
      >
        <path d={RIBBON} stroke="currentColor" strokeWidth={2} />
        <motion.g
          initial={false}
          animate={{ y: saved ? 0 : -24 }}
          transition={reduce ? instant : saved ? DROP : LIFT}
        >
          <path d={RIBBON} fill="currentColor" stroke="currentColor" strokeWidth={2} />
          <motion.path
            d={CHECK}
            stroke="var(--app-surface)"
            strokeWidth={2}
            initial={false}
            animate={{ pathLength: saved ? 1 : 0 }}
            transition={reduce ? instant : saved ? DRAW : UNDRAW}
          />
        </motion.g>
      </svg>
  </button>;
}

export function CopyButton({ children, copy, enabled }: MotionProps & { children: ReactNode; copy: () => Promise<void> }) {
  const reduce = useReducedMotion() || !enabled;
  const [label, setLabel] = useState("Copiar");
  useEffect(() => {
    if (label === "Copiar") return;
    const timer = setTimeout(() => setLabel("Copiar"), 1500);
    return () => clearTimeout(timer);
  }, [label]);
  const done = label === "Copiado";
  return <button className="clipboard-entry" onClick={() => void copy().then(() => setLabel("Copiado"), () => setLabel("Tentar novamente"))}>
    <span>{children}</span>
    <div className={done ? "copy-label done" : "copy-label"} aria-live="polite">
      <motion.div key={label} initial={reduce ? false : { scale: .5 }} animate={{ scale: 1 }}>
        {done ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <motion.path d="M4.5 12.5l5 5L19.5 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : .28 }} />
        </svg> : <Copy size={16} />}
      </motion.div>
      {reduce ? label : <TextMorph>{label}</TextMorph>}
    </div>
  </button>;
}

export function DownloadButton({ value, enabled }: MotionProps & { value: AppearanceSettings }) {
  const [phase, setPhase] = useState("idle");
  const done = phase === "done";
  const busy = phase === "busy";
  async function download() {
    setPhase("busy");
    try {
      const saved = await window.aster.exportAppearance(value);
      setPhase(saved ? "done" : "idle");
      if (saved) setTimeout(() => setPhase("idle"), 1300);
    } catch { setPhase("error"); }
  }
  return <motion.button className="download-theme" disabled={busy || done} onClick={download}
    initial={false} animate={{ width: done ? 40 : 192 }} transition={{ duration: enabled ? .25 : 0 }}
    aria-label={done ? "Tema salvo" : "Baixar tema"} aria-busy={busy}>
    {done ? <Check size={16} /> : <><motion.div animate={{ y: busy && enabled ? [-3,3,-3] : 0 }}
      transition={{ duration: .9, repeat: busy && enabled ? Infinity : 0 }}><Download size={16} /></motion.div>
      {busy ? "Salvando…" : phase === "error" ? "Tentar novamente" : "Baixar tema"}</>}
  </motion.button>;
}

export function BackToTop({ enabled, panel, reset }: MotionProps & { panel: string; reset: () => void }) {
  const [progress, setProgress] = useState(0);
  const reduce = useReducedMotion() || !enabled;
  useEffect(() => {
    const list = document.querySelector<HTMLElement>(".results");
    if (!list) return;
    const track = () => setProgress(list.scrollTop / Math.max(1, list.scrollHeight - list.clientHeight));
    const observer = new MutationObserver(track);
    observer.observe(list, { childList: true, subtree: true });
    track();
    list.addEventListener("scroll", track);
    return () => { list.removeEventListener("scroll", track); observer.disconnect(); };
  }, [panel]);
  return <AnimatePresence>{progress > 0 && <motion.button className="back-top" title="Voltar ao topo" aria-label="Voltar ao topo"
    initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
    onClick={() => {
      reset();
      document.querySelector(".results")?.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
      document.querySelector<HTMLElement>(".search-row input, .back-button")?.focus();
    }}>
    <svg width="32" height="32" aria-hidden><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" pathLength="1" strokeDasharray={progress + " 1"} /></svg>
    <ArrowUp size={16} />
  </motion.button>}</AnimatePresence>;
}
