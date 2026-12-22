const layouts = { horizontal: "Horizontal", vertical: "Vertical", grid: "Grade", list: "Lista" } as const;
export const choices = {
  signalScope: {all:"Todas as abas",home:"Só início"},
  signalPosition: {bottom:"Rodapé",top:"Cabeçalho",middle:"Centro"},
  signal: { aurora: "Aurora", theme: "Minha cor", phosphor: "Fósforo", off: "Desligado" },
  homeLayout: {...layouts,arc:"Arco"}, recentLayout: layouts,
  corners: { square: "Retos", soft: "Suaves", round: "Redondos", pill: "Cápsula" },
  cardBorder: { none: "Sem", thin: "Fina", accent: "Destaque" },
  cardShadow: { none: "Sem", soft: "Suave", deep: "Forte", halo: "Halo" },
  cardDepth: { flat: "Plano", raised: "Alto-relevo", inset: "Rebaixo", tilt: "3D" },
  finish: { glass:"Vidro", classic:"Clássico" },
  cardStyle: { solid: "Sólido", outline: "Vazado", tint: "Tonalizado" },
  rowCount: { four: "4", five: "5", six: "6" },
  cardWidth: { wide: "2", normal: "3", narrow: "4" },
  theme: { ocean: "Oceano", carbon: "Grafite", signal: "Aço", ink: "Preto" },
  font: { oxanium: "Oxanium", rajdhani: "Rajdhani", system: "Sistema", local: "Windows" },
  weight: { light: "Leve", regular: "Normal", medium: "Médio" },
  size: { small: "14 px", normal: "16 px", large: "18 px" },
  density: { compact: "Compacta", normal: "Normal", airy: "Ampla" },
  texture: { none: "Lisa", grid: "Grade", dots: "Pontos", scanlines: "Linhas", local: "Local" },
  shadow: { none: "Sem", soft: "Suave", deep: "Forte", halo: "Halo" },
  border: { none: "Sem", line: "Fina", glow: "Luz", pulse: "Pulso", orbit: "Órbita", beam: "Beam" },
  metal: { off: "Sem", silver: "Prata", chromatic: "Cromado", gold: "Ouro" },
  metalBend: { off: "Não", on: "Sim" },
  orb: { searching: "Busca", working: "Órbitas", solving: "Resolução", listening: "Ondas",
    connecting: "Conexões", weaving: "Tramas", composing: "Composição", breathing: "Respiração", shaping: "Formas" },
  indicator: { orb: "Orb", classic: "Clássico" },
  beamSize: { md: "Completa", sm: "Fina", line: "Linha", "pulse-inner": "Pulso interno", "pulse-outside": "Pulso externo" },
  beamColor: { ocean: "Oceano", mono: "Mono", ice: "Gelo", colorful: "Espectro", sunset: "Pôr do sol", forest: "Floresta", candy: "Doce", gold: "Ouro" },
  beamTheme: { auto: "Automático", dark: "Escuro", light: "Claro" },
  fit: { cover: "Preencher", repeat: "Mosaico" },
  motion: { off: "Nenhum", subtle: "Suave", expressive: "Intenso" }
} as const;

export const visibility = { icons: "Ícones", categories: "Categorias", hints: "Atalhos" };
export const events = { opening: "Abrir paleta", navigation: "Navegar", action: "Executar" };
export const ranges = { glassLight:[0,100], signalSpeed:[20,180], signalTabs:[0,100], signalPower:[0,100], footerOrbSize:[20,44], footerOrbOpacity:[10,100], arcSize:[13,22], arcSpacing:[116,160], arcCurve:[0,100], arcFade:[0,80], edgePower: [0,100], cardLight: [0,100], tiltStrength: [0,100], tiltGlare: [0,100], colorFlow: [0, 65], cardOpacity: [0, 100], metalStrength: [0, 100], metalGlow: [0, 100], orbSpeed: [25, 200], beamStrength: [0, 100], zoom: [100, 300], tileScale: [25, 300], opacity: [45, 100], strength: [0, 60], volume: [0, 100], speed: [1, 10] } as const;
export type Appearance = {
  [Key in keyof typeof choices]: keyof typeof choices[Key]
} & Record<keyof typeof visibility, boolean> & Record<keyof typeof ranges, number> & Record<keyof typeof events, string> & { footerOrb:boolean; hiddenCards:string[]; edgeColor:string; cardColor:string; accent: string; surface: string; family: string; muted: boolean; locked: boolean; favorites: string[] };

export const defaults: Appearance = {
  arcSize:17, arcSpacing:136, arcCurve:70, arcFade:42,
  hiddenCards:[], edgeColor:"", cardColor:"", edgePower:75, cardLight:0, tiltStrength:65, tiltGlare:32,
  finish:"glass", glassLight:65,
  signal: "aurora", signalPower: 80, signalSpeed:100, signalTabs:50, signalScope:"all", signalPosition:"bottom",
  colorFlow: 36,
  cardBorder: "thin", cardShadow: "none", cardDepth: "flat", cardOpacity: 100,
  rowCount: "six", homeLayout: "horizontal", recentLayout: "horizontal", corners: "soft", cardStyle: "solid", cardWidth: "normal",
  theme: "ocean", font: "oxanium", weight: "light", size: "normal", density: "normal",
  metal: "silver", metalStrength: 75, metalGlow: 40, metalBend: "on",
  footerOrb:true, footerOrbSize:32, footerOrbOpacity:100,
  orb: "composing", orbSpeed: 100, indicator: "orb",
  beamSize: "md", beamColor: "ocean", beamTheme: "auto", beamStrength: 70,
  zoom: 100, tileScale: 100, opacity: 100, strength: 20, volume: 25, speed: 4, shadow: "soft", border: "line", fit: "cover",
  family: "Segoe UI", accent: "", surface: "",
  muted: false, locked: false, favorites: [],
  opening: "", navigation: "", action: "",
  texture: "none", motion: "subtle", icons: true, categories: false, hints: false
};

export function restoreAppearance(value: unknown): Appearance {
  const result = { ...defaults };
  if (!value || typeof value !== "object") return result;
  for (const [key, options] of Object.entries(choices)) {
    const item = Reflect.get(value, key);
    if (typeof item === "string" && Object.hasOwn(options, item)) Object.assign(result, { [key]: item });
  }
  for (const key of [...Object.keys(visibility), "footerOrb", "muted", "locked"]) {
    const item = Reflect.get(value, key);
    if (typeof item === "boolean") Object.assign(result, { [key]: item });
  }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const item = Reflect.get(value, key);
    if (Number.isInteger(item) && item >= min && item <= max) Object.assign(result, { [key]: item });
  }
  for (const key of Object.keys(events)) {
    const item = Reflect.get(value, key);
    if (typeof item === "string" && item.length <= 300) Object.assign(result, { [key]: item });
  }
  for (const key of ["accent", "surface","edgeColor","cardColor"] as const) {
    const color = Reflect.get(value, key);
    if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) result[key] = color;
  }
  const family = Reflect.get(value, "family");
  if (typeof family === "string" && family.trim() && family.length <= 160 && !/[\x00-\x1f]/.test(family)) result.family = family;
  const hidden=Reflect.get(value,"hiddenCards");
  if(Array.isArray(hidden)) result.hiddenCards=hidden.filter(id=>typeof id==="string");
  const ids = Reflect.get(value, "favorites");
  if (Array.isArray(ids)) result.favorites = ids.filter(id => typeof id === "string");
  return result;
}
