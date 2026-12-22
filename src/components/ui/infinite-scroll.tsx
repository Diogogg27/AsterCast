import {useEffect,useRef,useState,type ReactNode} from "react";
import {Loader2} from "lucide-react";

type Props={hasMore:boolean;isLoading:boolean;next:()=>void;threshold?:number;children?:ReactNode};
export default function InfiniteScroll({hasMore,isLoading,next,threshold=1,children}:Props){
  const marker=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!marker.current || !hasMore || isLoading)return;
    let live=true;
    const observer=new IntersectionObserver(([entry])=>{
      if(live && entry.isIntersecting && entry.intersectionRatio>=threshold){
        observer.disconnect();
        next();
      }
    },{threshold});
    observer.observe(marker.current);
    return ()=>{live=false;observer.disconnect()};
  },[hasMore,isLoading,next,threshold]);
  return hasMore?<div ref={marker} className="more-items" aria-hidden="true">{children??<Loader2 size={14}/>}</div>:null;
}

export function Progressive<T>({items,children,step=20}:{items:T[];children:(item:T,index:number)=>ReactNode;step?:number}){
  const [limit,setLimit]=useState(step);
  return <>{items.slice(0,limit).map(children)}
    <InfiniteScroll hasMore={limit<items.length} isLoading={false} next={()=>setLimit(limit+step)}/>
  </>;
}
