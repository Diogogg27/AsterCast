import { Orb } from "./Orb";
"use client";

import {
  AnimatePresence,
  type AnimationPlaybackControls,
  animate,
  type HTMLMotionProps,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TextMorph } from "./TextMorph";
import { EASE_IN, EASE_IN_OUT, EASE_OUT, SPRING_PRESS } from "./ease";

export const refreshButtonMessages = {
  refresh: "Refresh",
  refreshing: "Refreshing",
  updated: "Updated",
};

export type RefreshButtonMessages = typeof refreshButtonMessages;

type Phase = "idle" | "refreshing" | "settling" | "updated";

export interface RefreshButtonProps
  extends Omit<HTMLMotionProps<"button">, "children" | "onChange"> {
  
  onRefresh?: () => unknown;
  
  labels?: Partial<RefreshButtonMessages>;
  
  enabled: boolean;
  appearance: AppearanceSettings;
}

const REFRESHING_MS = 1100;
const UPDATED_MS = 1600;

const EXIT = { duration: 0.14, ease: EASE_OUT } as const;
const FADE = { duration: 0.16, ease: EASE_OUT } as const;
const DRAW = { duration: 0.28, ease: EASE_OUT, delay: 0.06 } as const;
const WIND = { angle: -40, duration: 0.18 } as const;
const SPIN_UP = { duration: 0.5, ease: EASE_IN } as const;
const TURN_SECONDS = 0.6;
const SETTLE = { duration: 0.65, ease: EASE_OUT } as const;
const BREATHE = { duration: 1.1, ease: EASE_IN_OUT, repeat: Number.POSITIVE_INFINITY } as const;

export function RefreshButton({
  onRefresh,
  labels,
  enabled,
  appearance,
  className,
  onClick,
  ...rest
}: RefreshButtonProps) {
  const t = {refresh:"Atualizar", refreshing:"Atualizando", updated:"Atualizado", ...labels};
  const reduce = Boolean(useReducedMotion()) || !enabled;
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const rotate = useMotionValue(0);
  const spin = useRef<AnimationPlaybackControls | null>(null);

  useEffect(() => {
    if (phase === "refreshing" && !reduce) {
      let cancelled = false;
      const run = async () => {
        spin.current = animate(rotate, WIND.angle, { duration: WIND.duration, ease: EASE_OUT });
        await spin.current;
        if (cancelled) return;
        spin.current = animate(rotate, 360, SPIN_UP);
        await spin.current;
        if (cancelled) return;
        spin.current = animate(rotate, [360, 720], {
          duration: TURN_SECONDS,
          ease: "linear",
          repeat: Number.POSITIVE_INFINITY,
        });
      };
      void run();
      return () => {
        cancelled = true;
        spin.current?.stop();
      };
    }
    if (phase === "settling") {
      if (reduce) {
        setPhase("updated");
        return;
      }
      const target = Math.ceil((rotate.get() + 180) / 360) * 360;
      const controls = animate(rotate, target, SETTLE);
      controls.then(() => setPhase("updated"));
      return () => controls.stop();
    }
    if (phase === "updated") {

      const id = setTimeout(() => {
        rotate.set(0);
        setPhase("idle");
      }, UPDATED_MS);
      return () => clearTimeout(id);
    }
  }, [phase, reduce, rotate]);

  const refresh = async () => {
    setFailed(false);
    setPhase("refreshing");
    const started = Date.now();
    try {
      await onRefresh?.();
    } catch {
      setFailed(true);
      rotate.set(0);
      setPhase("idle");
      return;
    }
    const wait = Math.max(0, REFRESHING_MS - (Date.now() - started));
    setTimeout(() => setPhase("settling"), wait);
  };

  const instant = { duration: 0 };
  const showOrb = appearance.indicator === "orb" && phase === "refreshing";
  const working = phase === "refreshing" && !reduce;
  const label = phase === "idle" ? "refresh" : phase === "updated" ? "updated" : "refreshing";

  return (
    <motion.button
      type="button"
      aria-busy={phase === "refreshing" || phase === "settling" || undefined}
      whileTap={reduce || phase !== "idle" ? undefined : { scale: 0.95 }}
      transition={SPRING_PRESS}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || phase !== "idle") return;

        void refresh();
      }}
      className={"refresh-button sync " + phase + " " + (className ?? "")}
      aria-live="polite"
      {...rest}
    >
      {showOrb ? <span className="orb-icon"><Orb value={appearance} /></span> : <span className="relative inline-flex size-4 shrink-0">
        <AnimatePresence initial={false}>
          {phase === "updated" ? (
            <motion.svg
              key="updated"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-4"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT }}
              transition={reduce ? FADE : { scale: SPRING_PRESS, opacity: FADE }}
            >
              <motion.path
                d="M4.5 12.5l5 5L19.5 7"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={reduce ? instant : DRAW}
              />
            </motion.svg>
          ) : (
            <motion.svg
              key="arrows"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-4"
              style={{ rotate }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT }}
              transition={reduce ? FADE : { scale: SPRING_PRESS, opacity: FADE }}
            >
              <motion.path
                d="M21 12a9 9 0 1 1-2.64-6.36L21 8"
                initial={false}
                animate={working ? { pathLength: [0.9, 0.3, 0.9] } : { pathLength: 1 }}
                transition={working ? { ...BREATHE, delay: WIND.duration } : { duration: 0.3, ease: EASE_OUT }}
              />
              
              <motion.path
                d="M21 3v5h-5"
                style={{ transformBox: "fill-box", originX: 1, originY: 1 }}
                initial={false}
                animate={working ? { opacity: 0, scale: 0.4 } : { opacity: 1, scale: 1 }}
                transition={
                  working
                    ? { duration: 0.14, ease: EASE_IN, delay: WIND.duration }
                    : { scale: { ...SPRING_PRESS, delay: 0.3 }, opacity: { ...FADE, delay: 0.3 } }
                }
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </span>}
      <span className="px-1.5">
        {failed ? "Tentar novamente" : reduce ? t[label] : <TextMorph>{t[label]}</TextMorph>}
      </span>
    </motion.button>
  );
}
