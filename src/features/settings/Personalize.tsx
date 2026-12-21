import { Orb } from "../../components/ui/Orb";
import { colorsFor, lowContrast, foreground, parseHex } from "../../core/colors";
import { useEffect, useState } from "react";
import { Check, RotateCcw, Search } from "lucide-react";
import type { Appearance } from "../../../electron/appearance";
import "./personalize.css";

type Props = { value: Appearance; update: (patch: Partial<Appearance>) => void };

const accents = {
  "Azul profundo": "#123b75", Cobalto: "#164ec4", Royal: "#2064ed",
  Elétrico: "#1684ff", "Azul aço": "#43719e", "Azul polar": "#6499c8",
  "Titânio escuro": "#364353", Ferro: "#495461", Níquel: "#5f6c7a",
  Aço: "#788897", "Cinza frio": "#94a1ad", Prata: "#b9c3cb"
};
const surfaces = {
  Preto: "#000000", Ônix: "#070809", Obsidiana: "#0b0e13",
  Carvão: "#141414", Grafite: "#1b1e22", Chumbo: "#282d34",
  "Preto azulado": "#030811", "Noite": "#060f1e", Abissal: "#08172c",
  Marinho: "#101e33", Ardósia: "#172433", "Aço escuro": "#202c39"
};

export function ColorField({ title, color, apply }: { title: string; color: string; apply: (color: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !parseHex(draft);
  function commit() {
    const next = draft && parseHex(draft);
    if (next && next !== color) apply(next);
    setDraft(null);
  }
  return <div className="color-heading">
    <span>{title}</span>
    {invalid && <small role="status">Use #RGB ou #RRGGBB</small>}
    <div className="color-field">
      <input type="color" value={color} title={"Escolher cor de " + title}
        aria-label={"Cor de " + title} onChange={event => apply(event.target.value)} />
      <input type="text" value={draft ?? color.toUpperCase()} aria-label={"HEX de " + title}
        spellCheck={false} aria-invalid={invalid} onFocus={event => event.target.select()}
        onChange={event => {
          const input = event.target.value;
          setDraft(input);
          const next = parseHex(input);
          if (next && input.trim().replace(/^#/, "").length === 6) apply(next);
        }}
        onBlur={commit} onKeyDown={event => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.stopPropagation();
            setDraft(null);
          }
        }} />
    </div>
  </div>;
}

export function Colors({ value, update }: Props) {
  const current = colorsFor(value);
  function swatches(key: "accent" | "surface", title: string, colors: Record<string, string>) {
    return <div className="swatches" role="group" aria-label={title}>
      <ColorField title={title} color={current[key]} apply={color => update({ [key]: color })} />
      <div>{Object.entries(colors).map(([name, color]) =>
        <button key={color} style={{ backgroundColor: color }} title={name} aria-label={name}
          aria-pressed={color === current[key]} onClick={() => update({ [key]: color })}>
          {color === current[key] && <Check size={16} color={foreground(color)} />}
        </button>)}</div>
    </div>;
  }

  return <>
    {swatches("accent", "Destaque", accents)}
    {lowContrast(current.accent,current.surface) && <small role="status">Contraste baixo entre destaque e fundo. A cor escolhida foi mantida.</small>}
    {swatches("surface", "Fundo", surfaces)}
    <button className="reset" onClick={() => update({ accent: "", surface: "" })}>
      <RotateCcw size={14} /> Usar cores do tema
    </button>
  </>;
}

export function Fonts({ value, update }: Props) {
  const [names, setNames] = useState<string[]>();
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void window.aster.listFonts().then(setNames, () => setFailed(true));
  }, []);
  const matches = names?.filter(name => name.toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="font-picker">
    <label><Search size={16} /><input type="search" autoFocus placeholder="Buscar fonte do Windows"
      aria-label="Buscar fonte do Windows" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div role="status">{failed ? "Falha ao consultar o Windows." : !matches ? <span className="orb-loading">{value.indicator === "orb" && <Orb value={value} />} Carregando fontes…</span> :
      (matches.length ? matches.length === 1 ? "1 fonte" : matches.length + " fontes" : "Nenhuma fonte encontrada")}
      <span>{value.font === "local" ? value.family : "Selecione para aplicar"}</span>
    </div>
    <div className="font-options" key={query}>
      {matches?.map(name => <button key={name} aria-pressed={value.font === "local" && value.family === name}
        onClick={() => update({ family: name, font: "local" })}>
        <span>{name}</span><span aria-hidden style={{ fontFamily: CSS.escape(name) }}>Aa 123</span>
      </button>)}
    </div>
    <button className="reset" onClick={() => update({font: "oxanium"})}><RotateCcw size={14} /> Voltar à Oxanium</button>
  </div>;
}
