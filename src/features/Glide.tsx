import {useLayoutEffect,useRef,type ReactNode} from "react";
import "./glide.css";

const ease = "cubic-bezier(0.22, 0.68, 0.28, 1)";

export function slide(panel: Element | null, step:number, vertical=false) {
  if (!panel || !step) return;
  const mode=panel.closest("main")?.dataset.motion;
  if(mode==="off" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const strong=mode==="expressive";
  const distance=Math.sign(step)*(strong ? 14 : 5);
  panel.getAnimations().filter(a=>a.id==="glide").forEach(a=>a.cancel());
  panel.animate([
    {translate:vertical?"0 "+distance+"px":distance+"px 0",opacity:strong ? .65 : .82},
    {translate:"0 0",opacity:1}
  ],{id:"glide",duration:strong ? 360 : 290,easing:ease});
}

export function GlideNav({children,direction}:{children:ReactNode;direction?:{current:number}}) {
  const ref=useRef<HTMLElement>(null);
  const last=useRef(-1);
  useLayoutEffect(()=>{
    const nav=ref.current!;
    const active=nav.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(!active)return;
    const index=Array.from(nav.children).indexOf(active);
    if(last.current>=0 && last.current!==index){
      slide(nav.parentElement?.querySelector(".widget-body,.controls")??null,direction?.current || index-last.current);
    }
    if(direction)direction.current=0;
    last.current=index;
    function place(target:HTMLElement){
      nav.style.setProperty("--gx",target.offsetLeft+"px");
      nav.style.setProperty("--gy",target.offsetTop+"px");
      nav.style.setProperty("--gw",target.offsetWidth+"px");
      nav.style.setProperty("--gh",target.offsetHeight+"px");
    }
    const sync=()=>place(nav.querySelector<HTMLElement>("button:hover") ?? active);
    sync();
    const observer=new ResizeObserver(sync);
    for(const item of nav.children)observer.observe(item);
    const hover=(e:PointerEvent)=>{
      const item=(e.target as Element).closest("button");
      if(item)place(item);
    };
    const reset=()=>place(active);
    nav.addEventListener("pointerover",hover);
    nav.addEventListener("pointerleave",reset);
    return ()=>{
      observer.disconnect();
      nav.removeEventListener("pointerover",hover);
      nav.removeEventListener("pointerleave",reset);
    };
  });
  return <nav ref={ref} className="glide-nav">{children}</nav>;
}
