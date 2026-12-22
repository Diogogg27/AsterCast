import { SignalField } from "../SignalField";
import { TiltCard, TiltCardItem } from "../../components/spectrumui/tilt-card";
import {ArcPicker} from "../ArcPicker";
import {GlideNav} from "../Glide";
import {Shortcut} from "./Shortcut";
import { Metal, metalAvailable } from "../../components/ui/Metal";
import { Orb } from "../../components/ui/Orb";
import { launcherCommands } from "../index";
import { colorsFor, colorStyle } from "../../core/colors";
import { Colors, Fonts, ColorField } from "./Personalize";
import { TaskCheck } from "../../components/ui/Interactions";
import { DownloadButton } from "../../components/ui/Actions";
import PlugConnectedIcon from "../../components/ui/plug-connected-icon";
import type { AnimatedIconHandle } from "../../components/ui/types";
import { useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { LayoutGrid, TextQuote, RotateCcw, Play } from "lucide-react";
import { choices, defaults, visibility, ranges, events, type Appearance } from "../../../electron/appearance";

const labels = {
  cardDepth: "Profundidade", cardShadow: "Sombra", cardBorder: "Borda",
  finish:"Acabamento", homeLayout: "Acesso rápido", recentLayout: "Recentes", corners: "Cantos", rowCount: "Por fileira", cardWidth: "Colunas da grade", cardStyle: "Fundo",
  signal: "Signal Field", signalScope:"Exibir em", signalPosition:"Posição nas abas", metal: "Metal", metalBend: "Reação ao cursor", orb: "Estilo", indicator: "Indicador", beamSize: "Estilo", beamColor: "Paleta", beamTheme: "Contraste",
  theme: "Tema", font: "Fonte", weight: "Peso", size: "Tamanho", density: "Espaçamento",
  texture: "Textura", motion: "Movimento", shadow: "Sombra", border: "Borda", fit: "Imagem"
};

type Props = {
  local:LocalCard[]; setLocal:(items:LocalCard[])=>void; apps:ApplicationEntry[];
  value: Appearance;
  update: (patch: Partial<Appearance>) => void;
  sounds: string[];
  setSounds: (items: string[]) => void;
  setImage: (image: string) => void;
  play: (id: string) => Promise<void>;
};

export function AppearancePanel({ local,setLocal,apps,value, update, sounds, setSounds, setImage, play }: Props) {
  const plug = useRef<AnimatedIconHandle>(null);
  const reduced = useReducedMotion();
  const animate = !reduced && value.motion !== "off";
  const [preview,setPreview]=useState(1);
  const [tab, setTab] = useState("Geral");
  const [message, setMessage] = useState("");

  const [busy,setBusy]=useState(false);
  async function changeLocal(action:()=>Promise<LocalCard[]>) {
    setBusy(true);setMessage("");
    try {
      const next=await action();
      const removed=local.filter(item=>!next.some(other=>other.id===item.id));
      if(removed.length) update({
        hiddenCards:value.hiddenCards.filter(id=>!removed.some(item=>item.id===id)),
        favorites:value.favorites.filter(id=>!removed.some(item=>item.id===id))
      });
      setLocal(next);
    } catch {setMessage("Não foi possível atualizar os atalhos.");}
    finally {setBusy(false);}
  }
  function lightColor(key:"cardColor"|"edgeColor") {
    return <div className="light-picker">
      <ColorField title={key==="cardColor"?"Luz dos cards":"Luz da janela"} color={value[key]||colorsFor(value).accent}
        apply={color=>update({[key]:color,...(key==="cardColor"&&!value.cardLight?{cardLight:40}:{})})}/>
      <button onClick={()=>update({[key]:""})}>{key==="edgeColor"&&value.border==="beam"?"Usar paleta":"Usar tema"}</button>
    </div>;
  }
  async function chooseImage() {
    setMessage("");
    try {
      const image = await window.aster.texture(true);
      if (image) {
        setImage(image);
        update({ texture: "local" });
      }
    } catch { setMessage("Escolha um PNG ou JPEG de até 12 MB."); }
  }

  function choice(key: keyof typeof choices) {
    return <div className="choice" role="group" aria-label={labels[key]}>
      <span>{labels[key]}</span>
      <div>{Object.entries(choices[key]).map(([option, label]) =>
        <button key={option} aria-pressed={value[key] === option}
          onClick={() => {
            if (option === "beam") setTab("Beam");
            if (key === "texture" && option === "local") void chooseImage();
            else if (key === "theme") update({ theme: option as Appearance["theme"], accent: "", surface: "" });
            else if (key === "font" && option === "local") setTab("Fontes");
            else update({ [key]: option });
          }}>{label}</button>
      )}</div>
    </div>;
  }

  const scaleKey = value.fit === "cover" ? "zoom" : "tileScale";

  function slider(key: keyof typeof ranges, label: string) {
    return <label className="slider">{label}
      <input type="range" aria-label={label} min={ranges[key][0]} max={ranges[key][1]} value={value[key]}
        onChange={event => update({ [key]: event.target.valueAsNumber })} />
      <output>{value[key]}{key === "speed" ? " s" : key==="footerOrbSize"||key==="arcSize"||key==="arcSpacing"?" px":"%"}</output>
    </label>;
  }

  return <section className="results preferences" aria-label="Aparência">
    <GlideNav>{["Geral", "Layout", "Cards", "Cores", "Fontes", "Efeitos", "Beam", "Orb", "Metal", "Sons"].map(name =>
      <button key={name} aria-pressed={tab === name} onClick={() => { setTab(name); setMessage(""); }}>{name}</button>
    )}</GlideNav>
    <div className="controls">
      {tab === "Geral" ? <>
        <Shortcut/>
        {choice("theme")}{choice("font")}{choice("weight")}{choice("size")}{choice("density")}{choice("motion")}
      </> : tab === "Layout" ? <>
        {choice("homeLayout")}
        {value.homeLayout==="arc" && <div className="arc-settings">
          <ArcPicker look={value} enabled={animate} items={["Recentes","Tradutor","Favoritos","ChatGPT","Gemini"].map(label=>({id:label,label,icon:""}))} index={preview} go={setPreview} open={setPreview}>{null}</ArcPicker>
          {slider("arcCurve","Curvatura")}{slider("arcSpacing","Espaçamento")}{slider("arcSize","Tamanho do texto")}{slider("arcFade","Atenuar laterais")}
          <button onClick={()=>update({arcCurve:defaults.arcCurve,arcSpacing:defaults.arcSpacing,arcSize:defaults.arcSize,arcFade:defaults.arcFade})}>Restaurar arco</button>
        </div>}
        {choice("recentLayout")}{choice("rowCount")}{choice("cardWidth")}
        {value.homeLayout!=="arc" && <><small>Horizontal usa uma fileira. Grade usa três.</small>
        <div className="demo-cards" style={{gridTemplateColumns: "repeat(" + (value.homeLayout === "horizontal" ? choices.rowCount[value.rowCount] : choices.cardWidth[value.cardWidth]) + ", 1fr)"}}>
          {Array.from({length: Number((value.homeLayout === "horizontal" ? choices.rowCount[value.rowCount] : choices.cardWidth[value.cardWidth]))}, (_, index) =>
            <TiltCard key={index}><TiltCardItem depth={30}><LayoutGrid size={16}/></TiltCardItem></TiltCard>)}
        </div></>}
      </> : tab === "Cards" ? <>
        <details className="card-manager">
          <summary>Gerenciar acesso rápido</summary>
          <div className="local-add">
            <button disabled={busy} onClick={()=>changeLocal(()=>window.aster.addCard(false))}>+ Arquivo ou app</button>
            <button disabled={busy} onClick={()=>changeLocal(()=>window.aster.addCard(true))}>+ Pasta</button>
          </div>
          <small>Desmarque para ocultar no acesso rápido. A busca continua disponível.</small>
          {[...local,...launcherCommands,...apps.filter(a=>value.favorites.includes(a.id)).map(a=>({id:a.id,title:a.name}))].map(({id,title})=>{
            const card=local.find(item=>item.id===id);
            const hidden=value.hiddenCards.includes(id);
            return <div key={id} className="card-option">
              <label title={card?.path||title}><input type="checkbox" checked={!hidden}
                onChange={()=>update({hiddenCards:hidden?value.hiddenCards.filter(key=>key!==id):[...value.hiddenCards,id]})}/><span>{title}</span></label>
              {card && <>
                <input type="text" key={title} defaultValue={title} maxLength={80} aria-label={"Renomear "+title}
                  onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
                  onBlur={e=>{const name=e.target.value.trim();if(!name)e.target.value=title;
                    else if(name!==title)void changeLocal(()=>window.aster.changeCard(id,name));}}/>
                <button disabled={busy} onClick={()=>{if(confirm("Remover somente o atalho de "+title+"?"))void changeLocal(()=>window.aster.changeCard(id,null));}}>Remover</button>
              </>}
            </div>;
          })}
        </details>
        {choice("finish")}
        {value.finish==="glass" && slider("glassLight","Reflexo do vidro")}
        {choice("cardStyle")}{choice("corners")}{choice("cardBorder")}{choice("cardDepth")}{choice("cardShadow")}
        {value.cardDepth === "tilt" && <>
          {slider("tiltStrength", "Inclinação 3D")}{slider("tiltGlare", "Reflexo do cursor")}
        </>}
        {slider("cardOpacity", "Opacidade do fundo")}
        {slider("cardLight","Brilho da borda")}
        {lightColor("cardColor")}
        <div className="demo-cards card-preview" aria-label="Prévia dos cards">
          <TiltCard><TiltCardItem depth={36}><LayoutGrid size={16}/></TiltCardItem><TiltCardItem depth={14}>Apps</TiltCardItem></TiltCard>
          <TiltCard><TiltCardItem depth={36}><TextQuote size={16}/></TiltCardItem><TiltCardItem depth={14}>Snippets</TiltCardItem></TiltCard>
        </div>
        <button className="reset" onClick={() => update({
          finish:defaults.finish,glassLight:defaults.glassLight,tiltStrength:defaults.tiltStrength,tiltGlare:defaults.tiltGlare,cardColor:"",cardLight:0,cardStyle: defaults.cardStyle, corners: defaults.corners, cardDepth: defaults.cardDepth,
          cardShadow: defaults.cardShadow, cardBorder: defaults.cardBorder, cardOpacity: defaults.cardOpacity
        })}><RotateCcw size={14}/> Restaurar cards</button>
      </> : tab === "Cores" ? <Colors value={value} update={update} /> :
        tab === "Fontes" ? <Fonts value={value} update={update} /> :
        tab === "Metal" ? <>
          {choice("metal")}
          {slider("metalStrength", "Intensidade")}
          {slider("metalGlow", "Halo")}
          {choice("metalBend")}
          <small>{!metalAvailable ? "WebGL2 indisponível. Os botões usam o estilo simples." :
            value.metal === "off" || !value.metalStrength ? "Escolha um metal e aumente a intensidade." :
            !animate ? "Movimento desativado. O acabamento fica estático." :
            "Veja o acabamento em Baixar tema e passe o cursor sobre o alfinete."}</small>
        </> : tab === "Orb" ? <>
          {choice("indicator")}
          <div className="orb-preview"><div style={{zoom:value.footerOrbSize/64,opacity:value.footerOrbOpacity/100}}><Orb value={value} size={64} /></div>
            <div><span>{choices.orb[value.orb]}</span>
              <small>{animate ? "Prévia do indicador de atividade" : "Movimento desativado"}</small>
            </div>
          </div>
          <div className="orb-options">{Object.entries(choices.orb).map(([id, name]) =>
            <button key={id} aria-pressed={value.orb === id && value.indicator === "orb"}
              onClick={() => update({ orb: id as Appearance["orb"], indicator: "orb" })}>{name}</button>
          )}</div>
          <TaskCheck label="Mostrar no rodapé do início" enabled={animate} checked={value.footerOrb}
            toggle={()=>update({footerOrb:!value.footerOrb})}/>
          {slider("footerOrbSize","Tamanho no rodapé")}
          {slider("footerOrbOpacity","Opacidade no rodapé")}
          {slider("orbSpeed", "Velocidade")}
        </> : tab === "Beam" ? <>
          <TaskCheck label="Borda Beam" enabled={animate} checked={value.border === "beam"}
            toggle={() => update({ border: value.border === "beam" ? "line" : "beam" })} />
          {(["beamSize", "beamColor", "beamTheme"] as const).map(key =>
            <label className="beam-choice" key={key}>{labels[key]}
              <select value={value[key]} onChange={event => update({ [key]: event.target.value, ...(key==="beamColor"?{edgeColor:""}:{}) })}>
                {Object.entries(choices[key]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>)}
          {slider("beamStrength", "Brilho")}
          {lightColor("edgeColor")}
          {slider("speed", "Duração do ciclo")}
          <small>{reduced ? "Movimento reduzido no Windows. Beam está pausado." :
            value.motion === "off" ? "Ative o movimento em Geral para ver o Beam." :
            value.border !== "beam" ? "Ative a borda Beam para visualizar." :
            value.beamStrength === 0 ? "Aumente o brilho para ver o efeito." : "O efeito acompanha a borda da janela."}</small>
        </> : tab === "Efeitos" ? <>
        {slider("opacity", "Opacidade do fundo")}
        {choice("shadow")}{choice("border")}
        {value.border!=="none" && value.border!=="beam" && <>{slider("edgePower","Brilho da borda")}{lightColor("edgeColor")}</>}
        {["pulse", "orbit"].includes(value.border) && (value.motion === "off"
          ? <p>Ative o movimento em Geral para animar a borda.</p> : slider("speed", "Duração do ciclo"))}
        {choice("signal")}
        {value.signal !== "off" && <>
          <div className="signal-preview" aria-label="Prévia do Signal Field">
            <SignalField speed={value.signalSpeed} animate={animate} mode={value.signal} accent={colorStyle(value)["--app-accent"]} />
          </div>
          {choice("signalScope")}
          {slider("signalPower","Intensidade geral")}
          {slider("signalSpeed","Velocidade")}
          {value.signalScope==="all" && <>
            {choice("signalPosition")}
            {slider("signalTabs","Intensidade relativa nas abas")}
          </>}
        </>}
        {slider("colorFlow", "Colorflow")}
        {value.colorFlow > 0 && <small>{animate ? "Fundo online · ajuste para 0% para desligar." : "Colorflow pausado com movimento reduzido ou desativado."}</small>}
        {choice("texture")}
        {value.texture === "local" && <>
          {choice("fit")}
          {slider(scaleKey, "Escala")}
        </>}
        {value.texture !== "none" && slider("strength", "Intensidade")}
        {value.texture === "local" ?
          <button className="reset scale-reset" onClick={() => update({ [scaleKey]: 100 })}>
            <RotateCcw size={14} /> Redefinir escala
          </button> : <small>Local abre uma imagem PNG ou JPEG de até 12 MB.</small>}
      </> : <>
        {slider("volume", "Volume")}
        {(Object.keys(events) as Array<keyof typeof events>).map(key =>
          <div className="sound-row" key={key}>
            <label htmlFor={key}>{events[key]}</label>
            <select id={key} value={value[key]} onChange={event => update({ [key]: event.target.value })}>
              <option value="">Desligado</option>
              {value[key] && !sounds.includes(value[key]) && <option value={value[key]}>Indisponível</option>}
              {Array.from(new Set(sounds.map(id => id.split("/")[0]))).map(group =>
                <optgroup key={group} label={group}>{sounds.filter(id => id.startsWith(group + "/")).map(id =>
                  <option key={id} value={id}>{id.split("/")[1]}</option>)}</optgroup>)}
            </select>
            <button disabled={!value[key] || !value.volume || value.muted} aria-label={"Ouvir " + events[key]}
              onClick={() => { setMessage(""); void play(value[key]).catch(() => setMessage("Efeito indisponível ou maior que 5 MB.")); }}>
              <Play size={16} />
            </button>
          </div>)}
        <button className="reset"
          onMouseEnter={() => animate && plug.current?.startAnimation()}
          onMouseLeave={() => animate && plug.current?.stopAnimation()}
          onFocus={() => animate && plug.current?.startAnimation()}
          onBlur={() => animate && plug.current?.stopAnimation()}
          onClick={async () => {
          try {
            const items = await window.aster.sounds(true);
            setSounds(items);
            setMessage(items.some(id => id.startsWith("Local/")) ? "" : "Nenhum efeito local selecionado.");
          } catch { setMessage("Falha ao abrir a pasta."); }
        }}><PlugConnectedIcon key={String(animate)} ref={plug} size={20} strokeWidth={1.5} /> Conectar pasta local</button>
        <small>{sounds.length} efeitos · MP3, WAV e OGG · até 5 MB por arquivo</small>
      </>}
      {message && <small role="alert">{message}</small>}
    </div>
    <aside>
      <div className="sample" aria-label="Prévia da lista">
        <div className="command selected">{value.icons && <LayoutGrid />}<span>Aplicativos</span>{value.categories && <small>Sistema</small>}</div>
        <div className="command">{value.icons && <TextQuote />}<span>Snippets</span>{value.categories && <small>Texto</small>}</div>
      </div>
      {(Object.keys(visibility) as Array<keyof typeof visibility>).map(key =>
        <TaskCheck key={key} enabled={animate} label={visibility[key]} checked={value[key]} toggle={() => update({ [key]: !value[key] })} />
      )}
      <button className="reset" onClick={() => update({ ...defaults, hiddenCards:value.hiddenCards, favorites: value.favorites, muted: value.muted, locked: value.locked })}><RotateCcw size={14} /> Restaurar padrão</button>
      <Metal value={value} enabled={animate}><DownloadButton value={value} enabled={animate} /></Metal>
    </aside>
  </section>;
}
