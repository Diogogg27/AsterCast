import { isMetalFxSupported, MetalFx, useMetalBend } from "metal-fx";
import { useRef, type ReactNode } from "react";
import { colorsFor, foreground } from "../../core/colors";

export const metalAvailable = isMetalFxSupported();

type Props = { value: AppearanceSettings; enabled: boolean; circle?: boolean; children: ReactNode };

function Ring({ value, enabled, children, circle }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useMetalBend(ref);
  return <MetalFx className="metal-control" variant={circle ? "circle" : "button"}
    ref={circle && enabled && value.metalBend === "on" ? ref : undefined}
    preset={value.metal === "off" ? "silver" : value.metal}
    theme={foreground(colorsFor(value).surface) === "#ffffff" ? "dark" : "light"}
    strength={value.metalStrength / 100} glowGain={value.metalGlow / 50}
    disableGlow={!value.metalGlow} innerShadow={circle} paused={!enabled}>
    {children}
  </MetalFx>;
}

export function Metal(props: Props) {
  if (!metalAvailable || props.value.metal === "off" || !props.value.metalStrength) return <>{props.children}</>;
  return <Ring key={String(props.enabled) + props.value.metalBend} {...props} />;
}

export function IconMetal({value,enabled}: Pick<Props,"value"|"enabled">) {
  const light = foreground(colorsFor(value).surface) !== "#ffffff";
  const tones = value.metal === "gold" ? ["#b88a47","#ffe2a0"] :
    value.metal === "chromatic" ? ["#899fca","#d6bdef"] : ["#89919e","#dce4f1"];
  return <svg width="0" height="0" style={{position:"absolute"}} aria-hidden="true">
    <defs><linearGradient id="icon-metal" gradientUnits="userSpaceOnUse" x1="-8" y1="0" x2="32" y2="12" spreadMethod="repeat">
      {[tones[0],tones[1],light?"#293344":"#fff",tones[1],tones[0]].map((color,i)=>
        <stop key={i} offset={[0,.38,.5,.62,1][i]} stopColor={color}/>)}
      {enabled && <animateTransform attributeName="gradientTransform" type="translate" from="-20 -6" to="20 6" dur="4s" repeatCount="indefinite"/>}
    </linearGradient></defs>
  </svg>;
}
