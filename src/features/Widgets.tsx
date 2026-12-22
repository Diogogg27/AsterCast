import InfiniteScroll from "../components/ui/infinite-scroll";
import { TiltCard, TiltCardItem } from "../components/spectrumui/tilt-card";
import type { CommandView } from "../core/command";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Cloud, CloudRain, CloudSnow, CloudSun, BookMarked, History, LayoutGrid, ArrowUpRight, ListChecks, MapPin, Moon, Newspaper, Plus, RefreshCw, SlidersHorizontal, StickyNote, Sun, X } from "lucide-react";
import "./widgets.css";

export type City = { name: string; lat: number; lon: number };
export type Weather = {
  current: {temperature_2m:number; weather_code:number; apparent_temperature:number; relative_humidity_2m:number; wind_speed_10m:number; is_day:number};
  daily: {time:string[]; weather_code:number[]; temperature_2m_max:number[]; temperature_2m_min:number[]};
};
export const initial = {
  city: {name:"São Paulo · BR", lat:-23.55, lon:-46.63}, source:"g1", fahrenheit:false, first:0,
  tasks: [] as {text:string; done:boolean; id:string}[], notes:[""], noteDates:[] as string[], framed:true
};
export type WidgetData = typeof initial;
type Change = (patch: Partial<WidgetData>) => void;
const {aster} = window;

function condition(code:number, day = true) {
  if (code === 0) return { Icon: day ? Sun : Moon, text: day ? "Céu limpo" : "Noite limpa" };
  if (code <= 2) return { Icon: day ? CloudSun : Cloud, text:"Parcialmente nublado" };
  if (code <= 48) return { Icon:Cloud, text:code === 3 ? "Nublado" : "Neblina" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return {Icon:CloudSnow,text:"Neve"};
  return {Icon:CloudRain,text:code >= 95 ? "Trovoadas" : code < 60 ? "Garoa" : "Chuva"};
}

function Forecast({data, edit}: {data:WidgetData; edit:()=>void}) {
  const [report,setReport] = useState<Weather>();
  const [status,setStatus] = useState("Consultando o tempo…");
  const [tick,setTick] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      setStatus("Consultando o tempo…");
      void aster.weather(data.city.lat,data.city.lon,tick>0).then(result => {
        if (!result.current || !result.daily?.time) throw Error();
        if (active) { setReport(result); setStatus(""); }
      }).catch(() => {if(active) setStatus("Tempo indisponível. Tente atualizar.");});
    };
    refresh();
    const timer = setInterval(refresh, 900000);
    return () => {active=false;clearInterval(timer);};
  },[data.city,tick]);
  const temp = (degrees:number, unit="") => <span>{Math.round(data.fahrenheit ? degrees*1.8+32 : degrees)}<span className="unit">°{unit}</span></span>;
  const now = report?.current;
  const {Icon,text} = condition(now?.weather_code ?? 0, Boolean(now?.is_day));
  return <div className="weather-zone">
    <div className="place">
      <button title="Escolher cidade" onClick={edit}><MapPin size={14}/><span>{data.city.name}</span></button>
      <button title="Atualizar previsão · Open-Meteo" aria-label="Atualizar tempo" onClick={() => setTick(tick+1)}><RefreshCw size={13}/></button>
    </div>
    {status && !report ? <p role="status">{status}</p> : report && now && <div className="forecast">
      <div className="now"><Icon size={54} strokeWidth={1.15}/><div className="reading">{temp(now.temperature_2m)}</div>
        <div className="summary"><strong>{text}</strong>
        <small>Sensação de {temp(now.apparent_temperature,data.fahrenheit ? "F" : "C")}</small>
        <small>{now.relative_humidity_2m}% umidade · {Math.round(now.wind_speed_10m)} km/h</small></div>
      </div>
      {report.daily.time.map((day,index)=>{
        const {Icon:WeatherIcon,text:description} = condition(report.daily.weather_code[index]);
        return <TiltCard className="day" title={description} key={day}>
          <small className="weekday">{index ? new Date(day+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","") : "Hoje"}</small>
          <WeatherIcon className="day-icon" size={26} aria-label={description}/><TiltCardItem depth={14} className="range">{temp(report.daily.temperature_2m_max[index])}<small>{temp(report.daily.temperature_2m_min[index])}</small></TiltCardItem>
        </TiltCard>;
      })}
    </div>}
    {report && status && <small className="weather-note">{status}</small>}
  </div>;
}

function News({source}: {source:string}) {
  const [items,setItems] = useState<{title:string; link:string; date:number; publisher:string}[]>([]);
  const [status,setStatus] = useState("Buscando notícias…");
  const [offset,setOffset] = useState(0);
  const [limit,setLimit]=useState(6);
  const list=useRef<HTMLDivElement>(null);
  function jump(to:number){
    const index=Math.max(0,Math.min(items.length-3,to));
    setLimit(current=>Math.max(current,index+6));
    requestAnimationFrame(()=>{
      const node=list.current;
      if(!node)return;
      const row=node.children[index] as HTMLElement;
      if(row)node.scrollTop+=row.getBoundingClientRect().top-node.getBoundingClientRect().top;
    });
  }
  const [tick,setTick] = useState(0);
  useEffect(()=>{
    let active=true;
    setStatus("Buscando notícias…");
    setOffset(0);setLimit(6);
    void aster.news(source,tick>0).then(xml=>{
      const document = new DOMParser().parseFromString(xml,"application/xml");
      const articles = Array.from(document.querySelectorAll("item")).map(item=>({
        publisher:item.querySelector("source")?.textContent?.trim() || (source==="g1" ? "G1" : "Agência Brasil"),
        title:item.querySelector("title")?.textContent?.trim() ?? "",
        link:item.querySelector("link")?.textContent?.trim() ?? "",
        date:Date.parse(item.querySelector("pubDate")?.textContent ?? "")
      })).filter(item=>item.title && item.link && new Date(item.date).toDateString() === new Date().toDateString())
        .sort((left,right)=>right.date-left.date);
      if(active){setItems([...new Map(articles.map(article=>[article.link,article])).values()]);setOffset(0);setStatus(articles.length ? "" : "Nenhuma notícia de hoje disponível.");}
    }).catch(()=>{if(active)setStatus("Não foi possível atualizar as notícias.");});
    const timer=setTimeout(()=>setTick(current=>current+1),600000);
    return ()=>{active=false;clearTimeout(timer);};
  },[source,tick]);
  return <>
    <div className="widget-line"><strong>Notícias de hoje</strong>
      <small>{items.length>0 && !status ? (offset+1)+"–"+Math.min(items.length,offset+3)+" de "+items.length : source==="g1"?"g1":"Agência Brasil"}</small>
      <button aria-label="Atualizar notícias" onClick={()=>setTick(tick+1)}><RefreshCw size={14}/></button>
      <button aria-label="Manchetes anteriores" disabled={!offset} onClick={()=>jump(offset-3)}><ChevronLeft size={16}/></button>
      <button aria-label="Outras manchetes" disabled={offset+3>=items.length} onClick={()=>jump(offset+3)}><ChevronRight size={16}/></button>
    </div>
    {status ? <p role="status">{status}</p> : <div className="news-cards" ref={list} onScroll={event=>{
      const node=event.currentTarget;
      const stride=node.children[1]?node.children[1].getBoundingClientRect().top-node.children[0].getBoundingClientRect().top:0;
      if(stride>0)setOffset(Math.max(0,Math.min(items.length-3,Math.round(node.scrollTop/stride))));
    }}>{items.slice(0,limit).map(item=>
      <TiltCard as="button" className="headline" key={item.link} title={item.title} onClick={()=>void aster.article(item.link).catch(()=>setStatus("Link indisponível."))}>
        <TiltCardItem depth={24} className="byline"><strong title={item.publisher}>{item.publisher}</strong><small>{new Date(item.date).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</small><ArrowUpRight size={14}/></TiltCardItem>
        <TiltCardItem depth={10} className="story-title">{item.title}</TiltCardItem>
      </TiltCard>)}<InfiniteScroll hasMore={limit<items.length} isLoading={false} next={()=>setLimit(limit+6)}/></div>}
  </>;
}

type Props = {data:WidgetData; change:Change};
function Tasks({data:{tasks},change}:Props) {
  const [draft,setDraft]=useState("");
  const [offset,setOffset]=useState(0);
  const start=Math.min(offset,Math.max(0,Math.floor((tasks.length-1)/3)*3));
  return <>
    <form className="widget-line" onSubmit={event=>{
      event.preventDefault();
      if(!draft.trim())return;
      change({tasks:[{text:draft.trim(),done:false,id:crypto.randomUUID()},...tasks]});
      setDraft("");setOffset(0);
    }}>
      <input aria-label="Nova tarefa" placeholder="Nova tarefa…" maxLength={160} value={draft} onChange={event=>setDraft(event.target.value)}/>
      <button aria-label="Adicionar tarefa" disabled={!draft.trim()}><Plus size={18}/></button>
      <small>{tasks.filter(task=>task.done).length}/{tasks.length}</small>
      {tasks.length>3 && <><button type="button" aria-label="Tarefas anteriores" disabled={!start} onClick={()=>setOffset(start-3)}><ChevronLeft size={16}/></button>
      <button type="button" aria-label="Mais tarefas" disabled={start+3>=tasks.length} onClick={()=>setOffset(start+3)}><ChevronRight size={16}/></button></>}
    </form>
    {!tasks.length && <p>Digite uma tarefa e pressione Enter.</p>}
    {tasks.slice(start,start+3).map(task=><div className="widget-line task" key={task.id}>
      <label><input type="checkbox" checked={task.done} onChange={()=>change({tasks:tasks.map(row=>row.id===task.id?{...row,done:!row.done}:row)})}/>
        <span title={task.text}>{task.text}</span></label>
      <button aria-label="Remover tarefa" onClick={()=>{if(confirm("Remover esta tarefa?"))change({tasks:tasks.filter(row=>row.id!==task.id)});}}><X size={14}/></button>
    </div>)}
  </>;
}

function today(){
  const now=new Date();
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function datesFor(data:WidgetData){
  return data.notes.map((_,i)=>data.noteDates?.[i]??"");
}
export function addNote(data:WidgetData,text:string){
  if(data.notes.length===1 && !data.notes[0])return {notes:[text],noteDates:[today()]};
  return {notes:[text,...data.notes],noteDates:[today(),...datesFor(data)]};
}

function Notes({data,change}:Props) {
  const {notes}=data;
  const [index,setIndex]=useState(0);
  const dates=datesFor(data);
  const rail=useRef<HTMLDivElement>(null);
  const direction=useRef(1);
  function go(next:number){
    direction.current=next<index?-1:1;
    setIndex(Math.min(notes.length-1,Math.max(0,next)));
  }
  useEffect(()=>{
    rail.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:"nearest",inline:"nearest"});
  },[index,notes.length]);
  return <div className="journal" onKeyDown={e=>{
    if(e.altKey && ["ArrowLeft","ArrowRight"].includes(e.key)){
      e.preventDefault();e.stopPropagation();go(index+(e.key==="ArrowLeft"?-1:1));
    }
  }}>
    <div className="journal-rail" ref={rail}>
      {notes.map((note,i)=>{
        const date=dates[i]?new Date(dates[i]+"T12:00:00"):null;
        const label=date?date.toLocaleDateString("pt-BR",{month:"short"}).replace(".",""):"s/d";
        return <button key={i} aria-pressed={i===index} title={dates[i]||"Sem data"} onClick={()=>go(i)}>
          <b>{date?String(date.getDate()).padStart(2,"0"):i+1}<small>{label}</small></b>
          <span>{note.trim().split("\n")[0]||"Nova nota"}</span>
        </button>;
      })}
    </div>
    <div className="journal-main">
      <div className="journal-tools">
        <strong>Diário</strong>
        <small>{index+1} / {notes.length}</small>
        <input aria-label="Data da nota" type="date" value={dates[index]} onChange={e=>{dates[index]=e.target.value;change({noteDates:dates})}}/>
        {!dates[index] && <small>Sem data</small>}
        <button disabled={!index} title="Alt + ←" aria-label="Nota anterior" onClick={()=>go(index-1)}><ChevronLeft size={15}/></button>
        <button disabled={index===notes.length-1} title="Alt + →" aria-label="Próxima nota" onClick={()=>go(index+1)}><ChevronRight size={15}/></button>
        <button aria-label="Nova nota" onClick={()=>{change(addNote(data,""));go(0)}}><Plus size={14}/> Nova</button>
        <button aria-label="Excluir nota" onClick={()=>{
          if(!confirm("Excluir esta nota?"))return;
          change({notes:notes.length===1?[""]:notes.filter((_,i)=>i!==index),noteDates:dates.filter((_,i)=>i!==index)});
          go(Math.max(0,index-1));
        }}><X size={14}/></button>
      </div>
      <textarea key={index+"-"+notes.length} data-direction={direction.current} aria-label="Texto da nota" placeholder="Escreva o que está pensando…" value={notes[index]} onChange={event=>{
        if(!notes[index] && !dates[index])dates[index]=today();
        change({notes:notes.map((note,i)=>i===index?event.target.value:note),noteDates:dates});
      }}/>
    </div>
  </div>;
}

function Options({data,change,close}: Props & {close:()=>void}) {
  const [query,setQuery]=useState("");
  const [cities,setCities]=useState<City[]>([]);
  const [message,setMessage]=useState("");
  return <div className="widget-options">
    <form className="widget-line" onSubmit={async event=>{
      event.preventDefault();
      setMessage("Buscando…");
      try {
        const result=await aster.cities(query.trim());
        setCities(result);setMessage(result.length?"":"Cidade não encontrada.");
      } catch {setMessage("Falha na busca.");}
    }}>
      <input aria-label="Cidade" placeholder={data.city.name} value={query} maxLength={80} onChange={event=>setQuery(event.target.value)}/>
      <button disabled={query.trim().length<2}>Buscar cidade</button>
      <button type="button" onClick={close}>Concluir</button>
    </form>
    {message && <small>{message}</small>}
    {cities.length>0 ? <div className="cities">{cities.map(city=>
      <button key={city.lat+":"+city.lon} onClick={()=>{change({city});setCities([]);setQuery("");}}>{city.name}</button>)}</div> :
      <div className="widget-grid">
        <label>Temperatura<select value={Number(data.fahrenheit)} onChange={event=>change({fahrenheit:event.target.value==="1"})}><option value="0">Celsius</option><option value="1">Fahrenheit</option></select></label>
        <label>Notícias<select value={data.source} onChange={event=>change({source:event.target.value})}><option value="g1">G1</option><option value="br">Agência Brasil</option></select></label>
        <label>Estilo<select value={Number(data.framed)} onChange={event=>change({framed:event.target.value==="1"})}><option value="1">Com moldura</option><option value="0">Sem moldura</option></select></label>
      </div>}
  </div>;
}

function Dateline(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),10000);return ()=>clearInterval(timer)},[]);
  return <div className="dateline"><time>{now.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</time>
    {now.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"})}</div>;
}

export function Widgets({mode,open,quick}:{mode:"home"|"notes"|"tasks"|"dashboard";open:(v:CommandView|null)=>void;quick?:()=>void}) {
  const [data,setData]=useState<WidgetData>();
  const [error,setError]=useState("");
  const current=useRef(initial);
  useEffect(()=>{
    let active=true;
    void aster.loadWidgets().then(saved=>{
      if(!active)return;
      current.current={...initial,...saved};
      setData(current.current);
    }).catch(()=>setError("Não foi possível ler os widgets."));
    return ()=>{active=false;};
  },[]);
  const change:Change=patch=>{
    current.current={...current.current,...patch};
    setData(current.current);
    void aster.saveWidgets(current.current).then(()=>setError(""),()=>setError("Falha ao salvar no computador."));
  };
  if(mode==="home")return <section className="widgets day-home" aria-label="Visão geral" data-frame={data?.framed}>
    <div className="day-top">
      <div className="day-tools">
        <Dateline/>
        <button title="Acesso rápido" aria-label="Acesso rápido" onClick={quick}><LayoutGrid size={16}/></button>
        <button title="Recentes" aria-label="Recentes" onClick={()=>open("recent")}><History size={16}/></button>
        <button title="Favoritos" aria-label="Favoritos" onClick={()=>open("links")}><BookMarked size={15}/></button>
        <button title="Tarefas" aria-label="Tarefas" onClick={()=>open("tasks")}><ListChecks size={17}/></button>
        <button title="Notas" aria-label="Notas" onClick={()=>open("notes")}><StickyNote size={16}/></button>
        <button title="Cidade e notícias" aria-label="Configurar início" onClick={()=>open("dashboard")}><SlidersHorizontal size={15}/></button>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && <Forecast data={data} edit={()=>open("dashboard")}/>}
    </div>
    <div className="day-news">{data && <News source={data.source}/>}</div>
  </section>;
  return <section className="widgets standalone" aria-label={mode==="notes"?"Notas":mode==="tasks"?"Tarefas":"Configurar início"}>
    {error && <small role="alert">{error}</small>}
    {data && (mode==="notes"?<Notes data={data} change={change}/>:mode==="tasks"?<Tasks data={data} change={change}/>:
      <><h2>Cidade e notícias</h2><Options data={data} change={change} close={()=>open(null)}/></>)}
  </section>;
}
