export type CommandCategory = "IA" | "Produtividade" | "Sistema" | "Aplicativo" | "Arquivo" | "Cálculo";
export type CommandView = "applications" | "clipboard" | "snippets" | "settings" | "translate" | "links" | "profile" | "recent" | "codex" | "gemini" | "tasks" | "notes" | "dashboard";

export type CommandContext = {
  openView: (view: CommandView) => void;
};

export type Command = {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  icon: string;
  category: CommandCategory;
  action: (context: CommandContext) => void | Promise<void>;
};
