import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Pin, Trash2, X } from "lucide-react";
import "./interactions.css";

type MotionProps = { enabled: boolean };
type ToggleProps = MotionProps & { checked: boolean; toggle: () => void };

export function PinIcon({ checked, enabled }: MotionProps & { checked: boolean }) {
  const reduced = useReducedMotion();
  const previous = useRef(checked);
  const animate = previous.current !== checked && enabled && !reduced;
  useEffect(() => { previous.current = checked; }, [checked]);
  return <>
    <motion.span key={String(checked)} className="pin-head"
      animate={animate ? { y: checked ? [0,-7,1,-1,0] : [0,-6,0], rotate: checked ? [0,-22,0,0,0] : [0,18,0] } : {}}
      transition={{ duration: checked ? .46 : .24, ease: "easeOut" }}>
      <Pin size={16} fill={checked ? "currentColor" : "none"} />
    </motion.span>
    {animate && checked && <motion.span className="pin-ring" initial={{ scale: .4, opacity: .9 }}
      animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: .4, delay: .16 }} />}
  </>;
}

export function TaskCheck({ checked, toggle, enabled, label }: ToggleProps & { label: string }) {
  const reduced = useReducedMotion();
  const instant = reduced || !enabled;
  return <label className="task-check">{label}
    <span>
      <input type="checkbox" checked={checked} onChange={toggle} />
      <motion.svg width="20" height="20" viewBox="0 0 24 24" aria-hidden initial={false}
        animate={{ scale: checked ? 1 : .9 }} transition={instant ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 14 }}>
        <circle cx="12" cy="12" r="10" stroke="currentColor" fill={checked ? "currentColor" : "none"} />
        <motion.path d="M6 12.5l4 4L18 8" stroke="var(--app-surface)" strokeWidth="2" fill="none"
          initial={false} animate={{ pathLength: checked ? 1 : 0 }} transition={{ duration: instant ? 0 : .22 }} />
      </motion.svg>
    </span>
  </label>;
}

type Status = "idle" | "syncing" | "success" | "error";

function StatusIcon({ status, enabled }: MotionProps & { status: Status }) {
  const reduced = useReducedMotion();
  const spinning = status === "syncing" && enabled && !reduced;
  return <motion.svg key={status} className={"status " + status} width="18" height="18" viewBox="0 0 24 24"
    stroke="currentColor" fill="none" strokeLinecap="round" aria-hidden
    animate={{ rotate: spinning ? 360 : 0 }} transition={spinning ? { repeat: Infinity, duration: .86, ease: "linear" } : { duration: 0 }}>
    <circle cx="12" cy="12" r="10" opacity=".28" />
    <motion.circle cx="12" cy="12" r="10" initial={false}
      animate={{ pathLength: spinning ? [.16,.62,.16] : status === "idle" ? .75 : status === "syncing" ? .4 : 1 }}
      transition={spinning ? { duration: 1.4, repeat: Infinity } : { duration: 0 }} />
    {(status === "success" || status === "error") && <motion.path d={status === "success" ? "M7 12l3 3 7-7" : "M9 9l6 6M15 9l-6 6"}
      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: enabled && !reduced ? .24 : 0 }} />}
  </motion.svg>;
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type DeleteProps = MotionProps & { remove: () => Promise<void>; finish: () => void; label: string };

export function DeleteButton({ remove, finish, label, enabled }: DeleteProps) {
  const [phase, setPhase] = useState<Status | "confirm">("idle");
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const focus = useRef(false);
  useEffect(() => {
    if (focus.current) {
      (root.current?.querySelector("button") ?? root.current)?.focus();
      focus.current = false;
    }
  }, [phase]);
  function change(next: typeof phase) {
    focus.current = true;
    setPhase(next);
  }
  async function confirm() {
    change("syncing");
    try {
      await Promise.all([remove(), delay(450)]);
    } catch { change("error"); return; }
    setPhase("success");
    await delay(800);
    finish();
  }
  return <motion.div className="delete-pill" ref={root} tabIndex={-1}
    initial={false} animate={{ width: phase === "confirm" ? 80 : phase === "success" ? 104 : 36 }}
    transition={reduced || !enabled ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 30 }}
    onBlur={event => {
      if (phase === "confirm" && !event.currentTarget.contains(event.relatedTarget)) setPhase("idle");
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && phase === "confirm") { event.stopPropagation(); change("idle"); }
    }}>
    {phase === "confirm" ? <>
      <button aria-label="Cancelar" onClick={() => change("idle")}><X size={16} /></button>
      <button className="danger" aria-label={"Confirmar exclusão de " + label} onClick={confirm}><Check size={16} /></button>
    </> : phase === "syncing" || phase === "success" ?
      <span role="status" aria-label={phase === "success" ? "Apagado" : "Apagando"}>
        <StatusIcon status={phase} enabled={enabled} />{phase === "success" && "Apagado"}
      </span> :
      <button title={phase === "error" ? "Falha ao apagar. Tentar novamente" : "Apagar"}
        aria-label={"Apagar " + label} onClick={() => change("confirm")}>
        {phase === "error" ? <StatusIcon status="error" enabled={enabled} /> : <Trash2 size={16} />}
      </button>}
  </motion.div>;
}
