// Adapted from the supplied beui.dev/components/motion/arc-picker.
import {motion,useMotionValue,useSpring,useTransform,type MotionValue} from "motion/react";
import {useRef,useLayoutEffect,useEffect,type ReactNode} from "react";
import {clsx} from "clsx";
import {twMerge} from "tailwind-merge";
import {ChevronLeft,ChevronRight} from "lucide-react";
import "./arc.css";

type ArcPickerSide="top"|"bottom"|"left"|"right";
const BRACKET_GAP=4, BRACKET_EXPANSION=6;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const mod=(n:number,size:number)=>((n%size)+size)%size;
const gap=(n:number,size:number)=>mod(n+size/2,size)-size/2;
const spring={stiffness:360,damping:32,mass:.6};
type Item={id:string;label:string;icon:string};

function ArcSelectionFrame({
  width,
  expansion,
  side,
  verticalAnchor,
  visible,
}: {
  width: MotionValue<number>;
  expansion: MotionValue<number>;
  side: ArcPickerSide;
  verticalAnchor: number | string;
  visible: boolean;
}) {
  const horizontal = side === "top" || side === "bottom";
  const leading = useTransform<number, string>(
    [width, expansion],
    ([size = 0, amount = 0]) => {
      const extent = horizontal ? size / 2 : side === "left" ? size : 0;
      const gap = BRACKET_GAP + clamp(amount, 0, 1) * BRACKET_EXPANSION;
      return `translate3d(${-extent - gap}px, -50%, 0) scaleY(${1 - clamp(amount, 0, 1) * 0.08})`;
    },
  );
  const trailing = useTransform<number, string>(
    [width, expansion],
    ([size = 0, amount = 0]) => {
      const extent = horizontal ? size / 2 : side === "right" ? size : 0;
      const gap = BRACKET_GAP + clamp(amount, 0, 1) * BRACKET_EXPANSION;
      return `translate3d(${extent + gap}px, -50%, 0) scaleY(${1 - clamp(amount, 0, 1) * 0.08})`;
    },
  );
  const opacity = useTransform(width, (size) => (size > 0 ? 1 : 0));

  return (
    <div
      aria-hidden="true"
      data-slot="arc-picker-selection-frame"
      className="pointer-events-none absolute h-0 w-0 text-2xl font-light text-primary"
      style={{
        top: horizontal ? (side === "top" ? 36 : "calc(100% - 36px)") : "50%",
        left: horizontal ? "50%" : verticalAnchor,
        visibility: visible ? undefined : "hidden",
      }}
    >
      <motion.span
        data-slot="arc-picker-bracket"
        data-edge="leading"
        className="absolute right-0"
        style={{ transform: leading, opacity }}
      >
        [
      </motion.span>
      <motion.span
        data-slot="arc-picker-bracket"
        data-edge="trailing"
        className="absolute left-0"
        style={{ transform: trailing, opacity }}
      >
        ]
      </motion.span>
    </div>
  );
}


function ArcItem({look,item,index,count,selected,position,open}:{
  look:AppearanceSettings;item:Item;index:number;count:number;selected:boolean;position:MotionValue<number>;open:()=>void;
}){
  const offset=useTransform(position,at=>gap(index-at,count));
  const transform=useTransform(offset,n=>{
    const radius=2*look.arcSpacing**2/(.42*Math.max(.001,look.arcCurve));
    const angle=clamp(n*look.arcSpacing/radius,-1.5,1.5);
    return `translate3d(${radius*Math.sin(angle)}px,${radius*(1-Math.cos(angle))}px,0) translate(-50%,-50%) rotate(${angle}rad)`;
  });
  const opacity=useTransform(offset,n=>clamp(1-Math.abs(n)*look.arcFade/200,0,1)*clamp(2.82-Math.abs(n),0,1));
  const pointerEvents=useTransform(offset,n=>Math.abs(n)<2.55?"auto":"none");
  return <motion.button type="button" className={twMerge(clsx("arc-item",selected&&"arc-current"))}
    data-selected={selected} aria-current={selected} tabIndex={selected?0:-1}
    style={{transform,opacity,pointerEvents,fontSize:look.arcSize,maxWidth:look.arcSpacing-22}} onClick={open} title={item.label}>
    {item.icon.startsWith("data:image/")&&<img src={item.icon} width={17} height={17} alt="" draggable={false}/>}
    <span>{item.label}</span>
  </motion.button>;
}

export function ArcPicker({look,items,index,enabled,go,open,children}:{
  look:AppearanceSettings;items:Item[];index:number;enabled:boolean;go:(i:number)=>void;open:(i:number)=>void;children:ReactNode;
}){
  const root=useRef<HTMLDivElement>(null);
  const count=items.length;
  const target=useMotionValue(index);
  const position=useSpring(target,spring);
  const width=useSpring(0,spring);
  const expansion=useSpring(0,{stiffness:700,damping:50,mass:.5});
  const drag=useRef<{x:number;at:number;last:number;time:number;speed:number;moved:boolean}|null>(null);
  const block=useRef(false);
  const latest=useRef({go,index,count});
  useLayoutEffect(()=>{
    latest.current={go,index,count};
    const current=root.current?.querySelector<HTMLElement>(".arc-current");
    if(!current)return;
    const measure=()=>{if(!enabled||!width.get())width.jump(current.offsetWidth);else width.set(current.offsetWidth);};
    measure();
    const observer=new ResizeObserver(measure);observer.observe(current);
    if(!drag.current?.moved){
      const next=target.get()+gap(index-target.get(),count);
      target.set(next);
      if(!enabled)position.jump(next);
    }
    return ()=>observer.disconnect();
  },[index,count,enabled,go,target,position,width,look]);
  useEffect(()=>{
    const element=root.current!;
    let amount=0,last=0,settle:ReturnType<typeof setTimeout>;
    function wheel(e:WheelEvent){
      if(e.ctrlKey||e.metaKey||latest.current.count<2)return;
      const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
      if(!delta)return;
      e.preventDefault();
      if(e.timeStamp-last>140||delta*amount<0)amount=0;
      last=e.timeStamp;
      amount+=e.deltaMode?Math.sign(delta)*90:delta;
      if(Math.abs(amount)<65)return;
      const state=latest.current;
      state.index=mod(state.index+Math.sign(amount),state.count);
      state.go(state.index);amount=0;
      if(enabled)expansion.set(1);
      clearTimeout(settle);settle=setTimeout(()=>expansion.set(0),120);
    }
    element.addEventListener("wheel",wheel,{passive:false});
    return ()=>{element.removeEventListener("wheel",wheel);clearTimeout(settle);expansion.jump(0);};
  },[enabled,expansion]);
  function end(time:number,cancel=false){
    const d=drag.current;drag.current=null;
    if(!d?.moved)return;
    block.current=true;
    const coast=enabled&&!cancel&&time-d.time<90?clamp(d.speed*.18,-2,2):0;
    const next=Math.round(target.get()+coast);
    target.set(next);if(!enabled)position.jump(next);
    expansion.set(0);go(mod(next,count));
  }
  return <div className="arc-row">
    <button className="arc-step" aria-label="Anterior" disabled={count<2} onClick={()=>go(mod(index-1,count))}><ChevronLeft size={16}/></button>
    <div className="arc-track" ref={root} role="group" aria-label="Acesso rápido"
      onPointerDown={e=>{
        if(e.button!==0)return;
        block.current=false;
        drag.current={x:e.clientX,at:target.get(),last:e.clientX,time:e.timeStamp,speed:0,moved:false};
      }}
      onPointerMove={e=>{
        const d=drag.current;
        if(!d||!e.buttons||count<2)return;
        if(!d.moved&&Math.abs(e.clientX-d.x)<5)return;
        if(!d.moved){e.currentTarget.setPointerCapture(e.pointerId);d.moved=true;if(enabled)expansion.set(1);}
        d.speed=(d.last-e.clientX)*1000/look.arcSpacing/Math.max(8,e.timeStamp-d.time);
        d.time=e.timeStamp;d.last=e.clientX;
        const next=d.at+(d.x-e.clientX)/look.arcSpacing;
        target.set(next);position.jump(next);
        const i=mod(Math.round(next),count);if(i!==index)go(i);
      }}
      onPointerUp={e=>end(e.timeStamp)} onPointerCancel={e=>end(e.timeStamp,true)}
      onLostPointerCapture={e=>end(e.timeStamp,true)}
      onClickCapture={e=>{if(block.current&&e.detail){e.stopPropagation();block.current=false;}}}>
      {items.map((item,i)=><ArcItem look={look} key={item.id+":"+count+":"+look.arcSpacing+":"+look.arcCurve+":"+look.arcFade} item={item} count={count} index={i} position={position} selected={index===i} open={()=>open(i)}/>)}
      <ArcSelectionFrame side="top" verticalAnchor="50%" width={width} expansion={expansion} visible/>
    </div>
    <button className="arc-step" aria-label="Próximo" disabled={count<2} onClick={()=>go(mod(index+1,count))}><ChevronRight size={16}/></button>
    {children}
  </div>;
}
