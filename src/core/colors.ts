import type { Appearance } from "../../electron/appearance";

const themes = {
  ocean: { accent: "#2064ed", surface: "#141414" },
  carbon: { accent: "#788897", surface: "#222222" },
  signal: { accent: "#43719e", surface: "#141414" },
  ink: { accent: "#94a1ad", surface: "#000000" }
};

export function colorsFor(value: Appearance) {
  const theme = themes[value.theme];
  return { accent: value.accent || theme.accent, surface: value.surface || theme.surface };
}

export function parseHex(input: string) {
  const digits = input.trim().replace(/^#/, "").toLowerCase();
  if (!/^[a-f0-9]{3}([a-f0-9]{3})?$/.test(digits)) return null;
  return "#" + (digits.length === 3 ? digits.replace(/./g, "$&$&") : digits);
}

function luminance(hex: string) {
  const channels = [1, 3, 5].map(start => {
    const component = parseInt(hex.slice(start, start + 2), 16) / 255;
    return component <= .04045 ? component / 12.92 : ((component + .055) / 1.055) ** 2.4;
  });
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}

export function foreground(surface: string) {
  return luminance(surface) > .179 ? "#000000" : "#ffffff";
}

export function colorStyle(value: Appearance) {
  const { accent, surface } = colorsFor(value);
  const text = foreground(surface);
  return {
    "--accent-base": accent,
    "--app-surface": surface,
    "--app-text": text,
    "--app-accent": accent,
    "--app-background": value.surface ? "color-mix(in srgb, var(--app-text) 6%, var(--app-surface))" : undefined
  };
}
export function lowContrast(accent:string,surface:string) {
  const a=luminance(accent)+.05,b=luminance(surface)+.05;
  return Math.max(a/b,b/a)<4.5;
}
