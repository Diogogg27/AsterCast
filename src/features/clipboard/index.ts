import type { FeatureModule } from "../types";

export const clipboardFeature: FeatureModule = {
  id: "clipboard",
  name: "Área de transferência",
  commands: [
    {
      id: "clipboard-history",
      title: "Histórico da área de transferência",
      subtitle: "Em breve: pesquisa e itens favoritos",
      keywords: ["clipboard", "copiar", "colar"],
      icon: "▣",
      category: "Produtividade",
      action: ({ openView }) => openView("clipboard")
    }
  ]
};
