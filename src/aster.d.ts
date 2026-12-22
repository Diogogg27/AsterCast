export {};

declare global {
  type LocalCard={id:string;title:string;path:string;folder:boolean};
  type ClipboardEntry = {
    id: string;
    text: string;
    copiedAt: string;
  };

  type Snippet = {
    id: string;
    name: string;
    content: string;
    createdAt: string;
  };

  type ApplicationEntry = {
    icon:string;
    id: string;
    name: string;
    path: string;
  };

  type AppearanceSettings = import("../electron/appearance").Appearance;
  type AppSettings = import("./core/settings").AppSettings;

  interface Window {
    aster: {
      localCards():Promise<LocalCard[]>;
      addCard(folder:boolean):Promise<LocalCard[]>;
      changeCard(id:string,title:string|null):Promise<LocalCard[]>;
      openCard(id:string):Promise<void>;
      exportAppearance(value: AppearanceSettings): Promise<boolean>;
      fileDrives():Promise<string[]>;
      fileUpdates(callback:(term:string,drive:string,files:{name:string;path:string}[])=>void):()=>void;
      cancelFiles():void;
      searchFiles(query: string,drive:string): Promise<{name: string; path: string}[]>;
      revealFile(file: string): Promise<void>;
      revealRecent(id:string,doc?:string):Promise<void>;
      recents(): Promise<{location?:string;files?:{name:string;path:string;time:number}[];path:string; name:string; kind:"folder" | "app"; icon?:string; time:number; source:string; pid?:number}[]>;
      openRecent(file: string): Promise<void>;
      openCloud(provider: "google" | "microsoft" | "local"): Promise<void>;
      loadWidgets(): Promise<import("./features/Widgets").WidgetData | null>;
      saveWidgets(data: import("./features/Widgets").WidgetData): Promise<void>;
      cities(name: string): Promise<import("./features/Widgets").City[]>;
      weather(lat: number, lon: number, refresh?:boolean): Promise<import("./features/Widgets").Weather>;
      news(source: string, refresh?:boolean): Promise<string>;
      article(address: string): Promise<void>;
      linkIcons(urls:string[]):Promise<Record<string,string>>;
      pickLinks():Promise<{name:string;content:string}[]>;
      importLinks(rows:{folderPath?:string[];title:string;url:string;folder:string}[]):Promise<number>;
      assistantFiles():Promise<{name:string;bytes:Uint8Array}[]>;
      models(provider:string):Promise<string[]>;
      ask(provider:"codex"|"gemini",text:string,web:boolean,model?:string):Promise<{answer?:string;error?:string;auth?:boolean;searched?:boolean}>;
      openSource(provider:"codex"|"gemini",address:string):Promise<boolean>;
      cancelAsk():Promise<void>;
      terminal(target:string,folder:boolean):Promise<boolean>;
      openAssistant(target:"codex"):Promise<boolean>;
      linkRevision(): Promise<string>;
      links(): Promise<{ folderPath?:string[]; icon?:string; title: string; url: string; browser: string; folder: string }[]>;
      openLink(url: string): Promise<void>;
      translate(text: string, from: string, to: string): Promise<string>;
      profile(): Promise<{ name: string; avatar: string }>;
      saveProfile(name: string, avatar: string): Promise<void>;
      picture(): Promise<string | null>;
      listFonts(): Promise<string[]>;
      sounds(choose?: boolean): Promise<string[]>;
      audio(id: string): Promise<string>;
      texture(choose?: boolean): Promise<string | null>;
      onShown(callback: () => void): () => void;
      openExternal(address: string): Promise<void>;
      setPinned(pinned: boolean): Promise<void>;
      getClipboardHistory(): Promise<ClipboardEntry[]>;
      copyToClipboard(text: string): Promise<void>;
      getSnippets(): Promise<Snippet[]>;
      saveSnippet(name: string, content: string): Promise<Snippet>;
      copySnippet(content: string): Promise<void>;
      deleteEntry(id: string): Promise<void>;
      deleteSnippet(id: string): Promise<void>;
      onAppsUpdated(callback:()=>void):()=>void;
      getApplications(refresh?: boolean): Promise<ApplicationEntry[]>;
      openApplication(id: string): Promise<void>;
      getSettings(): Promise<AppSettings>;
      shortcut():Promise<{key:string;active:boolean;fallback?:string}>;
      setShortcut(key:string):Promise<boolean>;
      saveSettings(settings: AppSettings): Promise<AppSettings>;
    };
  }
}
