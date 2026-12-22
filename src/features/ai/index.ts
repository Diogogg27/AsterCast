import type { Command } from "../../core/command";
import type { FeatureModule } from "../types";

const assistantCommands: Command[] = [
  {
    id:"codex", title:"Pesquisar com GPT", subtitle:"ChatGPT via Codex",
    keywords:["gpt","chatgpt","codex","assistente","pesquisa","web","perguntar","projetos","pdf","documentos"],
    category:"IA", icon:"", action:({openView})=>openView("codex")
  },
  {
    id: "chatgpt",
    title: "Abrir ChatGPT",
    subtitle: "Conta pessoal gratuita · Abrir no navegador",
    keywords: ["grátis", "gratuito", "free", "conta pessoal", "ai", "llm", "modelo", "chat", "openai"],
    icon: "✦",
    category: "IA",
    action: () => window.aster.openExternal("https://chatgpt.com/")
  },
  {
    id:"gemini", title:"Gemini", subtitle:"Google Antigravity · Terminal e projetos",
    keywords:["google","gemini","gcloud","terminal","antigravity","ia"],icon:"",category:"IA",action:({openView})=>openView("gemini")
  },
  {
    id: "gemini-web",
    title: "Abrir Gemini",
    subtitle: "Conta pessoal gratuita · Abrir no navegador",
    keywords: ["grátis", "gratuito", "free", "conta pessoal", "ai", "llm", "modelo", "google", "gemini"],
    icon: "✧",
    category: "IA",
    action: () => window.aster.openExternal("https://gemini.google.com/app")
  }
];

export const aiFeature: FeatureModule = {
  id: "ai",
  name: "Assistentes de IA",
  commands: assistantCommands
};
