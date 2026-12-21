import { TiltCard, TiltCardItem } from "../components/spectrumui/tilt-card";
import {GlideNav} from "./Glide";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Cloud, CloudRain, CloudSnow, CloudSun, ArrowUpRight, ListChecks, MapPin, Moon, Newspaper, Plus, RefreshCw, SlidersHorizontal, StickyNote, Sun, X } from "lucide-react";
import "./widgets.css";

export type City = { name: string; lat: number; lon: number };
export type Weather = {
  current: {temperature_2m:number; weather_code:number; apparent_temperature:number; relative_humidity_2m:number; wind_speed_10m:number; is_day:number};
  daily: {time:string[]; weather_code:number[]; temperature_2m_max:number[]; temperature_2m_min:number[]};
};
const pages = ["Tempo", "Notícias", "Tarefas", "Notas"];
const icons = [CloudSun, Newspaper, ListChecks, StickyNote];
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
      void aster.weather(data.city.lat,data.city.lon).then(result => {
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
  return <>
    <div className="widget-line"><button onClick={edit}><MapPin size={14}/>{data.city.name}</button>
      <small>Open-Meteo</small><button aria-label="Atualizar tempo" onClick={() => setTick(tick+1)}><RefreshCw size={14}/></button></div>
    {status ? <p role="status">{status}</p> : report && now && <div className="forecast">
      <TiltCard className="current-weather"><div className="degrees"><Icon size={38}/>{temp(now.temperature_2m,data.fahrenheit ? "F" : "C")}</div>
        <TiltCardItem depth={16}>{text}</TiltCardItem><small className="weather-details">
          <span>Sensação <b>{temp(now.apparent_temperature)}</b></span>
          <span>Umidade <b>{now.relative_humidity_2m}%</b></span>
          <span>Vento <b>{Math.round(now.wind_speed_10m)} km/h</b></span>
        </small></TiltCard>
      {report.daily.time.map((day,index)=>{
        const {Icon:WeatherIcon,text:description} = condition(report.daily.weather_code[index]);
        return <TiltCard className="day" title={description} key={day}>
          <small className="weekday">{index ? new Date(day+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long"}).replace("-feira","") : "Hoje"}</small>
          <WeatherIcon className="day-icon" size={26} aria-label={description}/><TiltCardItem depth={14} className="range">{temp(report.daily.temperature_2m_max[index])}<small>{temp(report.daily.temperature_2m_min[index])}</small></TiltCardItem>
        </TiltCard>;
      })}
    </div>}
  </>;
}

function News({source}: {source:string}) {
  const [items,setItems] = useState<{title:string; link:string; date:number; publisher:string}[]>([]);
  const [status,setStatus] = useState("Buscando notícias…");
  const [offset,setOffset] = useState(0);
  const [tick,setTick] = useState(0);
  useEffect(()=>{
    let active=true;
    setStatus("Buscando notícias…");
    void aster.news(source).then(xml=>{
      const document = new DOMParser().parseFromString(xml,"application/xml");
      const articles = Array.from(document.querySelectorAll("item")).map(item=>({
        publisher:item.querySelector("source")?.textContent?.trim() || (source==="g1" ? "G1" : "Agência Brasil"),
        title:item.querySelector("title")?.textContent?.trim() ?? "",
        link:item.querySelector("link")?.textContent?.trim() ?? "",
        date:Date.parse(item.querySelector("pubDate")?.textContent ?? "")
      })).filter(item=>item.title && item.link && new Date(item.date).toDateString() === new Date().toDateString())
        .sort((left,right)=>right.date-left.date);
      if(active){setItems(articles);setOffset(0);setStatus(articles.length ? "" : "Nenhuma notícia de hoje disponível.");}
    }).catch(()=>{if(active)setStatus("Não foi possível atualizar as notícias.");});
    const timer=setTimeout(()=>setTick(current=>current+1),600000);
    return ()=>{active=false;clearTimeout(timer);};
  },[source,tick]);
  return <>
    <div className="widget-line"><strong>Notícias de hoje</strong>
      <small>{new Date().toLocaleDateString("pt-BR")}</small>
      <button aria-label="Atualizar notícias" onClick={()=>setTick(tick+1)}><RefreshCw size={14}/></button>
      <button aria-label="Manchetes anteriores" disabled={!offset} onClick={()=>setOffset(offset-3)}><ChevronLeft size={16}/></button>
      <button aria-label="Outras manchetes" disabled={offset+3>=items.length} onClick={()=>setOffset(offset+3)}><ChevronRight size={16}/></button>
    </div>
    {status ? <p role="status">{status}</p> : <div className="news-cards">{items.slice(offset,offset+3).map(item=>
      <TiltCard as="button" className="headline" key={item.link} title={item.title} onClick={()=>void aster.article(item.link).catch(()=>setStatus("Link indisponível."))}>
        <TiltCardItem depth={24} className="byline"><strong>{item.publisher}</strong><small>{new Date(item.date).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</small><ArrowUpRight size={14}/></TiltCardItem>
        <TiltCardItem depth={10} className="story-title">{item.title}</TiltCardItem>
      </TiltCard>)}</div>}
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
        <label>Página inicial<select value={data.first} onChange={event=>change({first:Number(event.target.value)})}>{pages.map((name,index)=><option key={name} value={index}>{name}</option>)}</select></label>
        <label>Estilo<select value={Number(data.framed)} onChange={event=>change({framed:event.target.value==="1"})}><option value="1">Com moldura</option><option value="0">Sem moldura</option></select></label>
      </div>}
  </div>;
}

export function Widgets() {
  const [data,setData]=useState<WidgetData>();
  const [page,setPage]=useState(0);
  const [editing,setEditing]=useState(false);
  const [error,setError]=useState("");
  const root=useRef<HTMLElement>(null);
  const current=useRef(initial);
  const direction=useRef(0);
  useEffect(()=>{
    let active=true;
    void aster.loadWidgets().then(saved=>{
      if(!active)return;
      current.current=saved ?? initial;
      setData(current.current);setPage(current.current.first);
    }).catch(()=>setError("Não foi possível ler os widgets."));
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    const panel=root.current;
    if(!panel)return;
    let last=0, amount=0, fired=false;
    function wheel(event:WheelEvent){
      if(editing || event.ctrlKey || event.metaKey)return;
      const target=event.target as HTMLElement;
      if(target.closest("select,.cities,.journal-rail") || (target instanceof HTMLTextAreaElement && target.scrollHeight>target.clientHeight))return;
      const delta=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY;
      if(!delta)return;
      event.preventDefault();
      if(event.timeStamp-last>130 || amount*delta<0){amount=0;fired=false;}
      last=event.timeStamp;
      amount+=event.deltaMode?Math.sign(delta)*40:delta;
      if(fired || Math.abs(amount)<36)return;
      fired=true;
      direction.current=Math.sign(delta);
      setPage(index=>(index+Math.sign(delta)+pages.length)%pages.length);
    }
    panel.addEventListener("wheel",wheel,{passive:false});
    return ()=>panel.removeEventListener("wheel",wheel);
  },[editing]);
  const change:Change=patch=>{
    current.current={...current.current,...patch};
    setData(current.current);
    void aster.saveWidgets(current.current).then(()=>setError(""),()=>setError("Falha ao salvar no computador."));
  };
  return <section ref={root} aria-label="Widgets" className="widgets" data-frame={data?.framed}>
    <GlideNav direction={direction}>{pages.map((name,index)=>{
      const Icon=icons[index];
      return <button key={name} aria-pressed={!editing && index===page} onClick={()=>{setPage(index);setEditing(false);}}><Icon size={15}/>{name}</button>;
    })}
    <button aria-label="Configurar widgets" title="Configurar widgets" aria-pressed={editing} onClick={()=>setEditing(!editing)}><SlidersHorizontal size={16}/></button></GlideNav>
    {error && <small role="alert">{error}</small>}
    {data && <div className="widget-body" key={editing?"settings":page}>
      {editing ? <Options data={data} change={change} close={()=>{setPage(data.first);setEditing(false);}}/> :
        page===0 ? <Forecast data={data} edit={()=>setEditing(true)}/> :
        page===1 ? <News source={data.source}/> :
        page===2 ? <Tasks data={data} change={change}/> : <Notes data={data} change={change}/>}
    </div>}
  </section>;
}
