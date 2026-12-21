import { ThinkingOrb } from "thinking-orbs";
import { useReducedMotion } from "motion/react";
import type { Appearance } from "../../../electron/appearance";
import { colorsFor, foreground } from "../../core/colors";

export function Orb({ value, size = 20 }: { value: Appearance; size?: 20 | 64 }) {
  const reduced = useReducedMotion();
  const dark = foreground(colorsFor(value).surface) === "#ffffff";
  return <ThinkingOrb aria-hidden state={value.orb} size={size} speed={value.orbSpeed / 100}
    theme={dark ? "dark" : "light"} paused={value.motion === "off" || Boolean(reduced)} />;
}
