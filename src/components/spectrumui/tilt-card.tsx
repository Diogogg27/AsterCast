import type { CSSProperties, HTMLAttributes, PointerEvent } from "react";
import "./tilt-card.css";

// Write only to the hovered card. The launcher and the other cards never rerender on pointer movement.
function track(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  if (event.pointerType === "touch" || !card.closest('[data-depth="tilt"]:not([data-motion="off"])') ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = card.getBoundingClientRect();
  const unit = (value: number) => Math.max(0, Math.min(1, value));
  const x = unit((event.clientX - rect.left) / rect.width);
  const y = unit((event.clientY - rect.top) / rect.height);
  // Cap the displacement at the edges of wide or very short tiles.
  const angle = Math.min(10, 2100 / rect.width, rect.height / 6);
  card.style.setProperty("--pitch", ((2 * y - 1) * angle).toFixed(2) + "deg");
  card.style.setProperty("--yaw", ((1 - 2 * x) * angle).toFixed(2) + "deg");
  card.style.setProperty("--shine-x", (100 - x * 100).toFixed(1) + "%");
  card.style.setProperty("--shine-y", (100 - y * 100).toFixed(1) + "%");
  card.dataset.tracking = "true";
}

function reset(event: PointerEvent<HTMLElement>) {
  delete event.currentTarget.dataset.tracking;
}

type CardProps = HTMLAttributes<HTMLElement> & { as?: "div" | "button"; flat?: boolean };

export function TiltCard({ as: Tag = "div", flat = false, className = "", ...props }: CardProps) {
  if (flat) return <Tag className={className} {...props}/>;
  return <Tag {...props} className={("tilt-card " + className).trim()}
    onPointerEnter={track} onPointerMove={track} onPointerLeave={reset} onPointerCancel={reset}/>;
}

export function TiltCardItem({ depth, style, className = "", ...props }: HTMLAttributes<HTMLSpanElement> & {depth: number}) {
  return <span {...props} className={("tilt-layer " + className).trim()}
    style={{ ...style, "--depth": depth + "px" } as CSSProperties}/>;
}
