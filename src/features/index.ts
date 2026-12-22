import type { FeatureModule } from "./types";
import { aiFeature } from "./ai";
import { applicationsFeature } from "./applications";
import { clipboardFeature } from "./clipboard";
import { settingsFeature } from "./settings";
import { snippetsFeature } from "./snippets";

const personal: FeatureModule = {
  id: "personal", name: "Pessoal", commands: [
    {id: "recent", title: "Recentes", category: "Sistema", subtitle: "Aplicativos e pastas", keywords: ["pastas", "aplicativos", "recentes", "visitadas", "usados"], icon: "", action: ({openView}) => openView("recent")},
    {id: "translate", title: "Tradutor", category: "Produtividade", subtitle: "Traduzir e copiar", icon: "", keywords: ["tradução", "traduzir", "translate", "idiomas"], action: ({openView}) => openView("translate")},
    {id: "links", title: "Meus favoritos", category: "Produtividade", subtitle: "Navegadores", icon: "", keywords: ["links", "favoritos", "navegador", "chrome", "edge","comet","brave","importar favoritos"], action: ({openView}) => openView("links")},
    {id:"tasks",title:"Tarefas",subtitle:"Lista pessoal",category:"Produtividade",keywords:["pendências","lista"],icon:"",action:({openView})=>openView("tasks")},
    {id:"notes",title:"Notas",subtitle:"Diário pessoal",category:"Produtividade",keywords:["diário","escrever","anotações"],icon:"",action:({openView})=>openView("notes")},
    {id:"dashboard",title:"Configurar início",subtitle:"Cidade, temperatura e fonte de notícias",category:"Sistema",keywords:["tempo","clima","previsão","notícias","cidade"],icon:"",action:({openView})=>openView("dashboard")},
  ]
};

export const features = [personal, aiFeature, applicationsFeature, clipboardFeature, snippetsFeature, settingsFeature];
export const launcherCommands = features.flatMap((feature) => feature.commands);
