import { useId, useState, type ReactNode } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { SPRING_LAYOUT } from "../ui/ease";
import "./expandable-action-bar.css";

export type BarAction = {
  id: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  badge?: number;
  ariaLabel?: string;
  pressed?: boolean;
  disabled?: boolean;
};

type Props = {
  items: BarAction[];
  onAction: (item: BarAction) => void;
  label?: string;
  enabled?: boolean;
  stacked?: boolean;
};

export function ExpandableActionBar({ items, onAction, label = "Ações", enabled = true, stacked = false }: Props) {
  const group = useId();
  const reduced = useReducedMotion();
  const animate = enabled && !reduced;
  const [hovered, setHovered] = useState("");
  const [focused, setFocused] = useState("");
  const active = hovered || focused;
  const expanded = !!active;
  const transition = animate ? SPRING_LAYOUT : { duration: 0 };

  return <LayoutGroup id={group}>
    <div className="expandable-bar" role="group" aria-label={label}
      data-expanded={expanded} data-stacked={stacked}
      onMouseLeave={() => setHovered("")}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused("");
      }}
      onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        setHovered("");
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled")];
        const current = buttons.indexOf(event.target as HTMLButtonElement);
        const delta = event.key === "ArrowLeft" ? -1 : 1;
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
          (current + delta + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}>
      {items.map(item => (
        <motion.button type="button" key={item.id} data-action={item.id}
          aria-label={item.ariaLabel ?? item.label} aria-pressed={item.pressed}
          aria-disabled={item.disabled || undefined}
          onMouseEnter={() => setHovered(item.id)}
          onMouseDown={event => event.preventDefault()}
          onFocus={() => { setHovered(""); setFocused(item.id); }}
          onClick={() => { if (!item.disabled) onAction(item); }}
          whileTap={animate && !item.disabled ? { scale: .96 } : undefined}
          transition={transition}>
          {active === item.id && <motion.span className="action-highlight" aria-hidden
            layoutId={animate ? "highlight" : undefined} transition={transition}/>}
          <motion.span className="action-icon" aria-hidden layout={animate ? "position" : false} transition={transition}>
            {item.icon}
            {item.badge !== undefined && <span className="action-badge">{item.badge}</span>}
          </motion.span>
          {expanded && <motion.span className="action-label" aria-hidden
            initial={animate ? { opacity: 0, y: 2 } : false} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: animate ? .16 : 0, delay: animate ? .045 : 0 }}>
            {item.label}{item.shortcut && <kbd>{item.shortcut}</kbd>}
          </motion.span>}
        </motion.button>
      ))}
    </div>
  </LayoutGroup>;
}
