import { defaults, type Appearance } from "../../electron/appearance";
export type ProviderConnectionMode = "official-web" | "api-key";
export type ProviderSettings = {
  enabled: boolean;
  connectionMode: ProviderConnectionMode;
};

export type AppSettings = {
  shortcut: string;
  appearance: Appearance;
  providers: {
    chatgpt: ProviderSettings;
    gemini: ProviderSettings;
  };
};

export const defaultSettings: AppSettings = {
  shortcut: "Alt+Space",
  appearance: defaults,
  providers: {
    chatgpt: { enabled: true, connectionMode: "official-web" },
    gemini: { enabled: true, connectionMode: "official-web" }
  }
};
